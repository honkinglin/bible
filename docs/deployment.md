# Deployment & SEO

Bible Insights is a static site. `npm run build` writes everything to `dist/`.

## What the build does

1. **License check** (`scripts/check_licenses.mjs`): stops if a copyrighted translation is in `public/data`. See [translations](translations.md).
2. **Commentary validation** (`scripts/validate_commentary.ts`): stops on any error in the notes. See [writing commentary](commentary.md#checks).
3. **Type check and Vite build.**
4. **Prerender** (`scripts/prerender.ts`): see below.
5. **Search index** (Pagefind): indexes the prerendered chapter pages into `dist/pagefind/`. See [architecture](architecture.md#search).

If any step fails, nothing is deployed. GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs the same checks on every push and pull request.

## Vercel (recommended)

Import the GitHub repository in Vercel. [`vercel.json`](../vercel.json) already sets:

- the install and build commands and the `dist` output directory
- `cleanUrls`, so `dist/john/3.html` is served at `/john/3`
- a rewrite from verse links (`/john/3/16`) to the chapter page, so shared verse links get the chapter's preview card
- a single-page-app fallback for other paths
- cache headers for `/data` and `/assets`

The Node.js version comes from `engines` in `package.json`. Every push to `main` deploys automatically.

**Analytics.** The site counts page views with Vercel Web Analytics (cookieless; see `src/lib/analytics.ts`). Turn it on once in the Vercel project under **Analytics → Enable**. Verse links are counted as their chapter. Local development sends nothing, and on other hosts the script simply fails to load.

## Cloudflare Pages

Build command `npm run build`, output directory `dist`. Cache headers are in [`public/_headers`](../public/_headers). Verse links work, but load the generic page first, so their share preview shows the site's default card.

## Prerendering

The site is a single-page app, but search engines like Baidu, and share previews on most platforms, don't run JavaScript. So after the Vite build, `scripts/prerender.ts` writes a static HTML page for every chapter (1,189), the home page and the About page. Each page has:

- a title, description and canonical URL
- Open Graph and Twitter card tags
- the chapter text (CUV + BSB) and, where they exist, the notes (overview, reader Q&A, takeaway)
- links to the previous and next chapter; the home page lists all 66 books

When the app loads, React replaces this content with the full reader. The script also writes `sitemap.xml`, `robots.txt` and a `404.html` (the app, marked `noindex`).

### Site URL

Canonical URLs, the sitemap and share images need the full site address. The script uses, in order:

1. the `SITE_URL` environment variable, e.g. `https://bible.example.com`
2. `VERCEL_PROJECT_PRODUCTION_URL`, which Vercel provides automatically during builds

If you add a custom domain, set `SITE_URL` in the Vercel project's environment variables. Local builds without either variable skip only the tags that need a full URL.

After deploying, you can submit `https://<your-domain>/sitemap.xml` to [Google Search Console](https://search.google.com/search-console) and [百度搜索资源平台](https://ziyuan.baidu.com/).

## Share image

`public/og.png` (1200×630) is the preview image for every page. It is rendered from [`scripts/og/card.html`](../scripts/og/card.html). After editing the card, run:

```bash
npm run og-image    # needs Google Chrome installed; set CHROME=/path/to/chrome elsewhere
```
