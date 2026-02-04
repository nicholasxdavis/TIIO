const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs').promises;
const mm = require('music-metadata');

let mainWindow;
let splashWindow;

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 500,
    height: 350,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    webPreferences: {
      nodeIntegration: false
    }
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
}

function createWindow() {
  // Show splash screen
  createSplashWindow();

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    backgroundColor: '#121212',
    show: false, // Don't show until ready
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false,  // Required for local media file access
      allowRunningInsecureContent: false,
      experimentalFeatures: false
    },
    frame: false,  // Remove default frame for custom title bar
    titleBarStyle: 'hidden',
    transparent: false
  });

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173/index-full.html');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../index-full.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    setTimeout(() => {
      if (splashWindow) {
        splashWindow.close();
        splashWindow = null;
      }
      mainWindow.show();
      
      // Open DevTools in development
      if (process.env.NODE_ENV === 'development') {
        mainWindow.webContents.openDevTools();
      }
    }, 1500); // Show splash for at least 1.5s
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers for file system operations

// Select folder dialog
ipcMain.handle('dialog:selectFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (result.canceled) {
    return null;
  }
  
  return result.filePaths[0];
});

// Read directory contents
ipcMain.handle('fs:readDir', async (event, dirPath) => {
  try {
    const files = await fs.readdir(dirPath, { withFileTypes: true });
    return files.map(file => ({
      name: file.name,
      isDirectory: file.isDirectory(),
      path: path.join(dirPath, file.name)
    }));
  } catch (error) {
    console.error('Error reading directory:', error);
    throw error;
  }
});

const AUDIO_METADATA_EXTENSIONS = new Set([
  '.mp3',
  '.flac',
  '.m4a',
  '.aac',
  '.alac',
  '.wav',
  '.ogg',
  '.oga'
]);
const EMBEDDED_ART_EXTENSIONS = new Set([
  ...AUDIO_METADATA_EXTENSIONS,
  '.mp4',
  '.m4v',
  '.mov'
]);
const EMBEDDED_ART_MAX_FILE_SIZE = 500 * 1024 * 1024; // 500 MB safety limit

function normalizeGenre(genre) {
  if (!genre) return null;
  if (Array.isArray(genre)) {
    const first = genre.find((g) => typeof g === 'string' && g.trim().length > 0);
    return first ? first.trim() : null;
  }
  if (typeof genre === 'string') {
    return genre.split(/[,;|]/)[0]?.trim() || null;
  }
  return null;
}

function normalizeGenres(genre) {
  if (!genre) return [];
  if (Array.isArray(genre)) {
    return genre
      .map((g) => (typeof g === 'string' ? g.trim() : ''))
      .filter((g) => g.length > 0);
  }
  if (typeof genre === 'string') {
    return genre
      .split(/[,;|]/)
      .map((g) => g.trim())
      .filter((g) => g.length > 0);
  }
  return [];
}

function normalizeMoods(mood) {
  if (!mood) return [];
  if (Array.isArray(mood)) {
    return mood
      .map((m) => (typeof m === 'string' ? m.trim() : ''))
      .filter((m) => m.length > 0);
  }
  if (typeof mood === 'string') {
    return mood
      .split(/[,;|]/)
      .map((m) => m.trim())
      .filter((m) => m.length > 0);
  }
  return [];
}

function extractYear(common) {
  if (!common) return null;
  if (typeof common.year === 'number') {
    return common.year;
  }
  const dateValue = common.date || common.originaldate || common.releaseDate;
  if (dateValue instanceof Date) {
    return dateValue.getFullYear();
  }
  if (typeof dateValue === 'string') {
    const match = dateValue.match(/(\d{4})/);
    if (match) {
      return Number(match[1]);
    }
  }
  return null;
}

function extractRating(commonRating) {
  if (!commonRating) return null;
  if (Array.isArray(commonRating)) {
    const normalized = commonRating
      .map((entry) => {
        if (typeof entry === 'number') return entry;
        if (entry && typeof entry === 'object' && typeof entry.rating === 'number') {
          return entry.rating;
        }
        return null;
      })
      .filter((value) => typeof value === 'number');
    return normalized.length ? normalized[0] : null;
  }
  if (typeof commonRating === 'number') {
    return commonRating;
  }
  return null;
}

