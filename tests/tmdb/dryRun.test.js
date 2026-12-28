import { after, before, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { previewLists } from '../../tmdb/dryRun.js';

const lists = [{
    title: 'Test list',
    movieData: [
        { title: 'Known already', year: '1954', tmdbId: 346 },
        { title: 'Found by title', year: '1987' },
        { title: 'Nowhere to be found', year: '1990' }
    ]
}];

let folder;
let requests;
before(async () => {
    folder = await fs.mkdtemp(path.join(os.tmpdir(), 'dry-run-test-'));
    mock.method(globalThis, 'fetch', async (url, options = {}) => {
        requests.push({ url: new URL(url), method: options.method ?? 'GET' });
        const found = new URL(url).searchParams.get('query') === 'Found by title';
        return Response.json({ results: found ? [{ id: 99, title: 'Found by title', release_date: '1987-01-01', vote_count: 5 }] : [] });
    });
});
after(async () => {
    mock.restoreAll();
    delete process.env.TMDB_API_KEY;
    await fs.rm(folder, { recursive: true });
});

test('matches films and only ever searches TMDB', async () => {
    process.env.TMDB_API_KEY = 'test-key';
    requests = [];
    const summary = await previewLists(lists, folder);

    assert.deepEqual(summary, [{ list: 'Test list', found: 3, matched: 2, notMatched: 1 }]);
    assert.ok(requests.length > 0);
    assert.ok(requests.every(({ url, method }) => method === 'GET' && url.pathname.startsWith('/3/search/')), 'only searches');
    assert.ok(!requests.some(({ url }) => url.searchParams.get('query') === 'Known already'), 'no search when the ID is known');

    const [saved] = JSON.parse(await fs.readFile(path.join(folder, 'lists.json'), 'utf8'));
    assert.deepEqual(saved.tmdbIds, [346, 99]);
    assert.match(await fs.readFile(path.join(folder, 'TMDB_List_Failure_Report.md'), 'utf8'), /Nowhere to be found/);
});

test('without an API key it reports what was found and contacts nobody', async () => {
    delete process.env.TMDB_API_KEY;
    requests = [];
    assert.deepEqual(await previewLists(lists, folder), [{ list: 'Test list', found: 3, matched: null, notMatched: null }]);
    assert.equal(requests.length, 0);
});

test('a mistyped option stops the script instead of starting a real run', () => {
    const result = spawnSync(process.execPath, ['main.js', '--dryrun'], { encoding: 'utf8', timeout: 20000 });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown option '--dryrun'/);
    assert.doesNotMatch(result.stdout, /Reading film lists/);
});
