import { fetchJson } from '../utils/webClient.js';
import { filterBlacklistedFilms } from '../config/blacklist.js';

const LOG_PREFIX = "[CriterionWikidata]";

/**
 * Asks Wikidata for every item with a Criterion Collection film ID (P9584), with its TMDB movie ID (P4947),
 * TMDB TV ID (P4983), release dates (P577) and Criterion spine number (P12279) where known.
 */
const QUERY = `
SELECT ?film ?filmLabel ?criterionId ?tmdbId ?tvId ?spine (MIN(YEAR(?date)) AS ?year) WHERE {
  ?film wdt:P9584 ?criterionId .
  OPTIONAL { ?film wdt:P4947 ?tmdbId }
  OPTIONAL { ?film wdt:P4983 ?tvId }
  OPTIONAL { ?film wdt:P12279 ?spine }
  OPTIONAL { ?film wdt:P577 ?date }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul,fr,de,es,it,ja,sv". }
} GROUP BY ?film ?filmLabel ?criterionId ?tmdbId ?tvId ?spine`;

/**
 * Turns Wikidata's answer into a list of films, ordered by spine number and then by Criterion film ID.
 * TV series are left out, because the TMDB lists hold movies only.
 *
 * @param {Array<Object.<string, {value: string}>>} rows - `results.bindings` from the query above.
 * @returns {Array<{title: string, year: string|null, tmdbId: number|null}>}
 */
export const parseCriterionRows = (rows) => {
    const films = new Map(); // One entry per film: an item with two values for a property gives two rows.
    for (const row of rows) {
        const tmdbId = row.tmdbId ? Number(row.tmdbId.value) : null;
        if (!tmdbId && row.tvId) continue;

        const spine = parseInt(row.spine?.value, 10) || Infinity;
        const known = films.get(row.film.value);
        if (known) {
            known.spine = Math.min(known.spine, spine);
            continue;
        }
        films.set(row.film.value, {
            title: row.filmLabel?.value ?? '',
            year: row.year?.value ?? null,
            tmdbId,
            spine,
            criterionId: Number(row.criterionId.value)
        });
    }
    return [...films.values()]
        .sort((a, b) => (a.spine === b.spine ? a.criterionId - b.criterionId : a.spine - b.spine))
        .map(({ title, year, tmdbId }) => ({ title, year, tmdbId }));
};

/**
 * Gets the films in the Criterion Collection from Wikidata.
 * criterion.com blocks automated visitors, so the list comes from Wikidata's open data instead. Most entries
 * already carry a TMDB ID, so they don't need a title search. New releases can take a while to appear.
 *
 * @param {string} endpoint - The Wikidata query service address.
 * @returns {Promise<Array<{title: string, year: string|null, tmdbId: number|null}>>}
 * @throws {Error} If Wikidata can't be read.
 */
export const fetchCriterionCollection = async (endpoint) => {
    console.log(`${LOG_PREFIX} INFO: Asking Wikidata for the Criterion Collection...`);
    const data = await fetchJson(`${endpoint}?query=${encodeURIComponent(QUERY)}`, { accept: 'application/sparql-results+json' });
    const films = filterBlacklistedFilms(parseCriterionRows(data.results.bindings));
    console.log(`${LOG_PREFIX} INFO: Got ${films.length} films, ${films.filter(film => film.tmdbId).length} with a TMDB ID.`);
    return films;
};
