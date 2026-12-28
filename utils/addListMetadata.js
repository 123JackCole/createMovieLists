import { SIFF_YEAR } from '../config/config.js';

/**
 * The TMDB lists this script looks after. `key` is the name of the film list in the scraped data.
 * The title is how a list is found on TMDB, so changing one here starts a new list.
 */
const LISTS = [
    {
        key: 'ccMovies',
        title: 'Criterion Collection',
        description: 'All movies in the Criterion Collection. Source: https://www.wikidata.org/'
    },
    {
        key: 'mocMovies',
        title: 'The Masters of Cinema',
        description: 'All movies in the Masters of Cinema. Source: https://eurekavideo.co.uk/masters-of-cinema/'
    },
    {
        key: 'siffMovies',
        title: `SIFF ${SIFF_YEAR} Film Festival`,
        description: `Movies in the ${SIFF_YEAR} SIFF film festival. Source: https://www.siff.net/festival/film-finder-${SIFF_YEAR}`
    }
];

/**
 * Pairs each scraped film list with the title and description of its TMDB list.
 * Sources that found nothing are left out, so their TMDB lists are not touched.
 *
 * @param {Object.<string, Array<{title: string, year: string|null, tmdbId?: number|null}>>} scrapedData
 * @returns {Array<{title: string, description: string, movieData: Array<{title: string, year: string|null, tmdbId?: number|null}>}>}
 */
export const addListMetadata = (scrapedData) => LISTS
    .filter(({ key }) => scrapedData[key]?.length > 0)
    .map(({ key, title, description }) => ({ title, description, movieData: scrapedData[key] }));
