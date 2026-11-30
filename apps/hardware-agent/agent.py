import json
import logging
import os
import queue
import random
import re
import select
import sys
import threading
import time
import urllib.error
import urllib.request
from collections import deque
from datetime import datetime, timezone

from evdev import InputDevice, ecodes

DEVICE_PATH = os.environ.get('SCANNER_DEVICE', '')
API_BASE = os.environ.get('API_BASE', 'http://app:3020/api/v1')
AGENT_HEADERS = {'X-Agent-Token': os.environ.get('AGENT_TOKEN') or ''}
RETRY_SECONDS = 2
API_TIMEOUT_SECONDS = 5
LOG_DELIVERY_ATTEMPTS = 5
LOG_QUEUE_SIZE = 200
API_LOG_LEVELS = {'info', 'warning', 'error'}

KEY_NAMES = ['GRAVE', *'1234567890', 'MINUS', 'EQUAL', *'QWERTYUIOP', 'LEFTBRACE', 'RIGHTBRACE', 'BACKSLASH',
             *'ASDFGHJKL', 'SEMICOLON', 'APOSTROPHE', *'ZXCVBNM', 'COMMA', 'DOT', 'SLASH', 'SPACE']
PLAIN_CHARACTERS = "`1234567890-=qwertyuiop[]\\asdfghjkl;'zxcvbnm,./ "
SHIFTED_CHARACTERS = '~!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:"ZXCVBNM<>? '
TYPED_KEYS = {getattr(ecodes, f'KEY_{name}'): characters
              for name, characters in zip(KEY_NAMES, zip(PLAIN_CHARACTERS, SHIFTED_CHARACTERS))}
KEYPAD_KEYS = {getattr(ecodes, f'KEY_KP{digit}'): str(digit) for digit in range(10)}
END_KEYS = {ecodes.KEY_ENTER, ecodes.KEY_KPENTER, ecodes.KEY_TAB}
SHIFT_KEYS = {ecodes.KEY_LEFTSHIFT, ecodes.KEY_RIGHTSHIFT}
LOCK_KEYS = {ecodes.KEY_CAPSLOCK, ecodes.KEY_NUMLOCK}
KEY_UP, KEY_DOWN = 0, 1
IDLE_SECONDS = 0.3
BARCODE = re.compile(r'\d{6,14}')
RECIPE_CODE = re.compile(r'R\d;')
LOGGED_CHARACTERS = 40

FEEDBACK_OUTPUT = os.environ.get('FEEDBACK_OUTPUT', 'none').lower() or 'none'
PWM_CHIP = os.environ.get('PWM_CHIP') or '/sys/class/pwm/pwmchip0'
PWM_CHANNEL = int(os.environ.get('PWM_CHANNEL') or 0)
PWM_READY_SECONDS = 5
FEEDBACK_QUEUE_SIZE = 4
TONE_HZ = 2093
TONE_DUTY = 50
SLIDE_STEP_SECONDS = 0.01
NANOSECONDS = 1_000_000_000
EVENT_STREAM_TIMEOUT_SECONDS = 60
STATUS_REPEAT_SECONDS = 60
HELD_SCANS_LIMIT = 50
HELD_SCAN_MAX_SECONDS = 30 * 60
SERVER_ERROR = 500
BLIP, GAP = 0.06, 0.07


def on(seconds, tone=TONE_HZ):
    return {'kind': 'on', 'seconds': seconds, 'tone': tone}


def off(seconds):
    return {'kind': 'off', 'seconds': seconds}


DEFAULT_SIGNALS = {
    'added': [on(0.08)],
    'incremented': [on(BLIP), off(GAP), on(BLIP)],
    'needs_name': [on(0.45)],
    'recipe': [{'kind': 'gate', 'hz': 8, 'duty': 50, 'seconds': 0.9, 'tone': TONE_HZ}],
    'recipe_partial': [{'kind': 'gate', 'hz': 60, 'duty': 50, 'seconds': 0.6, 'tone': TONE_HZ}],
    'ignored': [],
    'held': [on(0.3), off(BLIP), on(BLIP)],
    'error': [on(0.08), off(GAP), on(0.08), off(GAP), on(0.08)],
}

logging.basicConfig(level=os.environ.get('LOG_LEVEL', 'INFO').upper(),
                    format='%(asctime)s %(levelname)s %(message)s')
