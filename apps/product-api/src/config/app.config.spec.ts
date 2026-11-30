import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { AppConfig } from './app.config';

const NAMES = ['GOOGLE_CLIENT_ID', 'LOGIN', 'PUBLIC_URL', 'ENVIRONMENT'];

const configWith = (settings: Record<string, string>): AppConfig => {
    for (const name of NAMES) {
        delete process.env[name];
    }
    Object.assign(process.env, settings);

    return new AppConfig();
};

describe('login settings', () => {
    afterEach(() => {
        for (const name of NAMES) {
            delete process.env[name];
        }
    });

    it('turns login on with a Google client id, whatever LOGIN says', () => {
        const config = configWith({ GOOGLE_CLIENT_ID: 'client', LOGIN: 'off', PUBLIC_URL: 'https://shop.example.com' });

        assert.deepEqual([config.loginEnabled, config.loginOff], [true, false]);
    });

    it('switches login off only when asked, and not for a site on https outside development', () => {
        assert.equal(configWith({}).loginOff, false);
        assert.equal(configWith({ LOGIN: 'off' }).loginOff, true);
        assert.equal(configWith({ LOGIN: 'off', PUBLIC_URL: 'http://pi.local:3020' }).loginOff, true);
        assert.equal(configWith({ LOGIN: 'off', PUBLIC_URL: 'https://shop.example.com' }).loginOff, false);
        assert.equal(
            configWith({ LOGIN: 'off', PUBLIC_URL: 'https://shop.example.com', ENVIRONMENT: 'development' }).loginOff,
            true
        );
        assert.equal(configWith({ LOGIN: 'yes' }).loginOff, false);
    });
});
