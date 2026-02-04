# Directory Structure Guide

## Overview

The `add-on` directory serves as the centralized repository for all media content within the application. The system scans this directory to populate the media library.

## Directory Layout

The default directory structure is organized by media type:

```text
add-on/
├── music/          Audio tracks (MP3, FLAC, etc.)
├── podcasts/       Podcast episodes and series
├── audiobooks/     Audiobook chapters and books
├── movies/         Movie files (MP4, MKV, etc.)
├── shows/          TV show episodes (must be in subdirectories)
└── videos/         General video files
```

## File Categorization

### Audio Content

**Music** (`add-on/music/`)
- **Supported Formats:** .mp3, .flac, .wav, .m4a, .aac, .ogg
- **Behavior:** Files are processed as music tracks. Metadata (Artist, Title) is extracted from filenames or tags.
- **Library Location:** "Your Music"

**Podcasts** (`add-on/podcasts/`)
- **Supported Formats:** .mp3, .m4a, .ogg
- **Behavior:** Files are grouped by directory as series.
- **Library Location:** "Podcasts"

**Audiobooks** (`add-on/audiobooks/`)
- **Supported Formats:** .mp3, .m4a, .m4b, .ogg
- **Behavior:** Directories are treated as books; files within are treated as chapters.
- **Library Location:** "Audiobooks"

### Video Content

**Movies** (`add-on/movies/`)
- **Supported Formats:** .mp4, .mkv, .avi, .mov, .webm
- **Behavior:** Each file is treated as a standalone movie.
- **Library Location:** "Movies"

**TV Shows** (`add-on/shows/`)
- **Requirement:** Episodes must be located within a subdirectory named after the show (e.g., `shows/Breaking Bad/s01e01.mkv`).
- **Behavior:** Files are grouped by show and season.
- **Library Location:** "TV Shows"

**Videos** (`add-on/videos/`)
- **Supported Formats:** .mp4, .mkv, .avi, .mov, .webm
- **Behavior:** General video storage for content that does not fit into Movies or TV Shows.
- **Library Location:** "Videos"

## organization Guidelines

### Best Practices
- **Directory Usage:** Place files in the corresponding directory to ensure accurate categorization.
- **TV Shows:** Always use a subdirectory for each TV show.
- **Naming Conventions:** Use standard naming patterns (e.g., `Show Name - s01e01` or `s01e01`) to facilitate metadata detection.
- **Application State:** Restart the application after adding new files to trigger a library scan.

### Restrictions
- Do not modify the names of the default top-level directories (`music`, `movies`, etc.).
- Do not place TV show episodes directly in the root `shows/` directory; they requires a parent show directory.

## Detection Logic

The scanner determines content type using the following priority:

1.  **Directory Path:** Files located within specific default directories (e.g., `music/`) are automatically assigned that category.
2.  **Filename Pattern:** If the directory is ambiguous, patterns such as `s01e01` identify TV shows.
3.  **File Extension:** As a fallback, extension types differentiate audio (.mp3) from video (.mp4).

## Verifying Content

To view the detected files:
1.  Navigate to the "Add-On" section in the application sidebar.
2.  Review the statistics and file counts for each category.
3.  Access individual category pages (e.g., Music, Movies) to play content.
