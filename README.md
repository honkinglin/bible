<div align="center">

# 圣经微光 · Bible Insights

**A free, bilingual (Chinese–English) Bible reader with chapter-by-chapter study notes.**

[Live site](https://bible-ten-omega.vercel.app) · [Report a problem](https://github.com/honkinglin/bible/issues/new) · [Contributing](CONTRIBUTING.md)

English · [简体中文](README.zh-CN.md)

[![CI](https://github.com/honkinglin/bible/actions/workflows/ci.yml/badge.svg)](https://github.com/honkinglin/bible/actions/workflows/ci.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Notes: CC BY-SA 4.0](https://img.shields.io/badge/notes-CC%20BY--SA%204.0-lightgrey.svg)](LICENSE-CONTENT.md)

![Matthew 5 with the study notes panel open](docs/images/screenshot.png)

</div>

## What is this?

Many people want to read the Bible but get stuck on unfamiliar history, customs and hard passages. Bible Insights puts the full text in Chinese and English side by side, and adds plain-language notes for each chapter: a one-minute overview, the questions readers actually ask, key verses, word notes and everyday application.

The Scripture text comes word for word from established translations. The notes are written with AI help under [clear writing guidelines](docs/commentary-guidelines.md), checked automatically for wrong verse references, and open to correction by anyone.

## Features

- **The whole Bible, side by side**: 和合本 (CUV) and 当代译本 (CCB) in Chinese, Berean Standard Bible in English. Read bilingual, Chinese only or English only.
- **A home page to start from**: pick up where you left off or see today's plan, get suggestions for where to begin, a verse of the day, and all 66 books by category.
- **Bookmarks**: bookmark any verse and find them all on one page, newest first or in Bible order. Stored on your device, no account.
- **Reading plans**: the Bible in a year, the New Testament in 90 days, the Gospels in 30 days, or Psalms & Proverbs in 60 days. Mark chapters as read and pick up where you left off.
- **Search everything**: names, places, words or whole phrases, in Chinese or English, across all Scripture and notes. Press `/` or `⌘K`.
- **Study notes for each chapter**: overview, reader Q&A, highlights, word notes and takeaways, with verse links that jump to the text.
- **Made for reading**: paper, light and dark themes, four font sizes, a Chinese or English interface, and a bottom-sheet layout on phones.
- **Share verses as images**: pick a few verses, a style and a size, and get an image with the reference and a QR code back to the passage. Made for WeChat and other apps where links aren't clickable.
- **Works offline**: install it to your home screen like an app. Chapters you read are saved automatically, or save the whole Bible (about 5 MB) in one tap.
- **A link for every chapter and verse** (`/john/3`, `/john/3/16`), easy to bookmark and share. The site remembers where you stopped.
- **Fast and findable**: a fully static site, with every chapter prerendered as HTML for search engines and share previews.
- **Feedback built in**: every note has a "Report" link that opens a prefilled GitHub issue.

## Quick start

Requires Node.js 24 or newer.

```bash
git clone https://github.com/honkinglin/bible.git
cd bible
npm ci
npm run dev        # http://localhost:5173
```

```bash
npm run build      # checks licenses and notes, builds, prerenders → dist/
npm run preview    # serve the production build locally
```

## Documentation

| Guide | What it covers |
| --- | --- |
| [Writing commentary](docs/commentary.md) | Generating notes with GitHub Copilot, any chat AI or the Claude API; revising a chapter; checks |
| [Commentary guidelines](docs/commentary-guidelines.md) | The writing rules every note follows (in Chinese; also the AI's instructions) |
| [Bible translations](docs/translations.md) | Which translations are used, their licenses, and how the data is generated |
| [Deployment & SEO](docs/deployment.md) | Vercel / Cloudflare Pages, build checks, prerendering, sitemap, share image |
| [Architecture](docs/architecture.md) | Project layout, data formats, routing and scripts |

## Contributing

Corrections and improvements are welcome, whether it's a wrong note, a typo or code. The quickest way is the **有问题？/ Report** link next to any note on the site. See [CONTRIBUTING.md](CONTRIBUTING.md) for more.

## License

- **Code**: [MIT](LICENSE)
- **Study notes** (`public/data/commentaries/`) and site text: [CC BY-SA 4.0](LICENSE-CONTENT.md)
- **Bible text**: each translation keeps its own license. CUV and BSB are public domain; the Open Chinese Contemporary Bible is © Biblica, Inc., CC BY-SA 4.0. See [translations](docs/translations.md).