function parseKeyTag(common) {
  if (!common) return null;
  const keyCandidate =
    common.initialKey ||
    common.initialkey ||
    common.key ||
    (Array.isArray(common.comment)
      ? common.comment.find((item) => typeof item === 'string' && item.toLowerCase().includes('initialkey'))
      : null);
  if (!keyCandidate || typeof keyCandidate !== 'string') {
    return null;
  }

  const cleaned = keyCandidate
    .replace(/initialkey/i, '')
    .replace(/key/i, '')
    .replace(/[:=]/g, '')
    .trim();
  return cleaned.length ? cleaned : null;
}

function parseReplayGain(common, format) {
  const trackGain = common?.replaygain_track_gain;
  if (typeof trackGain === 'number') {
    return trackGain;
  }
  if (typeof trackGain === 'string') {
    const match = trackGain.match(/-?\d+(?:\.\d+)?/);
    if (match) {
      return Number(match[0]);
    }
  }
  if (typeof format?.replayGain === 'number') {
    return format.replayGain;
  }
  return null;
}

function deriveEnergy(common, format) {
  const bpm = typeof common?.bpm === 'number' && common.bpm > 0 ? common.bpm : null;
  const loudness = typeof format?.loudness === 'number' ? format.loudness : null;
  const replayGain = parseReplayGain(common, format);

  let energy = null;

  if (typeof loudness === 'number') {
    // Normalize loudness (negative LUFS) into 0..1 range.
    energy = 1 - Math.min(Math.max((loudness + 60) / 60, 0), 1);
  } else if (typeof replayGain === 'number') {
    energy = 1 - Math.min(Math.max((replayGain + 12) / 24, 0), 1);
  }

  if (energy === null && bpm) {
    energy = Math.min(bpm / 200, 1);
  }

  if (energy === null) {
    return null;
  }

  return Number(energy.toFixed(3));
}

async function extractAudioMetadata(filePath, ext, size) {
  const shouldParseAudio = AUDIO_METADATA_EXTENSIONS.has(ext);
  const shouldExtractCover = EMBEDDED_ART_EXTENSIONS.has(ext);
  if (!shouldParseAudio && !shouldExtractCover) {
    return {};
  }
  if (typeof size === 'number' && size > EMBEDDED_ART_MAX_FILE_SIZE) {
    return {};
  }

  try {
    const metadata = await mm.parseFile(filePath, {
      duration: true,
      skipCovers: !shouldExtractCover
    });
    const { common = {}, format = {} } = metadata || {};
    let embeddedCover = null;
    if (shouldExtractCover) {
      const pictures = common?.picture;
      if (Array.isArray(pictures) && pictures.length > 0) {
        const primary = pictures[0];
        if (primary?.data && primary.data.length > 0) {
          const formatType = primary.format || 'image/jpeg';
          const base64 = primary.data.toString('base64');
          embeddedCover = `data:${formatType};base64,${base64}`;
        }
      }
    }

    if (!shouldParseAudio) {
      return { embeddedCover };
    }

    const durationSeconds = typeof format.duration === 'number' ? Number(format.duration.toFixed(3)) : null;
    const bpm = typeof common.bpm === 'number' ? common.bpm : null;
    const energy = deriveEnergy(common, format);
    const keyTag = parseKeyTag(common);
    const genres = normalizeGenres(common.genre);
    const moods = normalizeMoods(common.mood);
    const primaryGenre = normalizeGenre(common.genre);
    const rating = extractRating(common.rating);
    const year = extractYear(common);
    const bitRate = typeof format.bitrate === 'number' ? Math.round(format.bitrate / 1000) : null;
    const sampleRate = typeof format.sampleRate === 'number' ? Math.round(format.sampleRate) : null;

    const audio = {
      durationSeconds,
      durationMs: durationSeconds ? Math.round(durationSeconds * 1000) : null,
      bpm,
      key: keyTag,
      energy,
      genres,
      primaryGenre,
      moods,
      rating,
      year,
      replayGain: parseReplayGain(common, format),
      loudness: typeof format.loudness === 'number' ? format.loudness : null,
      sampleRate,
      bitRate,
      codec: format.codec || null,
      channels: typeof format.numberOfChannels === 'number' ? format.numberOfChannels : null,
      lossless: format.lossless ?? null,
      analyzerVersion: '1.0.0'
    };

    return { embeddedCover, audio };
  } catch (error) {
    console.warn(`Audio metadata extraction failed for ${filePath}:`, error.message);
    return {};
  }
}

