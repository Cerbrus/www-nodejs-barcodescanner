import 'reflect-metadata';

import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import { PushSubscription, WebPushError } from 'web-push';

import { ApiModule } from '../api/api.module';
import { configureApi } from '../api/configure-api';
import { AppConfigModule } from '../config/config.module';
import { SESSION_COOKIE } from '../core/rules/session';
import { SessionService } from '../core/services/session.service';
import { WebPushService } from '../core/services/web-push.service';
import { testFolder } from './test-env';

const SITE = 'https://shopping.example.com';
const OWNER = 'owner@example.com';
const GUEST = 'guest@example.com';
const AGENT_TOKEN = 'agent-token-for-tests';
const OWNER_DEVICE = 'https://fcm.googleapis.com/fcm/send/owner-device';
const GUEST_DEVICE = 'https://web.push.apple.com/guest-device';

process.env['GOOGLE_CLIENT_ID'] = 'test-client';
process.env['GOOGLE_CLIENT_SECRET'] = 'test-secret';
process.env['PUBLIC_URL'] = SITE;
process.env['ALLOWED_EMAILS'] = `${OWNER}, ${GUEST}`;
process.env['AGENT_TOKEN'] = AGENT_TOKEN;

interface Sent {
    endpoint: string;
    payload: Record<string, unknown>;
}

@Module({ imports: [AppConfigModule, ApiModule] })
class TestModule {}

describe('push notifications sent by the server', () => {
    let app: NestExpressApplication;
    let base: string;
    let asOwner: Record<string, string>;
    let asGuest: Record<string, string>;
    let sent: Array<Sent> = [];
    let failure: (endpoint: string) => Error | undefined = () => undefined;
    const asAgent = { 'x-agent-token': AGENT_TOKEN };

    const call = async (
        method: string,
        path: string,
        headers: Record<string, string>,
        body?: unknown
    ): Promise<number> =>
        (
            await fetch(`${base}${path}`, {
                method,
                headers: { ...headers, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
                body: body === undefined ? undefined : JSON.stringify(body)
            })
        ).status;
    const subscribed = async (): Promise<Array<string>> =>
        (await app.get(DataSource).query('SELECT endpoint FROM push_subscription ORDER BY endpoint')).map(
            ({ endpoint }: { endpoint: string }) => endpoint
        );
    const sentTo = async (count: number): Promise<Array<Sent>> => {
        for (let tries = 0; sent.length < count && tries < 50; tries++) {
            await wait(20);
        }

        return [...sent].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
    };

    before(async () => {
        app = await NestFactory.create<NestExpressApplication>(TestModule, { logger: false });
        configureApi(app);
        await app.listen(0, '127.0.0.1');
        base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/v1`;
        asOwner = { cookie: `${SESSION_COOKIE}=${app.get(SessionService).issue(OWNER)}` };
        asGuest = { cookie: `${SESSION_COOKIE}=${app.get(SessionService).issue(GUEST)}` };
        app.get(WebPushService).send = async ({ endpoint }: PushSubscription, payload: string): Promise<void> => {
            const error = failure(endpoint);
            if (error) {
                throw error;
            }
            sent.push({ endpoint, payload: JSON.parse(payload) as Record<string, unknown> });
        };

        const device = { p256dh: 'key', auth: 'auth' };
        assert.equal(
            await call('POST', '/push/subscriptions', asOwner, { ...device, endpoint: OWNER_DEVICE, language: 'nl' }),
            204
        );
        assert.equal(
            await call('POST', '/push/subscriptions', asGuest, {
                ...device,
                endpoint: GUEST_DEVICE,
                language: 'en',
                origin: SITE
            }),
            204
        );
    });

    after(async () => {
        await app.close();
        rmSync(testFolder, { recursive: true, force: true });
    });

    it('tells every device of an unknown handheld scan, in its own language, with the inbox count as badge', async () => {
        sent = [];
        assert.equal(await call('POST', '/scans', asAgent, { code: '87654321' }), 201);

        const [owner, guest] = await sentTo(2);
        assert.deepEqual(owner, {
            endpoint: OWNER_DEVICE,
            payload: {
                title: 'Onbekend product gescand',
                body: 'Barcode 87654321 heeft nog geen naam.',
                url: '/#/inbox',
                tag: 'barcode-87654321',
                badge: 1
            }
        });
        assert.deepEqual(guest, {
            endpoint: GUEST_DEVICE,
            payload: {
                web_push: 8030,
                notification: {
                    title: 'Unknown product scanned',
                    body: 'Barcode 87654321 has no name yet.',
                    navigate: `${SITE}/#/inbox`,
                    tag: 'barcode-87654321',
                    lang: 'en',
                    silent: false,
                    app_badge: '1'
                }
            }
        });
    });

    it('tells only the owner of a remark by someone else', async () => {
        sent = [];
        assert.equal(await call('POST', '/remarks', asGuest, { kind: 'wish', text: 'Een donker thema' }), 201);

        const pushed = await sentTo(1);
        await wait(100);
        assert.deepEqual(
            pushed.map(({ endpoint, payload }) => [endpoint, payload['title'], payload['body']]),
            [[OWNER_DEVICE, 'Nieuwe wens', 'Een donker thema']]
        );
    });

    it('keeps answering a scan when sending the notification fails', async () => {
        sent = [];
        failure = (): Error => new Error('network down');

        assert.equal(await call('POST', '/scans', asAgent, { code: '87654322' }), 201);
        await wait(200);
        failure = (): undefined => undefined;
        assert.deepEqual(await subscribed(), [OWNER_DEVICE, GUEST_DEVICE].sort());
    });

    it('forgets a device whose subscription has expired, and keeps one that failed for another reason', async () => {
        const warnings: Array<string> = [];
        Logger.overrideLogger({
            log: () => undefined,
            error: () => undefined,
            warn: (message: string) => warnings.push(message)
        });
        failure = (endpoint): Error =>
            new WebPushError('refused', endpoint === GUEST_DEVICE ? 410 : 500, {}, 'secret body', endpoint);

        const answer = await fetch(`${base}/push/test`, { method: 'POST', headers: asOwner });
        failure = (): undefined => undefined;
        Logger.overrideLogger(false);

        assert.deepEqual(await answer.json(), { sent: 0, failed: 2 });
        assert.deepEqual(await subscribed(), [OWNER_DEVICE]);
        assert.deepEqual(warnings, ['push to fcm.googleapis.com failed: answer 500']);
    });

    it('takes a subscription only at a known push service', async () => {
        const device = { p256dh: 'key', auth: 'auth' };
        for (const endpoint of ['https://192.168.0.10:8443/push', 'https://push.example.com/device']) {
            assert.equal(await call('POST', '/push/subscriptions', asGuest, { ...device, endpoint }), 400, endpoint);
        }
        assert.deepEqual(await subscribed(), [OWNER_DEVICE]);
    });

    it('forgets a device that unsubscribes', async () => {
        assert.equal(await call('DELETE', '/push/subscriptions', asOwner, { endpoint: OWNER_DEVICE }), 204);

        assert.deepEqual(await subscribed(), []);
    });
});
