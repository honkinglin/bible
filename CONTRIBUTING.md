# Contributing

Thank you for helping make Bible Insights more useful. 中文读者：欢迎用中文提 Issue 或 PR。

## Report a problem in the notes

The easiest way: click **有问题？/ Report** next to any note on the site. It opens a GitHub issue with the chapter, section and quoted text already filled in. Just say what's wrong and, if you can, why (related passages or references help).

You can also [open an issue](https://github.com/honkinglin/bible/issues/new) directly, for anything from a typo to a feature idea.

Please keep in mind:

- The notes are an open study aid, not the final word. Christians read some passages differently. On disputed questions the notes aim to present the main views fairly instead of picking one (see the [guidelines](docs/commentary-guidelines.md)).
- The Scripture text itself is reproduced exactly from published translations, so we can't change wording there. Data errors (a missing or misplaced verse) are bugs, though, so please report them.

## Improve or add notes

Notes are generated and revised with AI under the [commentary guidelines](docs/commentary-guidelines.md). See [Writing commentary](docs/commentary.md) for the tools. In short:

1. Generate or revise the chapter (`/commentary` or `/revise-commentary` in Copilot, or `commentary:prompt` + `commentary:import` with any chat AI).
2. Read it against the chapter text, and fix anything inaccurate.
3. `npm run commentary:validate` must pass with no errors.
4. Open a pull request with one book or a few chapters per PR.

Don't edit files in `public/data/commentaries/` without validating them, and never edit `index.json` by hand.

## Code changes

```bash
npm ci
npm run dev          # http://localhost:5173
npm run typecheck    # site + scripts
npm test             # unit tests (npm run test:watch while editing)
npm run build        # runs every check the deployment runs
npm run search:dev   # after a build: makes search work in npm run dev
```

- Keep pull requests focused, and describe what you changed and how you checked it.
- UI changes: check light, paper and dark themes, and a phone-sized screen.
- Don't add copyrighted Bible translations to the repository or the build. The build blocks them on purpose ([why](docs/translations.md)).

## License of contributions

By contributing, you agree that code is licensed under [MIT](LICENSE) and notes and site text under [CC BY-SA 4.0](LICENSE-CONTENT.md).
