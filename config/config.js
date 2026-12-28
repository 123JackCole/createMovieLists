/**
 * @file Settings for the movie list script: where each source is read from, the CSS selectors used on its
 * pages, and the TMDB API addresses. If a source changes its website, this is the first place to look.
 */

// -----------------------------------------------------------------------------
// SOURCES
// -----------------------------------------------------------------------------

/**
 * The SIFF festival year to read. Change it each spring, when the new Film Finder goes up.
 * Each year gets its own TMDB list, so earlier years are left alone.
 * @type {number}
 */
export const SIFF_YEAR = 2026;

/**
 * @type {object}
 * @property {string} CRITERION - Wikidata's query service, which holds the Criterion Collection list.
 * @property {string} MASTERS_OF_CINEMA - Product feed behind Eureka's Masters of Cinema page. The page number is added to the end.
 * @property {string} SIFF - SIFF Film Finder. The page number is added to the end.
 */
export const SCRAPER_URLS = {
    CRITERION: 'https://query.wikidata.org/sparql',
    MASTERS_OF_CINEMA: 'https://eurekavideo.co.uk/wp-json/eureka/v1/shop-products?movie_type=moc&genre=All&per_page=96&page=',
    SIFF: `https://www.siff.net/festival/film-finder-${SIFF_YEAR}?page=`
};

/**
 * Selectors for a Masters of Cinema product page.
 * @type {object}
 * @property {string} DETAILS_LINE - The lines with director, year and country. The year line starts with "Year:".
 */
export const MASTERS_OF_CINEMA_SELECTORS = {
    DETAILS_LINE: '.e-single-movie__details-top p'
};

/**
 * Selectors for the SIFF Film Finder list pages.
 * @type {object}
 * @property {string} MOVIE_ITEM_WRAPPER - One film on the list page.
 * @property {string} TITLE_ON_LIST_PAGE - The film's title.
 * @property {string} DETAIL_PAGE_LINK - The link to the film's own page.
 */
export const SIFF_SELECTORS = {
    MOVIE_ITEM_WRAPPER: 'div.row.filtered-index > div.col-xs-6',
    TITLE_ON_LIST_PAGE: 'a.tw-group span span.tw-text-2xl.tw-font-bold',
    DETAIL_PAGE_LINK: 'a.tw-group'
};

/**
 * Selectors for a film's own page on the SIFF website.
 * @type {object}
 * @property {string} YEAR_INFO_SPANS - The parts of the line with country, year, length and director.
 */
export const SIFF_DETAIL_SELECTORS = {
    YEAR_INFO_SPANS: 'div.col-sm-8 > p.small span'
};

// -----------------------------------------------------------------------------
// TMDB API
// API keys belong in the .env file, not here.
// -----------------------------------------------------------------------------

/**
 * @type {object}
 * @property {string} BASE_URL_V3 - Used to search for movies and collections.
 * @property {string} BASE_URL_V4 - Used to log in and to manage lists.
 */
export const TMDB_API_CONFIG = {
    BASE_URL_V3: 'https://api.themoviedb.org/3',
    BASE_URL_V4: 'https://api.themoviedb.org/4'
};