log = logging.getLogger('hardware-agent')


def post_json(path, payload):
    body = json.dumps(payload).encode()
    request = urllib.request.Request(f'{API_BASE}{path}', data=body, headers={'Content-Type': 'application/json', **AGENT_HEADERS})
    return urllib.request.urlopen(request, timeout=API_TIMEOUT_SECONDS)


def open_api(path, timeout):
    return urllib.request.urlopen(urllib.request.Request(f'{API_BASE}{path}', headers=AGENT_HEADERS), timeout=timeout)


class ApiLogHandler(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.INFO)
        self.lines = queue.Queue(maxsize=LOG_QUEUE_SIZE)
        threading.Thread(target=self.deliver, daemon=True).start()

    def emit(self, record):
        level = record.levelname.lower()
        try:
            self.lines.put_nowait({'level': level if level in API_LOG_LEVELS else 'info', 'message': record.getMessage()})
        except queue.Full:
            pass

    def deliver(self):
        while True:
            line = self.lines.get()
            for _ in range(LOG_DELIVERY_ATTEMPTS):
                try:
                    post_json('/logs', line).close()
                    break
                except (urllib.error.URLError, OSError):
                    time.sleep(RETRY_SECONDS)


log.addHandler(ApiLogHandler())


def shorten(text):
    return text if len(text) <= LOGGED_CHARACTERS else f'{text[:LOGGED_CHARACTERS]}…'


def is_code(text):
    return bool(BARCODE.fullmatch(text) or RECIPE_CODE.match(text))


def read_scans(device):
    text, readable, shift = '', True, False
    while True:
        waiting_for_end = text or not readable
        ready, _, _ = select.select([device.fd], [], [], IDLE_SECONDS if waiting_for_end else None)
        if not ready:
            log.warning('scan without end key: "%s"', shorten(text))
            yield text, readable
            text, readable = '', True
            continue

        for event in device.read():
            if event.type != ecodes.EV_KEY:
                continue
            if event.code in SHIFT_KEYS:
                shift = event.value != KEY_UP
                continue
            if event.value != KEY_DOWN:
                continue
            log.debug('key %s', ecodes.KEY.get(event.code, event.code))
            if event.code in END_KEYS:
                if text or not readable:
                    yield text, readable
                text, readable = '', True
            elif event.code in TYPED_KEYS:
                text += TYPED_KEYS[event.code][shift]
            elif event.code in KEYPAD_KEYS:
                text += KEYPAD_KEYS[event.code]
            elif event.code not in LOCK_KEYS:
                readable = False


class PwmBuzzer:
    def __init__(self):
        self.channel = f'{PWM_CHIP}/pwm{PWM_CHANNEL}'
        if not os.path.isdir(self.channel):
            with open(f'{PWM_CHIP}/export', 'w') as file:
                file.write(str(PWM_CHANNEL))
        ready_before = time.monotonic() + PWM_READY_SECONDS
        while not os.access(f'{self.channel}/enable', os.W_OK):
            if time.monotonic() > ready_before:
                raise PermissionError(f'{self.channel}/enable is not writable')
            time.sleep(0.05)
        self.silence()

    def put(self, name, value):
        with open(f'{self.channel}/{name}', 'w') as file:
            file.write(str(value))

    def silence(self):
        self.put('enable', 0)

    def tone(self, hz):
        period = round(NANOSECONDS / hz)
        self.put('enable', 0)
        self.put('duty_cycle', 0)
        self.put('period', period)
        self.put('duty_cycle', round(period * TONE_DUTY / 100))
        self.put('enable', 1)

    def play(self, steps):
        try:
            for step in steps:
                kind, seconds = step['kind'], float(step['seconds'])
                tone = float(step.get('tone') or TONE_HZ)
                if kind == 'off':
                    time.sleep(seconds)
                elif kind == 'gate':
                    self.gate(float(step.get('hz') or 10), float(step.get('duty') or TONE_DUTY), seconds, tone)
                elif kind == 'slide':
                    self.slide(tone, float(step.get('toTone') or tone), seconds)
                else:
                    self.sound(tone, seconds)
        finally:
            self.silence()

    def sound(self, hz, seconds):
        self.tone(hz)
        time.sleep(seconds)
        self.silence()

    def gate(self, hz, duty, seconds, tone):
        self.tone(tone)
        self.silence()
        start = time.perf_counter()
        for beat in range(max(1, round(seconds * hz))):
            self.put('enable', 1)
            self.wait_until(start + (beat + duty / 100) / hz)
            self.put('enable', 0)
            self.wait_until(start + (beat + 1) / hz)

    @staticmethod
    def wait_until(moment):
        time.sleep(max(0, moment - time.perf_counter()))

    def slide(self, start, end, seconds):
        parts = max(1, round(seconds / SLIDE_STEP_SECONDS))
        for part in range(parts):
            self.tone(start * (end / start) ** (part / max(1, parts - 1)))
            time.sleep(seconds / parts)
        self.silence()


