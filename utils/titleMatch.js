/**
 * Reduces a title to plain lowercase words, so accents, punctuation and "&" don't affect a comparison.
 */
const toWords = (title) => (title ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export const TITLE_MATCH = { NONE: 0, PARTIAL: 1, EXACT: 2 };

/**
 * Says how well a TMDB search result fits the title that was searched for.
 * TMDB's search is loose: "Franz" also returns "Open Season 2".
 *
 * @param {string} title - The title that was searched for.
 * @param {{title?: string, original_title?: string}} movie - A TMDB search result.
 * @returns {number} EXACT, PARTIAL (one title contains the other as whole words) or NONE.
 */
export const rateTitleMatch = (title, movie) => {
    const wanted = toWords(title);
    if (!wanted) return TITLE_MATCH.NONE;
    const names = [movie.title, movie.original_title].map(toWords).filter(Boolean);
    if (names.includes(wanted)) return TITLE_MATCH.EXACT;
    const contains = (longer, shorter) => ` ${longer} `.includes(` ${shorter} `);
    if (names.some(name => contains(name, wanted) || contains(wanted, name))) return TITLE_MATCH.PARTIAL;
    return TITLE_MATCH.NONE;
};
