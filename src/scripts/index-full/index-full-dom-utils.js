// --- DOM & UTILS ---
    const elementCache = new Map();
    const getElement = (id) => {
const cached = elementCache.get(id);
if (cached && cached instanceof Element && document.contains(cached)) {
    return cached;
}

const element = document.getElementById(id);
if (element) {
    elementCache.set(id, element);
} else {
    elementCache.delete(id);
}
return element || null;
    };
    
    function getEmptyStateHTML(options = {}) {
const {
    icon = 'fas fa-music',
    title = 'Nothing here yet',
    message = 'Add something to see it appear here.',
    buttonText = '',
    buttonAction = '',
    extraClasses = ''
} = options;
const actionButton = buttonText && buttonAction
    ? `<button class="empty-state__action" onclick="${buttonAction}">${buttonText}</button>`
    : '';
return `
    <div class="empty-state ${extraClasses}">
        <div class="empty-state__icon">
            <i class="${icon}"></i>
        </div>
        <h3 class="empty-state__title">${title}</h3>
        <p class="empty-state__message">${message}</p>
        ${actionButton}
    </div>
`;
    }
    
    function renderEmptyState(container, options = {}) {
if (!container) return;
container.innerHTML = getEmptyStateHTML(options);
    }
    
    const OFFICIAL_MEDIA_TAGS = [
'official audio',
'official video',
'music video',
'lyrics video',
'lyric video',
'visual',
'visualizer',
'explicit',
'clean',
'hq audio',
'hd video'
    ];

    function normalizeWhitespace(value = '') {
return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
    }

    function shouldRemoveDecorator(content = '') {
const normalized = normalizeWhitespace(content.toLowerCase());
if (!normalized) return false;
return OFFICIAL_MEDIA_TAGS.some((tag) => normalized.includes(tag));
    }

    function stripMediaDecorators(value = '') {
if (!value) return '';
let result = String(value);

let previous = null;
while (previous !== result) {
    previous = result;
    result = result.replace(/[\(\[\{]([^()\[\]{}]+)[\)\]\}]/g, (match, inner) => {
        return shouldRemoveDecorator(inner) ? '' : match;
    });
}

const tagPattern = OFFICIAL_MEDIA_TAGS
    .map((tag) => tag.replace(/\s+/g, '\\s+'))
    .join('|');
const trailingRegex = new RegExp(`(?:[-|:|\\|\\s]+)?(?:${tagPattern})(?:\\s+(?:version|audio|video))?$`, 'i');
while (trailingRegex.test(result)) {
    result = result.replace(trailingRegex, '');
}

return normalizeWhitespace(result);
    }

    function smartTitleCase(value = '') {
if (!value) return '';
const trimmed = normalizeWhitespace(value);
if (!trimmed) return '';

const hasLower = /[a-z]/.test(trimmed);
const hasUpper = /[A-Z]/.test(trimmed);
if (hasLower && hasUpper) {
    return trimmed;
}

if (!hasLower && hasUpper) {
    if (trimmed.length <= 3 || /[^A-Z\s]/.test(trimmed)) {
        return trimmed;
    }
}

const lower = trimmed.toLowerCase();
return lower
    .replace(/\b([a-z0-9])([a-z0-9']*)/g, (match, first, rest) => {
        return first.toUpperCase() + (rest ? rest.toLowerCase() : '');
    })
    .replace(/Mc([a-z])/g, (_, letter) => `Mc${letter.toUpperCase()}`);
    }

    function uniqueArtists(names = []) {
const seen = new Set();
return names.filter((name) => {
    const key = name.toLowerCase();
    if (!key) return false;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
});
    }

    function extractFeaturingParts(segment = '') {
if (!segment) {
    return { primary: '', featured: [] };
}

let working = normalizeWhitespace(segment);

working = working.replace(/[\(\[\{]\s*(?:feat(?:uring)?|ft\.?|w\/|with)\s+([^\)\]\}]+)[\)\]\}]/gi, (_, artists) => {
    return ` ft ${artists}`;
});

let primaryPart = working;
let featureSource = '';
let indicatorMatched = false;

const featuringMatch = working.match(/(.+?)\s+(?:feat(?:uring)?\.?|ft\.?|w\/|with)\s+(.+)/i);
if (featuringMatch) {
    indicatorMatched = true;
    primaryPart = featuringMatch[1];
    featureSource = featuringMatch[2];
} else {
    const allowAmpersand = !/,/.test(working);
    const connectorPattern = allowAmpersand
        ? /(.+?)\s+(?:x|\u00d7|\+|\/|&)\s+(.+)/i
        : /(.+?)\s+(?:x|\u00d7|\+|\/)\s+(.+)/i;
    const connectorMatch = working.match(connectorPattern);
    if (connectorMatch) {
        indicatorMatched = true;
        primaryPart = connectorMatch[1];
        featureSource = connectorMatch[2];
    }
}

primaryPart = primaryPart
    .replace(/\b(?:feat(?:uring)?|ft\.?|w\/|with)\b/gi, '')
    .replace(/[,/&+\-]+$/g, '')
    .trim();

let featured = [];

if (indicatorMatched && featureSource) {
    featured = featureSource
        .split(/(?:,|&|x|\u00d7|\+|\/|\band\b)/i)
        .map((part) => stripMediaDecorators(part))
        .map((part) => part.replace(/\b(?:feat(?:uring)?|ft\.?|w\/|with)\b/gi, '').trim())
        .map((part) => part.replace(/^[\-\u2013\u2014:]+|[\-\u2013\u2014:]+$/g, '').trim())
        .filter(Boolean);
}