class Feedback:
    def __init__(self):
        self.output = None
        self.started_played = False
        self.signals_by_event = {name: [steps] for name, steps in DEFAULT_SIGNALS.items()}
        self.signals = queue.Queue(maxsize=FEEDBACK_QUEUE_SIZE)
        if FEEDBACK_OUTPUT == 'none':
            return
        if FEEDBACK_OUTPUT != 'buzzer':
            log.warning('unknown FEEDBACK_OUTPUT "%s", feedback is off', FEEDBACK_OUTPUT)
            return

        try:
            self.output = PwmBuzzer()
        except Exception as error:
            log.warning('buzzer on %s channel %d not available (%s), feedback is off', PWM_CHIP, PWM_CHANNEL, error)
            return

        log.info('feedback: buzzer on %s channel %d', PWM_CHIP, PWM_CHANNEL)
        threading.Thread(target=self.work, daemon=True).start()
        threading.Thread(target=self.listen_for_tests, daemon=True).start()

    def signal(self, name):
        choices = [steps for steps in self.signals_by_event.get(name, []) if steps]
        if choices:
            self.enqueue(name, random.choice(choices))

    def load_settings(self):
        with open_api('/feedback/settings', API_TIMEOUT_SECONDS) as response:
            settings = json.load(response)
        self.signals_by_event = {row['event']: row.get('tunes') or [row['steps']] for row in settings['events']}
        log.info('feedback sounds: %s', ', '.join(f"{row['event']}={row['soundId']}" for row in settings['events']))

    def enqueue(self, name, steps):
        if not self.output:
            return
        try:
            self.signals.put_nowait((name, steps))
        except queue.Full:
            pass

    def work(self):
        while True:
            name, steps = self.signals.get()
            try:
                self.output.play(steps)
            except Exception as error:
                log.warning('feedback signal %s failed: %s', name, error)

    def listen_for_tests(self):
        while True:
            self.listen_once()
            time.sleep(RETRY_SECONDS)

    def listen_once(self):
        try:
            with open_api('/events', EVENT_STREAM_TIMEOUT_SECONDS) as stream:
                self.load_settings()
                self.announce_start()
                event = ''
                for raw in stream:
                    line = raw.decode(errors='replace').strip()
                    if line.startswith('event:'):
                        event = line[len('event:'):].strip()
                    elif line.startswith('data:') and event == 'feedback':
                        test = json.loads(line[len('data:'):])
                        log.info('sound "%s" played on request of the app', test.get('name'))
                        self.enqueue(test.get('name'), test.get('steps') or [])
                    elif line.startswith('data:') and event == 'feedback_settings':
                        self.load_settings()
                    elif not line:
                        event = ''
        except (urllib.error.URLError, OSError, ValueError, KeyError):
            pass
        except Exception as error:
            log.warning('the event stream stopped on an unexpected error: %r', error)

    def announce_start(self):
        if not self.started_played:
            self.started_played = True
            self.signal('started')

    def demonstrate(self):
        if not self.output:
            print('feedback is off or not available; check FEEDBACK_OUTPUT and the log lines above')
            return
        try:
            self.load_settings()
        except (urllib.error.URLError, OSError, ValueError, KeyError) as error:
            print(f'settings not available ({error}), playing the built-in sounds')
        for name, choices in self.signals_by_event.items():
            steps = random.choice(choices)
            print(name, '' if steps else '(no sound)')
            self.output.play(steps)
            time.sleep(1)