// Scan folder recursively for media files
ipcMain.handle('fs:scanFolder', async (event, folderPath, extensions = []) => {
  const mediaFiles = [];

  async function scanRecursive(currentPath) {
    try {
      const items = await fs.readdir(currentPath, { withFileTypes: true });

      for (const item of items) {
        const fullPath = path.join(currentPath, item.name);

        if (item.isDirectory()) {
          await scanRecursive(fullPath);
        } else if (item.isFile()) {
          const ext = path.extname(item.name).toLowerCase();
          if (extensions.length === 0 || extensions.includes(ext)) {
            const stats = await fs.stat(fullPath);
            const fileInfo = {
              name: item.name,
              path: fullPath,
              size: stats.size,
              extension: ext
            };
            try {
              const { embeddedCover, audio } = await extractAudioMetadata(fullPath, ext, stats.size);
              if (embeddedCover) {
                fileInfo.embeddedCover = embeddedCover;
              }
              if (audio) {
                fileInfo.audio = audio;
              }
            } catch (metadataError) {
              console.warn(`Metadata processing failed for ${fullPath}:`, metadataError);
            }

            mediaFiles.push(fileInfo);
          }
        }
      }
    } catch (error) {
      console.error(`Error scanning ${currentPath}:`, error);
    }
  }
  
  await scanRecursive(folderPath);
  return mediaFiles;
});

// Get file info
ipcMain.handle('fs:getFileInfo', async (event, filePath) => {
  try {
    const stats = await fs.stat(filePath);
    return {
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime,
      isDirectory: stats.isDirectory(),
      isFile: stats.isFile()
    };
  } catch (error) {
    console.error('Error getting file info:', error);
    throw error;
  }
});

ipcMain.handle('fs:readFile', async (_event, filePath, options = {}) => {
  const { encoding = 'utf-8' } = options || {};
  try {
    return await fs.readFile(filePath, { encoding });
  } catch (error) {
    console.error('Error reading file:', filePath, error);
    throw error;
  }
});

ipcMain.handle('fs:writeFile', async (_event, filePath, data, options = {}) => {
  try {
    const { encoding = 'utf-8' } = options || {};
    if (encoding === 'base64') {
      const buffer = Buffer.from(data, 'base64');
      await fs.writeFile(filePath, buffer);
    } else {
      await fs.writeFile(filePath, data, { encoding });
    }
    return true;
  } catch (error) {
    console.error('Error writing file:', filePath, error);
    throw error;
  }
});

ipcMain.handle('fs:ensureDir', async (_event, dirPath) => {
  try {
    await fs.mkdir(dirPath, { recursive: true });
    return true;
  } catch (error) {
    console.error('Error ensuring directory:', dirPath, error);
    throw error;
  }
});

// Check if path exists
ipcMain.handle('fs:exists', async (event, filePath) => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
});

// Get app path (for accessing resources)
ipcMain.handle('app:getPath', async (event, name) => {
  return app.getPath(name);
});

ipcMain.handle('app:getResourcePath', async (_event, relativePath = '') => {
  const basePath = app.isPackaged
    ? process.resourcesPath
    : path.resolve(__dirname, '..');
  return path.resolve(basePath, relativePath);
});

ipcMain.handle('app:getAddOnPath', async () => {
  const basePath = app.isPackaged
    ? process.resourcesPath
    : path.resolve(__dirname, '..');
  return path.resolve(basePath, 'add-on');
});

// Open external link
ipcMain.handle('shell:openExternal', async (event, url) => {
  const { shell } = require('electron');
  return shell.openExternal(url);
});

// Window controls
ipcMain.on('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window:maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window:close', () => {
  if (mainWindow) mainWindow.close();
});

