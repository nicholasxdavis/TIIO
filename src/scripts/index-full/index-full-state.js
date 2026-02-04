// --- STATE & CONFIG ---
    const defaultLyricProviderSettings = () => ({
lyricsOvh: { enabled: true },
lrclib: { enabled: true },
genius: {
    enabled: true,
    clientId: 'bOlTu9Nd4NKoyOS_CXg_G4skWiY6mb-KaVcRflmDnVyP39UgOnnMuahaZGHPNZ3u',
    clientSecret: 'U2Rr5TXmKAQZWSsNAG_IV500XFgG7Rt7D6mbRblys9x1zXR0K9kN5qTp14atXcUSMOGmyKdC66C0NnCTbudTyQ',
    accessToken: 'fmL1a4Gt6eW99jEqpDt447LIBL-mbSHuUI6kjrAY464-jLb8W-fjrYSglSlGWf5N'
}
    });

const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

const appState = { 
currentPage: 'home', 
currentTrackIndex: 0, 
currentTrackId: null,
isPlaying: false, 
tracks: [], // Current playing queue
videos: [], 
movies: [], 
shows: {}, // {showName: {episodes: [{season, episode, file, watched}]}}
audiobooks: [], 
podcasts: [],
audiobookChapters: [],
podcastEpisodes: [],
allMedia: [], // Combined collection
favorites: new Set(), 
playlists: {}, // {name: {tracks: [], folder: '', description: '', cover: '', createdAt, updatedAt}}
playlistOrder: [],
folders: {}, // {name: {path: '', playlists: [], description: '', mediaCount: 0, lastScanned: null}}
recentTracks: [], 
volume: 0.8,
lastVolume: 80,
theme: 'dark', 
isShuffled: false, 
originalTrackOrder: [], // Original unshuffled order
musicLibrary: [],
artistLibrary: [],
artistLookup: {},
artistNameLookup: {},
currentArtistProfile: null,
previousPageBeforeArtistProfile: null,
artistRemoteTopSongs: {},
artistRemoteTopSongsStatus: {},
artistRemoteTopSongsRequests: {},
searchQuery: '', 
autoplayEnabled: true,
cookiesEnabled: true,
currentMediaType: 'audio',
coverGenerator: null,
trackCovers: {},
pendingTrackCover: null,
viewMode: 'grid', // 'grid', 'list', 'compact'
repeatMode: 'off', // 'off', 'one', 'all'
playbackSpeed: 1,
draggedItem: null,
dragOverIndex: null,
draggedPlaylist: null,
activePlaylistOptions: null,
draggedPlaylistTrackIndex: null,
playlistAddTracks: null,
watchProgress: {}, // {mediaId: {currentTime: number, duration: number, lastWatched: timestamp}}
searchFilter: 'all',
recentSearches: [],
searchResults: null,
pageHistory: [],
previousPageBeforeSearch: null,
lastDetailFallback: 'home',
activePlaylist: null,
activeCollectionQueue: null,
omdbKey: '',
lyricProviders: defaultLyricProviderSettings(),
lastScanTimestamp: null,
fetchedCovers: {},
fetchedLyrics: {},
artistProfileSearch: '',
activePlaybackContext: 'idle',
lastPlaybackInterruption: null
    };
    let contextMenuTrackData = null;
    let howlInstance = null; // Howler.js audio instance
    let plyrInstance = null; // Plyr video instance
    appState.audioFeatures = appState.audioFeatures || {};
    appState.autoCollections = appState.autoCollections || { playlists: [], radios: [] };
    appState.autoCollectionMeta = appState.autoCollectionMeta || { lastGeneratedAt: null, nextRefreshAt: null };
    appState.autoCollectionSettings = appState.autoCollectionSettings || {
        enabled: true,
        minTrackRequirement: 10,
        batchSize: 5,
        refreshIntervalMs: WEEK_IN_MS,
        playlistTargetLength: 16,
        radioTargetLength: 26
    };
    
    // Initialize Dexie Database for persistent storage
    const db = new Dexie('TIIOMediaPlayer');
    db.version(1).stores({
userdata: 'key',
playlists: 'name, tracks, description, cover',
folders: 'name, path, mediaCount, lastScanned',
favorites: 'id',
recentTracks: '++id, trackId, timestamp',
watchProgress: 'mediaId, currentTime, duration, lastWatched'
    });
    db.version(2).stores({
metadata: '&mediaKey'
    });
    db.version(3).stores({
metadata: '&mediaKey',
covers: '&mediaKey',
lyrics: '&mediaKey'
    });
    db.version(4).stores({
metadata: '&mediaKey',
covers: '&mediaKey',
lyrics: '&mediaKey',
audioFeatures: '&mediaKey',
autoCollections: '&id'
    });

    
    // Media file extensions
    const MEDIA_TYPES = {
audio: ['.mp3', '.m4a', '.ogg', '.wav', '.flac', '.aac'],
video: ['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv', '.wmv', '.flv'],
audiobook: ['.mp3', '.m4b', '.m4a', '.ogg'],
podcast: ['.mp3', '.m4a', '.ogg']
    };

    const LYRICS_EXTENSIONS = ['.lrc', '.lrcx', '.qrc', '.krc', '.trc', '.ylrc', '.txt'];

    const lyricsState = {
trackId: null,
lines: [],
domNodes: [],
hasTiming: false,
currentIndex: -1,
loading: false,
error: null,
source: null,
panelOpen: false
    };

    const lyricsCache = new Map();
    let voiceDetector = null;

const PODCAST_CATEGORY_SET = new Set(['podcast', 'podcastepisode', 'podcast_episode']);
const AUDIOBOOK_CATEGORY_SET = new Set(['audiobook', 'audiobookchapter', 'audiobook_chapter']);

