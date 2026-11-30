import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isPushService } from './push-endpoint';

describe('the address of a push subscription', () => {
    it('takes the push services of Chrome, Safari, Firefox and Edge', () => {
        for (const endpoint of [
            'https://fcm.googleapis.com/fcm/send/abc:def',
            'https://web.push.apple.com/QK7f',
            'https://updates.push.services.mozilla.com/wpush/v2/gAAA',
            'https://wns2-par02p.notify.windows.com/w/?token=BQYAAA'
        ]) {
            assert.equal(isPushService(endpoint), true, endpoint);
        }
    });

    it('refuses any other host, an address in the home network, another port or plain http', () => {
        for (const endpoint of [
            'https://push.example.com/device',
            'https://192.168.0.10:8443/push',
            'https://127.0.0.1/push',
            'https://fcm.googleapis.com:8443/fcm/send/abc',
            'http://fcm.googleapis.com/fcm/send/abc',
            'https://user:secret@fcm.googleapis.com/fcm/send/abc',
            'https://fcm.googleapis.com.example.com/fcm/send/abc',
            'https://evilpush.apple.com.example.com/x',
            'https://notapush.apple.com.evil/x',
            'not an address'
        ]) {
            assert.equal(isPushService(endpoint), false, endpoint);
        }
    });
});
