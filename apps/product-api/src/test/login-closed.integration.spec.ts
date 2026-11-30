import 'reflect-metadata';

import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';

import { ApiModule } from '../api/api.module';
import { configureApi } from '../api/configure-api';
import { AppConfigModule } from '../config/config.module';
import { testFolder } from './test-env';

process.env['PUBLIC_URL'] = 'https://shopping.example.com';
process.env['AGENT_TOKEN'] = 'agent-token-for-tests';

@Module({ imports: [AppConfigModule, ApiModule] })
class TestModule {}

describe('a public site without the Google login settings', () => {
    let app: NestExpressApplication;
    let base: string;

    before(async () => {
        app = await NestFactory.create<NestExpressApplication>(TestModule, { logger: false });
        configureApi(app);
        await app.listen(0, '127.0.0.1');
        base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/v1`;
    });

    after(async () => {
        await app.close();
        rmSync(testFolder, { recursive: true, force: true });
    });

    it('lets no request through, not even with LOGIN=off', async () => {
        for (const [path, headers] of [
            ['/catalog', {}],
            ['/logs', {}],
            ['/auth/me', {}],
            ['/health', {}],
            ['/scans', { 'x-agent-token': 'anything' }]
        ] as Array<[string, Record<string, string>]>) {
            assert.equal((await fetch(`${base}${path}`, { headers })).status, 503, path);
        }
    });
});
