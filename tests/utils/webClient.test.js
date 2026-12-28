import { afterEach, describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchJson, fetchText, getRetryWaitSeconds, mapInBatches } from '../../utils/webClient.js';

afterEach(() => mock.restoreAll());

/** Answers each fetch with the next response in the list. */
const answerWith = (...responses) => mock.method(globalThis, 'fetch', async () => responses.shift());

describe('getRetryWaitSeconds()', () => {
    test('uses the number of seconds the site asked for', () => {
        assert.equal(getRetryWaitSeconds('60', 1), 60);
    });

    test('understands a date', () => {
        const now = Date.parse('2026-01-01T00:00:00Z');
        assert.equal(getRetryWaitSeconds('Thu, 01 Jan 2026 00:00:30 GMT', 1, now), 30);
    });

    test('waits longer after each attempt when the site gives no usable time', () => {
        assert.equal(getRetryWaitSeconds(null, 1), 5);
        assert.equal(getRetryWaitSeconds('soon', 2), 10);
    });
});

describe('fetchText()', () => {
    test('waits as asked and tries again when the site is busy', async () => {
        answerWith(new Response('slow down', { status: 429, headers: { 'retry-after': '7' } }), new Response('hello'));
        const waits = [];
        assert.equal(await fetchText('https://example.test/', { wait: async ms => waits.push(ms) }), 'hello');
        assert.deepEqual(waits, [7000]);
    });

    test('gives up at once on a missing page', async () => {
        const calls = answerWith(new Response('', { status: 404 }));
        await assert.rejects(fetchText('https://example.test/'), /HTTP 404/);
        assert.equal(calls.mock.callCount(), 1);
    });

    test('gives up at once when asked to wait an hour', async () => {
        const calls = answerWith(new Response('', { status: 503, headers: { 'retry-after': '3600' } }));
        await assert.rejects(fetchText('https://example.test/'), /HTTP 503/);
        assert.equal(calls.mock.callCount(), 1);
    });

    test('gives up after three attempts', async () => {
        const calls = mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
        await assert.rejects(fetchText('https://example.test/', { wait: async () => {} }), /offline/);
        assert.equal(calls.mock.callCount(), 3);
    });
});

test('fetchJson() explains when a page is not JSON', async () => {
    answerWith(new Response('<html>'));
    await assert.rejects(fetchJson('https://example.test/'), /Expected JSON/);
});

test('mapInBatches() keeps the order and the batch size', async () => {
    let running = 0;
    let most = 0;
    const doubled = await mapInBatches([1, 2, 3, 4, 5], 2, async n => {
        most = Math.max(most, ++running);
        await new Promise(resolve => setTimeout(resolve, 6 - n));
        running--;
        return n * 2;
    }, 0);
    assert.deepEqual(doubled, [2, 4, 6, 8, 10]);
    assert.equal(most, 2);
});
