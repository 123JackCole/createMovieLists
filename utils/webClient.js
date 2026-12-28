/**
 * @file Small helper for reading pages and data feeds from the source websites.
 *
 * It identifies itself honestly, waits when a site asks it to slow down, and throws when a page
 * can't be read. Throwing matters: a real run empties a TMDB list before refilling it, so a source
 * that was only half read must never reach that step.
 */

const LOG_PREFIX = "[WebClient]";
const USER_AGENT = 'movie-list-script/1.0';
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 60000;
const DEFAULT_RETRY_WAIT_S = 5;
const MAX_RETRY_WAIT_S = 120;

/**
 * @param {number} ms - Milliseconds to wait.
 * @returns {Promise<void>}
 */
export const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Works out how long to wait before trying again, using the site's `Retry-After` header if it sent one.
 *
 * @param {string|null} retryAfter - The header value: seconds, or an HTTP date.
 * @param {number} attempt - The attempt that just failed, starting at 1.
 * @param {number} [now=Date.now()] - Current time in milliseconds.
 * @returns {number} Seconds to wait.
 */
export const getRetryWaitSeconds = (retryAfter, attempt, now = Date.now()) => {
    const fallback = DEFAULT_RETRY_WAIT_S * attempt;
    if (!retryAfter) return fallback;
    const seconds = /^\d+$/.test(retryAfter.trim())
        ? Number(retryAfter)
        : Math.ceil((Date.parse(retryAfter) - now) / 1000);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : fallback;
};

/**
 * Reads a URL, retrying when the site is busy (429 or 5xx) or the connection drops.
 *
 * @param {string} url - The address to read.
 * @param {object} [options]
 * @param {string} [options.accept='text/html'] - The content type to ask for.
 * @param {(ms: number) => Promise<void>} [options.wait=pause] - Replaceable in tests.
 * @returns {Promise<string>} The response body.
 * @throws {Error} If the page can't be read.
 */
export const fetchText = async (url, { accept = 'text/html', wait = pause } = {}) => {
    for (let attempt = 1; ; attempt++) {
        let problem;
        let waitSeconds = DEFAULT_RETRY_WAIT_S * attempt;
        try {
            const response = await fetch(url, {
                headers: { accept, 'user-agent': USER_AGENT },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
            });
            if (response.ok) return await response.text();

            problem = new Error(`HTTP ${response.status} from ${url}`);
            if (response.status !== 429 && response.status < 500) problem.isFinal = true;
            waitSeconds = getRetryWaitSeconds(response.headers.get('retry-after'), attempt);
        } catch (error) {
            problem = new Error(`Could not read ${url}: ${error.message}`);
        }

        if (problem.isFinal || attempt >= MAX_ATTEMPTS || waitSeconds > MAX_RETRY_WAIT_S) throw problem;
        console.warn(`${LOG_PREFIX} WARN: ${problem.message}. Trying again in ${waitSeconds}s (attempt ${attempt} of ${MAX_ATTEMPTS}).`);
        await wait(waitSeconds * 1000);
    }
};

/**
 * Reads a URL that returns JSON. See {@link fetchText}.
 *
 * @param {string} url
 * @param {object} [options]
 * @returns {Promise<any>} The parsed data.
 */
export const fetchJson = async (url, options = {}) => {
    const text = await fetchText(url, { accept: 'application/json', ...options });
    try {
        return JSON.parse(text);
    } catch {
        throw new Error(`Expected JSON from ${url} but got something else.`);
    }
};

/**
 * Runs an async function over a list a few items at a time, keeping the results in order.
 *
 * @template T, R
 * @param {T[]} items
 * @param {number} batchSize - How many to run at once.
 * @param {(item: T) => Promise<R>} fn
 * @param {number} [pauseMs=250] - Pause between batches, to go easy on the site.
 * @returns {Promise<R[]>}
 */
export const mapInBatches = async (items, batchSize, fn, pauseMs = 250) => {
    const results = [];
    for (let i = 0; i < items.length; i += batchSize) {
        if (i > 0) await pause(pauseMs);
        results.push(...await Promise.all(items.slice(i, i + batchSize).map(fn)));
    }
    return results;
};
