# Media Import Guide

## Quick Start

To add media to the library, place supported files into the `add-on` directory. The application will detect and categorize content upon the next application restart.

## Automatic Detection

The system categorizes files using three criteria, in order of precedence:
1.  Directory location
2.  Filename patterns
3.  File extensions

## Recommended Organization

### Standard Structure
Maintaining a structured directory layout ensures optimal detection accuracy.

```text
add-on/
├── music/
│   └── Artist - Title.mp3
├── movies/
│   └── MovieTitle (Year).mkv
├── shows/
│   └── Show Name/
│       └── s01e01.mkv
├── podcasts/
│   └── Podcast Name Episode 1.mp3
└── audiobooks/
    └── Audiobook Title Chapter 1.mp3
```

## Content Categories

### Music
- **Directory:** `/music/`
- **Supported Formats:** .mp3, .flac, .wav, .m4a, .aac, .ogg, .opus, .wma
- **Naming Pattern:** `Artist - Title.mp3` or `Title (Artist).mp3`

### Movies
- **Directory:** `/movies/`
- **Detection:** Files in this directory or files matching quality tags (e.g., 1080p, 4K) in the root.
- **Naming Pattern:** `Title (Year).mkv`

### TV Shows
- **Directory:** `/shows/`
- **Requirement:** Must be organized into subdirectories by show name.
- **Detection Pattern:** `s01e01`, `S1E1`, `1x01`
- **Example:** `shows/The Office/s01e01.mkv`

### Podcasts
- **Directory:** `/podcasts/`
- **Detection:** Files in this directory or filenames containing "podcast" or "episode".

### Audiobooks
- **Directory:** `/audiobooks/`
- **Detection:** Files in this directory, or files with `.m4b` extension.

### Generic Videos
- **Directory:** `/videos/`
- **Description:** Video files that do not match Movie or TV Show criteria are placed in the "Videos" section.

## Library Synchronization

After adding or removing files:
1.  Close the application.
2.  Add or modify files in the `add-on` directory.
3.  Restart the application to initiate the scan.

## Troubleshooting

If files do not appear in the expected category:
- Verify the file is in the correct type directory.
- Ensure TV show episodes are within a named subdirectory.
- Confirm the file extension is supported.
- Check naming conventions for clear metadata extraction.