function isPodcastOrAudiobookMedia(media) {
if (!media) return false;
const category = (media.category || '').toLowerCase();
const collectionType = (media.collectionType || '').toLowerCase();
return PODCAST_CATEGORY_SET.has(category)
    || AUDIOBOOK_CATEGORY_SET.has(category)
    || PODCAST_CATEGORY_SET.has(collectionType)
    || AUDIOBOOK_CATEGORY_SET.has(collectionType);
}

function isMusicLibraryMedia(media) {
if (!media) return false;
if (isPodcastOrAudiobookMedia(media)) return false;
const mediaType = (media.type || '').toLowerCase();
const category = (media.category || '').toLowerCase();
if (mediaType === 'video' || category === 'video') return false;
if (mediaType === 'audio') return true;
if (category === 'music') return true;
return !mediaType && !category;
}

    function resetLyricsState() {
lyricsState.lines = [];
lyricsState.domNodes = [];
lyricsState.hasTiming = false;
lyricsState.currentIndex = -1;
lyricsState.error = null;
lyricsState.source = null;
lyricsState.loading = false;
    }

    function updateLyricsHeader(track) {
const titleEl = document.getElementById('lyricsPanelTitle');
const artistEl = document.getElementById('lyricsPanelArtist');
if (!titleEl || !artistEl) return;

if (track) {
    titleEl.textContent = track.name || 'Unknown Track';
    artistEl.textContent = track.artist || 'Unknown Artist';
} else {
    titleEl.textContent = 'Select a song';
    artistEl.textContent = 'Play something to view lyrics';
}
    }

    function updateLyricsSourceLabel() {
const labelEl = document.getElementById('lyricsSourceLabel');
if (!labelEl) return;

if (lyricsState.loading) {
    labelEl.textContent = 'Searching for lyrics...';
    labelEl.removeAttribute('title');
    return;
}

if (lyricsState.error) {
    labelEl.textContent = lyricsState.error;
    labelEl.removeAttribute('title');
    return;
}

if (lyricsState.source) {
    const { name, path, url, type } = lyricsState.source;
    const displayName = name || 'Unknown';
    if (type === 'remote') {
        labelEl.textContent = `Source: ${displayName} (downloaded)`;
        if (url) {
            labelEl.title = url;
        } else if (path) {
            labelEl.title = path;
        } else {
            labelEl.removeAttribute('title');
        }
    } else {
        labelEl.textContent = `Source: ${displayName}`;
        if (path) {
            labelEl.title = path;
        } else {
            labelEl.removeAttribute('title');
        }
    }
} else if (lyricsState.lines.length) {
    labelEl.textContent = 'Lyrics loaded';
    labelEl.removeAttribute('title');
} else {
    labelEl.textContent = 'No lyrics detected';
    labelEl.removeAttribute('title');
}
    }

    function renderLyricsContent() {
const statusEl = document.getElementById('lyricsStatus');
const container = document.getElementById('lyricsLines');
if (!statusEl || !container) return;

container.innerHTML = '';
lyricsState.domNodes = [];

if (lyricsState.loading) {
    statusEl.textContent = 'Searching for lyrics...';
    statusEl.style.display = 'block';
    updateLyricsSourceLabel();
    return;
}

if (lyricsState.error) {
    statusEl.textContent = lyricsState.error;
    statusEl.style.display = 'block';
    updateLyricsSourceLabel();
    return;
}

if (!lyricsState.lines.length) {
    statusEl.textContent = 'No lyrics available for this track.';
    statusEl.style.display = 'block';
    updateLyricsSourceLabel();
    return;
}

statusEl.style.display = 'none';
const fragment = document.createDocumentFragment();
lyricsState.lines.forEach((line, index) => {
    const lineEl = document.createElement('div');
    lineEl.className = 'lyrics-line';
    lineEl.dataset.index = String(index);
    lineEl.textContent = line.text || '';
    fragment.appendChild(lineEl);
    lyricsState.domNodes.push(lineEl);
});
container.appendChild(fragment);
updateLyricsSourceLabel();
    }

    function updateLyricsToggleUI() {
const btn = document.getElementById('lyricsToggleBtn');
if (!btn) return;
const hasLyrics = lyricsState.lines.length > 0;
const isLoading = !!lyricsState.loading;
const panelOpen = !!lyricsState.panelOpen;
const icon = document.getElementById('lyricsToggleIcon');

btn.classList.toggle('lyrics-open', panelOpen);
btn.classList.toggle('lyrics-loading', isLoading);
btn.classList.toggle('lyrics-unavailable', !isLoading && !hasLyrics);
btn.classList.toggle('lyrics-ready', !isLoading && hasLyrics);

const shouldDisable = !panelOpen && (isLoading || !hasLyrics);
btn.disabled = shouldDisable;
btn.classList.toggle('lyrics-disabled', shouldDisable || (!hasLyrics && !panelOpen));

if (panelOpen) {
    btn.disabled = false;
    btn.classList.remove('lyrics-disabled');
}

btn.setAttribute('aria-disabled', btn.disabled ? 'true' : 'false');
if (isLoading) {
    btn.setAttribute('aria-busy', 'true');
} else {
    btn.removeAttribute('aria-busy');
}

if (icon) {
    icon.style.opacity = btn.disabled ? '0.7' : '1';
}

if (isLoading) {
    btn.setAttribute('title', 'Searching for lyrics...');
} else if (hasLyrics) {
    btn.setAttribute('title', panelOpen ? 'Hide lyrics' : 'Show lyrics');
} else {
    btn.setAttribute('title', 'No lyrics found');
}
    }

    function updateLyricHighlight(currentTime = 0) {
if (!lyricsState.lines.length || lyricsState.domNodes.length !== lyricsState.lines.length) {
    return;
}

if (!lyricsState.hasTiming) {
    return;
}

const lines = lyricsState.lines;
const tolerance = 0.2;
let targetIndex = Math.max(0, lyricsState.currentIndex);

for (let i = targetIndex; i < lines.length; i++) {
    if (currentTime + tolerance >= lines[i].time) {
        targetIndex = i;
    } else {
        break;
    }
}

if (currentTime + tolerance < lines[targetIndex].time) {
    for (let i = targetIndex; i >= 0; i--) {
        if (currentTime + tolerance >= lines[i].time) {
            targetIndex = i;
            break;
        }
        targetIndex = i;
    }
}

if (targetIndex === lyricsState.currentIndex) {
    return;
}

lyricsState.domNodes.forEach((node, idx) => {
    node.classList.toggle('active', idx === targetIndex);
    node.classList.toggle('past', idx < targetIndex);
});

lyricsState.currentIndex = targetIndex;

if (lyricsState.panelOpen) {
    const container = document.getElementById('lyricsLines');
    const activeNode = lyricsState.domNodes[targetIndex];
    if (container && activeNode) {
        const offset = activeNode.offsetTop - container.clientHeight / 2 + activeNode.clientHeight;
        container.scrollTo({
            top: Math.max(offset, 0),
            behavior: 'smooth'
        });
    }
}

if (lyricsState.hasTiming && voiceDetector && typeof voiceDetector.setLyricSchedule === 'function') {
    voiceDetector.setLyricSchedule(lines);
}
    }

    function syncVoiceDetectorSchedule() {
if (lyricsState.hasTiming && voiceDetector && typeof voiceDetector.setLyricSchedule === 'function') {
    voiceDetector.setLyricSchedule(lyricsState.lines || []);
}
    }

    function toggleLyricsPanel(forceState) {
const shouldOpen = typeof forceState === 'boolean' ? forceState : !lyricsState.panelOpen;
if (shouldOpen && (lyricsState.loading || !lyricsState.lines.length)) {
    return;
}
if (shouldOpen) {
    openLyricsPanel();
} else {
    closeLyricsPanel();
}
    }

    function openLyricsPanel() {
const panel = document.getElementById('lyricsPanel');
if (!panel) return;
if (typeof toggleQueue === 'function' && document.body?.classList?.contains('queue-open')) {
    toggleQueue(false);
}
lyricsState.panelOpen = true;
panel.classList.add('visible');
panel.setAttribute('aria-hidden', 'false');
updateLyricsToggleUI();
updateLyricHighlight(howlInstance ? howlInstance.seek() || 0 : 0);
    }

    function closeLyricsPanel() {
const panel = document.getElementById('lyricsPanel');
if (!panel) return;
lyricsState.panelOpen = false;
panel.classList.remove('visible');
panel.setAttribute('aria-hidden', 'true');
updateLyricsToggleUI();
    }

    function getLyricCandidates(filePath = '') {
if (!filePath) return [];
const dotIndex = filePath.lastIndexOf('.');
const basePath = dotIndex !== -1 ? filePath.slice(0, dotIndex) : filePath;
const candidates = [];
LYRICS_EXTENSIONS.forEach((ext) => {
    candidates.push(`${basePath}${ext}`);
    candidates.push(`${basePath}${ext.toUpperCase()}`);
});
return candidates;
    }

    async function findExistingLyricPath(candidates = []) {
if (!window.electron || typeof window.electron.exists !== 'function') {
    return null;
}
for (const candidate of candidates) {
    try {
        const exists = await window.electron.exists(candidate);
        if (exists) {
            return candidate;
        }
    } catch (error) {
        console.warn('Failed to check lyric file existence:', candidate, error);
    }
}
return null;
    }

    function parseLyricFile(rawContent = '', filePath = '') {
if (typeof rawContent !== 'string') {
    return { lines: [], hasTiming: false };
}

const cleanContent = rawContent
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\ufeff/g, '')
    .trim();

