import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    LOGIN_LIFETIME_SECONDS,
    SESSION_LIFETIME_SECONDS,
    genuineEmail,
    isAllowedEmail,
    isEnded,
    newSession,
    parseCookies,
    readIdToken,
    renewal,
    safeEqual,
    signSession,
    verifySession
} from './session';

const secret = 'test-secret';
const now = new Date('2026-11-13T10:00:00Z');
const secondsLater = (seconds: number): Date => new Date(now.getTime() + seconds * 1000);

describe('session cookie', () => {
    it('accepts a session it signed itself', () => {
        const token = signSession(newSession('me@example.com', now), secret);

        assert.equal(verifySession(token, secret, secondsLater(60))?.email, 'me@example.com');
    });

    it('refuses a session signed with another secret', () => {
        const token = signSession(newSession('me@example.com', now), 'other-secret');

        assert.equal(verifySession(token, secret, now), undefined);
    });

    it('refuses a session whose content was changed', () => {
        const [, signed] = signSession(newSession('me@example.com', now), secret).split('.');
        const forged = Buffer.from(JSON.stringify(newSession('intruder@example.com', now))).toString('base64url');

        assert.equal(verifySession(`${forged}.${signed}`, secret, now), undefined);
    });

    it('refuses an expired session', () => {
        const token = signSession(newSession('me@example.com', now), secret);

        assert.equal(verifySession(token, secret, secondsLater(SESSION_LIFETIME_SECONDS + 1)), undefined);
    });

    it('refuses a missing or malformed token', () => {
        assert.equal(verifySession(undefined, secret, now), undefined);
        assert.equal(verifySession('nonsense', secret, now), undefined);
        assert.equal(verifySession('a.b.c', secret, now), undefined);
    });
});

describe('renewing and ending a session', () => {
    it('renews a session older than a day, from the time of the first login', () => {
        const session = newSession('me@example.com', now);

        assert.equal(renewal(session, secondsLater(60 * 60)), undefined);
        assert.deepEqual(renewal(session, secondsLater(25 * 60 * 60)), {
            email: 'me@example.com',
            issuedAt: session.issuedAt + 25 * 60 * 60,
            expiresAt: session.issuedAt + 25 * 60 * 60 + SESSION_LIFETIME_SECONDS,
            loginAt: session.issuedAt
        });
    });

    it('never lets a session last longer than a year after the login, however often it is renewed', () => {
        const login = newSession('me@example.com', now);
        const late = renewal(login, secondsLater(LOGIN_LIFETIME_SECONDS - 10 * 24 * 60 * 60));

        assert.equal(late?.expiresAt, login.issuedAt + LOGIN_LIFETIME_SECONDS);
        const { loginAt, ...old } = login;
        assert.equal(renewal(old, secondsLater(2 * 24 * 60 * 60))?.loginAt, loginAt);
    });

    it('ends every session issued up to the logout', () => {
        const session = newSession('me@example.com', now);

        assert.equal(isEnded(session, undefined), false);
        assert.equal(isEnded(session, session.issuedAt - 1), false);
        assert.equal(isEnded(session, session.issuedAt), true);
        assert.equal(isEnded(session, session.issuedAt + 60), true);
    });
});

describe('helpers', () => {
    it('reads cookies from a header', () => {
        assert.deepEqual(parseCookies('session=abc.def; theme=dark; odd'), { session: 'abc.def', theme: 'dark' });
        assert.deepEqual(parseCookies(undefined), {});
    });

    it('matches allowed addresses without regard to case', () => {
        assert.equal(isAllowedEmail('Me@Example.com', ['me@example.com']), true);
        assert.equal(isAllowedEmail('other@example.com', ['me@example.com']), false);
        assert.equal(isAllowedEmail('me@example.com', []), false);
    });

    it('compares secrets of different length without failing', () => {
        assert.equal(safeEqual('abc', 'abc'), true);
        assert.equal(safeEqual('abc', 'abcd'), false);
    });
});

describe('Google identity', () => {
    const genuine = {
        aud: 'client-1',
        iss: 'https://accounts.google.com',
        email: ' Me@Example.com ',
        email_verified: true
    };

    it('takes the address of a verified account that Google issued for this client', () => {
        assert.equal(genuineEmail(genuine, 'client-1'), 'me@example.com');
        assert.equal(genuineEmail({ ...genuine, iss: 'accounts.google.com' }, 'client-1'), 'me@example.com');
    });

    it('refuses another client, another issuer, an unverified address or no address', () => {
        assert.equal(genuineEmail({ ...genuine, aud: 'client-2' }, 'client-1'), undefined);
        assert.equal(genuineEmail(genuine, ''), undefined);
        assert.equal(genuineEmail({ ...genuine, aud: '' }, ''), undefined);
        assert.equal(genuineEmail({ ...genuine, iss: 'https://evil.example.com' }, 'client-1'), undefined);
        assert.equal(genuineEmail({ ...genuine, iss: undefined }, 'client-1'), undefined);
        assert.equal(genuineEmail({ ...genuine, email_verified: false }, 'client-1'), undefined);
        assert.equal(genuineEmail({ ...genuine, email_verified: undefined }, 'client-1'), undefined);
        assert.equal(genuineEmail({ ...genuine, email: undefined }, 'client-1'), undefined);
        assert.equal(genuineEmail({ ...genuine, email: ' ' }, 'client-1'), undefined);
        assert.equal(genuineEmail(undefined, 'client-1'), undefined);
    });

    it('reads the identity from the middle part of an ID token', () => {
        const payload = Buffer.from(JSON.stringify(genuine)).toString('base64url');

        assert.deepEqual(readIdToken(`header.${payload}.signature`), genuine);
        assert.equal(readIdToken('header.not-json.signature'), undefined);
        assert.equal(readIdToken(`header.${Buffer.from('7').toString('base64url')}.signature`), undefined);
        assert.equal(readIdToken(undefined), undefined);
    });
});
