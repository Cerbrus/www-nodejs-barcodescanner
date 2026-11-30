import 'reflect-metadata';

import './test-env';

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { Server, createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import { Controller, Get, Module, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';

import { ApiModule } from '../api/api.module';
import { configureApi } from '../api/configure-api';
import { Agent } from '../api/guards/agent.decorator';
import { CalledBy } from '../api/guards/caller.decorator';
import { Public } from '../api/guards/public.decorator';
import { Caller } from '../api/http';
import { AppConfigModule } from '../config/config.module';
import { SESSION_COOKIE, SESSION_RENEW_AFTER_SECONDS, newSession, signSession } from '../core/rules/session';
import { SessionService } from '../core/services/session.service';

const folder = mkdtempSync(join(tmpdir(), 'barcodescanner-auth-'));
const SITE = 'https://shopping.example.com';
const OWNER = 'owner@example.com';
const AGENT_TOKEN = 'agent-token-for-tests';
const GENUINE = { aud: 'test-client', iss: 'https://accounts.google.com', email: OWNER, email_verified: true };

type TokenAnswer = { status: number; identity?: object } | 'hang up';

process.env['GOOGLE_CLIENT_ID'] = 'test-client';
process.env['GOOGLE_CLIENT_SECRET'] = 'test-secret';
process.env['PUBLIC_URL'] = SITE;
process.env['ALLOWED_EMAILS'] = `Someone@Example.com, ${OWNER}`;
process.env['AGENT_TOKEN'] = AGENT_TOKEN;
process.env['SESSION_SECRET_PATH'] = join(folder, 'session-secret');

@Controller({ path: 'things', version: '1' })
class ThingController {
    @Get()
    public read(): { ok: boolean } {
        return { ok: true };
    }

    @Post()
    public write(): { ok: boolean } {
        return { ok: true };
    }

    @Agent()
    @Post('for-agent')
    public writeAsAgent(@CalledBy() caller: Caller): { caller: Caller } {
        return { caller };
    }

    @Public()
    @Get('open')
    public open(): { ok: boolean } {
        return { ok: true };
    }
}

@Module({ imports: [AppConfigModule, ApiModule], controllers: [ThingController] })
class TestModule {}

describe('login guard over HTTP', () => {
    let app: NestExpressApplication;
    let base: string;
    let secret: string;

    const cookieFor = (email: string): string =>
        `${SESSION_COOKIE}=${signSession(newSession(email, new Date()), secret)}`;
    const status = async (path: string, init?: RequestInit): Promise<number> =>
        (await fetch(`${base}${path}`, { redirect: 'manual', ...init })).status;

    let google: Server;
    let tokenAnswer: TokenAnswer = { status: 200, identity: GENUINE };
    let codesSent: Array<string> = [];

    const idToken = (identity: object): string =>
        `head.${Buffer.from(JSON.stringify(identity)).toString('base64url')}.sig`;
    const login = async (answer: TokenAnswer): Promise<Response> => {
        tokenAnswer = answer;
        const start = await fetch(`${base}/auth/google`, { redirect: 'manual' });
        const state = new URL(start.headers.get('location') ?? '').searchParams.get('state') ?? '';

        return fetch(`${base}/auth/google/callback?code=the-code&state=${state}`, {
            redirect: 'manual',
            headers: { cookie: `oauth_state=${state}` }
        });
    };

    before(async () => {
        google = createServer((request, response) => {
            let body = '';
            request.on('data', (part: Buffer) => (body += part.toString()));
            request.on('end', () => {
                codesSent.push(new URLSearchParams(body).get('code') ?? '');
                if (tokenAnswer === 'hang up') {
                    request.socket.destroy();
                    return;
                }
                const { status, identity } = tokenAnswer;
                response.writeHead(status, { 'content-type': 'application/json' });
                response.end(JSON.stringify(identity ? { id_token: idToken(identity) } : { error: 'invalid_grant' }));
            });
        });
        await new Promise<void>((resolve) => google.listen(0, '127.0.0.1', resolve));
        process.env['GOOGLE_TOKEN_URL'] = `http://127.0.0.1:${(google.address() as AddressInfo).port}/token`;

        app = await NestFactory.create<NestExpressApplication>(TestModule, { logger: false });
        configureApi(app);
        await app.listen(0, '127.0.0.1');
        base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/v1`;
        secret = app.get(SessionService).secret;
    });

    after(async () => {
        await app.close();
        google.close();
        rmSync(folder, { recursive: true, force: true });
    });

    it('refuses a request without a session', async () => {
        assert.equal(await status('/things'), 401);
        assert.equal(await status('/things', { method: 'POST' }), 401);
    });

    it('lets public routes through', async () => {
        assert.equal(await status('/things/open'), 200);
    });

    it('accepts the session of an allowed account', async () => {
        assert.equal(await status('/things', { headers: { cookie: cookieFor(OWNER) } }), 200);
    });

    it('refuses a valid session of an account that is no longer allowed', async () => {
        assert.equal(await status('/things', { headers: { cookie: cookieFor('stranger@example.com') } }), 401);
    });

    it('refuses a session signed with another secret', async () => {
        const forged = `${SESSION_COOKIE}=${signSession(newSession(OWNER, new Date()), 'another-secret')}`;

        assert.equal(await status('/things', { headers: { cookie: forged } }), 401);
    });

    it('lets the hardware agent call the routes marked for it, and only those', async () => {
        const asAgent = { 'x-agent-token': AGENT_TOKEN };
        const marked = await fetch(`${base}/things/for-agent`, { method: 'POST', headers: asAgent });

        assert.equal(marked.status, 201);
        assert.deepEqual(await marked.json(), { caller: 'agent' });
        assert.equal(await status('/things', { method: 'POST', headers: asAgent }), 403);
        assert.equal(await status('/things', { headers: asAgent }), 403);
        assert.equal(await status('/things/for-agent', { method: 'POST', headers: { 'x-agent-token': 'wrong' } }), 401);
    });

    it('tells a logged-in browser apart from the agent', async () => {
        const answer = await fetch(`${base}/things/for-agent`, {
            method: 'POST',
            headers: { cookie: cookieFor(OWNER) }
        });

        assert.deepEqual(await answer.json(), { caller: 'user' });
    });

    it('refuses a change that comes from another site', async () => {
        const headers = { cookie: cookieFor(OWNER) };

        assert.equal(
            await status('/things', { method: 'POST', headers: { ...headers, origin: 'https://evil.example.com' } }),
            403
        );
        assert.equal(await status('/things', { method: 'POST', headers: { ...headers, origin: SITE } }), 201);
    });

    it('reports the login state', async () => {
        const anonymous = (await (await fetch(`${base}/auth/me`)).json()) as {
            enabled: boolean;
            authenticated: boolean;
        };
        const owner = (await (await fetch(`${base}/auth/me`, { headers: { cookie: cookieFor(OWNER) } })).json()) as {
            email?: string;
        };

        assert.deepEqual(anonymous, { enabled: true, authenticated: false, owner: false });
        assert.equal(owner.email, OWNER);
    });

    it('sends the browser to Google with a state cookie, and refuses a callback without it', async () => {
        const start = await fetch(`${base}/auth/google`, { redirect: 'manual' });
        const target = new URL(start.headers.get('location') ?? '');

        assert.equal(start.status, 302);
        assert.equal(target.host, 'accounts.google.com');
        assert.equal(target.searchParams.get('redirect_uri'), `${SITE}/api/v1/auth/google/callback`);
        assert.match(start.headers.get('set-cookie') ?? '', /oauth_state=.+HttpOnly.+Secure/i);

        const callback = await fetch(`${base}/auth/google/callback?code=abc&state=guess`, { redirect: 'manual' });
        assert.equal(callback.status, 302);
        assert.equal(callback.headers.get('location'), '/#/login?error=failed');
        assert.doesNotMatch(callback.headers.get('set-cookie') ?? '', /session=/);
    });

    it('logs in a verified Google account on the allowlist, with a session cookie', async () => {
        codesSent = [];
        const answer = await login({ status: 200, identity: GENUINE });
        const cookie = answer.headers.get('set-cookie') ?? '';

        assert.deepEqual(codesSent, ['the-code']);
        assert.equal(answer.status, 302);
        assert.equal(answer.headers.get('location'), '/');
        assert.match(cookie, /session=[^;]+;.*HttpOnly/i);
        const session = /session=([^;]+)/.exec(cookie)?.[1] ?? '';
        assert.equal(await status('/things', { headers: { cookie: `${SESSION_COOKIE}=${session}` } }), 200);
    });

    it('refuses an identity Google did not issue for this app, or with an unverified address', async () => {
        for (const identity of [
            { ...GENUINE, aud: 'another-client' },
            { ...GENUINE, iss: 'https://evil.example.com' },
            { ...GENUINE, email_verified: false }
        ]) {
            const answer = await login({ status: 200, identity });

            assert.equal(answer.headers.get('location'), '/#/login?error=failed', JSON.stringify(identity));
            assert.doesNotMatch(answer.headers.get('set-cookie') ?? '', /session=/);
        }
    });

    it('sends a stranger back with not_allowed and no session', async () => {
        const answer = await login({ status: 200, identity: { ...GENUINE, email: 'stranger@example.com' } });

        assert.equal(answer.headers.get('location'), '/#/login?error=not_allowed');
        assert.doesNotMatch(answer.headers.get('set-cookie') ?? '', /session=/);
    });

    it('fails the login when Google refuses the code or cannot be reached', async () => {
        for (const answer of [{ status: 400 }, 'hang up'] as Array<TokenAnswer>) {
            const callback = await login(answer);

            assert.equal(callback.headers.get('location'), '/#/login?error=failed');
            assert.doesNotMatch(callback.headers.get('set-cookie') ?? '', /session=/);
        }
    });

    it('renews a session older than a day when the app asks who is logged in', async () => {
        const dayAndAHourAgo = new Date(Date.now() - (SESSION_RENEW_AFTER_SECONDS + 3600) * 1000);
        const old = `${SESSION_COOKIE}=${signSession(newSession(OWNER, dayAndAHourAgo), secret)}`;

        assert.match(
            (await fetch(`${base}/auth/me`, { headers: { cookie: old } })).headers.get('set-cookie') ?? '',
            /session=/
        );
        assert.equal(
            (await fetch(`${base}/auth/me`, { headers: { cookie: cookieFor(OWNER) } })).headers.get('set-cookie'),
            null
        );
    });

    it('clears the session cookie on logout, and refuses that session afterwards', async () => {
        const session = { cookie: cookieFor('someone@example.com') };
        const owner = { cookie: cookieFor(OWNER) };
        assert.equal(await status('/things', { headers: session }), 200);

        const answer = await fetch(`${base}/auth/logout`, { method: 'POST', headers: session });

        assert.equal(answer.status, 204);
        assert.match(answer.headers.get('set-cookie') ?? '', /session=;.*Expires=Thu, 01 Jan 1970/i);
        assert.equal(await status('/things', { headers: session }), 401);
        assert.equal(await status('/things', { headers: owner }), 200);
        const later = `${SESSION_COOKIE}=${signSession(newSession('someone@example.com', new Date(Date.now() + 2000)), secret)}`;
        assert.equal(await status('/things', { headers: { cookie: later } }), 200);
    });
});
