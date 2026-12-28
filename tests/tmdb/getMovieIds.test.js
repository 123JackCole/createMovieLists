import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import assert from 'node:assert';
import { getMovieIds } from '../../tmdb/tmdbApi.js';

const film = (id, title, year, votes, original = title) => (
    { id, title, original_title: original, release_date: `${year}-06-01`, vote_count: votes }
);

/** Answers each TMDB search with the films of that year, like the real search does. */
const answerSearches = (films) => mock.method(globalThis, 'fetch', async (url) => {
    const year = new URL(url).searchParams.get('primary_release_year');
    return Response.json({ results: films.filter(f => !year || f.release_date.startsWith(year)) });
});

describe('getMovieIds', () => {
    let savedKey;
    beforeEach(() => {
        savedKey = process.env.TMDB_API_KEY;
        process.env.TMDB_API_KEY = 'test';
        mock.method(console, 'log', () => {});
    });
    afterEach(() => {
        mock.restoreAll();
        if (savedKey === undefined) delete process.env.TMDB_API_KEY;
        else process.env.TMDB_API_KEY = savedKey;
    });

    const idsFor = async (title, year, films) => {
        answerSearches(films);
        return (await getMovieIds([{ title, year }])).successfulIds;
    };

    test('takes the exact title over a loose match with more votes', async () => {
        assert.deepStrictEqual(await idsFor('Franz', '2025', [film(1, 'Open Season 2', 2025, 900), film(2, 'Franz', 2025, 20)]), [2]);
    });

    test('compares the original title too, ignoring accents and punctuation', async () => {
        assert.deepStrictEqual(await idsFor('L’Age d’Or', '1930', [film(1, 'Other', 1930, 900), film(2, 'The Golden Age', 1930, 20, "L'Âge d'or")]), [2]);
    });

    test('takes a title that contains the searched one over an unrelated film', async () => {
        assert.deepStrictEqual(await idsFor('Che', '2008', [film(1, 'Welcome to the Sticks', 2008, 2660), film(2, 'Che: Part One', 2008, 877)]), [2]);
    });

    test('uses votes to choose between films with the same title', async () => {
        assert.deepStrictEqual(await idsFor('Lady', '2025', [film(1, 'Lady', 2025, 3), film(2, 'Lady', 2025, 30)]), [2]);
    });

    test('takes the exact title a year later over a loose match in the same year', async () => {
        assert.deepStrictEqual(await idsFor('Hen', '2025', [film(1, 'Infinity Castle', 2025, 900), film(2, 'Hen', 2026, 5)]), [2]);
    });

    test('still accepts a differently named film from the right year', async () => {
        assert.deepStrictEqual(await idsFor('The Idiots', '1998', [film(1, 'Idioterne', 1998, 50)]), [1]);
    });

    test('does not take a film with the same title from a very different year', async () => {
        assert.deepStrictEqual(await idsFor('Tabu', '1931', [film(1, 'Tabu', 2012, 300)]), []);
        mock.restoreAll();
        assert.deepStrictEqual(await idsFor('Intolerance', '1916', [film(1, 'Intolerance', 2021, 90), film(2, "Intolerance: Love's Struggle", 1916, 300)]), [2]);
        mock.restoreAll();
        assert.deepStrictEqual(await idsFor('Queen Kelly', '1929', [film(3, 'Queen Kelly', 1932, 60)]), [3]);
    });

    test('reports a film without a year as not found unless the title is exact', async () => {
        assert.deepStrictEqual(await idsFor('SIFF', null, [film(1, 'The Whistler', 2010, 82), film(2, 'SIFF 2015 Secret Festival', 2015, 1)]), []);
        mock.restoreAll();
        assert.deepStrictEqual(await idsFor('Nosferatu', null, [film(3, 'Nosferatu', 1922, 900)]), [3]);
    });

    test('drops a trailing "4K UHD" from the search', async () => {
        assert.deepStrictEqual(await idsFor('La Notte 4K UHD', '1961', [film(1, 'La Notte', 1961, 500)]), [1]);
        assert.strictEqual(new URL(fetch.mock.calls[0].arguments[0]).searchParams.get('query'), 'La Notte');
    });
});
