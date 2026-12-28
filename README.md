# TMDB Movie List Creator

Builds movie lists on [The Movie Database (TMDB)](https://www.themoviedb.org/) from film labels and festivals. I mainly use them as import lists in [Radarr](https://radarr.video/), so the script covers movies only, not shows.

It reads each source's current catalogue, finds every film on TMDB, and creates or updates one TMDB list per source:

| TMDB list | Source |
|---|---|
| Criterion Collection | [Wikidata](https://www.wikidata.org/), which already links most films to TMDB |
| The Masters of Cinema | [eurekavideo.co.uk](https://eurekavideo.co.uk/masters-of-cinema/) |
| SIFF *year* Film Festival | [siff.net](https://www.siff.net/festival), the Seattle International Film Festival |

Vinegar Syndrome used to be covered too, and will return once its scraper has been rebuilt for the shop's new website.

## How it works

- **Cleaning titles.** Shop titles carry extras such as "(Limited Edition)" or "4K Ultra HD". These are removed before searching.
- **Matching.** Each film is searched by title and year, then by the year after and before, then without a year. The closest title wins, and votes decide between films with the same title. When the source gives a year, a film from a very different year is never used. Box sets are split into their films where the source lists them, or looked up as a TMDB collection.
- **Reports.** `TMDB_List_Failure_Report.md` lists films that weren't found. `TMDB_Multiple_Matches_Report.md` lists the ones worth a second look.
- **Going easy on the sources.** The script pauses between pages and stops when a site asks it to. If a source can't be read in full, it is skipped and its TMDB list is left as it was. The same goes for a list that would lose more than half of its films, which usually means something went wrong.

## Screenshots

Example running of script in the console.

![image](https://github.com/user-attachments/assets/335f8b48-deef-474d-b560-bdedb844251e)

Example TMDB list after script has run.

![image](https://github.com/user-attachments/assets/e6355c12-7313-4576-b45a-ce651b5553ab)

Example failure report.

![image](https://github.com/user-attachments/assets/3a6682c1-5765-4b17-a4a2-8b280fc55b83)

## Setup

You need [Node.js](https://nodejs.org/) 22 or newer.

```
git clone https://github.com/123JackCole/createMovieLists.git
cd createMovieLists
npm install
```

Create a file named `.env` in the project folder with your two keys from [TMDB's API settings](https://www.themoviedb.org/settings/api). Git ignores this file, so the keys stay on your computer.

```
TMDB_API_KEY=your_v3_api_key_here
TMDB_READ_ACCESS_TOKEN=your_v4_read_access_token_here
```

## Usage

### Try it first

```
npm start -- --dry-run
```

This reads the sources and matches the films, but never logs in to TMDB, so it can't change your lists. It prints a count per list and saves the details in the `dry-run` folder. It only needs `TMDB_API_KEY`; without that it just shows what was found on each site.

### Update your lists

```
npm start
```

**This replaces the contents of the lists above:** each one is emptied and filled again, to keep the films in the source's order. Lists with other names are never touched.

The script opens TMDB in your browser. Approve the request there, then go back to the terminal and press ENTER.

A run takes several minutes, because the sources are read slowly on purpose.

## Development

```
npm test
```

The tests don't need keys or an internet connection.

| Where | What |
|---|---|
| `config/config.js` | Source addresses, page selectors and the SIFF year |
| `config/blacklist.js` | Films to leave out |
| `scrapers/` | One file per source |
| `utils/addListMetadata.js` | List titles and descriptions |
| `utils/titleSanitizer.js` | Title cleaning |
| `tmdb/` | Matching, login and list updates |

### Adding a source

1. Check that the site's terms and `robots.txt` allow it.
2. Add its address to `SCRAPER_URLS` in `config/config.js`.
3. Create a file in `scrapers/` with a function that returns an array of `{ title, year }`. Use the helpers in `utils/webClient.js`, and let errors through, so that a half-read source is skipped rather than used.
4. Add it to `SOURCES` in `scrapers/index.js` under a new key.
5. Add that key to `LISTS` in `utils/addListMetadata.js`, with a title and description.

---

This product uses the TMDB API but is not endorsed or certified by TMDB.
