Media Library Structure Guide
==============================

Overview
--------

TIIO scans the `add-on/` folder (and any custom folders you configure in Electron) to build your local media library. The scanner now understands both “flat” files and deeply nested collections for **Audiobooks**, **Podcasts**, and **TV Shows**. This guide explains how to organize your content so it is detected reliably.

General Rules
-------------

- File paths are normalized on Windows, macOS, and Linux—use either `\` or `/` in folder names.
- Valid media files must use one of the supported extensions:
  - Audio: `.mp3`, `.m4a`, `.ogg`, `.wav`, `.flac`, `.aac`
  - Audiobook extras: `.m4b`
  - Video: `.mp4`, `.webm`, `.mov`, `.avi`, `.mkv`, `.wmv`, `.flv`
- Mixed single files and grouped folders are supported side-by-side.
- Deep folder structures are allowed; the scanner will walk every nested directory.

TV Shows
--------

- Base folder: `add-on/shows/`
- Recommended structure: `add-on/shows/Show Name/Season 01/EpisodeFile.mkv`
- The scanner extracts:
  - Show name from the top-level folder under `shows/`.
  - Season number from any folder that matches `Season X`, `S X`, or similar.
  - Episode number from the filename (`S01E05`, `1x05`, `Episode 5`, etc.).
- Deep nesting is supported. Example:

  ```
  add-on/shows/The Expanse/Season 02/Extras/Behind the Scenes/expanse-s02e00.mp4
  ```

Audiobooks
----------

- Base folder: `add-on/audiobooks/`
- You can drop a single `.mp3`/`.m4b` file directly in the root **or** create a collection folder.
- Collections use the first directory below `audiobooks/` as the audiobook title. All nested files become chapters.
- You can nest as deep as you like; the intermediate folders (e.g. `Part 1`, `Disc 2`) are recorded as chapter groups.
- Example structures:

  ```
  add-on/audiobooks/The Hobbit/Part 1/Chapter 01.mp3
  add-on/audiobooks/Dune.m4b
  ```

Podcasts
--------

- Base folder: `add-on/podcasts/`
- Single-episode drops work (a lone `.mp3` in the root becomes a standalone episode).
- A folder under `podcasts/` becomes a series; every file inside (at any depth) is grouped as an episode.
- Season folders (e.g. `Season 3`) and other nested directories are supported.
- Example structures:

  ```
  add-on/podcasts/Tech Talk/Season 3/Episode 01.mp3
  add-on/podcasts/StandaloneSpecial.mp3
  ```

Mixed Content & Custom Folders
------------------------------

- Custom folders added through the Electron “Your Uploads” manager inherit the same rules. As long as the path contains `audiobooks`, `podcasts`, or `shows`, the scanner will categorize accordingly.
- Files outside the known category folders fall back to extension-based detection (videos go to the Videos page, audio to Music).

Deep Folder Behavior
--------------------

- There is no depth limit. The scanner recurses until it collects all supported files.
- The relative path (after the category folder) is used to determine series/collection names and optional group labels:
  - For audiobooks, intermediate folders become `chapterGroup` labels in the UI.
  - For podcasts, intermediate folders are ignored for grouping, but the top-level folder becomes the series name.
- Paths are case-insensitive when matching category folders.

UI Behavior
-----------

- Podcast and audiobook collections appear as cards in their respective pages. Clicking a collection opens a detail screen showing all episodes/chapters.
- Single files (no surrounding folder) still play instantly from the grid.
- Watch/progress tracking works for every episode or chapter, regardless of depth.

Tips
----

- Use clear folder names (e.g. `Season 01`, `Disc 2`) so progress screens look good.
- Keep file names descriptive—these drive the episode/chapter titles shown in TIIO.
- If something is miscategorized, confirm the path includes the right marker folder (`audiobooks`, `podcasts`, or `shows`) and that the file extension is supported.

Need Help?
----------

- Check `add-on/HOW_TO_ADD_MEDIA.md` for quick-start steps.
- Run the in-app “Rescan Library” action after reorganizing your folders.
- Still stuck? Drop a note in the project issue tracker with the exact folder layout you’re using.
