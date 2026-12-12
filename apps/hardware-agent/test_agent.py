import io
import json
import logging
import os
import shutil
import socket
import sys
import tempfile
import threading
import time
import types
import unittest
import urllib.error
from unittest import mock
from http.server import BaseHTTPRequestHandler, HTTPServer

KEYS = {f'KEY_{digit}': 100 + digit for digit in range(10)}
KEYS.update({f'KEY_KP{digit}': 200 + digit for digit in range(10)})
KEYS.update({f'KEY_{letter}': 300 + index for index, letter in enumerate('ABCDEFGHIJKLMNOPQRSTUVWXYZ')})
KEYS.update({f'KEY_{name}': 400 + index for index, name in enumerate([
    'GRAVE', 'MINUS', 'EQUAL', 'LEFTBRACE', 'RIGHTBRACE', 'BACKSLASH', 'SEMICOLON', 'APOSTROPHE', 'COMMA', 'DOT',
    'SLASH', 'SPACE'])})
KEYS.update(KEY_ENTER=28, KEY_KPENTER=96, KEY_TAB=15, KEY_LEFTSHIFT=42, KEY_RIGHTSHIFT=54, KEY_LEFTCTRL=29,
            KEY_RIGHTCTRL=97, KEY_LEFTALT=56, KEY_RIGHTALT=500, KEY_CAPSLOCK=58, KEY_NUMLOCK=69, KEY_F1=59)
EV_KEY, KEY_DOWN, KEY_UP = 1, 1, 0


def install_fakes():
    evdev = types.ModuleType('evdev')
    evdev.InputDevice = object
    evdev.ecodes = types.SimpleNamespace(EV_KEY=EV_KEY, KEY={}, **KEYS)
    sys.modules.update({'evdev': evdev})


install_fakes()
os.environ.update(SCANNER_DEVICE='/dev/input/test', API_BASE='http://127.0.0.1:9/api/v1', AGENT_TOKEN='secret-for-tests',
                  FEEDBACK_OUTPUT='none', LOG_LEVEL='CRITICAL')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import agent  # noqa: E402


class Event:
    def __init__(self, code, value=KEY_DOWN, kind=EV_KEY):
        self.type, self.code, self.value = kind, code, value


def keys(text):
    end_keys = {'\n': 'KEY_ENTER', '\t': 'KEY_TAB'}
    typed = {character: (code, shifted)
             for code, characters in agent.TYPED_KEYS.items() for shifted, character in enumerate(characters)}
    events = []
    for character in text:
        if character in end_keys:
            events.append(Event(KEYS[end_keys[character]]))
            continue
        code, shifted = typed[character]
        press = [Event(code), Event(code, KEY_UP)]
        shift = KEYS['KEY_LEFTSHIFT']
        events += [Event(shift), *press, Event(shift, KEY_UP)] if shifted else press
    return events


class FakeDevice:
    name = 'Fake scanner'

    def __init__(self):
        self.reader, self.writer = socket.socketpair()
        self.fd = self.reader.fileno()
        self.batches = []
        self.closed = False

    def grab(self):
        pass

    def feed(self, events):
        self.batches.append(events)
        self.writer.send(b'x')

    def fail(self, error):
        self.feed(error)

    def read(self):
        self.reader.recv(1)
        batch = self.batches.pop(0)
        if isinstance(batch, Exception):
            raise batch
        return batch

    def close(self):
        self.closed = True
        self.reader.close()
        self.writer.close()


def refuse(*args):
    raise urllib.error.URLError('connection refused')


