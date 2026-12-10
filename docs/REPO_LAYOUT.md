# Repository Layout

The studio, practice materials and utilities live in separate directories.

- `app/`
  - the typing program itself
- `content/`
  - content packages, generated datasets, and local audio assets
- `scripts/`
  - content import and build utilities

## App

- `app/site/studio/`
  - the enhanced typing UI, input and scoring engine, bilingual lesson library and progress views
- `app/site/classic.html`
  - the original player

## Content Packages

At runtime, the app should be configured with the URL of `content.json` and resolve relative `audio_url` values from there.

- `content/jhs1_typing_500/`
  - bundled 500-sentence course with Japanese meanings, study notes and recordings
- `content/jhs1_typing_500/source/`
  - source CSV for the 500-sentence package

## Tools

- `scripts/build_static_site.py`
  - builds the studio, offline worker and bundled course into `dist/`
- `scripts/dev_server.py`
  - serves `app/site` locally and exposes local content packages under `/content/`
- `scripts/build_jhs1_typing_500_dataset.py`
  - rebuilds the 500-sentence dataset from its source CSV

## Common Commands

```bash
npm run dev
npm run build
```
