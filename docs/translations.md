# Bible translations

The site only publishes translations that are in the public domain or openly licensed.

| ID | Translation | License | Requirements |
| --- | --- | --- | --- |
| `zh_cuv` | 新标点和合本 Chinese Union Version ([eBible.org](https://ebible.org/find/details.php?id=cmn-cu89s)) | Public domain | None |
| `zh_ccb` | 圣经当代译本开放资源 Open Chinese Contemporary Bible ([open.bible](https://open.bible)) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), © Biblica, Inc. | Show the copyright notice verbatim (done at the bottom of every chapter). Data files containing CCB text are shared under CC BY-SA 4.0. Don't alter the text or remove the Biblica® trademark. |
| `en_bsb` | Berean Standard Bible | Public domain (since 2023) | None |

CUV and BSB are the defaults. Readers can switch the Chinese text to CCB in the settings menu.

CCB is a dynamic translation that often combines neighbouring verses (143 places). Where that happens, the reader shows "see the previous verse".

## Generating the data

`scripts/process_bible.py` reads the source files in `raw_data/` and writes `public/data/`:

```bash
npm run data
```

This writes:

- `public/data/books.json`: the 66 books, with Chinese and English names, categories and chapter counts
- `public/data/translations.json`: the translations included, with their license metadata
- `public/data/bible/<bookId>.json`: the text of each book, one object per verse, keyed by translation ID

Translations are registered in the `TRANSLATIONS` table at the top of the script. To add one, add an entry with its loader, license and notice, then run `npm run data`.

## Copyrighted translations (local use only)

The script can also include 圣经新译本 (CNVS) and the NIV for personal study:

```bash
python3 scripts/process_bible.py --include-licensed
```

These are marked `licensed: true` and must never be deployed:

- Their source files (`raw_data/zh_cnvs.json`, `raw_data/en_niv.json`) are in `.gitignore`.
- `npm run build` first runs `scripts/check_licenses.mjs`, which stops the build if any licensed translation is in `public/data`.

Run `npm run data` again before building to go back to the public set.
