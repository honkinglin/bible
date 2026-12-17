# Architecture

Vite + React 18 + TypeScript + Tailwind CSS. There is no backend: all content is static JSON under `public/data/`, loaded on demand.

## Project layout

```
bible/
├── public/
│   ├── data/
│   │   ├── books.json              # the 66 books: names, categories, chapter counts
│   │   ├── translations.json       # translations included, with license metadata
│   │   ├── bible/<bookId>.json     # Scripture text, one file per book
│   │   ├── daily-verses.json       # verses for the home page's verse of the day (npm run data:daily)
│   │   └── commentaries/           # study notes, one file per chapter, plus index.json
│   └── og.png                      # share preview image
├── src/
│   ├── App.tsx                     # routing, data loading, reading preferences
│   ├── components/                 # home page, reader, notes panel, header, pickers, About and plan pages
│   ├── content/about.ts            # About page text (edit wording here)
│   ├── lib/                        # router, localStorage helpers, feedback links, search, share images, analytics, PWA
│   ├── services/bibleService.ts    # fetches and caches data files
│   └── types/                      # shared TypeScript types
├── scripts/                        # data, commentary and build tooling (see below)
├── docs/                           # documentation and the commentary guidelines
└── .github/                        # CI workflow, Copilot instructions and prompts
```

## Routing

A small router in `src/lib/router.ts` (no dependency) maps URLs to state:

| URL | Page |
| --- | --- |
| `/` | Home page: continue reading or where to start, the reading plan, verse of the day, all 66 books |
| `/john/3` | John chapter 3 |
| `/john/3/16` | John 3, with verse 16 selected and scrolled into view |
| `/about` | About page |
| `/plan` | Reading plans |
| `/bookmarks` | The reader's bookmarked verses |
| `/john` | redirects to `/john/1` (a chapter past the end goes to the last chapter) |
| an unknown book | redirects to the home page |

Reading preferences (view mode, translations, theme, font size, interface language, last position) are kept in `localStorage` under the `bible-insights:` prefix.

## Reading plans

Plans are defined in `src/lib/readingPlan.ts` (name, length, which books). The chapters of the included books are spread evenly over the days, so there is no plan data to maintain. Progress (plan, start date, chapters read) is stored in `localStorage` under `readingPlan`. The plan page always continues from the first unfinished day and shows how far ahead or behind the calendar the reader is. When a chapter belongs to the active plan, a card at the end of the chapter lets the reader mark it as read and go to the next one.

## Bookmarks

`src/lib/bookmarks.ts` keeps the bookmarked verses (book, chapter, verse, time added) in `localStorage` under `bookmarks`, in a module-level store shared by the reader, the header and the bookmarks page, like the reading plan. Other open tabs pick up changes through the `storage` event. In the reader each verse has a bookmark button next to copy and share, and bookmarked verses show a small marker under the verse number. The bookmarks page loads the verse text of the books involved, sorts by date added or Bible order, and lets the reader remove a bookmark with a short undo.

## Search

