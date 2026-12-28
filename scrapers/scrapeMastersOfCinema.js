import { parse } from 'node-html-parser';
import { fetchJson, fetchText, mapInBatches, pause } from '../utils/webClient.js';
import { uniqueFilms } from '../utils/uniqueFilms.js';
import { MASTERS_OF_CINEMA_SELECTORS } from '../config/config.js';

const LOG_PREFIX = "[MastersOfCinemaScraper]";
// The shop turns visitors away for an hour if its pages are read too quickly, so read one at a time.
const PAUSE_BETWEEN_PRODUCTS_MS = 2000;

/**
 * Reads the release year from a product page.
 *
 * @param {string} html - The product page.
 * @returns {string|null} The year, or null if there isn't exactly one (a box set lists several).
 */
export const parseYear = (html) => {
    const line = parse(html)
        .querySelectorAll(MASTERS_OF_CINEMA_SELECTORS.DETAILS_LINE)
        .find(element => element.text.trim().startsWith('Year:'));
    return line?.text.replace('Year:', '').trim().match(/^\d{4}$/)?.[0] ?? null;
};

/**
 * Gets the Masters of Cinema films from Eureka's shop.
 * The product feed behind the shop page gives the titles; the year is only on each product's own page.
 *
 * @param {string} feedUrl - The product feed address. The page number is added to the end.
 * @returns {Promise<Array<{title: string, year: string|null}>>}
 * @throws {Error} If any page can't be read, so a partial list is never used.
 */
export const scrapeMastersOfCinema = async (feedUrl) => {
    const products = [];
    let totalPages = 1;
    for (let page = 1; page <= totalPages; page++) {
        if (page > 1) await pause(500);
        const feed = await fetchJson(feedUrl + page);
        totalPages = feed.total_pages;
        products.push(...feed.items);
        console.log(`${LOG_PREFIX} INFO: Read page ${page} of ${totalPages}: ${products.length} of ${feed.total} products.`);
    }

    console.log(`${LOG_PREFIX} INFO: Looking up the year of ${products.length} products, one at a time. This takes several minutes...`);
    const films = await mapInBatches(products, 1, async ({ title, url }) => (
        { title: parse(title).text.trim(), year: parseYear(await fetchText(url)) }
    ), PAUSE_BETWEEN_PRODUCTS_MS);
    return uniqueFilms(films);
};
