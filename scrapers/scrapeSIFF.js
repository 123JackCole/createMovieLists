import { parse } from 'node-html-parser';
import { fetchText, mapInBatches, pause } from '../utils/webClient.js';
import { uniqueFilms } from '../utils/uniqueFilms.js';
import { SIFF_SELECTORS, SIFF_DETAIL_SELECTORS } from '../config/config.js';

const LOG_PREFIX = "[SIFFScraper]";
const CONCURRENT_DETAIL_PAGES = 3;
const MAX_LIST_PAGES = 50; // Safety limit

/**
 * Reads the films on one page of the Film Finder.
 *
 * @param {string} html - The list page.
 * @param {string} pageUrl - Its address, used to complete the links.
 * @returns {Array<{title: string, detailUrl: string}>} Empty when the page is past the end of the list.
 */
export const parseFilmList = (html, pageUrl) => parse(html)
    .querySelectorAll(SIFF_SELECTORS.MOVIE_ITEM_WRAPPER)
    .map(item => ({
        title: item.querySelector(SIFF_SELECTORS.TITLE_ON_LIST_PAGE)?.text.trim(),
        link: item.querySelector(SIFF_SELECTORS.DETAIL_PAGE_LINK)?.getAttribute('href')
    }))
    .filter(({ title, link }) => title && link)
    .map(({ title, link }) => ({ title, detailUrl: new URL(link, pageUrl).href }));

/**
 * Reads the release year from a film's own page.
 *
 * @param {string} html
 * @returns {string|null} The year, or null if the page doesn't give one (shorts programmes don't).
 */
export const parseYear = (html) => parse(html)
    .querySelectorAll(SIFF_DETAIL_SELECTORS.YEAR_INFO_SPANS)
    .map(span => span.text.trim())
    .find(text => /^\d{4}$/.test(text)) ?? null;

/**
 * Gets the films in one year of the Seattle International Film Festival.
 *
 * @param {string} baseUrl - The Film Finder address. The page number is added to the end.
 * @returns {Promise<Array<{title: string, year: string|null}>>}
 * @throws {Error} If any page can't be read, so a partial list is never used.
 */
export const scrapeSiff = async (baseUrl) => {
    const entries = [];
    for (let page = 1; page <= MAX_LIST_PAGES; page++) {
        if (page > 1) await pause(250);
        const url = baseUrl + page;
        const found = parseFilmList(await fetchText(url), url);
        if (found.length === 0) break;
        entries.push(...found);
        console.log(`${LOG_PREFIX} INFO: Read list page ${page}: ${entries.length} films so far.`);
    }

    console.log(`${LOG_PREFIX} INFO: Looking up the year of ${entries.length} films...`);
    const films = await mapInBatches(entries, CONCURRENT_DETAIL_PAGES, async ({ title, detailUrl }) => (
        { title, year: parseYear(await fetchText(detailUrl)) }
    ));
    return uniqueFilms(films);
};
