import 'reflect-metadata';

import assert from 'node:assert/strict';
import { IncomingHttpHeaders, Server, createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';

import { BadGatewayException, Logger, ServiceUnavailableException } from '@nestjs/common';

import { AppConfig } from '../../config/app.config';
import { GeminiService } from './gemini.service';

interface Received {
    path?: string;
    headers: IncomingHttpHeaders;
    body: Record<string, unknown>;
}

interface Reply {
    status: number;
    body: string;
}

const QUESTION = { input: 'Name this', schema: { type: 'object' }, readLinks: false };

const steps = (...list: Array<object>): Reply => ({ status: 200, body: JSON.stringify({ steps: list }) });
const output = (text: string): object => ({ type: 'model_output', content: [{ type: 'text', text }] });

const gemini = (address: string, key = 'test-key'): GeminiService =>
    new GeminiService({ geminiApiKey: key, geminiModel: 'test-model', geminiApiUrl: address } as AppConfig);

describe('the Gemini service', () => {
    let server: Server;
    let address: string;
    let received: Array<Received>;
    let reply: Reply;

    before(async () => {
        Logger.overrideLogger(false);
        server = createServer((request, response) => {
            const chunks: Array<Buffer> = [];
            request.on('data', (chunk: Buffer) => chunks.push(chunk));
            request.on('end', () => {
                received.push({
                    path: request.url,
                    headers: request.headers,
                    body: JSON.parse(Buffer.concat(chunks).toString() || '{}') as Record<string, unknown>
                });
                response.writeHead(reply.status, { 'Content-Type': 'application/json' }).end(reply.body);
            });
        });
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
        address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    beforeEach(() => {
        received = [];
        reply = steps(output('{"name": "Melk"}'));
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
        Logger.overrideLogger(['log', 'error', 'warn']);
    });

    it('sends the key, the revision, the model, the input and the schema, and reads the JSON it gets back', async () => {
        reply = steps(output('{"name": '), output('"Melk"}'));

        assert.deepEqual(await gemini(address).ask(QUESTION), { value: { name: 'Melk' }, linkRead: false });
        assert.equal(received.length, 1);
        assert.equal(received[0].path, '/interactions');
        assert.equal(received[0].headers['x-goog-api-key'], 'test-key');
        assert.equal(received[0].headers['api-revision'], '2026-05-20');
        assert.deepEqual(received[0].body, {
            model: 'test-model',
            input: 'Name this',
            response_format: { type: 'text', mime_type: 'application/json', schema: { type: 'object' } }
        });
    });

    it('asks for the link tool when links are to be read, and says whether the link was read', async () => {
        reply = steps({ type: 'url_context_result' }, output('{"found": true}'));
        const read = await gemini(address).ask({ ...QUESTION, readLinks: true });

        assert.deepEqual(read, { value: { found: true }, linkRead: true });
        assert.deepEqual(received[0].body['tools'], [{ type: 'url_context' }]);

        reply = steps(output('{"found": true}'));
        assert.equal((await gemini(address).ask({ ...QUESTION, readLinks: true })).linkRead, false);
    });

    it('turns an answer that is not JSON into a bad gateway', async () => {
        reply = steps(output('Here is your recipe!'));

        await assert.rejects(gemini(address).ask(QUESTION), (error: unknown) => {
            assert.ok(error instanceof BadGatewayException);
            assert.match(error.message, /cannot be read/);

            return true;
        });
    });

    it('turns another status than OK into a bad gateway that names it', async () => {
        reply = { status: 503, body: '{}' };

        await assert.rejects(gemini(address).ask(QUESTION), (error: unknown) => {
            assert.ok(error instanceof BadGatewayException);
            assert.match(error.message, /answered 503/);

            return true;
        });
    });

    it('turns a service it cannot reach into a bad gateway', async () => {
        const closed = createServer();
        await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
        const port = (closed.address() as AddressInfo).port;
        await new Promise((resolve) => closed.close(resolve));

        await assert.rejects(gemini(`http://127.0.0.1:${port}`).ask(QUESTION), (error: unknown) => {
            assert.ok(error instanceof BadGatewayException);
            assert.match(error.message, /could not be reached/);

            return true;
        });
    });

    it('asks nothing without a key', async () => {
        await assert.rejects(gemini(address, '').ask(QUESTION), ServiceUnavailableException);
        assert.equal(received.length, 0);
    });
});