class FakeApi:
    def __init__(self):
        self.requests = []
        self.answers = {}
        self.streams = {}
        api = self

        class Handler(BaseHTTPRequestHandler):
            def respond(self):
                length = int(self.headers.get('Content-Length') or 0)
                body = json.loads(self.rfile.read(length)) if length else None
                api.requests.append((self.command, self.path, self.headers.get('X-Agent-Token'), body))
                if self.path in api.streams:
                    status, kind, payload = 200, 'text/event-stream', api.streams[self.path].encode()
                else:
                    status, answer = api.answers.get(self.path, (404, {'message': 'not found'}))
                    kind, payload = 'application/json', json.dumps(answer).encode()
                self.send_response(status)
                self.send_header('Content-Type', kind)
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            do_GET = do_POST = respond

            def log_message(self, *args):
                pass

        self.server = HTTPServer(('127.0.0.1', 0), Handler)
        self.base = f'http://127.0.0.1:{self.server.server_port}/api/v1'
        threading.Thread(target=self.server.serve_forever, kwargs={'poll_interval': 0.05}, daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()


class RecordingFeedback:
    def __init__(self):
        self.signals = []

    def signal(self, name):
        self.signals.append(name)


class RecordingStatus:
    def __init__(self):
        self.reports = []

    def report(self, scanner, device=None):
        self.reports.append((scanner, device))


class RecordingSender:
    def __init__(self):
        self.received = []

    def receive(self, text, readable):
        self.received.append((text, readable))


class ReadScans(unittest.TestCase):
    def setUp(self):
        self.device = FakeDevice()
        self.scans = agent.read_scans(self.device)

    def tearDown(self):
        self.scans.close()
        self.device.close()

    def test_digits_and_enter_become_one_scan(self):
        self.device.feed(keys('8710400335481\n'))
        self.assertEqual(next(self.scans), ('8710400335481', True))

    def test_keys_arriving_in_pieces_are_joined(self):
        self.device.feed(keys('8710'))
        self.device.feed(keys('4003'))
        self.device.feed(keys('35481\n'))
        self.assertEqual(next(self.scans), ('8710400335481', True))

    def test_keypad_digits_and_keypad_enter_count_too(self):
        self.device.feed([Event(KEYS[f'KEY_KP{digit}']) for digit in '12345670'] + [Event(KEYS['KEY_KPENTER'])])
        self.assertEqual(next(self.scans), ('12345670', True))

    def test_tab_ends_a_scan(self):
        self.device.feed(keys('12345670\t'))
        self.assertEqual(next(self.scans), ('12345670', True))

    def test_two_scans_in_one_read_are_kept_apart(self):
        self.device.feed(keys('11111111\n22222222\n'))
        self.assertEqual([next(self.scans), next(self.scans)], [('11111111', True), ('22222222', True)])

    def test_a_scan_without_end_key_is_delivered_after_a_pause(self):
        self.device.feed(keys('12345670'))
        started = time.monotonic()
        self.assertEqual(next(self.scans), ('12345670', True))
        self.assertGreaterEqual(time.monotonic() - started, agent.IDLE_SECONDS * 0.8)

    def test_the_scan_after_one_without_end_key_starts_empty(self):
        self.device.feed(keys('12345670'))
        self.assertEqual(next(self.scans), ('12345670', True))
        self.device.feed(keys('87654321\n'))
        self.assertEqual(next(self.scans), ('87654321', True))

    def test_key_releases_lock_keys_and_other_event_types_are_ignored(self):
        self.device.feed([Event(KEYS['KEY_NUMLOCK']), Event(KEYS['KEY_1']), Event(KEYS['KEY_1'], KEY_UP),
                          Event(KEYS['KEY_2'], kind=4), Event(KEYS['KEY_CAPSLOCK']), Event(KEYS['KEY_2']),
                          Event(KEYS['KEY_ENTER'])])
        self.assertEqual(next(self.scans), ('12', True))

    def test_every_printable_ascii_character_is_typed_back(self):
        text = ''.join(chr(code) for code in range(32, 127))
        self.device.feed(keys(f'{text}\n'))
        self.assertEqual(next(self.scans), (text, True))

    def test_a_digit_key_with_shift_is_a_symbol_and_not_a_digit(self):
        self.device.feed(keys('!@#$%^&*()\n'))
        self.assertEqual(next(self.scans), ('!@#$%^&*()', True))

    def test_shift_holds_until_it_is_released(self):
        shift = KEYS['KEY_RIGHTSHIFT']
        self.device.feed([Event(shift), Event(KEYS['KEY_A']), Event(KEYS['KEY_B']), Event(shift, KEY_UP),
                          Event(KEYS['KEY_C']), Event(KEYS['KEY_ENTER'])])
        self.assertEqual(next(self.scans), ('ABc', True))

    def test_a_recipe_code_is_typed_back_whole(self):
        code = 'R1;Pasta pesto;45*2:volkoren;112:cr%C3%A8me;87'
        self.device.feed(keys(f'{code}\n'))
        self.assertEqual(next(self.scans), (code, True))

    def test_an_alt_code_makes_the_scan_unreadable(self):
        alt_code = [Event(KEYS['KEY_LEFTALT'])] + [Event(KEYS[f'KEY_KP{digit}']) for digit in '50089']
        self.device.feed(keys('A') + alt_code + keys('B\n'))
        self.assertEqual(next(self.scans), ('A50089B', False))

    def test_a_key_that_types_nothing_makes_the_scan_unreadable(self):
        self.device.feed([Event(KEYS['KEY_F1'])] + keys('12345670\n'))
        self.assertEqual(next(self.scans), ('12345670', False))

    def test_the_next_scan_after_an_unreadable_one_is_readable_again(self):
        self.device.feed([Event(KEYS['KEY_LEFTCTRL'])] + keys('1\n12345670\n'))
        self.assertEqual([next(self.scans), next(self.scans)], [('1', False), ('12345670', True)])

    def test_an_end_key_without_keys_gives_no_scan(self):
        self.device.feed(keys('\n'))
        self.device.feed(keys('12345670\n'))
        self.assertEqual(next(self.scans), ('12345670', True))


class TellCodesApart(unittest.TestCase):
    def test_six_to_fourteen_digits_are_a_barcode(self):
        self.assertTrue(all(agent.is_code(code) for code in ['123456', '8710400335481', '12345678901234']))

    def test_fewer_or_more_digits_are_not(self):
        self.assertFalse(any(agent.is_code(code) for code in ['', '12345', '123456789012345']))

    def test_a_recipe_code_starts_with_the_letter_a_version_and_a_semicolon(self):
        self.assertTrue(all(agent.is_code(code) for code in ['R1;Pasta pesto;45', 'R2;']))

    def test_other_text_is_not_a_code(self):
        others = ['https://example.com/1234567', 'R;Pasta', 'r1;Pasta', 'R12;Pasta', '8710400335481a', ' 8710400335481']
        self.assertFalse(any(agent.is_code(code) for code in others))

    def test_a_long_text_is_cut_off_in_the_log(self):
        self.assertEqual(agent.shorten('12345670'), '12345670')
        self.assertEqual(agent.shorten('R1;' + 'x' * 60), 'R1;' + 'x' * 37 + '…')


def fake_pwm_chip(test, exported=True):
    folder = tempfile.mkdtemp()
    test.addCleanup(shutil.rmtree, folder)
    test.addCleanup(setattr, agent, 'PWM_CHIP', agent.PWM_CHIP)
    agent.PWM_CHIP = folder
    open(os.path.join(folder, 'export'), 'w').close()
    if exported:
        os.mkdir(os.path.join(folder, 'pwm0'))
        for name in ('enable', 'period', 'duty_cycle'):
            open(os.path.join(folder, 'pwm0', name), 'w').close()
    return folder


class RecordingBuzzer(agent.PwmBuzzer):
    def __init__(self):
        self.writes = []
        super().__init__()

    def put(self, name, value):
        self.writes.append((name, value))
        super().put(name, value)

    def values(self, name):
        return [value for written, value in self.writes if written == name]


class SteppedClock:
    def __init__(self):
        self.moment = 0.0

    def now(self):
        return self.moment

    def sleep(self, seconds):
        self.moment += max(0, seconds)


class SlowBuzzer(RecordingBuzzer):
    def __init__(self, clock, write_seconds):
        self.clock = clock
        self.write_seconds = write_seconds
        self.written_at = []
        super().__init__()

    def put(self, name, value):
        self.written_at.append((name, value, self.clock.now()))
        super().put(name, value)
        self.clock.sleep(self.write_seconds)

    def moments(self, name, value):
        return [moment for written, given, moment in self.written_at if (written, given) == (name, value)]


class BuzzerSounds(unittest.TestCase):
    def test_a_beep_sets_the_period_of_its_tone_at_half_duty_and_ends_silent(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        buzzer.play([agent.on(0.01, 2000)])
        self.assertEqual(buzzer.values('period'), [500000])
        self.assertEqual(buzzer.values('duty_cycle'), [0, 250000])
        self.assertEqual(buzzer.values('enable'), [0, 0, 1, 0, 0])

    def test_the_duty_cycle_is_zero_before_the_period_changes(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        buzzer.play([agent.on(0.01, 1000), agent.on(0.01, 4000)])
        names = [name for name, value in buzzer.writes if (name, value) != ('enable', 0)]
        self.assertEqual(names, ['duty_cycle', 'period', 'duty_cycle', 'enable'] * 2)

    def test_a_step_without_a_tone_plays_the_built_in_tone(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        buzzer.play([{'kind': 'on', 'seconds': 0.01}])
        self.assertEqual(buzzer.values('period'), [round(agent.NANOSECONDS / agent.TONE_HZ)])

    def test_a_pause_writes_nothing_but_silence(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        buzzer.play([agent.off(0.01)])
        self.assertEqual(buzzer.writes, [('enable', 0), ('enable', 0)])

    def test_a_trill_sets_its_tone_once_and_switches_it_on_once_per_beat(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        buzzer.play([{'kind': 'gate', 'hz': 50, 'duty': 50, 'seconds': 0.1, 'tone': 2000}])
        self.assertEqual(buzzer.values('period'), [500000])
        self.assertEqual(buzzer.values('enable').count(1), 6)
        self.assertEqual(buzzer.values('enable')[-1], 0)

    def test_a_buzz_keeps_its_beat_whatever_a_write_takes(self):
        fake_pwm_chip(self)
        clock = SteppedClock()
        buzzer = SlowBuzzer(clock, write_seconds=0.003)
        with mock.patch.object(agent.time, 'perf_counter', clock.now), mock.patch.object(agent.time, 'sleep', clock.sleep):
            buzzer.play([{'kind': 'gate', 'hz': 60, 'duty': 50, 'seconds': 0.5, 'tone': 2093}])
        beats = buzzer.moments('enable', 1)[1:]
        self.assertEqual(len(beats), 30)
        for beat, moment in enumerate(beats):
            self.assertAlmostEqual(moment - beats[0], beat / 60, delta=0.0001)

    def test_a_slide_moves_from_its_first_tone_to_its_last_in_small_steps(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        buzzer.play([{'kind': 'slide', 'seconds': 0.05, 'tone': 1000, 'toTone': 2000}])
        periods = buzzer.values('period')
        self.assertEqual(len(periods), 5)
        self.assertEqual((periods[0], periods[-1]), (1000000, 500000))
        self.assertEqual(periods, sorted(periods, reverse=True))
        self.assertEqual(buzzer.values('enable')[-1], 0)

    def test_the_buzzer_ends_silent_when_a_step_is_broken(self):
        fake_pwm_chip(self)
        buzzer = RecordingBuzzer()
        with self.assertRaises(KeyError):
            buzzer.play([agent.on(0.01), {'seconds': 0.01}])
        self.assertEqual(buzzer.writes[-1], ('enable', 0))

    def test_a_channel_that_is_not_there_yet_is_asked_for(self):
        folder = fake_pwm_chip(self, exported=False)
        self.addCleanup(setattr, agent, 'PWM_READY_SECONDS', agent.PWM_READY_SECONDS)
        agent.PWM_READY_SECONDS = 0.1
        with self.assertRaises(PermissionError):
            agent.PwmBuzzer()
        with open(os.path.join(folder, 'export')) as file:
            self.assertEqual(file.read(), '0')

    def test_feedback_goes_on_without_sound_when_the_pi_has_no_pwm(self):
        self.addCleanup(setattr, agent, 'PWM_CHIP', agent.PWM_CHIP)
        self.addCleanup(setattr, agent, 'FEEDBACK_OUTPUT', agent.FEEDBACK_OUTPUT)
        agent.PWM_CHIP, agent.FEEDBACK_OUTPUT = os.path.join(tempfile.gettempdir(), 'no-pwm-chip-here'), 'buzzer'
        feedback = agent.Feedback()
        feedback.signal('added')
        self.assertIsNone(feedback.output)
        self.assertTrue(feedback.signals.empty())


class FeedbackSettings(unittest.TestCase):
    def setUp(self):
        self.api = FakeApi()
        self.addCleanup(self.api.close)
        self.addCleanup(setattr, agent, 'API_BASE', agent.API_BASE)
        agent.API_BASE = self.api.base

    def test_feedback_is_off_by_default_and_ignores_signals(self):
        feedback = agent.Feedback()
        feedback.signal('added')
        self.assertIsNone(feedback.output)
        self.assertTrue(feedback.signals.empty())

    def test_settings_from_the_api_replace_the_built_in_sounds(self):
        self.api.answers['/api/v1/feedback/settings'] = (200, {'events': [
            {'event': 'added', 'soundId': 'tick', 'steps': [agent.on(0.02)]},
            {'event': 'error', 'soundId': 'none', 'steps': []},
        ]})
        feedback = agent.Feedback()
        feedback.output = object()
        feedback.load_settings()
        feedback.signal('added')
        feedback.signal('error')
        feedback.signal('never-heard-of')

        self.assertEqual(feedback.signals.get_nowait(), ('added', [agent.on(0.02)]))
        self.assertTrue(feedback.signals.empty())

    def test_an_event_set_to_random_plays_one_of_the_tunes_each_time(self):
        tunes = [[agent.on(0.01, 1047)], [agent.on(0.01, 2093)], [agent.on(0.01, 3951)]]
        self.api.answers['/api/v1/feedback/settings'] = (200, {'events': [
            {'event': 'started', 'soundId': 'random', 'steps': [], 'tunes': tunes},
        ]})
        feedback = agent.Feedback()
        feedback.output = object()
        feedback.load_settings()
        played = set()
        for _ in range(60):
            feedback.signal('started')
            played.add(feedback.signals.get_nowait()[1][0]['tone'])
        self.assertEqual(played, {1047, 2093, 3951})

    def test_random_without_tunes_stays_silent(self):
        self.api.answers['/api/v1/feedback/settings'] = (200, {'events': [
            {'event': 'started', 'soundId': 'random', 'steps': [], 'tunes': []},
        ]})
        feedback = agent.Feedback()
        feedback.output = object()
        feedback.load_settings()
        feedback.signal('started')
        self.assertTrue(feedback.signals.empty())

    def test_the_start_is_announced_once_per_run_of_the_agent(self):
        self.api.answers['/api/v1/feedback/settings'] = (200, {'events': [
            {'event': 'started', 'soundId': 'random', 'steps': [], 'tunes': [[agent.on(0.01)]]},
        ]})
        feedback = agent.Feedback()
        feedback.output = object()
        feedback.load_settings()
        feedback.announce_start()
        feedback.load_settings()
        feedback.announce_start()
        self.assertEqual(feedback.signals.get_nowait(), ('started', [agent.on(0.01)]))
        self.assertTrue(feedback.signals.empty())

    def test_a_full_queue_drops_the_signal_instead_of_blocking(self):
        feedback = agent.Feedback()
        feedback.output = object()
        for _ in range(agent.FEEDBACK_QUEUE_SIZE + 3):
            feedback.signal('added')
        self.assertEqual(feedback.signals.qsize(), agent.FEEDBACK_QUEUE_SIZE)


class EventStream(unittest.TestCase):
    def setUp(self):
        self.api = FakeApi()
        self.addCleanup(self.api.close)
        self.addCleanup(setattr, agent, 'API_BASE', agent.API_BASE)
        agent.API_BASE = self.api.base
        self.api.answers['/api/v1/feedback/settings'] = (200, {'events': [
            {'event': 'started', 'soundId': 'tick', 'steps': [agent.on(0.01)]},
        ]})
        self.feedback = agent.Feedback()
        self.feedback.output = object()

    def queued(self):
        signals = []
        while not self.feedback.signals.empty():
            signals.append(self.feedback.signals.get_nowait())
        return signals

    def settings_requests(self):
        return [request for request in self.api.requests if request[1] == '/api/v1/feedback/settings']

    def test_a_sound_asked_for_by_the_app_is_queued_and_new_settings_are_loaded(self):
        steps = [agent.on(0.02, 1000)]
        self.api.streams['/api/v1/events'] = (
            'event: list\ndata: {"id": 1}\n\n'
            f'event: feedback\ndata: {json.dumps({"name": "test", "steps": steps})}\n\n'
            'event: feedback_settings\ndata: {}\n\n'
        )

        self.feedback.listen_once()

        self.assertEqual(self.queued(), [('started', [agent.on(0.01)]), ('test', steps)])
        self.assertEqual(len(self.settings_requests()), 2)

    def test_the_start_is_announced_on_the_first_connection_only(self):
        self.api.streams['/api/v1/events'] = 'event: list\ndata: {}\n\n'

        self.feedback.listen_once()
        self.feedback.listen_once()

        self.assertEqual(self.queued(), [('started', [agent.on(0.01)])])

    def test_an_unexpected_answer_is_logged_and_the_stream_is_tried_again(self):
        self.api.streams['/api/v1/events'] = 'event: feedback\ndata: [1, 2]\n\n'

        with self.assertLogs(agent.log, 'WARNING') as logged:
            self.feedback.listen_once()

        self.assertIn('unexpected error', logged.output[0])

    def test_an_unreachable_app_is_tried_again_without_a_log_line(self):
        self.addCleanup(setattr, agent, 'open_api', agent.open_api)
        agent.open_api = refuse

        with self.assertNoLogs(agent.log, 'WARNING'):
            self.feedback.listen_once()

        self.assertEqual(self.queued(), [])


class ScannerConnection(unittest.TestCase):
    def setUp(self):
        self.addCleanup(setattr, agent, 'InputDevice', agent.InputDevice)
        self.addCleanup(setattr, agent, 'RETRY_SECONDS', agent.RETRY_SECONDS)
        agent.RETRY_SECONDS = 0
        self.status, self.sender = RecordingStatus(), RecordingSender()

    def devices(self, *opened):
        waiting = list(opened)

        def open_device(path):
            self.assertEqual(path, agent.DEVICE_PATH)
            device = waiting.pop(0)
            if isinstance(device, Exception):
                raise device
            return device

        agent.InputDevice = open_device

    def test_a_missing_scanner_is_reported_as_waiting_once(self):
        self.devices(OSError('No such device'), OSError('No such device'))

        waiting = agent.use_scanner(self.status, self.sender, False)
        waiting = agent.use_scanner(self.status, self.sender, waiting)

        self.assertTrue(waiting)
        self.assertEqual(self.status.reports, [('waiting', None)])

    def test_a_scanner_that_appears_is_read_until_it_is_unplugged(self):
        device = FakeDevice()
        self.devices(OSError('No such device'), device)
        device.feed(keys('8710400335481\n'))
        device.fail(OSError('No such device'))

        waiting = agent.use_scanner(self.status, self.sender, False)
        waiting = agent.use_scanner(self.status, self.sender, waiting)

        self.assertFalse(waiting)
        self.assertEqual(self.status.reports, [('waiting', None), ('connected', 'Fake scanner'), ('waiting', None)])
        self.assertEqual(self.sender.received, [('8710400335481', True)])
        self.assertTrue(device.closed)


class LogDelivery(unittest.TestCase):
    def setUp(self):
        self.addCleanup(setattr, agent, 'post_json', agent.post_json)
        self.addCleanup(setattr, agent, 'RETRY_SECONDS', agent.RETRY_SECONDS)
        agent.RETRY_SECONDS = 0
        self.attempts = []
        self.delivered = threading.Event()

    def send(self, messages, refused):
        def post(path, line):
            self.attempts.append((path, line))
            if refused(line['message']):
                raise urllib.error.URLError('connection refused')
            if line['message'] == messages[-1]:
                self.delivered.set()
            return io.BytesIO()

        agent.post_json = post
        handler = agent.ApiLogHandler()
        for message in messages:
            handler.emit(logging.LogRecord('hardware-agent', logging.WARNING, __file__, 1, message, None, None))
        self.assertTrue(self.delivered.wait(5))
        return [line['message'] for path, line in self.attempts]

    def test_a_line_is_tried_again_until_the_app_takes_it(self):
        refusals = iter([True, True])

        sent = self.send(['scanner gone'], lambda message: next(refusals, False))

        self.assertEqual(sent, ['scanner gone'] * 3)
        self.assertEqual(self.attempts[-1], ('/logs', {'level': 'warning', 'message': 'scanner gone'}))

    def test_a_line_the_app_never_takes_is_dropped_and_the_next_one_goes_out(self):
        sent = self.send(['first', 'second'], lambda message: message == 'first')

        self.assertEqual(sent, ['first'] * agent.LOG_DELIVERY_ATTEMPTS + ['second'])


class SendScans(unittest.TestCase):
    def setUp(self):
        self.api = FakeApi()
        self.addCleanup(self.api.close)
        self.addCleanup(setattr, agent, 'API_BASE', agent.API_BASE)
        self.addCleanup(setattr, agent, 'RETRY_SECONDS', agent.RETRY_SECONDS)
        self.addCleanup(setattr, agent, 'post_json', agent.post_json)
        self.post_json = agent.post_json
        agent.API_BASE = self.api.base
        agent.RETRY_SECONDS = 3600
        self.feedback = RecordingFeedback()
        self.sender = agent.ScanSender(self.feedback)

    def unreachable(self):
        agent.post_json = refuse

    def reachable(self, result='added'):
        agent.post_json = self.post_json
        self.api.answers['/api/v1/scans'] = (201, {'result': result, 'itemName': 'Melk'})

    def posted(self):
        return [request[3] for request in self.api.requests if request[1] == '/api/v1/scans']

    def test_a_scan_is_posted_with_the_agent_token_and_its_result_becomes_the_signal(self):
        self.reachable('incremented')
        self.sender.handle('8710400335481')

        method, path, token, body = self.api.requests[-1]
        self.assertEqual((method, path, token), ('POST', '/api/v1/scans', 'secret-for-tests'))
        self.assertEqual(body['code'], '8710400335481')
        self.assertNotIn('scannedAt', body)
        self.assertEqual(self.feedback.signals, ['incremented'])

    def test_a_barcode_and_a_recipe_code_are_posted(self):
        self.reachable()
        self.sender.receive('8710400335481', True)
        self.sender.receive('R1;Pasta pesto;45*2:volkoren', True)
        self.assertEqual([body['code'] for body in self.posted()], ['8710400335481', 'R1;Pasta pesto;45*2:volkoren'])

    def test_text_that_is_no_code_is_not_posted_and_gives_the_error_signal(self):
        self.reachable()
        self.sender.receive('https://example.com/1234567', True)
        self.sender.receive('12345', True)
        self.assertEqual(self.posted(), [])
        self.assertEqual(self.feedback.signals, ['error', 'error'])

    def test_an_unreadable_scan_is_not_posted_even_when_its_text_looks_like_a_barcode(self):
        self.reachable()
        self.sender.receive('1345790826', False)
        self.assertEqual(self.posted(), [])
        self.assertEqual(self.feedback.signals, ['error'])

    def test_a_refused_scan_gives_the_error_signal_and_is_not_kept(self):
        self.api.answers['/api/v1/scans'] = (400, {'message': 'code must match'})
        self.sender.handle('12')
        self.assertEqual(self.feedback.signals, ['error'])
        self.assertEqual(len(self.sender.held), 0)

    def test_a_scan_is_held_when_the_app_is_unreachable_and_delivered_with_its_time(self):
        self.unreachable()
        before = time.time()
        self.sender.handle('8710400335481')
        self.assertEqual(self.feedback.signals, ['held'])
        self.assertEqual(len(self.sender.held), 1)

        self.reachable()
        self.sender.deliver_once()
        self.assertEqual(len(self.sender.held), 0)
        self.assertEqual(self.feedback.signals, ['held'])
        sent = self.posted()[-1]
        self.assertEqual(sent['code'], '8710400335481')
        scanned = agent.datetime.fromisoformat(sent['scannedAt'].replace('Z', '+00:00')).timestamp()
        self.assertAlmostEqual(scanned, before, delta=2)

    def test_a_server_error_holds_the_scan_too(self):
        self.api.answers['/api/v1/scans'] = (502, {'message': 'bad gateway'})
        self.sender.handle('8710400335481')
        self.assertEqual(self.feedback.signals, ['held'])

    def test_held_scans_are_delivered_in_the_order_they_were_made(self):
        self.unreachable()
        self.sender.handle('11111111')
        self.reachable()
        self.sender.handle('22222222')
        self.assertEqual(self.posted(), [])
        self.assertEqual(self.feedback.signals, ['held', 'held'])

        self.sender.deliver_once()
        self.assertEqual([scan['code'] for scan in self.posted()], ['11111111', '22222222'])

    def test_delivery_stops_at_the_first_scan_that_still_fails(self):
        self.unreachable()
        self.sender.handle('11111111')
        self.sender.handle('22222222')
        self.sender.deliver_once()
        self.assertEqual(len(self.sender.held), 2)

    def test_a_held_scan_that_waited_too_long_is_dropped(self):
        self.unreachable()
        self.sender.handle('11111111')
        code, scanned_at = self.sender.held[0]
        self.sender.held[0] = (code, scanned_at - agent.HELD_SCAN_MAX_SECONDS - 5)
        self.reachable()
        self.sender.deliver_once()
        self.assertEqual(len(self.sender.held), 0)
        self.assertEqual(self.posted(), [])

    def test_more_scans_than_the_limit_are_refused_with_the_error_signal(self):
        self.unreachable()
        self.addCleanup(setattr, agent, 'HELD_SCANS_LIMIT', agent.HELD_SCANS_LIMIT)
        agent.HELD_SCANS_LIMIT = 2
        for code in ('11111111', '22222222', '33333333'):
            self.sender.handle(code)
        self.assertEqual(self.feedback.signals, ['held', 'held', 'error'])
        self.assertEqual(len(self.sender.held), 2)


class ScannerStatus(unittest.TestCase):
    def setUp(self):
        self.api = FakeApi()
        self.addCleanup(self.api.close)
        self.addCleanup(setattr, agent, 'API_BASE', agent.API_BASE)
        agent.API_BASE = self.api.base
        self.api.answers['/api/v1/agent/status'] = (204, {})

    def test_the_scanner_state_is_reported_with_the_agent_token(self):
        reporter = agent.StatusReporter()
        reporter.report('connected', 'HID 0581:011c')
        reporter.report('waiting')

        self.assertEqual([request[3] for request in self.api.requests],
                         [{'scanner': 'connected', 'device': 'HID 0581:011c'}, {'scanner': 'waiting'}])
        self.assertEqual(self.api.requests[0][2], 'secret-for-tests')

    def test_an_unreachable_api_does_not_stop_the_agent(self):
        self.addCleanup(setattr, agent, 'post_json', agent.post_json)
        agent.post_json = refuse
        agent.StatusReporter().report('connected', 'HID 0581:011c')


if __name__ == '__main__':
    unittest.main()