const plainLines = [];
const timeRegex = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

cleanContent.split('\n').forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    if (/^\[(offset|ar|ti|al|by|length|re|ve|key|language):/i.test(line)) {
        return;
    }

    const text = line.replace(timeRegex, '').trim();
        if (text) {
            plainLines.push(text);
        }
});

const fallbackLines = plainLines.length
    ? plainLines
    : cleanContent.split('\n').map((line) => line.trim()).filter(Boolean);

return {
    lines: fallbackLines.map((text, index) => ({
        time: index * 3,
        text
    })),
    hasTiming: false
};
    }

    function convertPlainLyricsToLines(rawLyrics = '') {
if (!rawLyrics) return [];
const lines = rawLyrics
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
return lines.map((text, index) => ({
    time: index * 3,
    text
}));
    }

    function sanitizeLyricQueryValue(value = '', options = {}) {
const { stripFeatures = true } = options || {};
if (!value) return '';

let cleaned = stripMediaDecorators(value);

if (stripFeatures) {
    cleaned = cleaned.replace(/\b(?:feat(?:uring)?|ft\.?|w\/|with)\b.*$/i, '');
}

cleaned = cleaned.replace(/\s*\[[^\]]+\]\s*/g, (match) => {
    const inner = match.slice(1, -1);
    return shouldRemoveDecorator(inner) ? ' ' : match;
});

cleaned = cleaned.replace(/\s*\([^)]+\)\s*/g, (match) => {
    const inner = match.slice(1, -1).trim();
    if (shouldRemoveDecorator(inner)) {
        return ' ';
    }
    if (stripFeatures && /(?:feat(?:uring)?|ft\.?|w\/|with)/i.test(inner)) {
        return ' ';
    }
    return match;
});

cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
cleaned = cleaned.replace(/^[\-\u2013\u2014:|]+/, '').trim();
cleaned = cleaned.replace(/[\-\u2013\u2014:|]+$/, '').trim();

return smartTitleCase(cleaned);
    }

    function buildLyricQueryMetadata(track = {}) {
const fallbackArtist = track.primaryArtist
    || track.metadata?.artist
    || track.normalizedArtist
    || track.artist
    || '';
const fallbackTitle = track.baseTitle
    || track.normalizedTitle
    || track.metadata?.title
    || '';
const fileName = track.file ? String(track.file).split(/[\\/]/).pop() : '';
const baseName = track.displayName
    || track.name
    || fileName
    || `${fallbackArtist} - ${fallbackTitle}`
    || '';

let parsed = parseArtistAndTitle(baseName, {
    fallbackArtist,
    fallbackTitle
});

if ((!parsed.primaryArtist || parsed.primaryArtist === 'Unknown Artist') && fileName && fileName !== baseName) {
    parsed = parseArtistAndTitle(fileName, {
        fallbackArtist,
        fallbackTitle
    });
}

let primaryArtist = parsed.primaryArtist || cleanText(fallbackArtist) || 'Unknown Artist';
const combinedFeatured = uniqueArtists([
    ...(parsed.featuredArtists || []),
    ...(Array.isArray(track.featuredArtists) ? track.featuredArtists : [])
]);

let displayTitle = track.displayName || parsed.title || fallbackTitle || baseName || '';
let baseTitle = track.baseTitle || parsed.baseTitle || fallbackTitle || baseName || '';

const stripArtistPrefix = (value) => {
    if (!value || !primaryArtist) return value;
    const normalizedArtist = primaryArtist.toLowerCase();
    const working = value.trim();
    if (working.toLowerCase().startsWith(normalizedArtist)) {
        const remainder = working.slice(primaryArtist.length).trim();
        if (remainder) {
        return remainder.replace(/^[\-\u2013\u2014:|]+/, '').trim() || remainder;
        }
    }
    return working;
};

displayTitle = stripArtistPrefix(displayTitle);
baseTitle = stripArtistPrefix(baseTitle);

if (!displayTitle) displayTitle = baseTitle;
if (!baseTitle) baseTitle = displayTitle;

primaryArtist = cleanText(primaryArtist);
if (!primaryArtist || primaryArtist.toLowerCase() === 'unknown artist') {
    primaryArtist = 'Unknown Artist';
}

const sanitizePlaceholder = (value) => {
    if (!value) return '';
    const lower = value.toLowerCase();
    if (lower === 'unknown' || lower === 'unknown artist') {
        return '';
    }
    return value;
};

const artistQuery = sanitizePlaceholder(sanitizeLyricQueryValue(primaryArtist, { stripFeatures: true }));
const titleQuery = sanitizePlaceholder(sanitizeLyricQueryValue(displayTitle, { stripFeatures: false }));
const albumQuery = sanitizePlaceholder(sanitizeLyricQueryValue(track.album || track.metadata?.album || '', { stripFeatures: true }));

return {
    artist: artistQuery,
    title: titleQuery,
    album: albumQuery,
    primaryArtist,
    featuredArtists: combinedFeatured,
    displayTitle,
    baseTitle
};
    }

    const autoCoverFetchQueue = new Map();
    const autoMetadataFetchQueue = new Map();
    let autoCoverUiRefreshScheduled = false;
    let autoCoverSaveTimer = null;

    function scheduleUserDataSave(delay = 1000) {
if (typeof saveUserData !== 'function') return;
if (autoCoverSaveTimer) {
    clearTimeout(autoCoverSaveTimer);
}
autoCoverSaveTimer = setTimeout(() => {
    autoCoverSaveTimer = null;
    saveUserData();
}, delay);
    }

    function scheduleCoverUiRefresh(delay = 200) {
if (autoCoverUiRefreshScheduled) return;
autoCoverUiRefreshScheduled = true;
setTimeout(() => {
    autoCoverUiRefreshScheduled = false;
    if (typeof updateAllDisplays === 'function') {
        updateAllDisplays();
    }
}, delay);
    }

    function shouldAutoFetchCover(track, { force = false } = {}) {
if (!track || typeof track !== 'object') return false;
if (track.type && track.type !== 'audio') return false;
if (force) return true;
const url = track.coverUrl;
if (!url) return true;
if (url.startsWith('data:image/')) return true;
return false;
    }

    function propagateCoverArtUpdate(track, coverUrl) {
if (!track || !coverUrl) return;
const targetId = track.globalId || track.id;
if (!targetId) return;

if (track.customCoverPath) {
    track.customCoverPath = '';
}
const providerSource = typeof track.metadataProvider === 'string' ? `metadata:${track.metadataProvider}` : 'metadata:auto';
track.originalCoverUrl = coverUrl;
track.originalCoverSource = providerSource;
track.coverUrl = coverUrl;
track.coverSource = providerSource;

if (appState?.trackCovers && appState.trackCovers[targetId]) {
    delete appState.trackCovers[targetId];
}

const updateCollection = (collection) => {
    if (!Array.isArray(collection)) return;
    collection.forEach((item) => {
        if (!item) return;
        const itemId = item.globalId || item.id;
        if (itemId === targetId) {
            item.coverUrl = coverUrl;
            item.coverSource = providerSource;
            item.originalCoverUrl = coverUrl;
            item.originalCoverSource = providerSource;
            if (item.customCoverPath) {
                item.customCoverPath = '';
            }
            if (!item.album && track.album) {
                item.album = track.album;
            }
            if (track.artist && !item.artist) {
                item.artist = track.artist;
            }
        }
    });
};

updateCollection(appState?.tracks);
updateCollection(appState?.originalTrackOrder);
updateCollection(appState?.allMedia);

if (appState && appState.playlists && typeof appState.playlists === 'object') {
    Object.values(appState.playlists).forEach((playlist) => {
        if (!playlist || !Array.isArray(playlist.tracks)) return;
        playlist.tracks.forEach((entry, index) => {
            if (!entry || typeof entry === 'string' || typeof entry === 'number') return;
            const entryId = entry.globalId || entry.id || entry.trackId;
            if (entryId === targetId) {
                playlist.tracks[index] = { ...entry, coverUrl, coverSource: providerSource, originalCoverUrl: coverUrl, originalCoverSource: providerSource, customCoverPath: '' };
            }
        });
    });
}
    }

    async function fetchCoverArtForTrack(track, { force = false } = {}) {
if (!track || typeof track !== 'object') return null;
if (!shouldAutoFetchCover(track, { force })) return null;
if (typeof navigator !== 'undefined' && navigator.onLine === false && !force) {
    return null;
}

const now = Date.now();
if (!force) {
    const lastAttempt = track._lastCoverAttempt || 0;
    if (now - lastAttempt < 5 * 60 * 1000) {
        return null;
    }
}
track._lastCoverAttempt = now;

const metadata = buildLyricQueryMetadata(track);
const artistQuery = metadata.artist || metadata.primaryArtist || '';
const titleQuery = metadata.baseTitle || metadata.title || '';
if (!artistQuery || !titleQuery) {
    return null;
}

const query = cleanText(`${artistQuery} ${titleQuery}`.trim());
if (!query || query.length < 2) {
    return null;
}

try {
    const result = await fetchFromItunes(query, { media: 'music', entity: 'song', limit: 1 });
    if (!result) {
        return null;
    }
    const coverUrl = result.artworkUrl100 ? upscaleArtwork(result.artworkUrl100) : null;
    if (!coverUrl && !result.trackName && !result.artistName) {
        return null;
    }

    if (coverUrl) {
        track.coverUrl = coverUrl;
    }

    if (result.trackName) {
        track.name = result.trackName;
        track.displayName = result.trackName;
        track.baseTitle = result.trackName;
    } else if (!track.displayName && metadata.displayTitle) {
        track.displayName = metadata.displayTitle;
    }

    const resolvedArtist = result.artistName || metadata.primaryArtist || metadata.artist || track.artist;
    if (resolvedArtist) {
        track.artist = resolvedArtist;
        track.primaryArtist = resolvedArtist;
    } else if (!track.primaryArtist && metadata.primaryArtist) {
        track.primaryArtist = metadata.primaryArtist;
    }

    if (!Array.isArray(track.featuredArtists) && metadata.featuredArtists) {
        track.featuredArtists = metadata.featuredArtists;
    }

    if (result.collectionName) {
        track.album = result.collectionName;
    } else if (!track.album) {
        track.album = metadata.album || track.album;
    }

    if (coverUrl) {
        propagateCoverArtUpdate(track, coverUrl);
    }

    const key = getMediaKey(track);
    if (key) {
        appState.metadata = appState.metadata || {};
        const existing = appState.metadata[key] || {};
        appState.metadata[key] = {
            ...existing,
            coverUrl: coverUrl || existing.coverUrl || null,
            album: track.album || existing.album || '',
            title: track.name || metadata.title || existing.title || '',
            artist: resolvedArtist || existing.artist || '',
            syncedAt: Date.now(),
            provider: 'apple-auto'
        };
        if (db?.metadata) {
            try {
                await db.metadata.put({
                    mediaKey: key,
                    data: appState.metadata[key],
                    syncedAt: Date.now()
                });
            } catch (persistError) {
                console.warn('Unable to persist automatic cover art metadata:', persistError);
            }
        }
    }

    scheduleCoverUiRefresh();
    scheduleUserDataSave();

    return coverUrl;
} catch (error) {
    console.warn('Automatic cover art fetch failed:', query, error);
    return null;
}
    }

    function queueAutomaticCoverArtFetch(track, { delay = 400, force = false } = {}) {
if (!track || typeof track !== 'object') return;
if (!shouldAutoFetchCover(track, { force })) return;
const key = getMediaKey(track) || track.file || track.id;
if (!key) return;

if (autoCoverFetchQueue.has(key)) {
    return;
}

const jitter = Math.floor(Math.random() * 400);
const timeoutId = setTimeout(async () => {
    autoCoverFetchQueue.delete(key);
    await fetchCoverArtForTrack(track, { force });
}, Math.max(0, delay + jitter));

autoCoverFetchQueue.set(key, timeoutId);
    }

    function queueMediaMetadataFetch(media, { delay = 1200, force = false } = {}) {
if (!media || typeof media !== 'object') return;
if (typeof getMediaKey !== 'function') return;
const key = getMediaKey(media);
if (!key) return;

appState.metadata = appState.metadata || {};
if (!force && typeof isMetadataFresh === 'function') {
    const existing = appState.metadata[key];
    if (existing && isMetadataFresh(existing)) {
        return;
    }
}

if (autoMetadataFetchQueue.has(key)) {
    return;
}

const jitter = Math.floor(Math.random() * 600);
const timeoutId = setTimeout(async () => {
    autoMetadataFetchQueue.delete(key);
    if (typeof fetchMetadataForMedia !== 'function') return;
    try {
        const metadata = await fetchMetadataForMedia(media);
        if (!metadata) return;
        const timestamp = Date.now();
        const existing = appState.metadata[key] || {};
        const merged = { ...existing, ...metadata, syncedAt: timestamp };
        appState.metadata[key] = merged;
        if (typeof applyMetadataToMedia === 'function') {
            applyMetadataToMedia(media, merged);
        }
        if (db?.metadata) {
            try {
                await db.metadata.put({ mediaKey: key, data: merged, syncedAt: timestamp });
            } catch (persistError) {
                console.warn('Unable to persist metadata cache:', persistError);
            }
        }
        scheduleCoverUiRefresh();
        scheduleUserDataSave();
    } catch (error) {
        console.warn('Automatic metadata fetch failed:', error);
    }
}, Math.max(0, delay + jitter));

autoMetadataFetchQueue.set(key, timeoutId);
    }

    async function fetchLyricsFromLyricsOvh(metadata) {
if (!metadata.artist || !metadata.title) return null;
try {
    const response = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(metadata.artist)}/${encodeURIComponent(metadata.title)}`);
    if (!response.ok) {
        return null;
    }
    const data = await response.json();
    if (!data?.lyrics) {
        return null;
    }
    const lines = convertPlainLyricsToLines(data.lyrics);
    if (!lines.length) return null;
    return {
        lines,
        hasTiming: false,
        source: { type: 'remote', name: 'Lyrics.ovh', url: 'https://lyrics.ovh/' }
    };
} catch (error) {
    console.warn('Lyrics.ovh request failed:', error);
    return null;
}
    }

    async function fetchLyricsFromLRCLIB(metadata) {
if (!metadata.artist || !metadata.title) return null;
try {
    const params = new URLSearchParams({
        artist_name: metadata.artist,
        track_name: metadata.title
    });
    if (metadata.album) {
        params.append('album_name', metadata.album);
    }
    const response = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (!response.ok) {
        return null;
    }
    const data = await response.json();
    if (!data) return null;

    if (data.syncedLyrics) {
        const parsed = parseLyricFile(data.syncedLyrics, 'lrclib');
        if (parsed.lines.length) {
            return {
                lines: parsed.lines,
                hasTiming: parsed.hasTiming,
                source: {
                    type: 'remote',
                    name: 'LRCLIB',
                    url: 'https://lrclib.net/'
                }
            };
        }
    }

    if (data.plainLyrics) {
        const lines = convertPlainLyricsToLines(data.plainLyrics);
        if (lines.length) {
            return {
                lines,
                hasTiming: false,
                source: {
                    type: 'remote',
                    name: 'LRCLIB',
                    url: 'https://lrclib.net/'
                }
            };
        }
    }
    return null;
} catch (error) {
    console.warn('LRCLIB request failed:', error);
    return null;
}
    }

    function extractLyricsFromGeniusHtml(html) {
if (!html) return null;
try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const containers = doc.querySelectorAll('div[data-lyrics-container="true"]');
    if (containers.length === 0) {
        const legacy = doc.querySelector('.lyrics');
        if (legacy) {
            return legacy.textContent;
        }
        return null;
    }
    const parts = [];
    containers.forEach((container) => {
        container.childNodes.forEach((node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                parts.push(node.textContent.trim());
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                const text = node.textContent.trim();
                if (text) {
                    parts.push(text);
                }
            }
        });
        parts.push('');
    });
    return parts.join('\n').trim();
} catch (error) {
    console.warn('Failed to parse Genius HTML:', error);
    return null;
}
    }

    async function fetchLyricsFromGenius(metadata, geniusSettings) {
const accessToken = geniusSettings?.accessToken?.trim();
if (!geniusSettings?.enabled || !accessToken || !metadata.title) {
    return null;
}
const query = [metadata.title, metadata.artist].filter(Boolean).join(' ');
if (!query) return null;

try {
    const searchResponse = await fetch(`https://api.genius.com/search?q=${encodeURIComponent(query)}`, {
        headers: {
            Authorization: `Bearer ${accessToken}`
        }
    });
    if (!searchResponse.ok) {
        console.warn('Genius search failed:', searchResponse.status, await searchResponse.text());
        return null;
    }
    const searchData = await searchResponse.json();
    const hits = searchData?.response?.hits || [];
    if (!hits.length) return null;

    for (const hit of hits) {
        const url = hit?.result?.url;
        if (!url) continue;
        try {
            const pageResponse = await fetch(url);
            if (!pageResponse.ok) continue;
            const html = await pageResponse.text();
            const plainLyrics = extractLyricsFromGeniusHtml(html);
            if (plainLyrics) {
                const lines = convertPlainLyricsToLines(plainLyrics);
                if (lines.length) {
                    return {
                        lines,
                        hasTiming: false,
                        source: {
                            type: 'remote',
                            name: 'Genius',
                            url
                        }
                    };
                }
            }
        } catch (pageError) {
            console.warn('Failed to fetch Genius lyrics page:', url, pageError);
        }
    }
} catch (error) {
    console.warn('Genius lyric lookup failed:', error);
}
return null;
    }

    async function fetchRemoteLyrics(track) {
const settings = appState.lyricProviders || defaultLyricProviderSettings();
const metadata = buildLyricQueryMetadata(track);
if (!metadata.artist && !metadata.title) {
    return null;
}

const priority = [];
if (settings.lrclib?.enabled) priority.push({ name: 'LRCLIB', handler: () => fetchLyricsFromLRCLIB(metadata) });
if (settings.lyricsOvh?.enabled) priority.push({ name: 'Lyrics.ovh', handler: () => fetchLyricsFromLyricsOvh(metadata) });
if (settings.genius?.enabled) priority.push({ name: 'Genius', handler: () => fetchLyricsFromGenius(metadata, settings.genius) });

if (!priority.length) {
    return null;
}

const requestToken = lyricsState.trackId;

for (const provider of priority) {
    try {
        const result = await provider.handler();
        if (lyricsState.trackId !== requestToken) {
            return null;
        }
        if (result && Array.isArray(result.lines) && result.lines.length) {
            return result;
        }
    } catch (error) {
        console.warn(`Lyric provider ${provider.name} failed:`, error);
    }
}

return null;
    }

    async function loadLyricsForTrack(track) {
lyricsState.trackId = track?.id || null;
updateLyricsHeader(track);
resetLyricsState();
updateLyricsToggleUI();

if (!track || !track.file) {
    lyricsState.error = track ? 'No lyrics file found for this track.' : 'Play something to view lyrics.';
    renderLyricsContent();
    updateLyricsSourceLabel();
    updateLyricsToggleUI();
    return;
}

const remoteCacheKey = track ? `remote:${track.id || track.file || track.name}` : null;
if (remoteCacheKey && lyricsCache.has(remoteCacheKey)) {
    const cached = lyricsCache.get(remoteCacheKey);
    if (cached?.lines?.length) {
        lyricsState.lines = cached.lines.map((line) => ({ ...line }));
        lyricsState.hasTiming = false;
        lyricsState.error = null;
        lyricsState.loading = false;
        lyricsState.source = {
            type: 'remote',
            name: cached.source?.name || 'Cached lyrics',
            url: cached.source?.url || '',
            path: cached.source?.path || ''
        };
        renderLyricsContent();
        updateLyricsSourceLabel();
        updateLyricsToggleUI();
        updateLyricHighlight(howlInstance ? howlInstance.seek() || 0 : 0);
        return;
    }
}

lyricsState.loading = true;
lyricsState.trackId = track.id || null;
renderLyricsContent();
updateLyricsToggleUI();

const canAccessFilesystem = window.electron
    && typeof window.electron.exists === 'function'
    && typeof window.electron.readFile === 'function';

let lyricPath = null;
if (canAccessFilesystem) {
    const candidates = getLyricCandidates(track.file);
    lyricPath = await findExistingLyricPath(candidates);
}

if (!lyricPath) {
    const remoteResult = await fetchRemoteLyrics(track);
    if (lyricsState.trackId !== (track?.id || null)) {
        return;
    }
    if (remoteResult && remoteResult.lines.length) {
        lyricsState.lines = remoteResult.lines.map((line) => ({ ...line }));
        lyricsState.hasTiming = false;
        lyricsState.error = null;
        lyricsState.loading = false;
        lyricsState.source = {
            ...(remoteResult.source || {}),
            type: 'remote'
        };
        const cacheKey = remoteCacheKey || `remote:${track?.id || track?.file || track?.name || Date.now()}`;
        lyricsCache.set(cacheKey, {
            lines: lyricsState.lines,
            hasTiming: false,
            source: lyricsState.source
        });
    syncVoiceDetectorSchedule();
        renderLyricsContent();
        updateLyricsSourceLabel();
        updateLyricsToggleUI();
        updateLyricHighlight(howlInstance ? howlInstance.seek() || 0 : 0);
        return;
    }
    lyricsState.loading = false;
    lyricsState.error = canAccessFilesystem
        ? 'No lyrics available from enabled providers.'
        : 'No lyrics available from enabled providers in browser mode.';
    renderLyricsContent();
    updateLyricsSourceLabel();
    updateLyricsToggleUI();
    return;
}

try {
    let parsed = lyricsCache.get(lyricPath);
    if (!parsed) {
        const content = await window.electron.readFile(lyricPath, { encoding: 'utf-8' });
        parsed = parseLyricFile(content, lyricPath);
        lyricsCache.set(lyricPath, parsed);
    }
    lyricsState.lines = parsed.lines.map((line) => ({ ...line }));
    lyricsState.hasTiming = false;
    lyricsState.error = null;
    lyricsState.loading = false;
    lyricsState.source = {
        type: 'file',
        path: lyricPath,
        name: lyricPath.split(/[\\/]/).pop() || 'lyrics'
    };
    syncVoiceDetectorSchedule();
    renderLyricsContent();
    updateLyricsSourceLabel();
    updateLyricsToggleUI();
    updateLyricHighlight(howlInstance ? howlInstance.seek() || 0 : 0);
} catch (error) {
    console.error('Unable to read lyrics file:', lyricPath, error);
    lyricsState.loading = false;
    lyricsState.error = 'Unable to read lyrics file.';
    renderLyricsContent();
    updateLyricsSourceLabel();
    updateLyricsToggleUI();
}
    }

    updateLyricsHeader();
    updateLyricsSourceLabel();
    updateLyricsToggleUI();

    if (window.marked && typeof window.marked.setOptions === 'function') {
window.marked.setOptions({
    breaks: true,
    mangle: false,
    headerIds: false
});
    }


    const getPathSeparator = () => (window.electron?.platform === 'win32' ? '\\' : '/');

    const SEARCH_FILTERS = [
{ key: 'all', label: 'All' },
{ key: 'music', label: 'Music' },
{ key: 'podcasts', label: 'Podcasts' },
{ key: 'audiobooks', label: 'Audiobooks' },
{ key: 'movies', label: 'Movies' },
{ key: 'shows', label: 'Shows' },
{ key: 'videos', label: 'Videos' },
{ key: 'playlists', label: 'Playlists' },
{ key: 'folders', label: 'Folders' }
    ];

    const DEFAULT_THUMBNAIL_TIME = 10;
    const MEDIA_RELEASE_TOKENS = [
'1080p', '720p', '2160p', '4320p', '4k', '8k', 'uhd', 'hdr', 'hdr10', 'hdr10+', 'dolby vision',
'dv', 'webrip', 'web-dl', 'webdl', 'brrip', 'bluray', 'blu-ray', 'bdremux', 'remux', 'dvdrip',
'hdtv', 'hdtvrip', 'hdrip', 'camrip', 'xvid', 'x264', 'x265', 'h264', 'h265', 'hevc',
'dts', 'ac3', 'aac', 'proper', 'repack', 'internal', 'extended', 'imax', 'limited'
    ];

    function removeFileExtension(value = '') {
return value.replace(/\.[^.]+$/, '');
    }

    function normalizeDelimiters(value = '') {
return value
    .replace(/[\/_]+/g, ' ')
    .replace(/\s+-\s+/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim();
    }

    function stripReleaseTokens(value = '') {
return MEDIA_RELEASE_TOKENS.reduce((acc, token) => {
    const tokenRegex = new RegExp(`\\b${escapeRegExp(token)}\\b`, 'gi');
    return acc.replace(tokenRegex, ' ');
}, value).replace(/\s+/g, ' ').trim();
    }

    function extractYearToken(value = '') {
const yearMatch = value.match(/\b(19|20)\d{2}\b/);
if (!yearMatch) return { cleaned: value, year: null };
const cleaned = value.replace(yearMatch[0], ' ').replace(/\s+/g, ' ').trim();
return { cleaned, year: yearMatch[0] };
    }

    function formatHyphenCasing(value = '') {
return value.replace(/-([a-z])/g, (_, char) => `-${char.toUpperCase()}`);
    }

    function formatMediaTitle(rawValue = '', category = 'general') {
let base = removeFileExtension(rawValue || '');
let working = base.replace(/[\[\(].*?[\]\)]/g, ' ');
working = normalizeDelimiters(working);

if (['movie', 'video'].includes(category)) {
    working = stripReleaseTokens(working);
}

let year;
if (['movie', 'video'].includes(category)) {
    const result = extractYearToken(working);
    working = result.cleaned;
    year = result.year;
}

if (!working) {
    working = normalizeDelimiters(base) || rawValue;
}

let title = cleanText(working);
title = formatHyphenCasing(title);

return {
    title,
    subtitle: year || '',
    year: year || null
};
    }

    function formatEpisodeOrChapterTitle(rawValue = '') {
let working = removeFileExtension(rawValue || '');
working = normalizeDelimiters(working);
if (!working) return cleanText(rawValue || '');
let title = cleanText(working);
title = formatHyphenCasing(title);
return title;
    }

    function resolveThumbnailTime(durationSeconds) {
if (!durationSeconds || Number.isNaN(durationSeconds) || durationSeconds === Infinity) {
    return DEFAULT_THUMBNAIL_TIME;
}
let target = durationSeconds > DEFAULT_THUMBNAIL_TIME + 2
    ? DEFAULT_THUMBNAIL_TIME
    : durationSeconds > 6
        ? durationSeconds * 0.6
        : durationSeconds > 2
            ? durationSeconds * 0.5
            : Math.max(durationSeconds - 0.1, 0.1);
target = Math.min(target, Math.max(durationSeconds - 0.1, 0.1));
return Number(target.toFixed(2));
    }

    function buildVideoPreviewSource(filePath, durationSeconds) {
const safeTime = resolveThumbnailTime(durationSeconds);
const fragment = Number.isFinite(safeTime) ? safeTime.toFixed(2).replace(/\.00$/, '') : DEFAULT_THUMBNAIL_TIME;
return `${filePath}#t=${fragment}`;
    }

    async function resolveAddOnBasePath() {
if (window.electron && typeof window.electron.getAddOnPath === 'function') {
    try {
        const resolvedPath = await window.electron.getAddOnPath();
        if (resolvedPath) {
            return resolvedPath;
        }
    } catch (error) {
        console.warn('Unable to resolve add-on path from Electron bridge:', error);
    }
}

// Fallback to relative path for non-Electron/browser usage
if (typeof window !== 'undefined') {
    return 'add-on';
}

return null;
    }
    
    // Parse show information from filename
    function parseShowInfo(filePath) {
const segments = extractRelativeSegments(filePath, ['add-on/shows/', '/shows/']);
const workingSegments = segments.length ? segments : normalizePath(filePath).split('/').filter(Boolean);
const filename = workingSegments[workingSegments.length - 1] || '';
let showName = workingSegments.length > 1 ? workingSegments[0] : (workingSegments[workingSegments.length - 2] || 'Unknown Show');
showName = cleanText(showName || 'Unknown Show');

let season = 1;
let episode = 1;

const seasonSegment = workingSegments
    .slice(0, -1)
    .reverse()
    .find(seg => /season\s*\d+|s\s*\d+/i.test(seg));
if (seasonSegment) {
    const seasonMatch = seasonSegment.match(/season\s*(\d+)/i) || seasonSegment.match(/s\s*(\d+)/i) || seasonSegment.match(/(\d+)/);
    if (seasonMatch) {
        const parsedSeason = parseInt(seasonMatch[1], 10);
        if (!Number.isNaN(parsedSeason) && parsedSeason > 0) {
            season = parsedSeason;
        }
    }
}

let match = filename.match(/s(\d+)e(\d+)/i);
if (match) {
    season = parseInt(match[1], 10) || season;
    episode = parseInt(match[2], 10) || episode;
} else if ((match = filename.match(/(\d+)[xX](\d+)/))) {
    season = parseInt(match[1], 10) || season;
    episode = parseInt(match[2], 10) || episode;
} else if ((match = filename.match(/ep(?:isode)?\s*(\d+)/i))) {
    episode = parseInt(match[1], 10) || episode;
} else if ((match = filename.match(/part\s*(\d+)/i))) {
    episode = parseInt(match[1], 10) || episode;
} else {
    const numericMatch = filename.match(/(\d{1,3})/);
    if (numericMatch) {
        const parsedEpisode = parseInt(numericMatch[1], 10);
        if (!Number.isNaN(parsedEpisode)) {
            episode = parsedEpisode;
        }
    }
}

const seasonName = seasonSegment ? cleanText(seasonSegment) : `Season ${season}`;

return { showName, season, episode, seasonName };
    }

