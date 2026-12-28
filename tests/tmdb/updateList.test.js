import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createOrUpdateList } from '../../tmdb/tmdbApi.js';

const login = { access_token: 'test-token', account_id: 'test-account' };
const films = (count) => Array.from({ length: count }, (_, i) => ({ title: `Film ${i}`, year: '2000', tmdbId: i + 1 }));

let calls;
let currentSize;
beforeEach(() => {
    calls = [];
    process.env.TMDB_API_KEY = 'test-key';
    for (const method of ['log', 'warn', 'error']) mock.method(console, method, () => {});
    mock.method(globalThis, 'fetch', async (url, options) => {
        const { pathname } = new URL(url);
        calls.push(`${options.method} ${pathname}`);
        if (pathname.endsWith('/lists')) return Response.json({ results: [{ id: 5, name: 'My list', number_of_items: currentSize }] });
        if (pathname.endsWith('/items')) return Response.json({ results: JSON.parse(options.body).items.map(() => ({ success: true })) });
        return Response.json({ success: true });
    });
});
afterEach(() => {
    mock.restoreAll();
    delete process.env.TMDB_API_KEY;
});

test('empties the list and fills it again', async () => {
    currentSize = 100;
    const result = await createOrUpdateList(login, { title: 'My list', movieData: films(90) });
    assert.equal(result.itemsSuccessfullyAddedCount, 90);
    assert.deepEqual(calls.slice(-2), ['GET /4/list/5/clear', 'POST /4/list/5/items']);
});

test('leaves the list alone if it would lose more than half of its films', async () => {
    currentSize = 100;
    await assert.rejects(createOrUpdateList(login, { title: 'My list', movieData: films(49) }), /would shrink from 100 to 49 films/);
    assert.ok(calls.every(call => call === 'GET /4/account/test-account/lists'), 'nothing was changed');
});

test('fills an empty list', async () => {
    currentSize = 0;
    const result = await createOrUpdateList(login, { title: 'My list', movieData: films(1) });
    assert.equal(result.itemsSuccessfullyAddedCount, 1);
});
