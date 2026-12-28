import 'dotenv/config'; // Loads environment variables from a .env file into process.env
import { parseArgs } from 'node:util';
import { scrapeWebsites } from './scrapers/index.js';
import { addListMetadata } from './utils/addListMetadata.js';
import { processScrapedData } from './tmdb/tmdbWorkFlow.js';
import { previewLists } from './tmdb/dryRun.js';

const LOG_PREFIX = "[MainProcess]";

/**
 * Reads the film lists from every source, then updates the TMDB lists, or with `--dry-run` only shows what would change.
 * A source that couldn't be read in full is skipped, and the script ends with an error code to point that out.
 *
 * @param {{dryRun: boolean}} options
 * @returns {Promise<void>}
 */
const main = async ({ dryRun }) => {
    console.log(`${LOG_PREFIX} INFO: Reading film lists${dryRun ? ' (dry run: TMDB will not be changed)' : ''}...`);
    const { films, failed } = await scrapeWebsites();
    const lists = addListMetadata(films);

    if (lists.length === 0) {
        console.log(`${LOG_PREFIX} INFO: No films were found, so there is nothing to do.`);
    } else if (dryRun) {
        await previewLists(lists);
    } else {
        await processScrapedData(lists);
    }

    if (failed.length > 0) {
        console.error(`${LOG_PREFIX} ERROR: Skipped, with their TMDB lists left as they were: ${failed.join(', ')}`);
        process.exitCode = 1;
    }
};

try {
    // Unknown options are an error, so a typo in --dry-run can't start a real run.
    const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false } } });
    await main({ dryRun: values['dry-run'] });
} catch (error) {
    console.error(`${LOG_PREFIX} ERROR: ${error.message}`);
    process.exitCode = 1;
}
