/**
 * Removes repeated films, keeping the first of each title and year.
 *
 * @template {{title: string, year: string|null}} T
 * @param {T[]} films
 * @returns {T[]}
 */
export const uniqueFilms = (films) => {
    const seen = new Set();
    return films.filter(({ title, year }) => {
        const key = `${title}|${year}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
};
