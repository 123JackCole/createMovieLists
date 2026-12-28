import { fetchCriterionCollection } from './fetchCriterionCollection.js';
import { scrapeMastersOfCinema } from './scrapeMastersOfCinema.js';
import { scrapeSiff } from './scrapeSIFF.js';
import { SCRAPER_URLS } from '../config/config.js';

const LOG_PREFIX = "[ScrapersOrchestrator]";

/**
 * Every source, with a function that returns its film lists by key. The keys match the ones in addListMetadata.js.
 */
const SOURCES = [
    { name: 'Criterion Collection', read: async () => ({ ccMovies: await fetchCriterionCollection(SCRAPER_URLS.CRITERION) }) },
    { name: 'Masters of Cinema', read: async () => ({ mocMovies: await scrapeMastersOfCinema(SCRAPER_URLS.MASTERS_OF_CINEMA) }) },
    { name: 'SIFF Film Finder', read: async () => ({ siffMovies: await scrapeSiff(SCRAPER_URLS.SIFF) }) }
];

/**
 * Reads all sources at the same time. If one fails, or finds nothing, the others carry on without it.
 *
 * @param {typeof SOURCES} [sources=SOURCES] - Replaceable in tests.
 * @returns {Promise<{films: Object.<string, Array<{title: string, year: string|null}>>, failed: string[]}>}
 * The film lists by key, and the names of the sources that couldn't be read in full.
 */
export const scrapeWebsites = async (sources = SOURCES) => {
    const results = await Promise.allSettled(sources.map(source => source.read()));

    const films = {};
    const failed = [];
    results.forEach((result, i) => {
        const { name } = sources[i];
        if (result.status === 'rejected') {
            console.error(`${LOG_PREFIX} ERROR: ${name} could not be read: ${result.reason.message}`);
            failed.push(name);
            return;
        }
        for (const [key, list] of Object.entries(result.value)) {
            console.log(`${LOG_PREFIX} INFO: ${name}: ${list.length} films (${key}).`);
            if (list.length === 0) failed.push(`${name} (${key})`);
            films[key] = list;
        }
    });
    return { films, failed };
};
