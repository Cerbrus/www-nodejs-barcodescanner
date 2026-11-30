import 'reflect-metadata';

import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { Module, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';

import { ApiModule } from '../api/api.module';
import { configureApi } from '../api/configure-api';
import { AGENT_ROUTE } from '../api/guards/agent.decorator';
import { OWNER_ROUTE } from '../api/guards/owner.decorator';
import { PUBLIC_ROUTE } from '../api/guards/public.decorator';
import { AppConfigModule } from '../config/config.module';
import { SESSION_COOKIE } from '../core/rules/session';
import { SessionService } from '../core/services/session.service';
import { ROUTE_TABLE, RouteAccess } from './route-table';
import { testFolder } from './test-env';

const SITE = 'https://shopping.example.com';
const OWNER = 'owner@example.com';
const GUEST = 'guest@example.com';
const AGENT_TOKEN = 'agent-token-for-tests';
const REFUSED = [401, 403];
const PARAMETERS: Record<string, string> = { ':code': '00000000', ':id': '999999', ':event': 'added' };

process.env['GOOGLE_CLIENT_ID'] = 'test-client';
process.env['GOOGLE_CLIENT_SECRET'] = 'test-secret';
process.env['PUBLIC_URL'] = SITE;
process.env['ALLOWED_EMAILS'] = `${OWNER}, ${GUEST}`;
process.env['AGENT_TOKEN'] = AGENT_TOKEN;

type Role = 'nobody' | 'agent' | 'guest' | 'owner';
type Controller = new (...args: Array<never>) => object;

@Module({ imports: [AppConfigModule, ApiModule] })
class TestModule {}

function routesOf(controller: Controller): Array<RouteAccess> {
    const base = Reflect.getMetadata(PATH_METADATA, controller) as string;
    const marked = (key: string, handler: object): boolean =>
        Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, controller) ?? false;

    return Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
        const handler = (controller.prototype as Record<string, object>)[name];
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
        if (method === undefined) {
            return [];
        }
        const path = [base, Reflect.getMetadata(PATH_METADATA, handler) as string].filter((part) => part !== '/');
        const access = marked(PUBLIC_ROUTE, handler) ? 'public' : marked(OWNER_ROUTE, handler) ? 'owner' : 'user';

        return [{ route: `${RequestMethod[method]} ${path.join('/')}`, access, agent: marked(AGENT_ROUTE, handler) }];
    });
}

function expectedRefusal(role: Role, { access, agent }: RouteAccess): number | undefined {
    if (access === 'public' || role === 'owner') {
        return undefined;
    }
    if (role === 'nobody') {
        return 401;
    }
    if (role === 'agent') {
        return agent ? undefined : 403;
    }

    return access === 'owner' ? 403 : undefined;
}

describe('who may call which route', () => {
    let app: NestExpressApplication;
    let base: string;
    let sessions: Record<Role, Record<string, string>>;

    const statusOf = async (route: string, headers: Record<string, string>): Promise<number> => {
        const [method, path] = route.split(' ');
        const address = path.replace(/:[a-z]+/gi, (name) => PARAMETERS[name] ?? name);
        const stop = new AbortController();
        const answer = await fetch(`${base}/${address}`, { method, headers, redirect: 'manual', signal: stop.signal });
        stop.abort();

        return answer.status;
    };

    before(async () => {
        app = await NestFactory.create<NestExpressApplication>(TestModule, { logger: false });
        configureApi(app);
        await app.listen(0, '127.0.0.1');
        base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/v1`;
        const cookie = (email: string): Record<string, string> => ({
            cookie: `${SESSION_COOKIE}=${app.get(SessionService).issue(email)}`
        });
        sessions = { nobody: {}, agent: { 'x-agent-token': AGENT_TOKEN }, guest: cookie(GUEST), owner: cookie(OWNER) };
    });

    after(async () => {
        await app.close();
        rmSync(testFolder, { recursive: true, force: true });
    });

    it('knows every route and who may call it, so a new route first needs that choice', () => {
        const controllers = Reflect.getMetadata('controllers', ApiModule) as Array<Controller>;
        const byRoute = (a: RouteAccess, b: RouteAccess): number => a.route.localeCompare(b.route);

        assert.deepEqual(controllers.flatMap(routesOf).sort(byRoute), [...ROUTE_TABLE].sort(byRoute));
    });

    it('lets each caller through to a route or refuses it, as the table says', async () => {
        const lastOfAll = (row: RouteAccess): number => (row.route === 'POST auth/logout' ? 1 : 0);
        const rows = [...ROUTE_TABLE].sort((a, b) => lastOfAll(a) - lastOfAll(b));

        for (const row of rows) {
            for (const role of ['nobody', 'agent', 'guest', 'owner'] as Array<Role>) {
                const status = await statusOf(row.route, sessions[role]);
                const refusal = expectedRefusal(role, row);
                const label = `${row.route} as ${role}: ${status}`;

                if (refusal) {
                    assert.equal(status, refusal, label);
                } else {
                    assert.ok(!REFUSED.includes(status), label);
                }
            }
        }
    });
});
