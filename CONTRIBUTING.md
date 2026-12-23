# Contributing

Thank you for helping. Small fixes can go straight to a pull request. For a new feature, open an issue first so nobody
builds something that will not be merged.

## Set up

Follow "Build from source" in the [README](README.md), then read [docs/architecture.md](docs/architecture.md).

| Command | What it checks |
|---|---|
| `npm run check` | Types and the tests of the agent, safety rules and providers. No screen needed |
| `npm run smoke` | Opens the built app with a throwaway profile, visits every page and saves pictures in `smoke/` |
| `npm run pictures` | Draws the pictures in `docs/images` again, from the real pages with an invented person's settings |
| `npm run test:helper` | The native helper against a small test window |
| `npm run test:tasks` | Whole tasks in the test window, with a scripted model |

The last two use the real mouse and keyboard for up to a minute. On a Mac, the terminal you run them from needs Screen
Recording and Accessibility.

If the project is in a folder that iCloud syncs, signing the Mac package fails. Package to another folder:
`npm run package -- -c.directories.output=/tmp/asku-pilot`.

## What we look for

* **Safety rules live in code.** A change to `src/core/safety.ts` needs a test for what it now stops, and one for what
  it still lets through.
* **Both systems.** A new helper method goes into `docs/helper-protocol.md`, the Swift helper and the C# helper. If you
  can test only one, say so in the pull request.
* **Speed.** Every call to a model costs a second or more. Prefer work the app can do without one.
* **No runtime dependencies.** The app ships none, which keeps it small and easy to review.
* **Words.** Text in the app is short, plain and polite, and says what to do next.

By contributing you agree that your work is under the [MIT license](LICENSE). Artwork is covered by [BRAND.md](BRAND.md).
Please follow the [code of conduct](CODE_OF_CONDUCT.md).
