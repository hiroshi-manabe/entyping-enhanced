# Course packages

The bundled [500 English sentences](jhs1_typing_500/content.json) course contains 500 prompts across 10 units and 50 parts. Each prompt has a Japanese meaning, study note and recording. The studio also includes keyboard foundations in its built-in catalog.

## Loading a course

In the lesson library, choose **Manage sources** and enter the URL of a course JSON file. The file contains a `content` object with a stable `id` and a `units` array. Units contain `parts`, and parts contain `items`. Each item has English `text` and may include a Japanese meaning in `ja`, a `study_note`, and an `audio_url`. Relative recording paths resolve against the JSON URL.

For local development, place a package in its own subdirectory of `content/` and start the development server. The public static build packages the 500-sentence dataset. A live installation can register additional course URLs through the library.
