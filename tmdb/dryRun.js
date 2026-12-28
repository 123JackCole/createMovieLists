import fs from 'fs/promises';
import path from 'path';
import { getMovieIds } from './tmdbApi.js';
import { writeFailureReport } from '../utils/failureReportWriter.js';
import { writeMultipleMatchesReport } from '../utils/multipleMatchesReportWriter.js';

const LOG_PREFIX = "[DryRun]";

/**
 * Shows what a real run would put in each list. It only searches TMDB: it never logs in, so it can't change a list.
 * Without a TMDB_API_KEY it skips the matching and just reports what was found on each site.
 *
 * @param {Array<{title: string, movieData: Array<{title: string, year: string|null, tmdbId?: number|null}>}>} lists
 * @param {string} [folder='dry-run'] - Where to save the results.
 * @returns {Promise<Array<{list: string, found: number, matched: number|null, notMatched: number|null}>>} One row per list.
 */
export const previewLists = async (lists, folder = 'dry-run') => {
    const canMatch = Boolean(process.env.TMDB_API_KEY);
    if (!canMatch) console.warn(`${LOG_PREFIX} WARN: No TMDB_API_KEY in .env, so films won't be matched to TMDB.`);

    const saved = [];
    const lookupFailures = {};
    const multipleMatches = {};
    for (const { title, movieData } of lists) {
        const result = canMatch ? await getMovieIds(movieData) : null;
        const notMatched = result ? [...result.notFoundTitles, ...result.failedToSearchTitles] : null;
        saved.push({ list: title, tmdbIds: result?.successfulIds ?? null, notMatched, films: movieData });
        if (notMatched?.length > 0) lookupFailures[title] = result;
        if (result?.multipleMatches.length > 0) multipleMatches[title] = result.multipleMatches;
    }

    await fs.mkdir(folder, { recursive: true });
    await fs.writeFile(path.join(folder, 'lists.json'), JSON.stringify(saved, null, 2));
    if (canMatch) {
        await writeFailureReport(lookupFailures, folder);
        await writeMultipleMatchesReport(multipleMatches, folder);
    }

    const summary = saved.map(({ list, tmdbIds, notMatched, films }) => (
        { list, found: films.length, matched: tmdbIds?.length ?? null, notMatched: notMatched?.length ?? null }
    ));
    console.table(summary);
    console.log(`${LOG_PREFIX} INFO: Nothing was changed on TMDB. Details are in ${path.resolve(folder)}`);
    return summary;
};