return {
    primary: primaryPart,
    featured
};
    }
    
    function cleanText(text) {
if (!text) return '';

let processed = stripMediaDecorators(text)
    .replace(/[_]+/g, ' ')
    .trim();

if (!processed) return '';

processed = processed.replace(/\s+/g, ' ');

return smartTitleCase(processed);
    }

    // Smart artist and title detection from filename or raw track name
    function parseArtistAndTitle(filename = '', options = {}) {
const { fallbackArtist = '', fallbackTitle = '' } = options || {};

const ext = filename.match(/\.[^.]+$/)?.[0] || '';
let name = filename.replace(ext, '');

name = name.replace(/^\d+[\s.-]*/, '');
name = name.replace(/^\[.*?\]\s*/, '');
name = name.replace(/^\(.*?\)\s*/, '');
name = stripMediaDecorators(name);
name = name.replace(/[_]+/g, ' ').trim();

if (!/\s/.test(name)) {
    name = name.replace(/[-]+/g, ' ');
}

const separators = [' - ', ' \u2013 ', ' \u2014 ', ' | ', ' : '];
let artistSegment = '';
let titleSegment = '';

for (const separator of separators) {
    if (name.includes(separator)) {
        const [artistPart, ...titleParts] = name.split(separator);
        artistSegment = artistPart;
        titleSegment = titleParts.join(separator);
        break;
    }
}

if (!artistSegment && !titleSegment) {
    const genericMatch = name.match(/^(.+?)\s*[-\u2013\u2014:|]\s*(.+)$/);
    if (genericMatch) {
        artistSegment = genericMatch[1];
        titleSegment = genericMatch[2];
    }
}

if (!artistSegment && !titleSegment && /\s+by\s+/i.test(name)) {
    const parts = name.split(/\s+by\s+/i);
    titleSegment = parts[0];
    artistSegment = parts[1];
}

if (!artistSegment) {
    artistSegment = fallbackArtist || '';
}
if (!titleSegment) {
    titleSegment = fallbackTitle || name;
}

artistSegment = stripMediaDecorators(artistSegment);
titleSegment = stripMediaDecorators(titleSegment);

const artistInfo = extractFeaturingParts(artistSegment);
let primaryArtist = artistInfo.primary || fallbackArtist || '';
let featuredArtists = [...(artistInfo.featured || [])];

const titleInfo = extractFeaturingParts(titleSegment);
if (titleInfo.featured.length) {
    featuredArtists = featuredArtists.concat(titleInfo.featured);
    titleSegment = titleInfo.primary;
}

primaryArtist = cleanText(primaryArtist || 'Unknown Artist');

featuredArtists = uniqueArtists(
    featuredArtists
        .map((namePart) => cleanText(namePart))
        .filter(Boolean)
        .filter((namePart) => namePart.toLowerCase() !== primaryArtist.toLowerCase())
);

const baseTitle = cleanText(titleSegment || fallbackTitle || name || 'Unknown') || 'Unknown';

const displayArtist = featuredArtists.length
    ? `${primaryArtist} ft ${featuredArtists.join(', ')}`
    : primaryArtist;
const displayTitle = featuredArtists.length
    ? `${baseTitle} (feat. ${featuredArtists.join(', ')})`
    : baseTitle;

return {
    artist: displayArtist,
    title: displayTitle,
    primaryArtist,
    featuredArtists,
    baseTitle
};
    }
    
    const cleanFileName = (f) => {
// Use smart parser
const { baseTitle } = parseArtistAndTitle(f);
return baseTitle || 'Unknown';
    };
    const escapeForInlineJs = (value) => String(value ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const normalizePath = (path) => String(path || '').replace(/\\/g, '/');
    const slugify = (value) => String(value || '')
.toLowerCase()
.replace(/[^a-z0-9]+/g, '-')
.replace(/^-+|-+$/g, '') || 'item';
    const toFileUrl = (filePath) => {
if (!filePath) return '';
if (filePath.startsWith('file://')) {
    return filePath;
}
const normalized = filePath.replace(/\\/g, '/');
const encoded = encodeURI(normalized);
if (/^[a-zA-Z]:/.test(normalized)) {
    return `file:///${encoded}`;
}
if (encoded.startsWith('/')) {
    return `file://${encoded}`;
}
return `file:///${encoded}`;
    };

    function applyTrackCoverOverrides() {
if (!appState.trackCovers) {
    appState.trackCovers = {};
}

const updateItemCover = (item) => {
    if (!item) return;
    const trackId = item.globalId || item.id;
    if (!trackId) return;

    if (!item.originalCoverUrl) {
        item.originalCoverUrl = item.coverUrl || generateCover(item.name || 'Track', 0);
        item.originalCoverSource = item.coverSource || (item.coverUrl ? 'unknown' : 'generated');
    }

    const customPath = appState.trackCovers[trackId];
    if (customPath) {
        item.customCoverPath = customPath;
        item.coverUrl = toFileUrl(customPath);
        item.coverSource = 'custom';
    } else {
        item.customCoverPath = '';
        if (item.originalCoverUrl) {
            item.coverUrl = item.originalCoverUrl;
            item.coverSource = item.originalCoverSource || item.coverSource || 'unknown';
        }
    }
};

const collections = [appState.tracks, appState.originalTrackOrder, appState.allMedia];
collections.forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(updateItemCover);
});

const currentTrack = appState.tracks?.[appState.currentTrackIndex];
if (currentTrack) {
    const artEl = getElement('bottomPlayerArt');
    if (artEl) {
        artEl.style.backgroundImage = `url('${currentTrack.coverUrl}')`;
        artEl.style.backgroundSize = 'cover';
        artEl.style.backgroundPosition = 'center';
        artEl.innerHTML = '';
    }
}
    }
    const formatDurationLong = (seconds) => {
if (!seconds || Number.isNaN(seconds) || seconds <= 0) {
    return '0 min';
}
const totalSeconds = Math.round(seconds);
const hours = Math.floor(totalSeconds / 3600);
const minutes = Math.floor((totalSeconds % 3600) / 60);
if (hours > 0) {
    return `${hours} hr${hours > 1 ? 's' : ''}${minutes > 0 ? ` ${minutes} min` : ''}`;
}
return `${minutes} min`;
    };
    const formatDurationCompact = (seconds) => {
if (!seconds || Number.isNaN(seconds) || seconds <= 0) {
    return '0:00';
}
const totalSeconds = Math.round(seconds);
const hours = Math.floor(totalSeconds / 3600);
const minutes = Math.floor((totalSeconds % 3600) / 60);
const secs = totalSeconds % 60;
if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
return `${minutes}:${secs.toString().padStart(2, '0')}`;
    };
