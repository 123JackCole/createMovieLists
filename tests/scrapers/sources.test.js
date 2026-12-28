import { describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCriterionRows } from '../../scrapers/fetchCriterionCollection.js';
import { parseYear as parseMocYear } from '../../scrapers/scrapeMastersOfCinema.js';
import { parseFilmList, parseYear as parseSiffYear } from '../../scrapers/scrapeSIFF.js';
import { scrapeWebsites } from '../../scrapers/index.js';
import { addListMetadata } from '../../utils/addListMetadata.js';

describe('Criterion Collection (Wikidata)', () => {
    /** Builds a row the way Wikidata sends it: every value wrapped, missing ones left out. */
    const row = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value: String(value) }]));

    test('orders films by spine number, then by Criterion ID', () => {
        const films = parseCriterionRows([
            row({ film: 'Q3', filmLabel: 'In a box set', criterionId: 900, tmdbId: 3, year: 1950 }),
            row({ film: 'Q2', filmLabel: 'Seven Samurai', criterionId: 165, tmdbId: 346, year: 1954, spine: 2 }),
            row({ film: 'Q1', filmLabel: 'La Grande Illusion', criterionId: 340, tmdbId: 777, year: 1937, spine: 1 }),
            row({ film: 'Q4', filmLabel: 'Also in a box set', criterionId: 800, tmdbId: 4, year: 1951 })
        ]);
        assert.deepEqual(films.map(film => film.title), ['La Grande Illusion', 'Seven Samurai', 'Also in a box set', 'In a box set']);
        assert.deepEqual(films[0], { title: 'La Grande Illusion', year: '1937', tmdbId: 777 });
    });

    test('leaves out TV series but keeps films without a TMDB ID', () => {
        const films = parseCriterionRows([
            row({ film: 'Q1', filmLabel: 'A series', criterionId: 1, tvId: 42699 }),
            row({ film: 'Q2', filmLabel: 'A film', criterionId: 2 })
        ]);
        assert.deepEqual(films, [{ title: 'A film', year: null, tmdbId: null }]);
    });

    test('lists a film once when Wikidata has two values for it', () => {
        const films = parseCriterionRows([
            row({ film: 'Q1', filmLabel: 'A film', criterionId: 1, tmdbId: 10, spine: 300 }),
            row({ film: 'Q1', filmLabel: 'A film', criterionId: 1, tmdbId: 11, spine: 20 })
        ]);
        assert.deepEqual(films, [{ title: 'A film', year: null, tmdbId: 10 }]);
    });
});

describe('Masters of Cinema', () => {
    const page = (year) => `<div class="e-single-movie__details-top"><h1>Title</h1>
        <p><strong>Director:</strong> <a href="#">Someone</a></p>
        <p><strong>Year:</strong> ${year}</p> <p><strong>Country:</strong> USA</p></div>`;

    test('reads the year from a product page', () => {
        assert.equal(parseMocYear(page('1945')), '1945');
    });

    test('gives no year for a box set or a page without one', () => {
        assert.equal(parseMocYear(page('1968, 1974, 1978, 1983')), null);
        assert.equal(parseMocYear('<p>Nothing here</p>'), null);
    });
});

describe('SIFF', () => {
    const item = (title, link) => `<div class="col-xs-6 col-sm-4"><p><a class="tw-group tw-block" href="${link}"><img>
        <span class="tw-absolute"><span class="tw-block tw-text-2xl tw-font-bold"> ${title} </span><span>About it</span></span></a></p></div>`;

    test('reads titles and full links from a list page', () => {
        const html = `<div class="row filtered-index">${item('100 Sunset', '/festival/100-sunset')}${item('Fish &amp; Chips', '/festival/fish')}</div>`;
        assert.deepEqual(parseFilmList(html, 'https://www.siff.net/festival/film-finder-2026?page=1'), [
            { title: '100 Sunset', detailUrl: 'https://www.siff.net/festival/100-sunset' },
            { title: 'Fish & Chips', detailUrl: 'https://www.siff.net/festival/fish' }
        ]);
    });

    test('finds nothing on a page past the end', () => {
        assert.deepEqual(parseFilmList('<div class="row filtered-index"></div>', 'https://www.siff.net/'), []);
    });

    test('reads the year from a film page, if there is one', () => {
        const page = (...parts) => `<div class="col-sm-8"><p class="small">${parts.map(part => `<span>${part}</span>`).join('<span class="pipe">|</span>')}</p></div>`;
        assert.equal(parseSiffYear(page('Canada', '2025', '99 min.')), '2025');
        assert.equal(parseSiffYear(page('82 min.')), null);
    });
});

describe('Putting the lists together', () => {
    const film = { title: 'A Film', year: '1987' };

    test('a source that fails or finds nothing is reported and its list is left out', async () => {
        mock.method(console, 'error', () => {});
        const { films, failed } = await scrapeWebsites([
            { name: 'Works', read: async () => ({ mocMovies: [film] }) },
            { name: 'Broken', read: async () => { throw new Error('HTTP 503'); } },
            { name: 'Empty', read: async () => ({ siffMovies: [] }) }
        ]);
        mock.restoreAll();
        assert.deepEqual(failed, ['Broken', 'Empty (siffMovies)']);
        assert.deepEqual(addListMetadata(films).map(list => list.title), ['The Masters of Cinema']);
    });
});