Search runs entirely in the browser with [Pagefind](https://pagefind.app). At the end of `npm run build`, Pagefind indexes the prerendered chapter pages (only elements marked `data-pagefind-body`) and writes `dist/pagefind/`. Each verse is a `<p id="verse-N">` and each notes section has an id (`notes`, `q1`…, `takeaway`), so every match points to a verse or a notes section.

The index is about 16 MB in total but split into small pieces: a search downloads only the pieces it needs (roughly 100–300 KB for the first one, less after that). `src/lib/search.ts` loads it on first use and ranks exact-phrase matches first; `src/components/SearchDialog.tsx` is the UI.

The dev server has no index until you run `npm run build && npm run search:dev` (the copy in `public/pagefind/` is git-ignored).

## Share images

`src/lib/shareImage.ts` draws the image on a canvas in the browser (text wrapping, auto font size, QR code via `qrcode-generator`). `src/components/ShareDialog.tsx` is the UI and is loaded only when someone opens it. Unpaired quotation marks are removed from the excerpt, and CC BY-SA translations are credited on the image.

## Offline and install (PWA)

- `public/manifest.webmanifest` and `public/icons/` make the site installable. Icons are rendered from `scripts/icons/icon.html` with `npm run icons`.
- `public/sw.js` is the service worker, registered only in production builds (`src/lib/pwa.ts`). Pages go to the network first and fall back to the cached home page, which is the app shell and renders any chapter from cached data. `/assets/` files are cached once (their names are hashed); notes are network-first so updates show up; Scripture files are served from cache and refreshed in the background.
- When a new deploy changes the home page, old scripts and styles are removed from the cache.
- **Save the whole Bible** in Reading settings (`src/components/OfflineSettings.tsx`) downloads all 66 books and the current notes into the same cache.
- Bump `VERSION` in `sw.js` when you change caching rules; old caches are deleted when the new worker activates. Local `npm run dev` doesn't register the worker.

## Data formats

### Scripture: `public/data/bible/<bookId>.json`

```json
{
  "book": { "id": "john", "nameZh": "约翰福音", "nameEn": "John", "testament": "NT", "totalChapters": 21, "…": "…" },
  "chapters": [
    {
      "chapter": 1,
      "verses": [
        { "verse": 1, "zh_cuv": "太初有道…", "zh_ccb": "太初，道已经存在…", "en_bsb": "In the beginning was the Word…" }
      ]
    }
  ]
}
```

Each verse has one key per translation ID. Words in `[brackets]` (mostly in CUV) were supplied by the translators and are not in the original; the reader shows them dimmed.

### Commentary files

`public/data/commentaries/<bookId>_<chapter>.json`. Every text field is `{ "zh": "…", "en": "…" }`.

```json
{
  "bookId": "john",
  "chapter": 3,
  "generatedBy": { "model": "GitHub Copilot", "date": "2026-12-05", "guidelines": "cf0b8ea125" },
  "title": { "zh": "…", "en": "…" },
  "subtitle": { "zh": "…", "en": "…" },
  "readingTime": "4 min",
  "funOverview": { "zh": "…", "en": "…" },
  "qaList": [
    { "id": "q1", "tag": {}, "question": {}, "answer": {}, "relatedVerses": [3, 5] }
  ],
  "keyHighlights": [
    { "id": "h1", "verses": [16], "badge": {}, "title": {}, "note": {} }
  ],
  "verseNotes": [
    { "verse": 5, "word": "重生", "note": {} }
  ],
  "lifeTakeaway": { "zh": "…", "en": "…" }
}
```

- The schema (zod) and validation rules are in `scripts/lib/commentary.ts`; the matching frontend type is `src/types/commentary.ts`. Change both together.
- `generatedBy.guidelines` is a hash of the guidelines document used, for traceability.
- `index.json` lists the chapters that have notes (`["genesis_1", "john_3", …]`). Scripts regenerate it; don't edit it by hand.

## Scripts

| Command | Script | Purpose |
| --- | --- | --- |
| `npm run data` | `process_bible.py` | Build `public/data` from `raw_data/` |
| `npm run data:daily` | `daily_verses.ts` | Rebuild `daily-verses.json` after changing the verse list in the script or the Bible data |
| `npm run commentary:todo` | `todo_commentary.ts` | List chapters without notes |
| `npm run commentary:prompt` | `prompt_commentary.ts` | Print the full prompt for one chapter |
| `npm run commentary:import` | `import_commentary.ts` | Validate and save an AI reply |
| `npm run commentary:generate` | `generate_commentary.ts` | Generate notes with the Claude API |
| `npm run commentary:validate` | `validate_commentary.ts` | Validate all notes, show coverage |
| `npm run og-image` | `og/render.ts` | Render the share image |
| `npm run icons` | `icons/render.ts` | Render the app icons |
| `npm run search:dev` | (Pagefind) | Copy the search index into `public/` for `npm run dev`; run after `npm run build` |
| (runs in `build`) | `check_licenses.mjs`, `prerender.ts`, Pagefind | License guard; static pages, sitemap; search index |

The `.ts` scripts run directly on Node.js 24+ (native type stripping), with no build step. `npm run typecheck` checks both the site and the scripts.

`npm test` runs the unit tests with [Vitest](https://vitest.dev). They sit next to the code they test (`src/lib/*.test.ts`, `scripts/lib/*.test.ts`) and cover the pure logic: routing, reading plans, saved settings, feedback links, search result mapping, share-image line breaking, and the commentary validator, including a schema check of every notes file. Tests that need `window` or `localStorage` start with `// @vitest-environment jsdom`. CI runs them after the type check.