const normalizeArtistName = (name) => {
const cleaned = cleanText(name);
if (!cleaned) return 'Unknown Artist';
const lower = cleaned.toLowerCase();
if (lower === 'unknown' || lower === 'unknown artist') {
    return 'Unknown Artist';
}
return cleaned;
};
const normalizeTrackNameForMatch = (name) => {
const base = stripMediaDecorators(name || '');
if (!base) return '';
return normalizeWhitespace(
    base
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/\s+/g, ' ')
        .toLowerCase()
);
};
const getArtistCoverPriority = (source = '') => {
const normalized = String(source || '').toLowerCase();
if (!normalized) return 2;
if (['custom', 'embedded', 'imported'].includes(normalized)) return 5;
if (['external', 'remote', 'fetched', 'api'].includes(normalized)) return 4;
if (['original', 'metadata'].includes(normalized)) return 3;
if (normalized === 'generated') return 1;
return 2;
};
const refreshArtistLibrary = (tracks = appState.musicLibrary) => {
if (!Array.isArray(tracks)) {
    appState.artistLibrary = [];
    appState.artistLookup = {};
    appState.artistNameLookup = {};
    return appState.artistLibrary;
}

const lookup = {};
const nameLookup = {};
const list = [];

tracks.forEach((track) => {
    if (!track) return;
    if (isPodcastOrAudiobookMedia(track)) return;

    const artistName = normalizeArtistName(
        track.primaryArtist ||
        track.artist ||
        track.metadata?.primaryArtist ||
        track.metadata?.artist
    );
    if (!artistName) return;

    const slug = slugify(artistName);
    if (!slug) return;

    let entry = lookup[slug];
    if (!entry) {
        entry = {
            id: slug,
            slug,
            name: artistName,
            sortName: artistName.toLowerCase(),
            coverUrl: '',
            coverSource: '',
            coverTrackId: null,
            tracks: [],
            trackIds: new Set(),
            totalDuration: 0,
            isUnknown: artistName === 'Unknown Artist'
        };
        lookup[slug] = entry;
        list.push(entry);
    }

    const trackId = track.globalId || track.id;
    if (trackId && !entry.trackIds.has(trackId)) {
        entry.tracks.push(track);
        entry.trackIds.add(trackId);
        entry.totalDuration += track.duration || 0;
    }

    const candidateCover = track.coverUrl;
    if (candidateCover) {
        const currentPriority = getArtistCoverPriority(entry.coverSource);
        const candidatePriority = getArtistCoverPriority(track.coverSource);
        if (!entry.coverUrl || candidatePriority > currentPriority) {
            entry.coverUrl = candidateCover;
            entry.coverSource = track.coverSource || '';
            entry.coverTrackId = trackId || null;
        }
    }

    const aliases = [
        track.artist,
        track.primaryArtist,
        track.metadata?.artist,
        track.metadata?.primaryArtist,
        artistName
    ];
    aliases.forEach((alias) => {
        if (!alias) return;
        const normalized = normalizeArtistName(alias);
        if (!normalized) return;
        const key = normalized.toLowerCase();
        if (!nameLookup[key]) {
            nameLookup[key] = slug;
        }
    });
});

list.forEach((entry) => {
    entry.trackIds = Array.from(entry.trackIds);
    entry.trackCount = entry.tracks.length;
    if (!entry.coverUrl) {
        entry.coverUrl = generateCover(entry.name, 0);
        entry.coverSource = 'generated';
    }
});

list.sort((a, b) => {
    if (b.trackCount !== a.trackCount) {
        return b.trackCount - a.trackCount;
    }
    return a.sortName.localeCompare(b.sortName);
});

appState.artistLibrary = list;
appState.artistLookup = lookup;
appState.artistNameLookup = nameLookup;

return list;
};
const ensureArtistLibrary = ({ force = false } = {}) => {
if (force || !Array.isArray(appState.artistLibrary) || appState.artistLibrary.length === 0) {
    return refreshArtistLibrary(appState.musicLibrary);
}
return appState.artistLibrary;
};
const getArtistEntry = (identifier) => {
if (!identifier) return null;
ensureArtistLibrary();

if (typeof identifier === 'object' && identifier.id) {
    const existing = appState.artistLookup?.[identifier.id];
    if (existing) return existing;
}

if (typeof identifier === 'string') {
    const direct = appState.artistLookup?.[identifier];
    if (direct) return direct;

    const slug = slugify(identifier);
    if (appState.artistLookup?.[slug]) {
        return appState.artistLookup[slug];
    }

    const normalized = normalizeArtistName(identifier).toLowerCase();
    const matchSlug = appState.artistNameLookup?.[normalized] || appState.artistNameLookup?.[identifier.toLowerCase()];
    if (matchSlug && appState.artistLookup?.[matchSlug]) {
        return appState.artistLookup[matchSlug];
    }
}

return null;
};
const formatArtistMeta = (artistEntry) => {
if (!artistEntry) return '';
const parts = [];
if (artistEntry.trackCount) {
    parts.push(`${artistEntry.trackCount} ${artistEntry.trackCount === 1 ? 'song' : 'songs'}`);
}
if (artistEntry.totalDuration > 0) {
    parts.push(formatDurationLong(artistEntry.totalDuration));
}
return parts.join(' \u2022 ');
};
    const getMediaById = (id) => {
if (!id) return null;
const normalizedId = id;
return appState.allMedia.find(m => (m.globalId || m.id) === normalizedId)
    || appState.originalTrackOrder.find(m => m.id === normalizedId)
    || appState.tracks.find(m => m.id === normalizedId)
    || null;
    };
    const getMediaDuration = (media) => {
if (!media) return 0;
if (media.duration && media.duration > 0 && Number.isFinite(media.duration)) {
    return media.duration;
}
const mediaId = media.globalId || media.id;
const progressMeta = appState.watchProgress?.[mediaId];
if (progressMeta?.duration && Number.isFinite(progressMeta.duration)) {
    return progressMeta.duration;
}
return 0;
    };
    const extractRelativeSegments = (filePath, markers = []) => {
const normalized = normalizePath(filePath);
const lower = normalized.toLowerCase();
for (const marker of markers) {
    const lowerMarker = marker.toLowerCase();
    const idx = lower.indexOf(lowerMarker);
    if (idx !== -1) {
        const relative = normalized.substring(idx + lowerMarker.length);
        return relative.split('/').filter(Boolean);
    }
}
return normalized.split('/').filter(Boolean);
    };
    const getCollectionInfo = (filePath, category) => {
const markers = category === 'podcast'
    ? ['add-on/podcasts/', '/podcasts/']
    : ['add-on/audiobooks/', '/audiobooks/'];
const segments = extractRelativeSegments(filePath, markers);
if (segments.length <= 1) {
    return null;
}

const folderSegments = segments.slice(0, -1);
if (!folderSegments.length) {
    return null;
}

let nameSegment;
let subpathSegments;

if (category === 'audiobook') {
    // Use the immediate parent folder as the audiobook title (book-level)
    nameSegment = folderSegments[folderSegments.length - 1];
    subpathSegments = folderSegments.slice(0, -1);
} else {
    // Podcasts (and any other audio collections) use the first folder as the series title
    nameSegment = folderSegments[0];
    subpathSegments = folderSegments.slice(1);
}

if (!nameSegment) {
    return null;
}

const name = cleanText(nameSegment);
return {
    name,
    slug: slugify(name),
    subpath: subpathSegments.map(segment => cleanText(segment)),
    segments: folderSegments
};
    };

    function escapeHtml(value) {
return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
    }

    function renderMarkdownContent(markdownText, fileName = '') {
if (!markdownText) {
    return '<p class="text-sm text-gray-500">This guide is currently empty.</p>';
}

const extension = (fileName || '').toLowerCase();

try {
    if (window.marked && typeof window.marked.parse === 'function' && !extension.endsWith('.txt')) {
        return window.marked.parse(markdownText);
    }
} catch (error) {
    console.error('Markdown parse error:', error);
}

if (extension.endsWith('.txt')) {
    return `<pre>${escapeHtml(markdownText)}</pre>`;
}

return markdownText
    .split('\n')
    .map(line => line.trim().length ? `<p>${escapeHtml(line)}</p>` : '<br>')
    .join('\n');
    }

    function closeMarkdownModal() {
const modal = document.getElementById('markdownModal');
if (!modal) return;

modal.classList.add('hidden');
document.body.style.overflow = '';
    }

    function showMarkdownModal(title, markdownText, options = {}) {
const modal = document.getElementById('markdownModal');
const titleEl = document.getElementById('markdownModalTitle');
const bodyEl = document.getElementById('markdownModalBody');
const openExternalBtn = document.getElementById('markdownModalOpenExternal');

if (!modal || !titleEl || !bodyEl) {
    console.warn('Markdown modal elements not found');
    return;
}

titleEl.textContent = title || 'Guide';
bodyEl.innerHTML = renderMarkdownContent(markdownText, options.fileName || title);

if (openExternalBtn) {
    const fullPath = options.fullPath;
    const webPath = options.webPath;
    openExternalBtn.onclick = null;
    openExternalBtn.disabled = true;
    openExternalBtn.classList.add('hidden');
    openExternalBtn.classList.remove('cursor-not-allowed', 'opacity-50');

    if (fullPath && window.electron && typeof window.electron.openExternal === 'function') {
        openExternalBtn.classList.remove('hidden');
        openExternalBtn.disabled = false;
        openExternalBtn.onclick = (event) => {
            event.preventDefault();
            window.electron.openExternal(fullPath);
        };
        openExternalBtn.title = 'Open in File Explorer';
    } else if (webPath) {
        openExternalBtn.classList.remove('hidden');
        openExternalBtn.disabled = false;
        openExternalBtn.onclick = (event) => {
            event.preventDefault();
            window.open(webPath, '_blank');
        };
        openExternalBtn.title = 'Open original file';
    } else {
        openExternalBtn.title = 'Open externally unavailable';
        openExternalBtn.classList.add('cursor-not-allowed', 'opacity-50');
    }
}

modal.classList.remove('hidden');
document.body.style.overflow = 'hidden';
    }

    function escapeRegExp(value) {
return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlightMatch(text, query) {
const value = String(text ?? '');
if (!value) return '';

const terms = (query || '').trim().split(/\s+/).filter(Boolean);
if (!terms.length) {
    return escapeHtml(value);
}

const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
let lastIndex = 0;
let result = '';
let match;

while ((match = pattern.exec(value)) !== null) {
    result += escapeHtml(value.slice(lastIndex, match.index));
    result += `<mark>${escapeHtml(match[0])}</mark>`;
    lastIndex = pattern.lastIndex;
}

result += escapeHtml(value.slice(lastIndex));
return result;
    }

    function decorateMediaItem(media, query, options = {}) {
const decorated = { ...media };
const baseName = media.name || media.seriesName || media.showName || media.file?.split(/[\\/]/).pop() || 'Untitled';
decorated.displayName = highlightMatch(baseName, query);

const secondarySource = options.secondaryText ?? (() => {
    if (media.collectionType === 'podcast' && media.isCollection) {
        return `${media.episodeCount || 0} Episodes`;
    }
    if (media.collectionType === 'audiobook' && media.isCollection) {
        return `${media.episodeCount || 0} Chapters`;
    }
    if (media.category === 'show') {
        return [media.showName, media.seasonName].filter(Boolean).join(' \u2022 ');
    }
    if (media.category === 'audiobook' && media.seriesName) {
        return [media.seriesName, media.chapterGroup].filter(Boolean).join(' \u2022 ');
    }
    if (media.category === 'podcast' && media.seriesName) {
        return media.seriesName;
    }
    return media.artist || media.category || '';
})();

if (secondarySource) {
    decorated.displaySecondary = highlightMatch(secondarySource, query);
}

return decorated;
    }

    function recordRecentSearch(query) {
const normalized = (query || '').trim();
if (!normalized) return;

const lower = normalized.toLowerCase();
const updated = [normalized, ...appState.recentSearches.filter(item => item.toLowerCase() !== lower)].slice(0, 6);
appState.recentSearches = updated;

try {
    localStorage.setItem('tiio_recent_searches', JSON.stringify(updated));
} catch (error) {
    console.warn('Unable to persist recent searches:', error);
}
    }
    const formatTime = (s) => { if (isNaN(s) || s < 0) return '0:00'; const m = Math.floor(s / 60); const sec = Math.floor(s % 60); return `${m}:${sec < 10 ? '0' : ''}${sec}`; };
    const getMediaType = (file) => {
const ext = file.toLowerCase().match(/\.[^.]+$/)?.[0] || '';
if (MEDIA_TYPES.audio.includes(ext)) return 'audio';
if (MEDIA_TYPES.video.includes(ext)) return 'video';
return 'audio'; // Default
    };
    // Initialize Cover Generator
    let coverGenerator = null;
    function initCoverGenerator() {
if (typeof CoverArtGenerator !== 'undefined') {
    coverGenerator = new CoverArtGenerator();
    appState.coverGenerator = coverGenerator;
}
    }
    
    function generateCover(text, index = 0) {
if (coverGenerator) {
    return coverGenerator.generate(text, index);
}
// Fallback to simple SVG
const colors = ['#e2742f', '#f08545', '#c9631f', '#d4611c', '#e67a35'];
const color = colors[index % colors.length];
return `data:image/svg+xml,${encodeURIComponent(`<svg width="300" height="300" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="300" fill="${color}"/><text x="50%" y="50%" font-family="Arial" font-size="24" fill="white" text-anchor="middle" dominant-baseline="middle">${text}</text></svg>`)}`;
    }
    
    // Check if we can generate video thumbnails (not blocked by CORS)
    function canGenerateVideoThumbnails() {
// Check if we're in file:// protocol which causes CORS issues
if (window.location.protocol === 'file:') {
    return false;
}
// Check if we're in Electron (which doesn't have CORS restrictions)
if (window.electron) {
    return true;
}
// If served via HTTP/HTTPS, we can generate thumbnails
return window.location.protocol === 'http:' || window.location.protocol === 'https:';
    }
    
    // Generate real thumbnail from video file
    async function generateVideoThumbnail(videoPath) {
// Skip if we can't generate thumbnails due to CORS
if (!canGenerateVideoThumbnails()) {
    return null;
}

return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    
    // Set timeout to avoid hanging
    const timeout = setTimeout(() => {
        video.remove();
        resolve(null);
    }, 5000);
    
    video.onloadeddata = () => {
        clearTimeout(timeout);
        const targetTime = resolveThumbnailTime(video.duration);
        video.currentTime = targetTime;
    };
    
    video.onseeked = () => {
        clearTimeout(timeout);
        try {
            const canvas = document.createElement('canvas');
            const aspectRatio = video.videoWidth / video.videoHeight;
            canvas.width = 320;
            canvas.height = Math.round(320 / aspectRatio);
            
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            
            const thumbnail = canvas.toDataURL('image/jpeg', 0.8);
            video.remove();
            resolve(thumbnail);
        } catch (e) {
            video.remove();
            resolve(null);
        }
    };
    
    video.onerror = () => {
        clearTimeout(timeout);
        video.remove();
        resolve(null);
    };
    
    video.src = videoPath;
});
    }

    // Smart categorization based on pre-made folder structure
    function categorizeMediaFile(filePath, fileName) {
const pathLower = filePath.toLowerCase().replace(/\\/g, '/'); // Normalize path separators
const nameLower = fileName.toLowerCase();
const ext = fileName.match(/\.[^.]+$/)?.[0]?.toLowerCase() || '';

// Determine media type by extension
const isAudio = MEDIA_TYPES.audio.includes(ext);
const isVideo = MEDIA_TYPES.video.includes(ext);

if (!isAudio && !isVideo) return null;

// PRIORITY 1: Check for our pre-made folders (most reliable)
// These are EXACT matches for the add-on subfolder structure

if (pathLower.includes('add-on/music/') || pathLower.includes('add-on\\music\\')) {
    return { category: 'music', type: 'audio' };
}

if (pathLower.includes('add-on/podcasts/') || pathLower.includes('add-on\\podcasts\\')) {
    return { category: 'podcast', type: 'audio' };
}

if (pathLower.includes('add-on/audiobooks/') || pathLower.includes('add-on\\audiobooks\\')) {
    return { category: 'audiobook', type: 'audio' };
}

if (pathLower.includes('add-on/movies/') || pathLower.includes('add-on\\movies\\')) {
    return { category: 'movie', type: 'video' };
}

if (pathLower.includes('add-on/shows/') || pathLower.includes('add-on\\shows\\')) {
    return { category: 'show', type: 'video' };
}

if (pathLower.includes('add-on/videos/') || pathLower.includes('add-on\\videos\\')) {
    return { category: 'video', type: 'video' };
}

// PRIORITY 2: Check for ANY shows/movies/podcasts folder (external folders)
if (
    pathLower.includes('/shows/') ||
    pathLower.includes('\\shows\\') ||
    pathLower.includes('/tv shows/') ||
    pathLower.includes('\\tv shows\\') ||
    pathLower.includes('/tv_shows/') ||
    pathLower.includes('\\tv_shows\\')
) {
    return { category: 'show', type: 'video' };
}

if (pathLower.includes('/movies/') || pathLower.includes('\\movies\\')) {
    return { category: 'movie', type: 'video' };
}

if (pathLower.includes('/podcasts/') || pathLower.includes('\\podcasts\\')) {
    return { category: 'podcast', type: 'audio' };
}

if (pathLower.includes('/audiobooks/') || pathLower.includes('\\audiobooks\\')) {
    return { category: 'audiobook', type: 'audio' };
}

// PRIORITY 3: Pattern detection in filename
// TV show episode patterns
if (nameLower.match(/s\d+e\d+|s\d+\s*ep?\d+|\d+x\d+|season\s*\d+/i)) {
    return { category: 'show', type: 'video' };
}

// Movie quality indicators
if (nameLower.match(/\b(1080p|720p|2160p|4k|bluray|brrip|webrip|hdtv)\b/i)) {
    return { category: 'movie', type: 'video' };
}

// Podcast indicators
if (nameLower.match(/\b(podcast|ep\s*\d+|episode\s*\d+)\b/i)) {
    return { category: 'podcast', type: 'audio' };
}

// Audiobook indicators
if (nameLower.match(/\b(audiobook|chapter\s*\d+|part\s*\d+)\b/i) || ext === '.m4b') {
    return { category: 'audiobook', type: 'audio' };
}

// PRIORITY 4: Default by file type
if (isVideo) {
    return { category: 'video', type: 'video' };
} else if (isAudio) {
    return { category: 'music', type: 'audio' };
}

return null;
    }

    const METADATA_SUPPORTED_CATEGORIES = new Set(['music', 'movie', 'video', 'show', 'podcast', 'audiobook']);
    const METADATA_REFRESH_INTERVAL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
    const METADATA_MAX_RESULTS_PER_SYNC = 250;
    const REMOTE_METADATA_PROXY = 'https://api.codetabs.com/v1/proxy?quest=';
    const DEFAULT_OMDB_API_KEY = '7a58f7c2';
    const IS_FILE_PROTOCOL = typeof window !== 'undefined' && window.location?.protocol === 'file:';
    const remoteMetadataCache = new Map();
    const FALLBACK_COVER_SOURCES = new Set(['generated', 'placeholder', 'fallback']);

    function isLikelyGeneratedCoverUrl(url = '') {
        if (!url) return true;
        if (url.startsWith('data:image/svg+xml')) return true;
        if (url.startsWith('data:image/png')) return true;
        if (/placehold\.co/i.test(url)) return true;
        return false;
    }

    function isGeneratedCover(media) {
        if (!media) return false;
        if (media.customCoverPath) return false;
        if (FALLBACK_COVER_SOURCES.has(media.coverSource)) return true;
        if (!media.coverSource && isLikelyGeneratedCoverUrl(media.coverUrl || '')) return true;
        return false;
    }

    function setMediaCover(media, url, source = 'metadata') {
        if (!media || !url) return;
        media.coverUrl = url;
        media.coverSource = source;
        media.originalCoverUrl = url;
        media.originalCoverSource = source;
    }

    function getRemoteMetadataCacheKey(prefix, query) {
        const normalized = (query || '').trim().toLowerCase();
        if (!normalized) return null;
        return `${prefix}:${normalized}`;
    }

    async function fetchJsonWithProxy(url, options = {}) {
        const { preferProxy = false, timeout = 10000 } = options || {};

        const attemptFetch = async (targetUrl) => {
            const controller = new AbortController();
            const timer = timeout ? setTimeout(() => controller.abort(), timeout) : null;
            try {
                const response = await fetch(targetUrl, { signal: controller.signal });
                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }
                return await response.json();
            } finally {
                if (timer) clearTimeout(timer);
            }
        };

        const proxiedUrl = `${REMOTE_METADATA_PROXY}${encodeURIComponent(url)}`;
        const candidates = preferProxy ? [proxiedUrl, url] : [url, proxiedUrl];
        let lastError = null;
        for (const candidate of candidates) {
            try {
                return await attemptFetch(candidate);
            } catch (error) {
                lastError = error;
            }
        }
        throw lastError || new Error('Unknown fetch error');
    }

    function getMetadataApiKeys() {
const keys = { omdb: '' };
if (appState?.omdbKey) {
    keys.omdb = appState.omdbKey;
    return keys;
}
try {
    const stored = localStorage.getItem('tiio_metadata_keys');
    if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object' && parsed.omdb) {
            keys.omdb = parsed.omdb;
        }
    }
} catch (error) {
    console.warn('Unable to parse stored metadata API keys:', error);
}
if (!keys.omdb) {
    try {
        const direct = localStorage.getItem('tiio_omdb_key');
        if (direct) keys.omdb = direct;
    } catch (error) {
        console.warn('Unable to read legacy OMDb key:', error);
    }
}
if (!keys.omdb && window.electron && typeof window.electron.getPreference === 'function') {
    try {
        const value = window.electron.getPreference('omdbApiKey');
        if (value) keys.omdb = value;
    } catch (error) {
        console.warn('Unable to read OMDb key from Electron preferences:', error);
    }
}
if (keys.omdb) {
    appState.omdbKey = keys.omdb;
}
return keys;
    }

    function isMetadataFresh(metadata, maxAge = METADATA_REFRESH_INTERVAL_MS) {
if (!metadata) return false;
const timestamp = metadata.syncedAt || metadata.cachedAt || metadata.updatedAt;
if (!timestamp) return false;
return (Date.now() - Number(timestamp)) < maxAge;
    }

    function isMetadataCategorySupported(category) {
if (!category) return false;
return METADATA_SUPPORTED_CATEGORIES.has(category);
    }

    function getMediaKey(media) {
if (!media) return null;
if (media.category === 'show' && media.showName) {
    return `show:${media.showName}`;
}
if (media.isCollection && media.collectionId) {
    return `${media.collectionType || 'collection'}:${media.collectionId}`;
}
if (media.collectionType && media.collectionId && !media.file) {
    return `${media.collectionType}:${media.collectionId}`;
}
if (media.file) {
    return normalizePath(media.file);
}
if (media.id) {
    return `id:${media.id}`;
}
return null;
    }

    function applyMetadataToMedia(media, metadata) {
if (!media || !metadata) return;

if (metadata.coverUrl) {
    const currentSource = media.coverSource || '';
    const isMetadataCover = currentSource.startsWith('metadata');
    const isCustomCover = currentSource === 'custom' || Boolean(media.customCoverPath);
    const isEmbeddedCover = currentSource === 'embedded';
    const shouldOverride = !isCustomCover && (isGeneratedCover(media) || !media.coverUrl || isMetadataCover || currentSource === 'remote');
    if (shouldOverride || (!isEmbeddedCover && metadata.forceOverride)) {
        setMediaCover(media, metadata.coverUrl, metadata.provider ? `metadata:${metadata.provider}` : 'metadata');
    }
}

if (metadata.title) {
    media.displayName = metadata.title;
    media.name = metadata.title;
}
if (metadata.displayTitle) {
    media.displayName = metadata.displayTitle;
    media.name = metadata.displayTitle;
}
if (metadata.baseTitle) {
    media.baseTitle = metadata.baseTitle;
}

if (metadata.artist) {
    if (['music', 'podcast', 'audiobook'].includes(media.category)) {
        media.artist = metadata.artist;
    }
}
if (metadata.primaryArtist) {
    media.primaryArtist = metadata.primaryArtist;
}
if (Array.isArray(metadata.featuredArtists) && metadata.featuredArtists.length) {
    media.featuredArtists = metadata.featuredArtists;
}

if (metadata.subtitle) {
    media.displaySecondary = metadata.subtitle;
} else if (metadata.artist && media.category === 'music') {
    media.displaySecondary = metadata.artist;
}

if (metadata.description) {
    media.description = metadata.description;
}

if (metadata.externalUrl) {
    media.externalUrl = metadata.externalUrl;
}

if (metadata.rating !== undefined) {
    media.rating = metadata.rating;
}

if (metadata.contentRating) {
    media.contentRating = metadata.contentRating;
}

if (metadata.runtimeMinutes !== undefined) {
    media.runtimeMinutes = metadata.runtimeMinutes;
}

if (metadata.runtimeMillis !== undefined) {
    media.runtimeMillis = metadata.runtimeMillis;
}

if (metadata.episodeCount !== undefined) {
    media.episodeCount = metadata.episodeCount;
}

if (metadata.cast && Array.isArray(metadata.cast)) {
    media.cast = [...metadata.cast];
}

if (metadata.directors && Array.isArray(metadata.directors)) {
    media.directors = [...metadata.directors];
}

if (metadata.writers && Array.isArray(metadata.writers)) {
    media.writers = [...metadata.writers];
}

if (metadata.externalIds && typeof metadata.externalIds === 'object') {
    media.externalIds = { ...(media.externalIds || {}), ...metadata.externalIds };
}

if (metadata.releaseYear) {
    media.releaseYear = metadata.releaseYear;
}

if (metadata.genres) {
    media.genres = metadata.genres;
}

if (metadata.source) {
    media.metadataSource = metadata.source;
}

if (metadata.provider) {
    media.metadataProvider = metadata.provider;
}

if (metadata.syncedAt) {
    media.metadataLastSynced = metadata.syncedAt;
}

if (!media.baseTitle || !media.primaryArtist) {
    const contextArtist = metadata.primaryArtist || metadata.artist || media.primaryArtist || media.artist || '';
    const contextTitle = media.displayName || media.name || metadata.title || '';
    const parsed = parseArtistAndTitle(`${contextArtist} - ${contextTitle}`, {
        fallbackArtist: contextArtist,
        fallbackTitle: media.baseTitle || contextTitle
    });
    if (!media.baseTitle) {
        media.baseTitle = parsed.baseTitle || media.displayName || media.name;
    }
    if (!media.primaryArtist) {
        media.primaryArtist = parsed.primaryArtist || contextArtist;
    }
    if ((!Array.isArray(media.featuredArtists) || media.featuredArtists.length === 0) && parsed.featuredArtists?.length) {
        media.featuredArtists = parsed.featuredArtists;
    }
}

if (!media.displayName && media.name) {
    media.displayName = media.name;
} else if (!media.name && media.displayName) {
    media.name = media.displayName;
}

media.syncedMetadata = metadata;
    }

    function applyMetadataToLibrary() {
const metadataMap = appState.metadata;
if (!metadataMap || Object.keys(metadataMap).length === 0) {
    return;
}

const applyTo = (media) => {
    if (!media) return;
    const key = getMediaKey(media);
    if (!key) return;
    const metadata = metadataMap[key];
    if (!metadata) return;
    applyMetadataToMedia(media, metadata);
};

appState.tracks.forEach(applyTo);
appState.videos.forEach(applyTo);
appState.movies.forEach(applyTo);
appState.audiobooks.forEach(collection => {
    applyTo(collection);
    (collection?.episodes || []).forEach(applyTo);
});
appState.podcasts.forEach(collection => {
    applyTo(collection);
    (collection?.episodes || []).forEach(applyTo);
});
Object.values(appState.shows).forEach(show => {
    applyTo(show);
    (show?.episodes || []).forEach(applyTo);
});
appState.audiobookChapters.forEach(applyTo);
appState.podcastEpisodes.forEach(applyTo);
appState.allMedia.forEach(applyTo);
if (Array.isArray(appState.originalTrackOrder)) {
    appState.originalTrackOrder.forEach(applyTo);
}
    }

    function buildMetadataQuery(media, category) {
if (!media) return '';
const baseName = cleanText(media.name || media.showName || media.seriesName || '');
const parsed = parseArtistAndTitle(media.name || '');

if (category === 'music') {
    const parts = [];
    const artist = media.primaryArtist
        || media.normalizedArtist
        || (media.artist && media.artist !== 'Unknown Artist' ? media.artist : parsed.artist);
    if (artist && artist !== 'Unknown Artist') {
        parts.push(cleanText(artist));
    }
    const titleCandidate = media.baseTitle || media.normalizedTitle || parsed.baseTitle || baseName;
    if (titleCandidate) {
        parts.push(cleanText(titleCandidate));
    }
    return parts.join(' ').trim();
}

if (category === 'show') {
    return cleanText(media.showName || media.name || '');
}

if (category === 'movie' || category === 'video') {
    if (baseName) return baseName;
}

if (category === 'podcast' || category === 'audiobook') {
    if (media.seriesName) {
        return cleanText(media.seriesName);
    }
}

if (baseName) {
    return baseName;
}

if (media.file) {
    const fileName = media.file.split(/[\\/]/).pop();
    return cleanText(removeFileExtension(fileName));
}

return '';
    }

    async function fetchFromItunes(query, options = {}) {
const url = new URL('https://itunes.apple.com/search');
url.searchParams.set('term', query);
url.searchParams.set('limit', String(options.limit || 1));
if (options.media) url.searchParams.set('media', options.media);
if (options.entity) url.searchParams.set('entity', options.entity);
if (options.country) url.searchParams.set('country', options.country);

const data = await fetchJsonWithProxy(url.toString(), { preferProxy: IS_FILE_PROTOCOL });
if (!data?.results || data.results.length === 0) {
    return null;
}
return data.results[0];
    }

    async function fetchFromOmdb(query, type = 'movie') {
const { omdb } = getMetadataApiKeys();
const apiKey = omdb || DEFAULT_OMDB_API_KEY;
if (!apiKey) {
    return null;
}

const url = new URL('https://www.omdbapi.com/');
url.searchParams.set('apikey', apiKey);
url.searchParams.set('t', query);
if (type) {
    url.searchParams.set('type', type === 'video' ? 'movie' : type);
}

const preferProxy = IS_FILE_PROTOCOL || !omdb;
const data = await fetchJsonWithProxy(url.toString(), { preferProxy });
if (!data || data.Response !== 'True') {
    return null;
}
return data;
    }

    async function fetchOpenLibraryMetadata(query, media) {
const trimmed = (query || '').trim();
if (!trimmed) return null;
const cacheKey = getRemoteMetadataCacheKey('openlibrary', trimmed);
if (cacheKey && remoteMetadataCache.has(cacheKey)) {
    return remoteMetadataCache.get(cacheKey);
}

const params = new URLSearchParams({ q: trimmed, limit: '1' });
try {
    const data = await fetchJsonWithProxy(`https://openlibrary.org/search.json?${params.toString()}`, { preferProxy: IS_FILE_PROTOCOL });
    const doc = data?.docs?.[0];
    if (!doc) {
        if (cacheKey) remoteMetadataCache.set(cacheKey, null);
        return null;
    }

    const authors = Array.isArray(doc.author_name) ? doc.author_name.filter(Boolean).join(', ') : (doc.author_name || '');
    const coverId = doc.cover_i;
    const coverUrl = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : (media?.coverUrl || '');
    const releaseYear = doc.first_publish_year || (Array.isArray(doc.publish_year) ? doc.publish_year[0] : null);
    const subjects = Array.isArray(doc.subject_facet) ? doc.subject_facet : (Array.isArray(doc.subject) ? doc.subject : []);
    const subtitleParts = [];
    if (authors) subtitleParts.push(authors);
    if (releaseYear) subtitleParts.push(releaseYear);

    let description = '';
    const sentenceSource = doc.first_sentence || doc.subtitle;
    if (Array.isArray(sentenceSource)) {
        description = sentenceSource.find(Boolean) || '';
    } else if (typeof sentenceSource === 'string') {
        description = sentenceSource;
    }
    if (!description) {
        description = media?.description || `Listen to ${doc.title || media?.name || trimmed}.`;
    }

    const metadata = {
        title: doc.title || media?.name || cleanText(trimmed),
        artist: authors || media?.artist || 'Unknown Author',
        primaryArtist: authors || media?.primaryArtist || media?.artist || 'Unknown Author',
        subtitle: subtitleParts.filter(Boolean).join(' \u2022 '),
        description,
        coverUrl: coverUrl || media?.coverUrl || '',
        genres: subjects && subjects.length ? subjects.slice(0, 6) : undefined,
        releaseYear,
        provider: 'openlibrary',
        source: 'openlibrary',
        externalIds: doc.key ? { openLibrary: doc.key } : undefined,
        externalUrl: doc.key ? `https://openlibrary.org${doc.key}` : undefined
    };

    if (cacheKey) remoteMetadataCache.set(cacheKey, metadata);
    return metadata;
} catch (error) {
    console.warn('OpenLibrary metadata fetch failed:', error);
    if (cacheKey) remoteMetadataCache.set(cacheKey, null);
    return null;
}
    }

    async function fetchPipedMetadata(query, media) {
const trimmed = (query || '').trim();
if (!trimmed) return null;
const cacheKey = getRemoteMetadataCacheKey('piped', trimmed);
if (cacheKey && remoteMetadataCache.has(cacheKey)) {
    return remoteMetadataCache.get(cacheKey);
}

const params = new URLSearchParams({ q: trimmed, filter: 'videos' });
try {
    const data = await fetchJsonWithProxy(`https://piped.video/api/v1/search?${params.toString()}`, { preferProxy: IS_FILE_PROTOCOL });
    const item = data?.items?.[0];
    if (!item) {
        if (cacheKey) remoteMetadataCache.set(cacheKey, null);
        return null;
    }

    let coverUrl = item.thumbnail || '';
    if (coverUrl.includes('hqdefault')) {
        coverUrl = coverUrl.replace('hqdefault', 'maxresdefault');
    }
    if (!coverUrl) {
        coverUrl = media?.coverUrl || '';
    }

    let viewsLabel = '';
    if (typeof item.views === 'number') {
        viewsLabel = `${new Intl.NumberFormat().format(item.views)} views`;
    } else if (typeof item.views === 'string' && item.views.trim()) {
        viewsLabel = `${item.views} views`;
    }

    const subtitleParts = [];
    if (item.duration) subtitleParts.push(item.duration);
    if (viewsLabel) subtitleParts.push(viewsLabel);

    const metadata = {
        title: item.title || media?.name || cleanText(trimmed),
        artist: item.uploaderName || media?.artist || 'YouTube',
        subtitle: subtitleParts.filter(Boolean).join(' \u2022 '),
        coverUrl,
        provider: 'piped-fallback',
        source: 'piped.video',
        externalUrl: item.url ? `https://youtube.com${item.url}` : undefined
    };

    if (cacheKey) remoteMetadataCache.set(cacheKey, metadata);
    return metadata;
} catch (error) {
    console.warn('Piped metadata fetch failed:', error);
    if (cacheKey) remoteMetadataCache.set(cacheKey, null);
    return null;
}
    }

    function normalizeMetadataGenres(value) {
if (!value) return undefined;
if (Array.isArray(value)) {
    const cleaned = value.map(v => String(v).trim()).filter(Boolean);
    return cleaned.length ? cleaned : undefined;
}
return String(value)
    .split(',')
    .map(v => v.trim())
    .filter(Boolean) || undefined;
    }

    function createMetadataFromOmdb(result, media, category) {
if (!result) return null;
const releaseYear = result.Year && result.Year !== 'N/A' ? Number(result.Year.slice(0, 4)) : undefined;
const runtimeMinutes = result.Runtime && result.Runtime !== 'N/A' ? parseInt(result.Runtime, 10) : undefined;
const rating = result.imdbRating && result.imdbRating !== 'N/A' ? Number(result.imdbRating) : undefined;
const votes = result.imdbVotes && result.imdbVotes !== 'N/A' ? result.imdbVotes : undefined;
const coverUrl = result.Poster && result.Poster !== 'N/A' ? result.Poster : media?.coverUrl;
const description = result.Plot && result.Plot !== 'N/A' ? result.Plot : media?.description;
const genres = normalizeMetadataGenres(result.Genre);
const actors = normalizeMetadataGenres(result.Actors);
const writers = normalizeMetadataGenres(result.Writer);
const directors = normalizeMetadataGenres(result.Director);

const subtitleParts = [
    releaseYear,
    result.Rated && result.Rated !== 'N/A' ? result.Rated : null,
    result.Type && result.Type !== 'N/A' ? result.Type.toUpperCase() : null
].filter(Boolean);

const base = {
    title: result.Title || media?.name,
    subtitle: subtitleParts.join(' \u2022 '),
    description,
    coverUrl,
    releaseYear,
    releaseDate: result.Released && result.Released !== 'N/A' ? result.Released : null,
    genres,
    rating,
    votes,
    runtimeMinutes,
    contentRating: result.Rated && result.Rated !== 'N/A' ? result.Rated : undefined,
    source: 'omdb',
    provider: 'omdb',
    externalIds: {
        imdb: result.imdbID || undefined
    },
    externalUrl: result.imdbID ? `https://www.imdb.com/title/${result.imdbID}` : media?.externalUrl
};

if (category === 'show') {
    base.episodeCount = result.totalSeasons ? Number(result.totalSeasons) : undefined;
}

if (actors?.length) {
    base.cast = actors;
}
if (directors?.length) {
    base.directors = directors;
}
if (writers?.length) {
    base.writers = writers;
}

return base;
    }

    async function resolveMetadataFromProviders(providers = []) {
for (const provider of providers) {
    if (typeof provider !== 'function') continue;
    try {
        const result = await provider();
        if (result) {
            return result;
        }
    } catch (error) {
        console.warn('Metadata provider error:', error);
    }
}
return null;
    }

    function upscaleArtwork(url) {
if (!url) return url;
return url.replace(/100x100bb/g, '600x600bb').replace(/100x100-75/g, '600x600-75');
    }

    async function fetchMetadataForMedia(media) {
const category = media.category || media.type;
if (!isMetadataCategorySupported(category)) {
    return null;
}

const query = buildMetadataQuery(media, category);
if (!query || query.length < 2) {
    return null;
}

const providers = [];

    if (category === 'music') {
    providers.push(async () => {
        const result = await fetchFromItunes(query, { media: 'music', entity: 'song', limit: 1 });
        if (!result) return null;
        const cover = upscaleArtwork(result.artworkUrl100);
        const releaseDate = result.releaseDate || null;
        const releaseYear = releaseDate ? new Date(releaseDate).getFullYear() : undefined;
        const artistName = result.artistName || media.artist;
        const albumName = result.collectionName || '';
        const runtimeMillis = typeof result.trackTimeMillis === 'number' ? result.trackTimeMillis : undefined;
        const runtimeMinutes = runtimeMillis ? Math.round(runtimeMillis / 60000) : undefined;
        const contentRating = result.trackExplicitness === 'explicit' ? 'Explicit' : result.contentAdvisoryRating || undefined;
        return {
            title: result.trackName || result.collectionName || media.name,
            artist: artistName,
            album: albumName,
            subtitle: [artistName, albumName].filter(Boolean).join(' \u2022 '),
            description: albumName ? `Track from "${albumName}" by ${artistName || 'Unknown Artist'}.` : `Song by ${artistName || 'Unknown Artist'}.`,
            coverUrl: cover || media.coverUrl,
            releaseDate,
            releaseYear,
            genres: normalizeMetadataGenres(result.primaryGenreName),
            runtimeMillis,
            runtimeMinutes,
            contentRating,
            rating: result.trackExplicitness === 'explicit' ? 18 : undefined,
            source: 'apple-music',
            provider: 'apple'
        };
    });
    }

    if (category === 'movie' || category === 'video') {
    providers.push(async () => {
        try {
            const omdb = await fetchFromOmdb(query, 'movie');
            return createMetadataFromOmdb(omdb, media, 'movie');
        } catch (error) {
            console.warn('OMDb movie lookup failed:', error);
            return null;
        }
    });
    providers.push(async () => {
        let result = await fetchFromItunes(query, { media: 'movie', limit: 1 });
        if (!result && category === 'video') {
            result = await fetchFromItunes(query, { media: 'musicVideo', limit: 1 });
        }
        if (!result) return null;
        const cover = upscaleArtwork(result.artworkUrl100);
        const releaseDate = result.releaseDate || null;
        const releaseYear = releaseDate ? new Date(releaseDate).getFullYear() : undefined;
        const subtitleParts = [releaseYear, result.primaryGenreName].filter(Boolean);
        const runtimeMillis = typeof result.trackTimeMillis === 'number' ? result.trackTimeMillis : undefined;
        const runtimeMinutes = runtimeMillis ? Math.round(runtimeMillis / 60000) : undefined;
        return {
            title: result.trackName || result.collectionName || media.name,
            artist: result.artistName || '',
            subtitle: subtitleParts.join(' \u2022 '),
            description: result.longDescription || result.shortDescription || media.description || `Enjoy ${result.trackName || media.name}.`,
            coverUrl: cover || media.coverUrl,
            releaseDate,
            releaseYear,
            genres: normalizeMetadataGenres(result.primaryGenreName),
            runtimeMillis,
            runtimeMinutes,
            contentRating: result.contentAdvisoryRating || undefined,
            rating: typeof result.averageUserRating === 'number' ? result.averageUserRating : undefined,
            externalUrl: result.trackViewUrl || result.collectionViewUrl || media.externalUrl,
            source: 'apple-movie',
            provider: 'apple'
        };
    });
    providers.push(async () => {
        const fallback = await fetchPipedMetadata(query, media);
        return fallback;
    });
    }

    if (category === 'show') {
    providers.push(async () => {
        try {
            const omdb = await fetchFromOmdb(query, 'series');
            return createMetadataFromOmdb(omdb, media, 'show');
        } catch (error) {
            console.warn('OMDb series lookup failed:', error);
            return null;
        }
    });
    providers.push(async () => {
        const showQuery = cleanText(media.showName || media.name || query);
        if (!showQuery) return null;
        const result = await fetchFromItunes(showQuery, { media: 'tvShow', limit: 1 });
        if (!result) return null;
        const cover = upscaleArtwork(result.artworkUrl100);
        const releaseDate = result.releaseDate || null;
        const releaseYear = releaseDate ? new Date(releaseDate).getFullYear() : undefined;
        const description = result.longDescription || result.shortDescription || `Continue watching ${media.showName || media.name}.`;
        const subtitleParts = [releaseYear, result.primaryGenreName].filter(Boolean);
        return {
            title: media.showName || result.collectionName || media.name,
            artist: result.artistName || '',
            subtitle: subtitleParts.join(' \u2022 '),
            description,
            coverUrl: cover || media.coverUrl,
            releaseDate,
            releaseYear,
            genres: normalizeMetadataGenres(result.primaryGenreName),
            episodeCount: typeof result.trackCount === 'number' ? result.trackCount : undefined,
            contentRating: result.contentAdvisoryRating || undefined,
            rating: typeof result.averageUserRating === 'number' ? result.averageUserRating : undefined,
            externalUrl: result.collectionViewUrl || result.trackViewUrl || media.externalUrl,
            source: 'apple-tv',
            provider: 'apple'
        };
    });
    providers.push(async () => {
        const fallback = await fetchPipedMetadata(query, media);
        return fallback;
    });
    }

    if (category === 'podcast') {
    providers.push(async () => {
        const result = await fetchFromItunes(query, { media: 'podcast', limit: 1 });
        if (!result) return null;
        const cover = upscaleArtwork(result.artworkUrl100);
        const subtitle = result.artistName || '';
        const description = result.description || result.shortDescription || media.description || `Listen to ${result.collectionName || media.name}.`;
        return {
            title: result.collectionName || media.name,
            artist: result.artistName || media.artist,
            subtitle,
            description,
            coverUrl: cover || media.coverUrl,
            genres: normalizeMetadataGenres(result.primaryGenreName),
            episodeCount: typeof result.trackCount === 'number' ? result.trackCount : undefined,
            contentRating: result.contentAdvisoryRating || undefined,
            externalUrl: result.collectionViewUrl || result.trackViewUrl || result.feedUrl || media.externalUrl,
            source: 'apple-podcast',
            provider: 'apple'
        };
    });
    providers.push(async () => {
        const fallback = await fetchPipedMetadata(query, media);
        return fallback;
    });
    }

    if (category === 'audiobook') {
    providers.push(async () => {
        const metadata = await fetchOpenLibraryMetadata(query, media);
        return metadata;
    });
    providers.push(async () => {
        const result = await fetchFromItunes(query, { media: 'audiobook', limit: 1 });
        if (!result) return null;
        const cover = upscaleArtwork(result.artworkUrl100);
        const subtitle = [result.artistName, result.primaryGenreName].filter(Boolean).join(' \u2022 ');
        const description = result.description || media.description || `Listen to ${result.collectionName || media.name}.`;
        return {
            title: result.collectionName || media.name,
            artist: result.artistName || media.artist,
            subtitle,
            description,
            coverUrl: cover || media.coverUrl,
            genres: normalizeMetadataGenres(result.primaryGenreName),
            contentRating: result.contentAdvisoryRating || undefined,
            externalUrl: result.collectionViewUrl || result.trackViewUrl || media.externalUrl,
            source: 'apple-audiobook',
            provider: 'apple'
        };
    });
    providers.push(async () => {
        const fallback = await fetchPipedMetadata(query, media);
        return fallback;
    });
}
const metadata = await resolveMetadataFromProviders(providers);
if (metadata && !metadata.provider && metadata.source) {
    metadata.provider = metadata.source;
}
return metadata || null;
    }

    // Expose frequently used helpers globally
    window.getElement = window.getElement || getElement;
    window.generateCover = window.generateCover || generateCover;
    window.initCoverGenerator = window.initCoverGenerator || initCoverGenerator;