class StatusReporter:
    def __init__(self):
        self.status = None
        threading.Thread(target=self.repeat, daemon=True).start()

    def report(self, scanner, device=None):
        self.status = {'scanner': scanner, **({'device': device} if device else {})}
        self.send()

    def send(self):
        if not self.status:
            return
        try:
            post_json('/agent/status', self.status).close()
        except (urllib.error.URLError, OSError):
            pass

    def repeat(self):
        while True:
            time.sleep(STATUS_REPEAT_SECONDS)
            self.send()


def post_scan(code, scanned_at=None):
    payload = {'code': code}
    if scanned_at:
        payload['scannedAt'] = datetime.fromtimestamp(scanned_at, timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
    with post_json('/scans', payload) as response:
        return json.load(response)


class ScanSender:
    def __init__(self, feedback):
        self.feedback = feedback
        self.held = deque()
        self.lock = threading.Lock()
        threading.Thread(target=self.deliver_held, daemon=True).start()

    def receive(self, text, readable):
        if readable and is_code(text):
            self.handle(text)
        else:
            log.warning('scan refused, neither a barcode nor a recipe code: "%s"', shorten(text))
            self.feedback.signal('error')

    def handle(self, code):
        scanned_at = time.time()
        with self.lock:
            waiting = len(self.held)
        if waiting:
            self.hold(code, scanned_at, 'earlier scans are still waiting')
            return

        outcome = self.send(code)
        if outcome is None:
            self.hold(code, scanned_at, 'the app is not reachable')
        elif outcome:
            self.feedback.signal(outcome.get('result'))
            log.info('scan %s: %s %s', shorten(code), outcome.get('result'), outcome.get('itemName') or outcome.get('title') or '')

    def send(self, code, scanned_at=None):
        try:
            return post_scan(code, scanned_at)
        except urllib.error.HTTPError as error:
            if error.code >= SERVER_ERROR:
                return None
            log.warning('scan %s rejected by the API: %s %s', shorten(code), error.code, error.read().decode(errors='replace'))
            self.feedback.signal('error')
            return {}
        except (urllib.error.URLError, OSError, ValueError):
            return None

    def hold(self, code, scanned_at, reason):
        with self.lock:
            if len(self.held) >= HELD_SCANS_LIMIT:
                log.warning('scan %s dropped: %d scans are already waiting', shorten(code), len(self.held))
                self.feedback.signal('error')
                return
            self.held.append((code, scanned_at))
        log.warning('scan %s held, %s', shorten(code), reason)
        self.feedback.signal('held')

    def deliver_held(self):
        while True:
            time.sleep(RETRY_SECONDS)
            self.deliver_once()

    def deliver_once(self):
        while True:
            with self.lock:
                if not self.held:
                    return
                code, scanned_at = self.held[0]

            age = time.time() - scanned_at
            if age > HELD_SCAN_MAX_SECONDS:
                log.warning('held scan %s dropped after %d minutes without the app', shorten(code), age // 60)
                outcome = {}
            else:
                outcome = self.send(code, scanned_at)
            if outcome is None:
                return

            with self.lock:
                self.held.popleft()
            if outcome:
                log.info('held scan %s delivered after %d s: %s %s', shorten(code), age, outcome.get('result'), outcome.get('itemName') or '')


def use_scanner(status, sender, waiting_logged):
    try:
        device = InputDevice(DEVICE_PATH)
        device.grab()
    except OSError as error:
        if not waiting_logged:
            log.warning('scanner not available at %s (%s), waiting', DEVICE_PATH, error)
            status.report('waiting')
        time.sleep(RETRY_SECONDS)
        return True

    log.info('scanner connected: %s (%s)', device.name, DEVICE_PATH)
    status.report('connected', device.name)
    try:
        for text, readable in read_scans(device):
            sender.receive(text, readable)
    except OSError as error:
        log.warning('scanner disconnected (%s)', error)
        status.report('waiting')
    finally:
        try:
            device.close()
        except OSError:
            pass
    return False


def run():
    feedback = Feedback()
    status = StatusReporter()
    sender = ScanSender(feedback)
    waiting_logged = False
    while True:
        waiting_logged = use_scanner(status, sender, waiting_logged)


if __name__ == '__main__':
    if '--test-feedback' in sys.argv:
        Feedback().demonstrate()
    else:
        run()
