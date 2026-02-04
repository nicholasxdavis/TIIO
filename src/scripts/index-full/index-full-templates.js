// --- HTML TEMPLATES & HANDLERS ---
    const COLLECTION_PROGRESS_COMPLETE_THRESHOLD = 0.95;
    function createTrackItemHTML(track, id, isCurrent, allowAdd, view) { 
return createMediaItemHTML(track, id, isCurrent, allowAdd, view, 'audio');
    }
    function createMediaItemHTML(media, id, isCurrent, allowAdd, view, type = 'audio', progressPercent = 0, useVideoThumbnail = false) {
const isFav = appState.favorites.has(id);
const isPlaying = isCurrent && appState.isPlaying;
const mediaType = type || media.type || 'audio';
const isVideo = mediaType === 'video';
const isCollection = Boolean(media?.isCollection && (media.collectionType === 'podcast' || media.collectionType === 'audiobook'));
const collectionType = media.collectionType;
const collectionCount = isCollection ? getCollectionItemCount(media) : 0;
const episodeCount = collectionCount;
const itemLabel = media.itemLabel || (collectionType === 'audiobook' ? 'Chapter' : 'Episode');
const showProgress = isVideo && progressPercent > 0 && progressPercent < 90;
const escapedFile = escapeForInlineJs(media.file);
const escapedCollectionId = isCollection ? escapeForInlineJs(id) : null;
const collectionAction = isCollection ? media.collectionAction || 'detail' : null;
const collectionSecondary = `${episodeCount} ${itemLabel}${episodeCount === 1 ? '' : 's'}`;
const defaultSecondary = isCollection ? collectionSecondary : (media.artist || 'Unknown Artist');
const primaryDisplay = media.displayName || media.name;
const secondaryDisplay = isCollection ? collectionSecondary : (media.displaySecondary || defaultSecondary);

const mediaIdentifier = media.globalId || media.id;
const progressMeta = appState.watchProgress?.[mediaIdentifier];
const previewDuration = media.duration && media.duration > 0 ? media.duration : (progressMeta?.duration || null);
const previewSource = media.file ? buildVideoPreviewSource(media.file, previewDuration) : null;

let pIdx = appState.tracks.findIndex(t => t.id === id);

// If not found in tracks and it's music audio, add it for playback
if (pIdx === -1 && !isVideo && media && !isCollection && isMusicLibraryMedia(media)) {
    appState.tracks.push(media);
    if (!Array.isArray(appState.originalTrackOrder)) {
        appState.originalTrackOrder = [];
    }
    if (!appState.originalTrackOrder.some(track => track.id === media.id)) {
        appState.originalTrackOrder.push(media);
    }
    if (!Array.isArray(appState.musicLibrary)) {
        appState.musicLibrary = [];
    }
    if (!appState.musicLibrary.some(track => track.id === media.id)) {
        appState.musicLibrary.push(media);
    }
    pIdx = appState.tracks.length - 1;
}

// Use video thumbnail for Continue Watching
const coverSrc = (useVideoThumbnail && isVideo && media.file && previewSource) ? 
    `<video class="w-full h-full object-cover" muted preload="metadata" playsinline><source src="${previewSource}"></video>` : 
    `<img src="${media.coverUrl}" class="w-full h-full object-cover" onerror="this.src='${generateCover(media.name || (mediaType === 'video' ? 'V' : 'A'), 0)}'">`;


let playAction = isVideo
    ? `showVideoPreview('${escapedFile}')`
    : isCollection
        ? (collectionAction === 'queue' && escapedCollectionId
            ? `openCollectionQueue('${collectionType}', '${escapedCollectionId}')`
            : `openMediaCollection('${collectionType}', '${escapedCollectionId}')`)
        : `playTrack(${pIdx >= 0 ? pIdx : 0})`;
const previewCollectionType = (media.previewCollectionType || collectionType || '').toLowerCase();
if (media.forceCollectionPreview && media.previewCollectionId && (previewCollectionType === 'podcast' || previewCollectionType === 'audiobook')) {
    const safePreviewId = escapeForInlineJs(media.previewCollectionId);
    playAction = `openMediaCollection('${previewCollectionType}', '${safePreviewId}')`;
}
if (view === 'list') {
    return `<div class="flex items-center gap-4 p-2 rounded hover:bg-white/5 transition-colors cursor-pointer group ${isCurrent ? 'bg-white/10' : ''}" onclick="${playAction}">
        <img src="${media.coverUrl}" class="w-12 h-12 rounded flex-shrink-0 object-cover" onerror="this.src='${generateCover((media.name || primaryDisplay || (mediaType === 'video' ? 'V' : 'A')), 0)}'">
        <div class="flex-1 min-w-0">
            <div class="font-medium text-sm text-white truncate ${isCurrent ? 'text-orange-400' : ''}">${primaryDisplay}</div>
            <div class="text-gray-400 text-xs truncate whitespace-nowrap">${secondaryDisplay}</div>
        </div>
        <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button class="text-gray-400 hover:text-white p-2" onclick="event.stopPropagation();toggleFavorite('${id}')">
                <i class="${isFav ? 'fas fa-heart text-orange-400' : 'far fa-heart'}"></i>
        </button>
            <button class="text-gray-400 hover:text-white p-2" onclick="event.stopPropagation();showContextMenu(event, '${media.name.replace(/'/g, "\\'")}', '${id}', ${pIdx >= 0 ? pIdx : 0})" title="More options">
                <i class="fas fa-ellipsis-h text-xs"></i>
            </button>
        </div>
    </div>`;
}

if (view === 'compact') {
    return `<div class="flex items-center space-x-2 p-1.5 rounded-lg nav-item ${isCurrent ? 'current-track-item' : ''} hover:bg-white/5 transition-all cursor-pointer text-sm group" onclick="${playAction}">
        <img src="${media.coverUrl}" class="w-6 h-6 rounded flex-shrink-0 object-cover" onerror="this.src='${generateCover((media.name || primaryDisplay || (mediaType === 'video' ? 'V' : 'A')), 0)}'">
        <div class="flex-1 min-w-0 truncate">
            <span class="${isCurrent ? 'text-primary font-medium' : ''}">${primaryDisplay}</span>
            <span class="text-gray-500 text-xs ml-2 whitespace-nowrap">${secondaryDisplay}</span>
        </div>
        <button class="text-gray-400 hover:text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity" onclick="event.stopPropagation();showContextMenu(event, '${media.name.replace(/'/g, "\\'")}', '${id}', ${pIdx >= 0 ? pIdx : 0})" title="More options">
            <i class="fas fa-ellipsis-h text-xs"></i>
        </button>
        ${isPlaying ? '<i class="fas fa-volume-up text-primary text-xs"></i>' : ''}
    </div>`;
}

const labelText = `${episodeCount} ${itemLabel}${episodeCount === 1 ? '' : 's'}`;
let labelClass = 'text-[11px]';
const percentMatches = (labelText.match(/%/g) || []).length;
if (percentMatches >= 3) {
    labelClass = 'text-[9px]';
} else if (percentMatches === 2) {
    labelClass = 'text-[10px]';
}
const collectionBadge = isCollection ? `<div class="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/60 text-white ${labelClass} font-semibold tracking-wide uppercase whitespace-nowrap text-center">${labelText}</div>` : '';
return `<div class="media-card group">
    <div class="relative mb-2">
        <div class="${isVideo ? 'aspect-video' : 'aspect-square'} rounded overflow-hidden bg-gray-800 relative">
        ${coverSrc}
            ${collectionBadge}
            <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button onclick="${playAction}" class="w-12 h-12 bg-white rounded-full flex items-center justify-center hover:bg-gray-100 transition-all">
                    <i class="fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-black text-base ml-0.5"></i>
                </button>
        </div>
            ${showProgress ? `<div class="absolute bottom-0 left-0 right-0 h-1 bg-gray-700">
                <div class="h-full bg-orange-400 transition-all" style="width: ${progressPercent}%"></div>
            </div>` : ''}
    </div>
        </div>
    <div class="min-w-0 flex items-start justify-between gap-2">
        <div class="flex-1 min-w-0">
            <div class="font-medium text-sm text-white truncate hover:underline" title="${media.name}">${primaryDisplay}</div>
            ${!isVideo ? `<div class="text-xs text-gray-400 truncate whitespace-nowrap" title="${isCollection ? collectionSecondary : defaultSecondary}">${secondaryDisplay}</div>` : ''}
        </div>
        <button onclick="event.stopPropagation();showContextMenu(event, '${media.name.replace(/'/g, "\\'")}', '${id}', ${pIdx >= 0 ? pIdx : 0})" class="text-gray-400 hover:text-white p-1 flex-shrink-0" title="More options">
            <i class="fas fa-ellipsis-h text-xs"></i>
        </button>
    </div>
</div>`;
    }

    function createAutoCollectionCard(collection, type = 'playlist') {
if (!collection) return '';
const trackIds = Array.isArray(collection.trackIds) ? collection.trackIds : [];
const coverTrackId = collection.coverTrackId || (trackIds.length ? trackIds[0] : null);
const name = collection.name || (type === 'radio' ? 'Auto Radio' : 'Auto Playlist');
const stats = collection.stats || {};
const primaryGenre = collection.genre || stats.dominantGenre || 'Mixed';
const coverTrack = coverTrackId ? getMediaById(coverTrackId) : null;
const coverSrc = coverTrack?.coverUrl || coverTrack?.originalCoverUrl || collection.coverUrl || generateCover(name, 0);
collection.coverUrl = collection.coverUrl || coverSrc;
const safeCoverUrl = escapeHtml(collection.coverUrl);
const safeName = escapeHtml(name);
const totalTracks = collection.trackCount || trackIds.length;
const avgBpm = stats.averageBpm ? Math.round(stats.averageBpm) : null;
const avgEnergy = stats.averageEnergy != null ? Math.round(stats.averageEnergy * 100) : null;
const detailParts = [];
if (totalTracks) {
    detailParts.push(`${totalTracks} ${totalTracks === 1 ? 'song' : 'songs'}`);
}
if (avgBpm) {
    detailParts.push(`${avgBpm} BPM`);
}
if (avgEnergy != null) {
    detailParts.push(`${avgEnergy}% energy`);
}
const detailLine = detailParts.join(' • ') || (type === 'radio' ? 'Continuous flow station' : 'Curated weekly station');
collection.description = collection.description || detailLine;
const safeDetail = escapeHtml(detailLine);
const genreLabel = escapeHtml(String(primaryGenre || 'Mix').toUpperCase());
const likeClass = collection.liked ? 'auto-collection-like liked' : 'auto-collection-like';
const likeIcon = collection.liked ? 'fas fa-heart' : 'far fa-heart';
const typeIcon = type === 'radio' ? 'fas fa-broadcast-tower' : 'fas fa-sliders-h';
const moodsLabel = Array.isArray(stats.dominantMoods) && stats.dominantMoods.length
    ? escapeHtml(stats.dominantMoods.slice(0, 2).join(', '))
    : '';
let updatedLabel = '';
if (collection.updatedAt) {
    const updated = new Date(collection.updatedAt);
    if (!Number.isNaN(updated.getTime())) {
        updatedLabel = escapeHtml(updated.toLocaleDateString());
    }
}
const metaSegments = [];
if (moodsLabel) {
    metaSegments.push(`<span><i class="fas fa-wave-square text-[10px]"></i>${moodsLabel}</span>`);
}
if (updatedLabel) {
    metaSegments.push(`<span><i class="fas fa-history text-[10px]"></i>${updatedLabel}</span>`);
}
const metaHtml = metaSegments.length ? `<div class="auto-collection-meta">${metaSegments.join('')}</div>` : '';
const collectionId = collection.id || slugify(`${type}-${name}-${primaryGenre}`);
const safeIdAttr = escapeHtml(collectionId);
const safeIdJs = escapeForInlineJs(collectionId);
return `<div class="media-card auto-collection-card group" data-auto-id="${safeIdAttr}" onclick="startAutoCollectionPlayback('${safeIdJs}')">
    <div class="relative mb-2">
        <div class="auto-collection-cover">
            <img src="${safeCoverUrl}" alt="${safeName}" onerror="this.src='${generateCover(name, 0)}'">
            <div class="auto-collection-noise"></div>
            <div class="auto-collection-actions">
                <button class="${likeClass}" title="Toggle like" onclick="event.stopPropagation();toggleAutoCollectionLike('${safeIdJs}')">
                    <i class="${likeIcon}"></i>
                </button>
                <button class="auto-collection-play" title="Play ${type === 'radio' ? 'radio' : 'playlist'}" onclick="event.stopPropagation();startAutoCollectionPlayback('${safeIdJs}')">
                    <i class="fas fa-play"></i>
                </button>
            </div>
            <div class="auto-collection-genre">
                <i class="${typeIcon} text-xs"></i>
                <span>${genreLabel}</span>
            </div>
        </div>
    </div>
    <div class="min-w-0 space-y-1">
        <div class="font-semibold text-sm text-white truncate" title="${safeName}">${safeName}</div>
        <div class="text-xs text-gray-400 truncate" title="${safeDetail}">${safeDetail}</div>
        ${metaHtml}
    </div>
</div>`;
    }
    // Show Detail Modal State
    // Show Detail Modal State
    let currentShow = null;
    let currentShowSeasons = [];
    let currentShowSelectedSeason = null;
    let currentPodcastCollection = null;
    let currentAudiobookCollection = null;
    
    function showShowDetail(showName) {
const show = appState.shows[showName];
if (!show) return;

currentShow = show;

const titleEl = document.getElementById('showDetailPageTitle');
if (titleEl) {
    titleEl.textContent = show.name;
}

const categoryEl = document.getElementById('showDetailPageCategory');
if (categoryEl) {
    categoryEl.textContent = show.categoryLabel || 'Series';
}

const descriptionEl = document.getElementById('showDetailPageDescription');
const nextUpEl = document.getElementById('showDetailNextUp');
const playNextBtn = document.getElementById('showDetailPlayNextBtn');
const playNextLabel = document.getElementById('showDetailPlayNextLabel');
const seasonSummaryEl = document.getElementById('showDetailSeasonSummary');
const progressChip = document.getElementById('showDetailPageProgress');
const favoriteBtn = document.getElementById('showDetailFavoriteBtn');

if (favoriteBtn) {
    if (show.episodes && show.episodes.length) {
        favoriteBtn.classList.remove('hidden');
        favoriteBtn.onclick = toggleShowFavoriteFromDetail;
    } else {
        favoriteBtn.classList.add('hidden');
        favoriteBtn.onclick = null;
    }
}

// Use first episode video as background
const showPreviewVideo = document.getElementById('showDetailPageVideo');
const showPreviewImage = document.getElementById('showDetailPageImage');
if (showPreviewVideo && Array.isArray(show.episodes) && show.episodes.length > 0) {
    showPreviewVideo.src = show.episodes[0].file + '#t=0.1';
    showPreviewVideo.style.display = 'block';
    showPreviewImage.style.display = 'none';
    showPreviewVideo.load();
} else if (showPreviewImage) {
    showPreviewImage.src = show.coverUrl;
    showPreviewImage.style.display = 'block';
    if (showPreviewVideo) showPreviewVideo.style.display = 'none';
}

// Description handling
if (descriptionEl) {
    const descriptiveEpisode = show.episodes?.find(ep => ep.longDescription || ep.description || ep.summary);
    const descriptionText = (show.description || show.overview || show.summary ||
        descriptiveEpisode?.longDescription || descriptiveEpisode?.description || descriptiveEpisode?.summary) || '';
    if (descriptionText) {
        descriptionEl.textContent = descriptionText;
        descriptionEl.classList.remove('hidden');
    } else {
        descriptionEl.textContent = '';
        descriptionEl.classList.add('hidden');
    }
}

// Count seasons and episodes
const seasons = [...new Set((show.episodes || []).map(ep => ep.season))];
const episodeCount = show.episodes ? show.episodes.length : 0;

const seasonCountEl = document.getElementById('showDetailPageSeasonCount');
if (seasonCountEl) {
    if (seasons.length > 0) {
        seasonCountEl.textContent = `${seasons.length} Season${seasons.length !== 1 ? 's' : ''}`;
        seasonCountEl.classList.remove('hidden');
    } else {
        seasonCountEl.textContent = '';
        seasonCountEl.classList.add('hidden');
    }
}
const episodeCountEl = document.getElementById('showDetailPageEpisodeCount');
if (episodeCountEl) {
    if (episodeCount > 0) {
        episodeCountEl.textContent = `${episodeCount} Episode${episodeCount !== 1 ? 's' : ''}`;
        episodeCountEl.classList.remove('hidden');
    } else {
        episodeCountEl.textContent = '';
        episodeCountEl.classList.add('hidden');
    }
}

// Populate season selector
    const normalizedSeasons = Array.from(new Set(seasons.map(normalizeSeasonValue)));
    currentShowSeasons = normalizedSeasons;
    const seasonMenuBtn = document.getElementById('showDetailSeasonMenuBtn');
    const fallbackSeason = normalizeSeasonValue(show.episodes?.[0]?.season ?? 1);
    if (normalizedSeasons.length > 0) {
        currentShowSelectedSeason = normalizedSeasons.some(season => season == fallbackSeason) ? fallbackSeason : normalizedSeasons[0];
    } else {
        currentShowSelectedSeason = fallbackSeason;
    }
    if (seasonMenuBtn) {
        updateSeasonMenuButtonLabel();
    }
    if (seasonSummaryEl && (!show.episodes || show.episodes.length === 0)) {
        seasonSummaryEl.textContent = '';
    }

// Determine next episode to play
let nextEpisode = null;
if (show.episodes && show.episodes.length > 0) {
    nextEpisode = show.episodes.find(ep => {
        const progress = appState.watchProgress[ep.id];
        if (!progress || !progress.duration) return true;
        const percent = progress.duration > 0 ? (progress.currentTime / progress.duration) * 100 : 0;
        return percent < 95;
    }) || show.episodes[0];
}

if (playNextBtn && playNextLabel) {
    if (nextEpisode) {
        const epSeason = nextEpisode.season;
        const epNumber = nextEpisode.episode;
        playNextBtn.classList.remove('hidden');
        playNextBtn.onclick = () => playEpisode(nextEpisode.showName, epSeason, epNumber);
        const playCopy = episodeCount === 1 ? 'Play Episode' : (nextEpisode === show.episodes?.[0] ? 'Play Pilot' : 'Continue Watching');
        playNextLabel.textContent = `${playCopy} · S${epSeason}E${epNumber}`;
    } else {
        playNextBtn.classList.add('hidden');
        playNextBtn.onclick = null;
    }
}

if (nextUpEl) {
    if (nextEpisode) {
        const episodeName = nextEpisode.displayName || nextEpisode.baseTitle || nextEpisode.title || nextEpisode.name || `Episode ${nextEpisode.episode}`;
        nextUpEl.textContent = `Next up · Season ${nextEpisode.season} Episode ${nextEpisode.episode} — ${episodeName}`;
        nextUpEl.classList.remove('hidden');
    } else {
        nextUpEl.textContent = '';
        nextUpEl.classList.add('hidden');
    }
}

if (progressChip) {
    progressChip.classList.add('hidden');
    if (nextEpisode) {
        const nextProgress = appState.watchProgress[nextEpisode.id];
        if (nextProgress && nextProgress.duration) {
            const percent = Math.min(99, Math.round((nextProgress.currentTime / nextProgress.duration) * 100));
            if (percent > 0) {
                progressChip.textContent = `Resume · ${percent}%`;
                progressChip.classList.remove('hidden');
            }
        } else if (appState.watchProgress) {
            const showProgressValues = (show.episodes || []).map(ep => appState.watchProgress[ep.id]).filter(Boolean);
            if (showProgressValues.length) {
                const totalDuration = showProgressValues.reduce((sum, prog) => sum + (prog.duration || 0), 0);
                const totalCurrent = showProgressValues.reduce((sum, prog) => sum + (prog.currentTime || 0), 0);
                if (totalDuration > 0) {
                    const percent = Math.min(99, Math.round((totalCurrent / totalDuration) * 100));
                    if (percent > 0) {
                        progressChip.textContent = `Resume · ${percent}%`;
                        progressChip.classList.remove('hidden');
                    }
                }
            }
        }
    }
}

updateShowDetailFavoriteState();

// Show episodes for first season
updateShowDetailPageEpisodes();

// Navigate to page
showPage('showDetail');
    }
    
    function normalizeSeasonValue(value) {
if (value === null || value === undefined) return value;
if (typeof value === 'number') {
    return Number.isNaN(value) ? null : value;
}
if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return trimmed;
    if (/^[+-]?\d+$/.test(trimmed)) {
        const parsed = parseInt(trimmed, 10);
        return Number.isNaN(parsed) ? trimmed : parsed;
    }
    return trimmed;
}
return value;
    }

    function hasSeasonMetadataForEpisodes(episodes = []) {
return episodes.some(ep => ep && ep.season !== undefined && ep.season !== null && ep.season !== '');
    }

    function getSeasonDisplayDetails(seasonValue, episodes = [], metadataAvailable = true) {
const normalizedSeason = normalizeSeasonValue(seasonValue);
const seasonEpisodes = metadataAvailable
    ? episodes.filter(ep => normalizeSeasonValue(ep?.season) == normalizedSeason)
    : episodes;
const firstEpisode = seasonEpisodes[0];
const numericSeason = Number(normalizedSeason);
const defaultLabel = !metadataAvailable
    ? 'All Episodes'
    : (Number.isFinite(numericSeason) ? `Season ${numericSeason}` : `Season ${normalizedSeason ?? ''}`);
const seasonLabel = firstEpisode?.seasonName || defaultLabel;
const episodeCount = seasonEpisodes.length;
return { normalizedSeason, seasonEpisodes, seasonLabel, episodeCount };
    }

    function escapeSeasonMenuText(value) {
const text = value == null ? '' : String(value);
const replacements = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};
return text.replace(/[&<>"']/g, char => replacements[char] || char);
    }

    function updateSeasonMenuButtonLabel() {
const button = document.getElementById('showDetailSeasonMenuBtn');
const label = document.getElementById('showDetailSeasonMenuLabel');
if (!button || !label) return;

if (!currentShow) {
    button.disabled = true;
    label.textContent = 'Season';
    button.title = 'Season';
    return;
}

const episodes = currentShow.episodes || [];
const metadataAvailable = hasSeasonMetadataForEpisodes(episodes);

if (!metadataAvailable) {
    const episodeCount = episodes.length;
    label.textContent = episodeCount > 0 ? 'All Episodes' : 'No Episodes';
    button.title = episodeCount > 0
        ? `All Episodes • ${episodeCount} Episode${episodeCount !== 1 ? 's' : ''}`
        : 'No episodes available yet';
    button.disabled = true;
    return;
}

if (!currentShowSeasons.length) {
    const rawSeasons = [...new Set(episodes.map(ep => ep?.season))];
    const normalizedSeasons = rawSeasons.map(normalizeSeasonValue);
    currentShowSeasons = Array.from(new Set(normalizedSeasons));
}

if (!currentShowSeasons.length) {
    label.textContent = 'Season';
    button.title = 'Season';
    button.disabled = true;
    return;
}

if (!currentShowSeasons.some(season => season == currentShowSelectedSeason)) {
    currentShowSelectedSeason = currentShowSeasons[0];
}

const { normalizedSeason, seasonLabel, episodeCount } = getSeasonDisplayDetails(currentShowSelectedSeason, episodes, metadataAvailable);
currentShowSelectedSeason = normalizedSeason;

label.textContent = seasonLabel;
button.title = `${seasonLabel}${episodeCount > 0 ? ` • ${episodeCount} Episode${episodeCount !== 1 ? 's' : ''}` : ''}`;
button.disabled = currentShowSeasons.length <= 1;
    }

    function updateShowDetailPageEpisodes(selectedSeasonOverride) {
if (!currentShow) return;

const episodesList = document.getElementById('showDetailPageEpisodesList');
if (!episodesList) return;

const episodes = currentShow.episodes || [];
const metadataAvailable = hasSeasonMetadataForEpisodes(episodes);

if (metadataAvailable) {
    const rawSeasons = [...new Set(episodes.map(ep => ep?.season))];
    const normalizedSeasons = rawSeasons.map(normalizeSeasonValue);
    currentShowSeasons = Array.from(new Set(normalizedSeasons));
} else {
    currentShowSeasons = [];
}

if (selectedSeasonOverride !== undefined) {
    currentShowSelectedSeason = normalizeSeasonValue(selectedSeasonOverride);
}

if (!metadataAvailable) {
    currentShowSelectedSeason = 1;
} else {
    if (!currentShowSeasons.length && episodes.length > 0) {
        currentShowSelectedSeason = normalizeSeasonValue(episodes[0]?.season);
    }
    if (currentShowSeasons.length > 0 && !currentShowSeasons.some(season => season == currentShowSelectedSeason)) {
        currentShowSelectedSeason = currentShowSeasons[0];
    }
}

const { normalizedSeason, seasonEpisodes, seasonLabel, episodeCount } = getSeasonDisplayDetails(currentShowSelectedSeason, episodes, metadataAvailable);
currentShowSelectedSeason = normalizedSeason;

updateSeasonMenuButtonLabel();

const seasonSummaryEl = document.getElementById('showDetailSeasonSummary');
if (seasonSummaryEl) {
    if (episodeCount > 0) {
        seasonSummaryEl.textContent = `${seasonLabel} • ${episodeCount} Episode${episodeCount !== 1 ? 's' : ''}`;
    } else if (episodes.length > 0) {
        seasonSummaryEl.textContent = `${seasonLabel} • No episodes available yet`;
    } else {
        seasonSummaryEl.textContent = 'No episodes available yet';
    }
}

if (episodeCount === 0) {
    episodesList.innerHTML = `<div class="show-empty-state">No episodes found for this season yet.</div>`;
    return;
}

const selectedSeasonNumber = Number(normalizedSeason);
const fallbackSeasonValue = Number.isFinite(selectedSeasonNumber) ? selectedSeasonNumber : normalizedSeason;

episodesList.innerHTML = seasonEpisodes.map((episode, index) => {
    const progress = appState.watchProgress[episode.id];
    const watched = progress && progress.currentTime > 0;
    const rawProgressPercent = progress && progress.duration ? Math.round((progress.currentTime / progress.duration) * 100) : 0;
    const progressPercent = Math.max(0, Math.min(100, rawProgressPercent));
    const episodeNumber = Number.isFinite(episode.episode) ? episode.episode : (index + 1);
    const seasonNumber = Number.isFinite(episode.season) ? episode.season : fallbackSeasonValue;
    const showName = episode.showName || currentShow.name || 'Show';
    const safeShowName = showName.replace(/'/g, "\\'");
    const displayTitle = episode.displayName || episode.baseTitle || episode.title || episode.name || `Episode ${episodeNumber}`;
    const descriptionText = episode.longDescription || episode.shortDescription || episode.description || episode.summary || `Watch episode ${episodeNumber} of ${showName}. Continue your journey through season ${seasonNumber}.`;
    const durationMinutes = episode.duration ? Math.round(episode.duration / 60) : null;
    const durationLabel = durationMinutes ? `${durationMinutes} min` : null;
    const metaItems = [];
    if (metadataAvailable) {
        metaItems.push(`Season ${seasonNumber}`);
    }
    if (durationLabel) {
        metaItems.push(durationLabel);
    }
    if (watched) {
        metaItems.push(progressPercent >= 95 ? 'Completed' : `${progressPercent}% watched`);
    }
    const metaHtml = metaItems.map(item => `<span>${item}</span>`).join('<span class="show-episode-card__meta-separator">•</span>');
    const statusBadge = watched ? `<span class="show-episode-card__status"><i class="fas fa-check"></i>${progressPercent >= 95 ? 'Watched' : 'In Progress'}</span>` : '';
    const progressBar = watched && progressPercent > 0 && progressPercent < 95
        ? `<div class="show-episode-card__progress-wrapper"><div class="show-episode-card__progress" style="width: ${Math.max(progressPercent, 4)}%;"></div></div>`
        : '';
    const paddedEpisodeNumber = String(episodeNumber).padStart(2, '0');
    const playSeason = Number.isFinite(episode.season) ? episode.season : (Number.isFinite(selectedSeasonNumber) ? selectedSeasonNumber : fallbackSeasonValue);
    const playEpisodeNumber = Number.isFinite(episode.episode) ? episode.episode : episodeNumber;
    const playSeasonValue = JSON.stringify(playSeason);
    
    return `
        <article class="show-episode-card" onclick="playEpisode('${safeShowName}', ${playSeasonValue}, ${playEpisodeNumber})">
            <div class="show-episode-card__thumb">
                ${episode.coverUrl ? `<img src="${episode.coverUrl}" alt="Episode ${episodeNumber} artwork" onerror="this.remove()">` : ''}
                <div class="show-episode-card__number">E${paddedEpisodeNumber}</div>
                <div class="show-episode-card__play"><span><i class="fas fa-play"></i></span></div>
            </div>
            <div class="show-episode-card__body">
                <div class="show-episode-card__header">
                    <div>
                        <div class="show-episode-card__eyebrow">Episode ${episodeNumber}</div>
                        <h4 class="show-episode-card__title">${displayTitle}</h4>
                    </div>
                    ${statusBadge}
                </div>
                <p class="show-episode-card__description">${descriptionText}</p>
                <div class="show-episode-card__meta">
                    ${metaHtml}
                </div>
                ${progressBar}
            </div>
        </article>
    `;
}).join('');
    }

    function showSeasonSelectionMenu(e) {
if (!currentShow) return;
const button = document.getElementById('showDetailSeasonMenuBtn');
if (!button || button.disabled) return;
e.stopPropagation();

const episodes = currentShow.episodes || [];
const metadataAvailable = hasSeasonMetadataForEpisodes(episodes);
if (!metadataAvailable) return;

if (!currentShowSeasons.length) {
    const rawSeasons = [...new Set(episodes.map(ep => ep?.season))];
    const normalizedSeasons = rawSeasons.map(normalizeSeasonValue);
    currentShowSeasons = Array.from(new Set(normalizedSeasons));
}

if (!currentShowSeasons.length) return;

const menu = getElement('contextMenuModal');
const menuContent = menu.querySelector('.glass-card');
const selectedSeason = currentShowSelectedSeason;

menuContent.innerHTML = currentShowSeasons.map(season => {
    const { normalizedSeason, seasonLabel, episodeCount } = getSeasonDisplayDetails(season, episodes, metadataAvailable);
    const isActive = normalizedSeason == selectedSeason;
    const iconClass = isActive ? 'fas fa-check' : 'fas fa-layer-group';
    const subtitleText = episodeCount > 0 ? `${episodeCount} Episode${episodeCount !== 1 ? 's' : ''}` : 'No episodes yet';
    const safeLabel = escapeSeasonMenuText(seasonLabel);
    const safeSubtitle = escapeSeasonMenuText(subtitleText);
    const seasonValue = JSON.stringify(normalizedSeason);
    return `<button class="season-option${isActive ? ' active-season-option' : ''}" onclick="selectSeasonFromMenu(${seasonValue})">
        <i class="${iconClass}"></i>
        <span>${safeLabel}<span class="context-menu-subtext">${safeSubtitle}</span></span>
    </button>`;
}).join('');

const rect = button.getBoundingClientRect();
let x = rect.right;
let y = rect.top;
const menuWidth = 220;
const menuHeight = menuContent.offsetHeight || (currentShowSeasons.length * 44);

if (x + menuWidth > window.innerWidth) {
    x = rect.left - menuWidth;
}
if (y + menuHeight > window.innerHeight) {
    y = window.innerHeight - menuHeight - 10;
}
if (x < 0) x = 10;
if (y < 0) y = 10;

menu.style.setProperty('--menu-x', `${x}px`);
menu.style.setProperty('--menu-y', `${y}px`);
menu.classList.remove('hidden');
document.addEventListener('click', hideContextMenu, { once: true });
    }

    function selectSeasonFromMenu(seasonValue) {
const normalizedSeason = normalizeSeasonValue(seasonValue);
hideContextMenu();
if (currentShowSelectedSeason == normalizedSeason) return;
updateShowDetailPageEpisodes(normalizedSeason);
    }
    
    function toggleShowFavoriteFromDetail() {
if (!currentShow || !currentShow.episodes || currentShow.episodes.length === 0) return;
const primaryEpisode = currentShow.episodes[0];
if (!primaryEpisode) return;
const mediaId = String(primaryEpisode.globalId || primaryEpisode.id);
if (!mediaId) return;
toggleFavorite(mediaId);
updateShowDetailFavoriteState();
    }

    function updateShowDetailFavoriteState() {
if (!currentShow || !currentShow.episodes || currentShow.episodes.length === 0) return;
const primaryEpisode = currentShow.episodes[0];
if (!primaryEpisode) return;
const mediaId = String(primaryEpisode.globalId || primaryEpisode.id);
const favBtn = document.getElementById('showDetailFavoriteBtn');
if (!favBtn) return;
const favIcon = favBtn.querySelector('i');
if (!favIcon) return;
const isFavorite = appState.favorites.has(mediaId);
favIcon.className = isFavorite ? 'fas fa-heart favorite-active' : 'far fa-heart text-white';
    }
    
    function playEpisode(showName, season, episode) {
const show = appState.shows[showName];
if (!show) return;

const ep = show.episodes.find(e => e.season === season && e.episode === episode);
if (!ep) return;

playVideo(ep.file);
    }

    function sortCollectionItems(items = []) {
return [...items].sort((a, b) => {
    const aName = a.name || '';
    const bName = b.name || '';
    return aName.localeCompare(bName, undefined, { numeric: true, sensitivity: 'base' });
});
    }

    function getCollectionItemCount(collection) {
if (!collection) return 0;
if (Array.isArray(collection.episodes) && collection.episodes.length > 0) {
    return collection.episodes.length;
}
const collectionId = collection.id || collection.collectionId;
if (!collectionId) {
    return collection.episodeCount || 0;
}
if (collection.collectionType === 'podcast') {
    return appState.podcastEpisodes.filter(ep => ep.collectionId === collectionId).length || collection.episodeCount || 0;
}
if (collection.collectionType === 'audiobook') {
    return appState.audiobookChapters.filter(chapter => chapter.collectionId === collectionId).length || collection.episodeCount || 0;
}
return collection.episodeCount || 0;
    }

    function getCollectionPlaybackStart(items = []) {
if (!Array.isArray(items) || items.length === 0) {
    return { startIndex: 0, mode: 'first' };
}

const progressMap = appState.watchProgress || {};
let resumeCandidateIndex = -1;
let resumeCandidateTime = -Infinity;

items.forEach((item, index) => {
    if (!item) return;
    const mediaId = item.id || item.globalId;
    if (!mediaId) return;
    const progress = progressMap[mediaId];
    if (!progress || !progress.duration) return;
    const duration = progress.duration;
    const currentTime = progress.currentTime || 0;
    const percent = duration > 0 ? currentTime / duration : 0;
    if (percent < COLLECTION_PROGRESS_COMPLETE_THRESHOLD) {
        const lastWatched = progress.lastWatched || 0;
        if (lastWatched > resumeCandidateTime) {
            resumeCandidateIndex = index;
            resumeCandidateTime = lastWatched;
        }
    }
});

if (resumeCandidateIndex !== -1) {
    return { startIndex: resumeCandidateIndex, mode: 'resume' };
}

let latestCompletedIndex = -1;
let latestCompletedTime = -Infinity;
items.forEach((item, index) => {
    if (!item) return;
    const mediaId = item.id || item.globalId;
    if (!mediaId) return;
    const progress = progressMap[mediaId];
    if (!progress) return;
    const lastWatched = progress.lastWatched || 0;
    if (lastWatched > latestCompletedTime) {
        latestCompletedIndex = index;
        latestCompletedTime = lastWatched;
    }
});

if (latestCompletedIndex !== -1 && latestCompletedIndex + 1 < items.length) {
    return { startIndex: latestCompletedIndex + 1, mode: 'next' };
}

return { startIndex: 0, mode: 'first' };
    }

    function openMediaCollection(collectionType, collectionId) {
if (!collectionId || !collectionType) return;
if (collectionType === 'podcast') {
    const collection = appState.podcasts.find(p => p.id === collectionId);
    if (!collection) {
        console.warn('Podcast collection not found:', collectionId);
        return;
    }
    currentPodcastCollection = collection;
    renderPodcastDetailPage(collection);
    showPage('podcastDetail');
} else if (collectionType === 'audiobook') {
    const collection = appState.audiobooks.find(a => a.id === collectionId);
    if (!collection) {
        console.warn('Audiobook collection not found:', collectionId);
        return;
    }
    currentAudiobookCollection = collection;
    renderAudiobookDetailPage(collection);
    showPage('audiobookDetail');
}
    }

    function openCollectionQueue(collectionType, collectionId) {
if (!collectionType || !collectionId) return;
const isPodcast = collectionType === 'podcast';
const isAudiobook = collectionType === 'audiobook';
if (!isPodcast && !isAudiobook) {
    openMediaCollection(collectionType, collectionId);
    return;
}

const collectionList = isPodcast ? appState.podcasts : appState.audiobooks;
if (!Array.isArray(collectionList) || collectionList.length === 0) {
    showToast(`No ${isPodcast ? 'podcasts' : 'audiobooks'} available`, 'info');
    return;
}

const collection = collectionList.find(entry => entry.id === collectionId);
if (!collection) {
    showToast(`${isPodcast ? 'Podcast' : 'Audiobook'} not found`, 'warning');
    return;
}

const orderedItems = sortCollectionItems(getCollectionItems(collection, collectionType));
if (!orderedItems.length) {
    showToast(`No ${isPodcast ? 'episodes' : 'chapters'} to queue.`, 'info');
    return;
}

const queueContainer = getElement('playingQueueContainer');
const queueIsOpen = queueContainer ? queueContainer.classList.contains('queue-open') : false;
const isSameQueue = Boolean(appState.activeCollectionQueue
    && appState.activeCollectionQueue.type === collectionType
    && appState.activeCollectionQueue.id === collectionId);

if (queueIsOpen && isSameQueue) {
    toggleQueue(false);
    appState.activeCollectionQueue = null;
    return;
}

const playbackPlan = getCollectionPlaybackStart(orderedItems);
const startIndexRaw = typeof playbackPlan.startIndex === 'number' ? playbackPlan.startIndex : 0;
const startIndex = Math.min(Math.max(startIndexRaw, 0), orderedItems.length - 1);

appState.tracks = orderedItems.map(item => ({ ...item }));
appState.originalTrackOrder = appState.tracks.map(item => item);
appState.isShuffled = false;
appState.currentTrackIndex = startIndex;
appState.activeCollectionQueue = { type: collectionType, id: collectionId };
appState.isPlaying = false;

const startedItem = orderedItems[startIndex] || null;

playTrack(appState.currentTrackIndex);
toggleQueue(true);

let toastMessage;
if (playbackPlan.mode === 'resume') {
    const resumeLabel = startedItem && (startedItem.displayName || startedItem.name || startedItem.baseTitle)
        ? (startedItem.displayName || startedItem.name || startedItem.baseTitle)
        : `${isPodcast ? 'Episode' : 'Chapter'} ${startIndex + 1}`;
    toastMessage = `Resuming ${isPodcast ? 'podcast' : 'audiobook'} · ${resumeLabel}`;
} else if (playbackPlan.mode === 'next') {
    const nextLabel = startedItem && (startedItem.displayName || startedItem.name || startedItem.baseTitle)
        ? (startedItem.displayName || startedItem.name || startedItem.baseTitle)
        : `${isPodcast ? 'Episode' : 'Chapter'} ${startIndex + 1}`;
    toastMessage = `Starting next ${isPodcast ? 'episode' : 'chapter'} · ${nextLabel}`;
} else {
    toastMessage = `Playing ${orderedItems.length} ${isPodcast ? 'episode' : 'chapter'}${orderedItems.length === 1 ? '' : 's'} from the beginning`;
}
showToast(toastMessage, 'success', 2600);
    }

    function getCollectionItems(collection, type) {
if (!collection) return [];
if (Array.isArray(collection.episodes) && collection.episodes.length > 0) {
    return collection.episodes;
}
if (type === 'podcast') {
    return appState.podcastEpisodes.filter(ep => ep.collectionId === collection.id);
}
if (type === 'audiobook') {
    return appState.audiobookChapters.filter(chapter => chapter.collectionId === collection.id);
}
return [];
    }

    function resolveCollectionCover(rawCover) {
if (!rawCover || typeof rawCover !== 'string') {
    return '';
}
if (rawCover.startsWith('data:') || rawCover.startsWith('http://') || rawCover.startsWith('https://') || rawCover.startsWith('blob:')) {
    return rawCover;
}
try {
    return toFileUrl(rawCover);
} catch (error) {
    console.warn('Failed to resolve cover URL:', error);
    return rawCover;
}
    }

    function updateCollectionHeroBackground(heroEl, coverUrl) {
if (!heroEl) return;
if (coverUrl) {
    const safeUrl = coverUrl.replace(/"/g, '\\"');
    heroEl.style.background = `linear-gradient(180deg, rgba(83,83,83,0.65) 0%, rgba(18,18,18,1) 100%), url("${safeUrl}")`;
    heroEl.style.backgroundSize = 'cover';
    heroEl.style.backgroundPosition = 'center';
} else {
    heroEl.style.background = 'linear-gradient(180deg, rgba(83,83,83,1) 0%, rgba(18,18,18,1) 100%)';
    heroEl.style.backgroundSize = '';
    heroEl.style.backgroundPosition = '';
}
    }

    function createCollectionTrackRow(item, index, type, collection) {
if (!item) return '';
const safeId = escapeForInlineJs(item.id);
const titleFallback = type === 'podcast' ? `Episode ${index + 1}` : `Chapter ${index + 1}`;
const title = item.name || titleFallback;
const subtitleParts = [];
if (type === 'podcast') {
    if (item.artist) subtitleParts.push(item.artist);
    if (collection.artist && collection.artist !== item.artist) subtitleParts.push(collection.artist);
    if (collection.publisher) subtitleParts.push(collection.publisher);
} else {
    if (item.chapterGroup) subtitleParts.push(item.chapterGroup);
    if (collection.author) subtitleParts.push(collection.author);
    if (collection.narrator) subtitleParts.push(collection.narrator);
}
const subtitle = subtitleParts.filter(Boolean).filter((value, idx, arr) => arr.indexOf(value) === idx).join(' \u2022 ') || collection.name || '';
const durationText = item.duration ? formatDurationCompact(item.duration) : '\u2014';
const addedAt = item.addedAt || item.metadata?.addedAt || item.createdAt || collection.createdAt || null;
const addedDate = addedAt ? new Date(addedAt).toLocaleDateString() : '\u2014';
const resolvedCover = resolveCollectionCover(item.coverUrl) || resolveCollectionCover(collection.coverUrl);
const coverFallback = generateCover(title, index);
const coverUrl = resolvedCover || coverFallback;
const currentTrack = appState.tracks?.[appState.currentTrackIndex];
const isCurrent = currentTrack && currentTrack.id === item.id;
const isPlaying = isCurrent && appState.isPlaying;
const isFavorite = appState.favorites.has(item.id);
const progress = appState.watchProgress[item.id];
const progressPercent = progress && progress.duration > 0 ? Math.round((progress.currentTime / progress.duration) * 100) : 0;
const progressBadge = progressPercent > 0 && progressPercent < 100
    ? `<span class="px-2 py-1 bg-white/10 rounded-full text-[11px] text-white/80">${progressPercent}%</span>`
    : '';

return `
    <div class="spotify-track-row group${isCurrent ? ' spotify-track-row--active' : ''}" data-index="${index}" onclick="playCollectionItem('${type}', '${safeId}')">
        <div class="spotify-track-number">
            ${isPlaying ? '<i class="fas fa-volume-up text-primary"></i>' : `<span>${index + 1}</span>`}
        </div>
        <div class="spotify-track-info min-w-0">
            <div class="flex items-center gap-3 min-w-0 flex-1">
                <div class="spotify-track-cover">
                    <img src="${coverUrl}" alt="" class="rounded flex-shrink-0 object-cover" onerror="this.src='${coverFallback}'">
                    <button class="spotify-track-cover-play" onclick="event.stopPropagation(); playCollectionItem('${type}', '${safeId}')">
                        <i class="fas fa-play"></i>
                    </button>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="spotify-track-title${isCurrent ? ' text-primary' : ''}">${title}</div>
                    <div class="spotify-track-artist">${subtitle || '&nbsp;'}</div>
                </div>
            </div>
        </div>
        <div class="spotify-track-duration text-right">
            <span class="text-white/60">${durationText}</span>
        </div>
        <div class="spotify-track-date text-right">
            ${progressBadge}
            <span class="spotify-track-date-text">${addedDate}</span>
            <button class="spotify-track-remove opacity-0 group-hover:opacity-100" onclick="event.stopPropagation(); toggleFavorite('${safeId}')" title="Toggle favorite">
                <i class="${isFavorite ? 'fas fa-heart text-primary' : 'far fa-heart text-white/60'}"></i>
            </button>
        </div>
    </div>
`;
    }

    function renderCollectionTracks({ items, type, listEl, headerEl, emptyEl, preserveScroll = false, collection }) {
if (!listEl) return;
if (!preserveScroll) {
    listEl.scrollTop = 0;
}
const wrapperEl = listEl.parentElement;
if (!Array.isArray(items) || items.length === 0) {
    if (headerEl) headerEl.classList.add('hidden');
    listEl.innerHTML = '';
    listEl.classList.add('hidden');
    if (wrapperEl) wrapperEl.classList.add('hidden');
    if (emptyEl) {
        emptyEl.classList.remove('hidden');
        const isPodcast = type === 'podcast';
        renderEmptyState(emptyEl, {
            icon: isPodcast ? 'fas fa-podcast' : 'fas fa-book',
            title: isPodcast ? 'No episodes yet' : 'No chapters yet',
            message: isPodcast ? 'Episodes you add will appear here.' : 'Chapters you add will appear here.',
            extraClasses: 'py-24 bg-[#121212]'
        });
    }
    return;
}
if (emptyEl) {
    emptyEl.classList.add('hidden');
    emptyEl.innerHTML = '';
}
if (headerEl) headerEl.classList.remove('hidden');
if (wrapperEl) wrapperEl.classList.remove('hidden');
listEl.classList.remove('hidden');
const rows = items.map((item, index) => createCollectionTrackRow(item, index, type, collection)).join('');
listEl.innerHTML = rows || '<p class="text-gray-400 text-center py-6">No playable items found.</p>';
    }

    function renderPodcastDetailPage(collection, preserveScroll = false) {
const heroEl = getElement('podcastDetailHero');
const coverImageEl = getElement('podcastDetailCoverImage');
const coverInitialEl = getElement('podcastDetailCoverInitial');
const titleEl = getElement('podcastDetailTitle');
const descriptionEl = getElement('podcastDetailDescription');
const ownerEl = getElement('podcastDetailOwner');
const countEl = getElement('podcastDetailCount');
const durationEl = getElement('podcastDetailDuration');
const playBtn = getElement('podcastDetailPlayBtn');
const optionsBtn = getElement('podcastDetailOptionsBtn');
const headerEl = getElement('podcastEpisodesHeader');
const listEl = getElement('podcastEpisodeList');
const emptyEl = getElement('podcastEpisodesEmpty');
if (!heroEl || !coverImageEl || !coverInitialEl || !titleEl || !ownerEl || !countEl || !durationEl || !playBtn || !listEl || !headerEl || !emptyEl) {
    return;
}

const initials = (collection.name || 'Podcast').slice(0, 2).toUpperCase();
coverInitialEl.textContent = initials;
const resolvedCover = resolveCollectionCover(collection.coverUrl);
coverImageEl.onerror = () => {
    coverImageEl.onerror = null;
    coverImageEl.src = '';
    coverImageEl.classList.add('hidden');
    coverInitialEl.textContent = initials;
    coverInitialEl.classList.remove('hidden');
    updateCollectionHeroBackground(heroEl, '');
};

if (resolvedCover) {
    coverImageEl.src = resolvedCover;
    coverImageEl.classList.remove('hidden');
    coverInitialEl.classList.add('hidden');
} else {
    coverImageEl.src = '';
    coverImageEl.classList.add('hidden');
    coverInitialEl.textContent = (collection.name || 'PO').slice(0, 2).toUpperCase();
    coverInitialEl.classList.remove('hidden');
}
updateCollectionHeroBackground(heroEl, resolvedCover);

titleEl.textContent = collection.name || 'Podcast';
const description = collection.description || collection.summary || '';
if (descriptionEl) {
    if (description) {
        descriptionEl.textContent = description;
        descriptionEl.classList.remove('hidden');
    } else {
        descriptionEl.textContent = '';
        descriptionEl.classList.add('hidden');
    }
}
ownerEl.textContent = collection.artist || collection.author || collection.publisher || 'Podcast';

const episodes = sortCollectionItems(getCollectionItems(collection, 'podcast'));
const episodeCount = episodes.length;
countEl.textContent = `${episodeCount} Episode${episodeCount === 1 ? '' : 's'}`;
const totalDuration = episodes.reduce((sum, episode) => sum + (episode.duration || 0), 0);
durationEl.textContent = totalDuration > 0 ? ` \u2022 ${formatDurationLong(totalDuration)}` : '';

playBtn.onclick = () => {
    if (episodes.length > 0) playCollectionItem('podcast', episodes[0].id);
};
if (optionsBtn) {
    optionsBtn.onclick = (event) => openCollectionOptions(event, 'podcast', collection.id);
}

renderCollectionTracks({
    items: episodes,
    type: 'podcast',
    listEl,
    headerEl,
    emptyEl,
    preserveScroll,
    collection
});
    }

    function renderAudiobookDetailPage(collection, preserveScroll = false) {
const heroEl = getElement('audiobookDetailHero');
const coverImageEl = getElement('audiobookDetailCoverImage');
const coverInitialEl = getElement('audiobookDetailCoverInitial');
const titleEl = getElement('audiobookDetailTitle');
const descriptionEl = getElement('audiobookDetailDescription');
const ownerEl = getElement('audiobookDetailOwner');
const countEl = getElement('audiobookDetailCount');
const durationEl = getElement('audiobookDetailDuration');
const playBtn = getElement('audiobookDetailPlayBtn');
const optionsBtn = getElement('audiobookDetailOptionsBtn');
const headerEl = getElement('audiobookChaptersHeader');
const listEl = getElement('audiobookChapterList');
const emptyEl = getElement('audiobookChaptersEmpty');
if (!heroEl || !coverImageEl || !coverInitialEl || !titleEl || !ownerEl || !countEl || !durationEl || !playBtn || !listEl || !headerEl || !emptyEl) {
    return;
}

const initials = (collection.name || 'Audiobook').slice(0, 2).toUpperCase();
coverInitialEl.textContent = initials;
const resolvedCover = resolveCollectionCover(collection.coverUrl);
coverImageEl.onerror = () => {
    coverImageEl.onerror = null;
    coverImageEl.src = '';
    coverImageEl.classList.add('hidden');
    coverInitialEl.textContent = initials;
    coverInitialEl.classList.remove('hidden');
    updateCollectionHeroBackground(heroEl, '');
};

if (resolvedCover) {
    coverImageEl.src = resolvedCover;
    coverImageEl.classList.remove('hidden');
    coverInitialEl.classList.add('hidden');
} else {
    coverImageEl.src = '';
    coverImageEl.classList.add('hidden');
    coverInitialEl.textContent = (collection.name || 'AB').slice(0, 2).toUpperCase();
    coverInitialEl.classList.remove('hidden');
}
updateCollectionHeroBackground(heroEl, resolvedCover);

titleEl.textContent = collection.name || 'Audiobook';
const description = collection.description || collection.summary || '';
if (descriptionEl) {
    if (description) {
        descriptionEl.textContent = description;
        descriptionEl.classList.remove('hidden');
    } else {
        descriptionEl.textContent = '';
        descriptionEl.classList.add('hidden');
    }
}
ownerEl.textContent = collection.author || collection.narrator || 'Audiobook';

const chapters = sortCollectionItems(getCollectionItems(collection, 'audiobook'));
const chapterCount = chapters.length;
countEl.textContent = `${chapterCount} Chapter${chapterCount === 1 ? '' : 's'}`;
const totalDuration = chapters.reduce((sum, chapter) => sum + (chapter.duration || 0), 0);
durationEl.textContent = totalDuration > 0 ? ` \u2022 ${formatDurationLong(totalDuration)}` : '';

playBtn.onclick = () => {
    if (chapters.length > 0) playCollectionItem('audiobook', chapters[0].id);
};
if (optionsBtn) {
    optionsBtn.onclick = (event) => openCollectionOptions(event, 'audiobook', collection.id);
}

renderCollectionTracks({
    items: chapters,
    type: 'audiobook',
    listEl,
    headerEl,
    emptyEl,
    preserveScroll,
    collection
});
    }

    function openCollectionOptions(event, type = 'collection', collectionId) {
event?.stopPropagation?.();
const label = type === 'podcast' ? 'podcast' : type === 'audiobook' ? 'audiobook' : 'collection';
const message = collectionId
    ? `More ${label} options coming soon.`
    : `No ${label} selected.`;
showToast(message, 'info', 2400);
    }

    function playCollectionItem(collectionType, itemId) {
if (!itemId) return;
const isPodcast = collectionType === 'podcast';
const isAudiobook = collectionType === 'audiobook';

if (isPodcast || isAudiobook) {
    const sourceItems = isPodcast ? appState.podcastEpisodes : appState.audiobookChapters;
    if (!Array.isArray(sourceItems) || sourceItems.length === 0) return;

    let targetItem = sourceItems.find(item => item.id === itemId);
    if (!targetItem) {
        targetItem = appState.allMedia.find(m => (m.globalId || m.id) === itemId);
        if (!targetItem) return;
    }

    const collectionId = targetItem.collectionId;
    let orderedItems = Array.isArray(sourceItems)
        ? sourceItems.filter(item => collectionId ? item.collectionId === collectionId : item.id === targetItem.id)
        : [];
    if (!orderedItems.length) orderedItems = [targetItem];
    orderedItems = sortCollectionItems(orderedItems);

    appState.tracks = orderedItems.map(item => item);
    const startIndex = appState.tracks.findIndex(item => item.id === targetItem.id);
    appState.currentTrackIndex = startIndex >= 0 ? startIndex : 0;

    saveUserData();
    updateAllDisplays();
    playTrack(appState.currentTrackIndex);
    return;
}

const trackIndex = appState.tracks.findIndex(t => t.id === itemId);
if (trackIndex >= 0) {
    playTrack(trackIndex);
    return;
}
const media = appState.allMedia.find(m => (m.globalId || m.id) === itemId);
if (media) {
    if (!isMusicLibraryMedia(media)) {
        showToast('Play podcasts and audiobooks from their detail pages.', 'info');
        return;
    }
    const existingIndex = appState.tracks.findIndex(t => t.id === media.id);
    if (existingIndex >= 0) {
        playTrack(existingIndex);
    } else {
        appState.tracks.push(media);
        if (!Array.isArray(appState.musicLibrary)) {
            appState.musicLibrary = [];
        }
        if (!appState.musicLibrary.some(track => track.id === media.id)) {
            appState.musicLibrary.push(media);
        }
        playTrack(appState.tracks.length - 1);
    }
} else {
    console.warn('Collection item not found in tracks or media:', itemId, collectionType);
}
    }
    
    // Video Preview Modal State
    let currentPreviewVideo = null;
    
    function showVideoPreview(videoFile) {
const media = appState.allMedia.find(m => m.file === videoFile);
if (!media) {
    console.error('Media not found for file:', videoFile);
    showToast('Video not found', 'error');
    return;
}


currentPreviewVideo = media;
const mediaId = media.globalId || media.id;
const isFavorite = appState.favorites.has(mediaId);
const progress = appState.watchProgress[mediaId];

// Update page content
document.getElementById('videoPreviewPageTitle').textContent = media.name;

// Use actual video as background with thumbnail
const previewVideo = document.getElementById('videoPreviewPageVideo');
const previewImage = document.getElementById('videoPreviewPageImage');
if (previewVideo && media.file) {
    previewVideo.src = media.file + '#t=0.1';
    previewVideo.style.display = 'block';
    previewImage.style.display = 'none';
    previewVideo.load();
} else if (previewImage) {
    previewImage.src = media.coverUrl || generateCover(media.name, 0);
    previewImage.style.display = 'block';
    if (previewVideo) previewVideo.style.display = 'none';
}

// Category
const categoryText = media.category === 'movie' ? 'Movie' : media.category === 'show' ? 'TV Show' : 'Video';
document.getElementById('videoPreviewPageCategory').textContent = categoryText;

// Show duration if available
const durationEl = document.getElementById('videoPreviewPageDuration');
if (media.duration && media.duration > 0) {
    const minutes = Math.floor(media.duration / 60);
    const seconds = Math.floor(media.duration % 60);
    const durationText = `${minutes}m ${seconds}s`;
    durationEl.textContent = durationText;
} else {
    durationEl.textContent = '';
}

// Show progress if available
const progressEl = document.getElementById('videoPreviewPageProgress');
const playTextEl = document.getElementById('videoPreviewPagePlayText');
if (progress && progress.currentTime > 0 && progress.currentTime < progress.duration * 0.9) {
    const percent = Math.round((progress.currentTime / progress.duration) * 100);
    progressEl.textContent = `${percent}% Complete`;
    progressEl.style.display = 'inline-flex';
    playTextEl.textContent = 'Resume';
} else {
    progressEl.style.display = 'none';
    playTextEl.textContent = 'Play';
}

// Update favorite button
const favBtn = document.getElementById('videoPreviewPageFavBtn');
const favIcon = favBtn.querySelector('i');
favIcon.className = isFavorite ? 'fas fa-heart favorite-active' : 'far fa-heart text-white';

// Update description
const descEl = document.getElementById('videoPreviewPageDescription');
if (progress && progress.currentTime > 0 && progress.currentTime < progress.duration * 0.9) {
    const minutes = Math.floor(progress.currentTime / 60);
    const seconds = Math.floor(progress.currentTime % 60);
    descEl.textContent = `Continue watching from ${minutes}:${seconds.toString().padStart(2, '0')}. Pick up right where you left off and keep enjoying the story.`;
} else if (media.description) {
    descEl.textContent = media.description;
} else if (media.category === 'show') {
    descEl.textContent = `${media.showName} - Season ${media.season}, Episode ${media.episode}. Join the adventure and watch this exciting episode.`;
} else {
    descEl.textContent = `Sit back, relax, and enjoy this ${media.category === 'movie' ? 'amazing movie' : 'great video'}. Perfect for your next watch session.`;
}

// Navigate to preview page
showPage('videoPreview');
    }
    
    function playVideoFromPreviewPage() {
if (currentPreviewVideo && currentPreviewVideo.file) {
    playVideo(currentPreviewVideo.file);
}
    }
    
    function addToQueueFromPreview() {
if (!currentPreviewVideo) return;
const trackId = currentPreviewVideo.globalId || currentPreviewVideo.id;
if (!trackId) {
    showToast('Unable to queue this media item.', 'error');
    return;
}
addToQueue(trackId);
    }
    
    function shareMedia() {
if (currentPreviewVideo) {
    showToast('Share functionality coming soon!', 'info');
}
    }
    
    function toggleVideoFavoriteFromPreviewPage() {
if (currentPreviewVideo) {
    const mediaId = currentPreviewVideo.globalId || currentPreviewVideo.id;
    toggleFavorite(mediaId);
    
    // Update the button immediately
    const isFavorite = appState.favorites.has(mediaId);
    const favBtn = document.getElementById('videoPreviewPageFavBtn');
    const favIcon = favBtn.querySelector('i');
    favIcon.className = isFavorite ? 'fas fa-heart favorite-active' : 'far fa-heart text-white';
}
    }
    
    function playVideo(videoFile) {

if (typeof window.pauseAudioPlaybackForVideo === 'function') {
    window.pauseAudioPlaybackForVideo('video playback started');
}
appState.activePlaybackContext = 'video';

// Find the media item to track progress
const media = appState.allMedia.find(m => m.file === videoFile);

if (!media) {
    console.error('Media not found for playback:', videoFile);
    showToast('Video file not found', 'error');
    return;
}

const mediaId = media.globalId || media.id;
const mediaName = media.name || 'Video';
const mediaCategory = media.category || 'video';
const isShow = mediaCategory === 'show';

// For TV shows, find prev/next episodes
let prevEpisode = null;
let nextEpisode = null;
if (isShow && media) {
    const show = appState.shows[media.showName];
    if (show) {
        const currentIndex = show.episodes.findIndex(ep => ep.id === media.id);
        if (currentIndex > 0) {
            prevEpisode = show.episodes[currentIndex - 1];
        }
        if (currentIndex < show.episodes.length - 1) {
            nextEpisode = show.episodes[currentIndex + 1];
        }
    }
}

// Create Netflix-style full-screen player
const player = document.createElement('div');
player.id = 'netflixPlayer';
player.className = 'fixed inset-0 bg-black';
player.style.zIndex = '99999';
player.innerHTML = `
    <style>
        #netflixPlayer {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        #netflixPlayerVideo {
            width: 100%;
            height: 100%;
            object-fit: contain;
        }
        .netflix-controls {
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            background: linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.7) 50%, transparent 100%);
            padding: 60px 40px 20px;
            transition: opacity 0.3s ease, transform 0.3s ease;
            opacity: 1;
        }
        .netflix-controls.hidden {
            opacity: 0;
            transform: translateY(20px);
            pointer-events: none;
        }
        .netflix-top-bar {
            position: absolute;
            top: 32px;
            left: 0;
            right: 0;
            background: linear-gradient(to bottom, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.7) 50%, transparent 100%);
            padding: 20px 40px;
            transition: opacity 0.3s ease, transform 0.3s ease;
            opacity: 1;
            z-index: 10;
        }
        .netflix-top-bar.hidden {
            opacity: 0;
            transform: translateY(-20px);
            pointer-events: none;
        }
        .netflix-progress-bar {
            width: 100%;
            height: 4px;
            background: rgba(255, 255, 255, 0.3);
            border-radius: 2px;
            cursor: pointer;
            position: relative;
            transition: height 0.2s ease;
        }
        .netflix-progress-bar:hover {
            height: 8px;
        }
        .netflix-progress-fill {
            height: 100%;
            background: var(--primary, #ff6b6b);
            border-radius: 2px;
            width: 0%;
            position: relative;
        }
        .netflix-progress-fill::after {
            content: '';
            position: absolute;
            right: 0;
            top: 50%;
            transform: translateY(-50%);
            width: 14px;
            height: 14px;
            background: white;
            border-radius: 50%;
            opacity: 0;
            transition: opacity 0.2s;
        }
        .netflix-progress-bar:hover .netflix-progress-fill::after {
            opacity: 1;
        }
        .netflix-control-btn {
            background: transparent;
            border: none;
            color: white;
            cursor: pointer;
            padding: 8px 12px;
            font-size: 24px;
            transition: transform 0.2s ease;
            position: relative;
        }
        .netflix-control-btn:hover {
            transform: scale(1.1);
        }
        .netflix-control-btn.small {
            font-size: 18px;
        }
        .netflix-next-episode {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 10px 20px;
            border-radius: 999px;
            border: none;
            background: rgba(255, 255, 255, 0.16);
            color: white;
            font-weight: 600;
            letter-spacing: 0.01em;
            cursor: pointer;
            transition: background 0.2s ease, transform 0.2s ease;
            white-space: nowrap;
        }
        .netflix-next-episode:hover {
            background: rgba(255, 255, 255, 0.25);
            transform: translateX(2px);
        }
        .netflix-next-episode:disabled,
        .netflix-next-episode.disabled {
            opacity: 0.35;
            pointer-events: none;
        }
        /* Volume Slider Styling */
        #netflixVolumeSlider::-webkit-slider-thumb {
            -webkit-appearance: none;
            appearance: none;
            width: 12px;
            height: 12px;
            background: white;
            cursor: pointer;
            border-radius: 50%;
            box-shadow: 0 2px 4px rgba(0,0,0,0.5);
        }
        #netflixVolumeSlider::-moz-range-thumb {
            width: 12px;
            height: 12px;
            background: white;
            cursor: pointer;
            border-radius: 50%;
            border: none;
            box-shadow: 0 2px 4px rgba(0,0,0,0.5);
        }
        #netflixVolumeSlider::-webkit-slider-runnable-track {
            background: linear-gradient(to right, var(--primary, #e2742f) 0%, var(--primary, #e2742f) var(--volume-percent, 80%), rgba(255,255,255,0.3) var(--volume-percent, 80%), rgba(255,255,255,0.3) 100%);
            height: 4px;
            border-radius: 2px;
        }
        #netflixVolumeSlider::-moz-range-track {
            background: rgba(255,255,255,0.3);
            height: 4px;
            border-radius: 2px;
        }
        #netflixVolumeSlider::-moz-range-progress {
            background: var(--primary, #e2742f);
            height: 4px;
            border-radius: 2px;
        }
        .netflix-back-btn {
            background: transparent;
            border: 2px solid white;
            color: white;
            padding: 8px 16px;
            border-radius: 50%;
            cursor: pointer;
            transition: all 0.2s ease;
            width: 42px;
            height: 42px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
        }
        .netflix-back-btn:hover {
            background: rgba(255, 255, 255, 0.1);
            transform: scale(1.1);
        }
        .netflix-title-overlay {
            position: absolute;
            bottom: 120px;
            left: 40px;
            right: 40px;
            color: white;
            opacity: 0;
            transition: opacity 0.3s ease;
        }
        .netflix-title-overlay.visible {
            opacity: 1;
        }
        #netflixPlayer:not(.playing) .netflix-center-play {
            display: flex;
        }
        .netflix-center-play {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 80px;
            height: 80px;
            background: rgba(255, 255, 255, 0.2);
            backdrop-filter: blur(10px);
            border-radius: 50%;
            border: 3px solid white;
            display: none;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.3s ease;
            z-index: 5;
        }
        .netflix-center-play:hover {
            transform: translate(-50%, -50%) scale(1.1);
            background: rgba(255, 255, 255, 0.3);
        }
        .netflix-center-play i {
            font-size: 32px;
            color: white;
            margin-left: 4px;
        }
    </style>
    
    <!-- Video Element -->
    <video id="netflixPlayerVideo" preload="metadata"></video>
    
    <!-- Center Play Button (shown when paused) -->
    <div class="netflix-center-play" onclick="netflixTogglePlay()">
        <i class="fas fa-play"></i>
    </div>
    
    <!-- Top Bar -->
    <div class="netflix-top-bar">
        <div style="display: flex; align-items: center; justify-content: space-between;">
            <button class="netflix-back-btn" onclick="closeNetflixPlayer()" title="Back">
                <i class="fas fa-arrow-left"></i>
            </button>
            <div style="color: white; font-size: 14px; opacity: 0.7;">
                ${mediaCategory === 'movie' ? 'Movie' : 'Video'}
            </div>
        </div>
    </div>
    
    <!-- Title Overlay -->
    <div class="netflix-title-overlay" id="netflixTitleOverlay">
        ${isShow ? `
            <h2 style="font-size: 28px; font-weight: bold; margin-bottom: 4px;">${media.showName}</h2>
            <p style="font-size: 16px; opacity: 0.9; margin-bottom: 4px;">S${media.season}:E${media.episode} - Episode ${media.episode}</p>
            <p style="font-size: 14px; opacity: 0.7;">TV Show</p>
        ` : `
            <h2 style="font-size: 28px; font-weight: bold; margin-bottom: 8px;">${mediaName}</h2>
            <p style="font-size: 14px; opacity: 0.7;">${mediaCategory === 'movie' ? 'Movie' : 'Video'}</p>
        `}
    </div>
    
    <!-- Bottom Controls -->
    <div class="netflix-controls" id="netflixControls">
        <!-- Episode Info (for TV Shows) -->
        <!-- Progress Bar with Thumbnail Preview -->
        <div style="display: flex; align-items: center; gap: 18px;">
            <div style="position: relative; flex: 1;">
            <div class="netflix-thumbnail-preview" id="netflixThumbnailPreview" style="position: absolute; bottom: 100%; left: 0; margin-bottom: 10px; background: #000; border: 2px solid #fff; border-radius: 4px; padding: 2px; opacity: 0; pointer-events: none; transition: opacity 0.2s;">
                <canvas id="netflixThumbnailCanvas" width="160" height="90" style="display: block; border-radius: 2px;"></canvas>
                <div style="text-align: center; color: white; font-size: 12px; margin-top: 4px;" id="netflixThumbnailTime">0:00</div>
            </div>
            <div class="netflix-progress-bar" style="margin-bottom: 16px;" id="netflixProgressBar" onclick="netflixSeek(event)" onmousemove="netflixShowThumbnail(event)" onmouseleave="netflixHideThumbnail()">
                <div class="netflix-progress-fill" id="netflixProgressFill"></div>
            </div>
            </div>
            ${isShow && nextEpisode ? `
                <button class="netflix-next-episode" onclick="playNextEpisode()">
                    Next Episode <i class="fas fa-chevron-right"></i>
                </button>
            ` : ''}
        </div>
        
        <!-- Control Buttons -->
        <div style="display: flex; align-items: center; justify-content: space-between;">
            <!-- Left Side: Play Controls -->
            <div style="display: flex; align-items: center; gap: 12px;">
                <button class="netflix-control-btn" onclick="netflixTogglePlay()" id="netflixPlayBtn" title="Play/Pause">
                    <i class="fas fa-play" id="netflixPlayIcon"></i>
                </button>
                <button class="netflix-control-btn small" onclick="playPreviousMedia()" title="Previous Video">
                    <i class="fas fa-step-backward"></i>
                </button>
                <button class="netflix-control-btn small" onclick="playNextMedia()" title="Next Video">
                    <i class="fas fa-step-forward"></i>
                </button>
                <button class="netflix-control-btn small" onclick="netflixToggleMute()" id="netflixVolumeBtn" title="Mute/Unmute">
                    <i class="fas fa-volume-up" id="netflixVolumeIcon"></i>
                </button>
                <input type="range" min="0" max="100" value="80" id="netflixVolumeSlider" style="width: 80px; height: 4px; background: rgba(255,255,255,0.3); border-radius: 2px; cursor: pointer; outline: none; -webkit-appearance: none; accent-color: var(--primary, #e2742f);" oninput="netflixChangeVolume(this.value)">
                <div style="display: flex; align-items: center; gap: 8px; margin-left: 8px;">
                    <span style="color: white; font-size: 14px;" id="netflixCurrentTime">0:00</span>
                    <span style="color: white; font-size: 14px; opacity: 0.5;">/</span>
                    <span style="color: white; font-size: 14px; opacity: 0.7;" id="netflixDuration">0:00</span>
                </div>
            </div>
            
            <!-- Right Side: Skip & Fullscreen -->
            <div style="display: flex; align-items: center; gap: 12px;">
                <button class="netflix-control-btn small" onclick="netflixSkipBackward()" title="Rewind 30s">
                    <i class="fas fa-undo"></i>
                    <span style="font-size: 10px; position: absolute; bottom: 2px; right: 2px; background: rgba(0,0,0,0.7); padding: 2px 4px; border-radius: 2px;">30</span>
                </button>
                <button class="netflix-control-btn small" onclick="netflixSkipForward()" title="Forward 30s">
                    <i class="fas fa-redo"></i>
                    <span style="font-size: 10px; position: absolute; bottom: 2px; right: 2px; background: rgba(0,0,0,0.7); padding: 2px 4px; border-radius: 2px;">30</span>
                </button>
                <button class="netflix-control-btn small" onclick="netflixToggleFullscreen()" title="Fullscreen">
                    <i class="fas fa-expand" id="netflixFullscreenIcon"></i>
                </button>
            </div>
        </div>
    </div>
`;

document.body.appendChild(player);
const video = player.querySelector('#netflixPlayerVideo');

// Store current video file for prev/next navigation
window.currentPlayingVideo = videoFile;

// Set initial volume from slider
const volumeSlider = document.getElementById('netflixVolumeSlider');
if (volumeSlider) {
    video.volume = volumeSlider.value / 100;
    volumeSlider.style.setProperty('--volume-percent', volumeSlider.value + '%');
}

video.src = videoFile;

// Mouse movement detection for controls
let controlsTimeout;

function showControls() {
    const controls = player.querySelector('#netflixControls');
    const topBar = player.querySelector('.netflix-top-bar');
    const titleOverlay = player.querySelector('#netflixTitleOverlay');
    if (controls) controls.classList.remove('hidden');
    if (topBar) topBar.classList.remove('hidden');
    if (titleOverlay) titleOverlay.classList.add('visible');
    player.style.cursor = 'default';
}

function hideControls() {
    if (!video.paused) {
        const controls = player.querySelector('#netflixControls');
        const topBar = player.querySelector('.netflix-top-bar');
        const titleOverlay = player.querySelector('#netflixTitleOverlay');
        if (controls) controls.classList.add('hidden');
        if (topBar) topBar.classList.add('hidden');
        if (titleOverlay) titleOverlay.classList.remove('visible');
        player.style.cursor = 'none';
    }
}

function resetControlsTimeout() {
    clearTimeout(controlsTimeout);
    showControls();
    controlsTimeout = setTimeout(hideControls, 3000);
}

player.addEventListener('mousemove', resetControlsTimeout);
player.addEventListener('click', (e) => {
    if (e.target === video || e.target === player) {
        window.netflixTogglePlay();
    }
});

// Resume from last watched position
if (mediaId && appState.watchProgress[mediaId]) {
    const progress = appState.watchProgress[mediaId];
    video.addEventListener('loadedmetadata', () => {
        if (progress.currentTime && progress.duration && progress.currentTime < progress.duration * 0.9) {
            video.currentTime = progress.currentTime;
        }
    }, { once: true });
}

// Track progress
let progressInterval;
video.addEventListener('play', () => {
    player.classList.add('playing');
    resetControlsTimeout();
    appState.activePlaybackContext = 'video';
    progressInterval = setInterval(() => {
        if (mediaId && video.duration) {
            appState.watchProgress[mediaId] = {
                currentTime: video.currentTime,
                duration: video.duration,
                lastWatched: Date.now()
            };
            saveUserData();
        }
    }, 5000);
});

video.addEventListener('pause', () => {
    player.classList.remove('playing');
    showControls();
    clearTimeout(controlsTimeout);
    if (progressInterval) clearInterval(progressInterval);
    if (mediaId && video.duration) {
        appState.watchProgress[mediaId] = {
            currentTime: video.currentTime,
            duration: video.duration,
            lastWatched: Date.now()
        };
        saveUserData();
    }
});

// Update progress bar
video.addEventListener('timeupdate', () => {
    const progress = (video.currentTime / video.duration) * 100;
    const progressFill = player.querySelector('#netflixProgressFill');
    const currentTimeEl = player.querySelector('#netflixCurrentTime');
    if (progressFill) progressFill.style.width = `${progress}%`;
    if (currentTimeEl) currentTimeEl.textContent = formatTime(video.currentTime);
});

video.addEventListener('loadedmetadata', () => {
    const durationEl = player.querySelector('#netflixDuration');
    if (durationEl) durationEl.textContent = formatTime(video.duration);
});

// Keyboard controls
const keyHandler = function(e) {
    if (player.parentElement) {
        switch(e.key) {
            case ' ':
            case 'k':
                e.preventDefault();
                window.netflixTogglePlay();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                window.netflixSkipBackward();
                break;
            case 'ArrowRight':
                e.preventDefault();
                window.netflixSkipForward();
                break;
            case 'f':
                e.preventDefault();
                window.netflixToggleFullscreen();
                break;
            case 'm':
                e.preventDefault();
                window.netflixToggleMute();
                break;
            case 'Escape':
                e.preventDefault();
                window.closeNetflixPlayer();
                break;
        }
    } else {
        document.removeEventListener('keydown', keyHandler);
    }
};
document.addEventListener('keydown', keyHandler);

// Store reference for global functions
window.netflixPlayerVideo = video;
window.netflixPlayerContainer = player;
window.netflixProgressInterval = progressInterval;
window.netflixKeyHandler = keyHandler;
window.netflixCurrentMedia = media;
window.netflixPrevEpisode = prevEpisode;
window.netflixNextEpisode = nextEpisode;

video.play();
resetControlsTimeout();
    }
    
    // Global Netflix player controls
    window.netflixTogglePlay = function() {
const video = window.netflixPlayerVideo;
if (video) {
    if (video.paused) {
        video.play();
    } else {
        video.pause();
    }
    const playIcon = document.querySelector('#netflixPlayIcon');
    if (playIcon) {
        playIcon.className = video.paused ? 'fas fa-play' : 'fas fa-pause';
    }
}
    };
    
    window.netflixSkipForward = function() {
const video = window.netflixPlayerVideo;
if (video) {
    video.currentTime = Math.min(video.currentTime + 30, video.duration);
}
    };
    
    window.netflixSkipBackward = function() {
const video = window.netflixPlayerVideo;
if (video) {
    video.currentTime = Math.max(video.currentTime - 30, 0);
}
    };
    
    window.netflixShowThumbnail = function(event) {
const video = window.netflixPlayerVideo;
const progressBar = document.getElementById('netflixProgressBar');
const thumbnail = document.getElementById('netflixThumbnailPreview');
const canvas = document.getElementById('netflixThumbnailCanvas');
const timeDisplay = document.getElementById('netflixThumbnailTime');

if (!video || !progressBar || !thumbnail || !canvas || !timeDisplay) return;

const rect = progressBar.getBoundingClientRect();
const x = event.clientX - rect.left;
const percentage = x / rect.width;
const time = percentage * video.duration;

if (time >= 0 && time <= video.duration) {
    // Position thumbnail
    thumbnail.style.left = `${Math.max(0, Math.min(x - 80, rect.width - 160))}px`;
    thumbnail.style.opacity = '1';
    
    // Update time display
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    timeDisplay.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    // Draw thumbnail frame
    try {
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, 160, 90);
    } catch (e) {
        console.warn('Could not draw thumbnail:', e);
    }
}
    };
    
    window.netflixHideThumbnail = function() {
const thumbnail = document.getElementById('netflixThumbnailPreview');
if (thumbnail) {
    thumbnail.style.opacity = '0';
}
    };
    
    window.netflixChangeVolume = function(value) {
const video = window.netflixPlayerVideo;
const volumeSlider = document.getElementById('netflixVolumeSlider');
if (video) {
    video.volume = value / 100;
    const volumeIcon = document.querySelector('#netflixVolumeIcon');
    if (volumeIcon) {
        if (value == 0) {
            volumeIcon.className = 'fas fa-volume-mute';
        } else if (value < 50) {
            volumeIcon.className = 'fas fa-volume-down';
        } else {
            volumeIcon.className = 'fas fa-volume-up';
        }
    }
    // Update slider gradient
    if (volumeSlider) {
        volumeSlider.style.setProperty('--volume-percent', value + '%');
    }
}
    };
    
    window.netflixToggleMute = function() {
const video = window.netflixPlayerVideo;
if (video) {
    video.muted = !video.muted;
    const volumeIcon = document.querySelector('#netflixVolumeIcon');
    if (volumeIcon) {
        volumeIcon.className = video.muted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
    }
}
    };
    
    window.playPreviousMedia = function() {
closeNetflixPlayer();
// Find current media in allMedia array
const currentMedia = appState.allMedia.find(m => m.file === window.currentPlayingVideo);
if (currentMedia) {
    const currentIndex = appState.allMedia.findIndex(m => m.id === currentMedia.id);
    if (currentIndex > 0) {
        const prevMedia = appState.allMedia[currentIndex - 1];
        setTimeout(() => playVideo(prevMedia.file), 100);
    } else {
        showToast('This is the first video', 'info');
    }
}
    };
    
    window.playNextMedia = function() {
closeNetflixPlayer();
// Find current media in allMedia array
const currentMedia = appState.allMedia.find(m => m.file === window.currentPlayingVideo);
if (currentMedia) {
    const currentIndex = appState.allMedia.findIndex(m => m.id === currentMedia.id);
    if (currentIndex < appState.allMedia.length - 1) {
        const nextMedia = appState.allMedia[currentIndex + 1];
        setTimeout(() => playVideo(nextMedia.file), 100);
    } else {
        showToast('This is the last video', 'info');
    }
}
    };
    
    window.netflixToggleFullscreen = function() {
const player = window.netflixPlayerContainer;
if (player) {
    if (!document.fullscreenElement) {
        player.requestFullscreen().catch(() => {});
        const fullscreenIcon = document.querySelector('#netflixFullscreenIcon');
        if (fullscreenIcon) fullscreenIcon.className = 'fas fa-compress';
    } else {
        document.exitFullscreen();
        const fullscreenIcon = document.querySelector('#netflixFullscreenIcon');
        if (fullscreenIcon) fullscreenIcon.className = 'fas fa-expand';
    }
}
    };
    
    window.netflixSeek = function(event) {
const video = window.netflixPlayerVideo;
const progressBar = event.currentTarget;
if (video && progressBar) {
    const rect = progressBar.getBoundingClientRect();
    const percent = (event.clientX - rect.left) / rect.width;
    video.currentTime = percent * video.duration;
}
    };
    
    window.closeNetflixPlayer = function() {
const player = window.netflixPlayerContainer;
if (player) {
    if (window.netflixProgressInterval) {
        clearInterval(window.netflixProgressInterval);
    }
    if (document.fullscreenElement) {
        document.exitFullscreen();
    }
    if (window.netflixKeyHandler) {
        document.removeEventListener('keydown', window.netflixKeyHandler);
    }
    player.remove();
    window.netflixPlayerVideo = null;
    window.netflixPlayerContainer = null;
    window.netflixProgressInterval = null;
    window.netflixKeyHandler = null;
    window.netflixCurrentMedia = null;
    window.netflixPrevEpisode = null;
    window.netflixNextEpisode = null;
    appState.activePlaybackContext = appState.isPlaying ? 'audio' : 'idle';
    updateAllDisplays();
}
    };
    
    window.playNextEpisode = function() {
const nextEpisode = window.netflixNextEpisode;
if (nextEpisode && nextEpisode.file) {
    closeNetflixPlayer();
    playVideo(nextEpisode.file);
} else {
    showToast('Next episode is unavailable.', 'info');
}
    };
    
    window.playPreviousEpisode = function() {
const prevEpisode = window.netflixPrevEpisode;
if (prevEpisode && prevEpisode.file) {
    closeNetflixPlayer();
    playVideo(prevEpisode.file);
} else {
    showToast('Previous episode is unavailable.', 'info');
}
    };
    // Folder Management - Disabled (only add-on folder supported now)
    function showNewFolderModal() { 
showToast('Only the add-on folder is supported. Use "Add-On Folder" to manage your media.', 'info', 4000);
    }
    function hideNewFolderModal() { hideModal('newFolderModal'); }
    
    async function selectFolderPath() {
// Electron file dialog - check if running in Electron
if (window.electron && window.electron.selectFolder) {
    try {
        const folderPath = await window.electron.selectFolder();
        if (folderPath) {
            getElement('newFolderPath').value = folderPath;
        }
    } catch (err) {
        console.error('Error selecting folder:', err);
        showToast('Error selecting folder. Please enter path manually.', 'error');
    }
} else {
    // Browser fallback - just show a message
    showToast('Please enter the folder path manually (Electron dialog not available)', 'info');
}
    }
    
    async function handleNewFolderCreation() {
const name = getElement('newFolderName').value.trim();
const path = getElement('newFolderPath').value.trim();

if (!name) {
    showToast('Folder name cannot be empty.', 'error');
    return;
}

if (!path) {
    showToast('Folder path cannot be empty.', 'error');
    return;
}

if (appState.folders[name]) {
    showToast('Folder with this name already exists.', 'error');
    return;
}

// Create folder entry
appState.folders[name] = {
    path: path,
    playlists: [],
    description: '',
    mediaCount: 0,
    lastScanned: null,
    media: []
};

saveUserData();
updateCustomFolders();
hideNewFolderModal();
showToast(`Folder "${name}" added!`, 'success');

// Auto-scan the folder
await scanFolder(name, {stopPropagation: () => {}}, true);
    }
    
    async function scanFolder(folderName, event, silent = false) {
if (event) event.stopPropagation();

const folder = appState.folders[folderName];
if (!folder) return;

if (!silent) showToast(`Scanning "${folderName}"...`, 'info');

try {
    // Electron file system access
    if (window.electron && window.electron.scanFolder) {
        
        // Use our Electron IPC to scan the folder
        const allExtensions = [
            ...MEDIA_TYPES.audio,
            ...MEDIA_TYPES.video,
            ...MEDIA_TYPES.audiobook,
            ...MEDIA_TYPES.podcast
        ];
        
        const scannedFiles = await window.electron.scanFolder(folder.path, allExtensions);
        
        // Convert scanned files to media objects with smart parsing
        const mediaFiles = scannedFiles.map((file, index) => {
            const mediaId = `folder-${folderName}-${index}`;
            const ext = file.extension.toLowerCase();
            const isAudio = MEDIA_TYPES.audio.includes(ext);
            
            // Use smart parser for audio files
            let name, artist;
            if (isAudio) {
                const parsed = parseArtistAndTitle(file.name);
                name = parsed.title;
                artist = parsed.artist;
            } else {
                name = cleanFileName(file.name);
                artist = 'Unknown';
            }
            
            return {
                id: mediaId,
                name: name,
                artist: artist,
                file: file.path,
                type: isAudio ? 'audio' : 'video',
                category: 'folder',
                folder: folderName,
                duration: 0,
                coverUrl: generateCover(name, index)
            };
        });
        
        folder.media = mediaFiles;
        folder.mediaCount = mediaFiles.length;
        folder.lastScanned = new Date().toISOString();
        
        // Add to allMedia
        if (!Array.isArray(appState.musicLibrary)) {
            appState.musicLibrary = [];
        }
        const queueHasPodcastContent = appState.tracks.some(isPodcastOrAudiobookMedia);

        mediaFiles.forEach(media => {
            const existingIndex = appState.allMedia.findIndex(m => m.id === media.id);
            if (existingIndex >= 0) {
                appState.allMedia[existingIndex] = media;
            } else {
                appState.allMedia.push({...media, globalId: media.id});
            }
            
            // Add audio tracks to main tracks array too
            if (media.type === 'audio' && isMusicLibraryMedia(media)) {
                if (!appState.musicLibrary.some(t => t.id === media.id)) {
                    appState.musicLibrary.push(media);
                }
                if (!queueHasPodcastContent) {
                    const trackExists = appState.tracks.find(t => t.id === media.id);
                    if (!trackExists) {
                        appState.tracks.push(media);
                    }
                }
            }
        });
        
        // Update original track order without overriding music library when podcasts are active
        if (!queueHasPodcastContent) {
            appState.originalTrackOrder = appState.tracks.filter(isMusicLibraryMedia);
        } else if (appState.musicLibrary.length) {
            appState.originalTrackOrder = appState.musicLibrary.slice();
        }
        
        saveUserData();
        updateCustomFolders();
        updateAllDisplays();
        
        if (!silent) {
            showToast(`Found ${mediaFiles.length} media files in "${folderName}"`, 'success');
        }
    } else if (typeof window !== 'undefined' && window.electron && window.electron.fs) {
        // Old method - fallback
        const fs = window.electron.fs;
        const path = window.electron.path;
        
        const mediaFiles = [];
        const scanDirectory = (dirPath) => {
            try {
                const files = fs.readdirSync(dirPath);
                files.forEach(file => {
                    const fullPath = path.join(dirPath, file);
                    try {
                        const stat = fs.statSync(fullPath);
                        if (stat.isDirectory()) {
                            // Recursively scan subdirectories
                            scanDirectory(fullPath);
                        } else if (stat.isFile()) {
                            // Check if it's a media file
                            const ext = path.extname(file).toLowerCase();
                            const allExtensions = [
                                ...MEDIA_TYPES.audio,
                                ...MEDIA_TYPES.video,
                                ...MEDIA_TYPES.audiobook,
                                ...MEDIA_TYPES.podcast
                            ];
                            
                            if (allExtensions.includes(ext)) {
                                const trackName = cleanFileName(file);
                                const mediaId = `folder-${folderName}-${mediaFiles.length}`;
                                mediaFiles.push({
                                    id: mediaId,
                                    name: trackName,
                                    artist: 'Unknown Artist',
                                    file: fullPath,
                                    type: MEDIA_TYPES.audio.includes(ext) ? 'audio' : 'video',
                                    category: 'folder',
                                    folder: folderName,
                                    duration: 0,
                                    coverUrl: generateCover(trackName, mediaFiles.length)
                                });
                            }
                        }
                    } catch (err) {
                        console.warn(`Error reading file ${fullPath}:`, err);
                    }
                });
            } catch (err) {
                console.warn(`Error reading directory ${dirPath}:`, err);
            }
        };
        
        scanDirectory(folder.path);
        
        folder.media = mediaFiles;
        folder.mediaCount = mediaFiles.length;
        folder.lastScanned = new Date().toISOString();
        
        // Add to allMedia
        mediaFiles.forEach(media => {
            const existingIndex = appState.allMedia.findIndex(m => m.id === media.id);
            if (existingIndex >= 0) {
                appState.allMedia[existingIndex] = media;
            } else {
                appState.allMedia.push({...media, globalId: media.id});
            }
        });
        
        // Generate thumbnails for videos in background (if possible)
        const videoFiles = mediaFiles.filter(m => m.type === 'video');
        if (videoFiles.length > 0 && canGenerateVideoThumbnails()) {
            (async () => {
                let successCount = 0;
                for (const media of videoFiles) {
                    try {
                        const thumbnail = await generateVideoThumbnail(media.file);
                        if (thumbnail) {
                            media.coverUrl = thumbnail;
                            successCount++;
                            // Update in allMedia too
                            const existingIndex = appState.allMedia.findIndex(m => m.id === media.id);
                            if (existingIndex >= 0) {
                                appState.allMedia[existingIndex].coverUrl = thumbnail;
                            }
                        }
                    } catch (e) {
                        // Silent fail - will use generated cover
                    }
                }
                if (successCount > 0) {
                    updateAllDisplays();
                }
            })();
        }
        
        saveUserData();
        updateCustomFolders();
        updateAllDisplays();
        
        if (!silent) {
            showToast(`Found ${mediaFiles.length} media files in "${folderName}"`, 'success');
        }
    } else {
        // Browser fallback - can't actually scan, just show message
        showToast('Folder scanning requires Electron. In browser mode, media files need to be in known paths.', 'info');
    }
} catch (err) {
    console.error('Error scanning folder:', err);
    showToast(`Error scanning folder: ${err.message}`, 'error');
}
    }
    
    function deleteFolder(folderName, event) {
if (event) event.stopPropagation();

if (!confirm(`Delete folder "${folderName}"? This will not delete the actual files.`)) {
    return;
}

const folder = appState.folders[folderName];
if (!folder) return;

// Remove media from allMedia
if (folder.media) {
    folder.media.forEach(media => {
        const index = appState.allMedia.findIndex(m => m.id === media.id);
        if (index >= 0) appState.allMedia.splice(index, 1);
    });
}

delete appState.folders[folderName];
saveUserData();
updateCustomFolders();
updateAllDisplays();

if (appState.currentPage === `folder_${folderName}`) {
    showPage('music');
}

showToast(`Folder "${folderName}" deleted.`, 'info');
    }
    
    function toggleFolderMenu(folderName, event) {
event.stopPropagation();

// Remove any existing folder menu
const existingMenu = document.getElementById('folderContextMenu');
if (existingMenu) {
    existingMenu.remove();
}

// Create menu
const menu = document.createElement('div');
menu.id = 'folderContextMenu';
menu.className = 'fixed glass-card p-2 rounded-xl border border-white/10 z-50';
menu.style.left = `${event.clientX}px`;
menu.style.top = `${event.clientY}px`;

const folder = appState.folders[folderName];

menu.innerHTML = `
    <button class="w-full text-left px-4 py-2 rounded-lg hover:bg-white/10 transition-colors flex items-center space-x-2" onclick="renameFolder('${folderName}')">
        <i class="fas fa-edit w-4"></i>
        <span>Rename</span>
    </button>
    <button class="w-full text-left px-4 py-2 rounded-lg hover:bg-white/10 transition-colors flex items-center space-x-2" onclick="deleteFolder('${folderName}', event)">
        <i class="fas fa-trash-alt w-4"></i>
        <span>Delete</span>
    </button>
    <button class="w-full text-left px-4 py-2 rounded-lg hover:bg-white/10 transition-colors flex items-center space-x-2" onclick="openFolderDirectory('${folderName}')">
        <i class="fas fa-folder-open w-4"></i>
        <span>Open Directory</span>
    </button>
`;

document.body.appendChild(menu);

// Close menu when clicking elsewhere
setTimeout(() => {
    document.addEventListener('click', function closeFolderMenu() {
        menu.remove();
        document.removeEventListener('click', closeFolderMenu);
    });
}, 0);
    }
    
    function renameFolder(oldName) {
const newName = prompt(`Rename folder "${oldName}" to:`, oldName);
if (!newName || newName === oldName) return;

if (appState.folders[newName]) {
    showToast('A folder with that name already exists.', 'error');
    return;
}

// Rename the folder
appState.folders[newName] = appState.folders[oldName];
delete appState.folders[oldName];

saveUserData();
updateCustomFolders();

// Update current page if viewing this folder
if (appState.currentPage === `folder_${oldName}`) {
    showFolderPage(newName);
}

showToast(`Folder renamed to "${newName}"`, 'success');
    }
    
    function openFolderDirectory(folderName) {
const folder = appState.folders[folderName];
if (!folder || !folder.path) {
    showToast('Folder path not found', 'error');
    return;
}

// Try to open in file manager (requires Electron)
if (window.electron && window.electron.openExternal) {
    window.electron.openExternal('file://' + folder.path);
} else {
    // Fallback - show path and copy to clipboard
    const tempInput = document.createElement('input');
    tempInput.value = folder.path;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
    showToast(`Path copied to clipboard: ${folder.path}`, 'info');
}
    }
    
    function showFolderPage(folderName) {
hideContextMenu();
const folder = appState.folders[folderName];
if (!folder) return;

// Create or update folder page
let folderPage = getElement('folderPage');
if (!folderPage) {
    folderPage = document.createElement('div');
    folderPage.id = 'folderPage';
    folderPage.className = 'page-content hidden glass-card p-6';
    getElement('musicPage').parentElement.appendChild(folderPage);
}

folderPage.innerHTML = `
    <div class="flex justify-between items-center mb-6">
        <div>
            <h2 class="text-xl font-medium">${folderName}</h2>
            <p class="text-sm text-gray-400 mt-1">${folder.path}</p>
            <p class="text-xs text-gray-500 mt-1">${folder.mediaCount || 0} items \u2022 Last scanned: ${folder.lastScanned ? new Date(folder.lastScanned).toLocaleString() : 'Never'}</p>
        </div>
        <button onclick="scanFolder('${folderName}', {stopPropagation: () => {}})" class="px-4 py-2 bg-primary/20 hover:bg-primary/30 rounded-xl text-primary transition-all">
            <i class="fas fa-sync-alt mr-2"></i>Rescan
        </button>
    </div>
    <div id="folderMediaGrid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-5"></div>
`;

document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
folderPage.classList.remove('hidden');

// Update active nav
document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));

// Render media
const grid = getElement('folderMediaGrid');
if (folder.media && folder.media.length > 0) {
    grid.innerHTML = folder.media.map((media, index) => {
        const pIdx = appState.tracks.findIndex(t => t.id === media.id);
        const isCurrent = pIdx === appState.currentTrackIndex;
        return createMediaItemHTML(media, media.id, isCurrent, true, 'grid', media.type);
    }).join('');
} else {
    grid.innerHTML = '<div class="col-span-full text-center py-8 text-gray-400">No media found. Click "Rescan" to scan the folder.</div>';
}

appState.currentPage = `folder_${folderName}`;
    }
    
    // Playlist Management
    function showNewPlaylistModal() { 
getElement('newPlaylistName').value = ''; 
showModal('newPlaylistModal'); 
    }
    function hideNewPlaylistModal() { hideModal('newPlaylistModal'); }
    
    function handleNewPlaylistCreation() { 
const rawName = getElement('newPlaylistName').value.trim(); 
const name = cleanText(rawName);

if (!name) {
    showToast('Name cannot be empty.', 'error');
    return;
}

if (appState.playlists[name]) {
    showToast('Playlist already exists.', 'error');
    return;
}

const timestamp = Date.now();
appState.playlists[name] = {
    tracks: [],
    description: '',
    cover: '',
    createdAt: timestamp,
    updatedAt: timestamp,
    duration: 0,
    addedAtMap: {}
};
if (!Array.isArray(appState.playlistOrder)) {
    appState.playlistOrder = [];
}
appState.playlistOrder.push(name);

saveUserData(); 
updateCustomPlaylists();
hideNewPlaylistModal(); 
showToast(`Playlist "${name}" created!`, 'success'); 
    }
    function showAddPlaylistModal(trackName, trackId) { 
getElement('trackToAddName').textContent = trackName; 
getElement('trackToAddIndex').value = trackId; 
const list = getElement('playlistSelectionList'); 
const playlistNames = Object.keys(appState.playlists); 
if (playlistNames.length === 0) { 
    list.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-list',
        title: 'No playlists created yet',
        message: 'Create a new playlist to start organizing your music.',
        buttonText: 'Create Playlist',
        buttonAction: "hideAddPlaylistModal(); showNewPlaylistModal()",
        extraClasses: 'py-12'
    }); 
} else { 
    list.innerHTML = playlistNames.map(name => { 
        const playlist = appState.playlists[name];
        const trackIds = Array.isArray(playlist) ? playlist : (playlist.tracks || []);
        const count = trackIds.length; 
        const alreadyExists = trackIds.includes(trackId); 
        const cover = playlist.cover
            ? (String(playlist.cover).startsWith('data:') ? playlist.cover : toFileUrl(playlist.cover))
            : generateCover(name, count);
        const escapedName = escapeForInlineJs(name);
        const safeTrackId = escapeForInlineJs(trackId);
        return `
            <button type="button" class="app-modal__list-item${alreadyExists ? ' disabled' : ''}" onclick="addTrackToPlaylist('${escapedName}','${safeTrackId}')" ${alreadyExists ? 'disabled' : ''}>
                <div class="app-modal__list-item-info">
                <div class="app-modal__list-item-icon">
                    <img src="${cover}" alt="" class="w-full h-full object-cover rounded-lg">
                </div>
                    <div class="app-modal__list-item-text">
                        <div class="app-modal__list-item-title">${name}</div>
                        <div class="app-modal__list-item-subtitle">${count} ${count === 1 ? 'song' : 'songs'}</div>
                    </div>
                </div>
                <div class="app-modal__list-item-meta">
                    ${alreadyExists ? '<span class="text-primary text-xs font-semibold uppercase tracking-wider">Added</span>' : '<span class="text-xs text-white/60">Add</span>'}
                </div>
            </button>
        `; 
    }).join(''); 
} 
showModal('addPlaylistModal'); 
    }
    function hideAddPlaylistModal() { hideModal('addPlaylistModal'); }
    function openClearDataModal() { showModal('clearDataModal'); }
    function hideClearDataModal() { hideModal('clearDataModal'); }
    async function confirmClearAllData() {
hideClearDataModal();
await clearAllData();
    }
    function openRescanMediaModal() { showModal('rescanMediaModal'); }
    function hideRescanMediaModal() { hideModal('rescanMediaModal'); }
    async function confirmRescanMediaLibrary() {
hideRescanMediaModal();
await rescanMediaLibrary();
    }
    function addTrackToPlaylist(name, id) { 
const playlist = appState.playlists[name];
if (!playlist) return;

if (!Array.isArray(playlist.tracks)) {
    playlist.tracks = Array.isArray(playlist) ? [...playlist] : [];
}

if (playlist.tracks.includes(id)) {
    showToast('Track already in playlist!', 'info');
    return;
}

    playlist.tracks.push(id);
if (!playlist.addedAtMap || typeof playlist.addedAtMap !== 'object') {
    playlist.addedAtMap = {};
}
playlist.addedAtMap[String(id)] = Date.now();
playlist.updatedAt = Date.now();
playlist.duration = calculatePlaylistDuration(playlist.tracks);

saveUserData(); 
updateCustomPlaylists(); 
if (appState.currentPage === `customPlaylist_${name}`) {
    updateDynamicPlaylistPage(name);
}
showToast('Track added to playlist!', 'success'); 
hideAddPlaylistModal(); 
    }
    async function deletePlaylist(name, event) {
event?.stopPropagation?.();
const playlist = appState.playlists[name];
if (!playlist) return;
if (!confirm(`Delete playlist "${name}"? This cannot be undone.`)) {
    return;
}

delete appState.playlists[name];
if (Array.isArray(appState.playlistOrder)) {
    appState.playlistOrder = appState.playlistOrder.filter(entry => entry !== name);
}

if (appState.activePlaylist === name) {
    appState.activePlaylist = null;
    appState.activePlaylistOptions = null;
}

if (playlist.cover && window.electron?.removePlaylistCover && !playlist.cover.startsWith('data:')) {
    try {
        await window.electron.removePlaylistCover(playlist.cover);
    } catch (error) {
        console.warn('Failed to remove playlist cover:', error);
    }
}

saveUserData();
updateCustomPlaylists();
showToast(`Playlist "${name}" deleted.`, 'info');
if (appState.currentPage === `customPlaylist_${name}`) {
    showPage('music');
}
    }
    async function deleteCurrentPlaylist() {
if (appState.currentPage.startsWith('customPlaylist_')) {
    const playlistName = getElement('dynamicPlaylistTitle').textContent;
    await deletePlaylist(playlistName, { stopPropagation: () => {} });
} else {
    showToast('Not viewing a custom playlist.', 'error');
}
    }
    function showContextMenu(e, trackName, trackId, playbackIndex) { 
e.stopPropagation(); 
const menu = getElement('contextMenuModal'); 
const menuContent = menu.querySelector('.glass-card'); 
contextMenuTrackData = { trackName, trackId, playbackIndex }; 
const isFavorite = appState.favorites.has(trackId);
const pIdx = appState.tracks.findIndex(t => t.id === trackId);
// Find the media item to check if it's a video
const media = appState.allMedia.find(m => (m.globalId || m.id) === trackId) || 
             appState.originalTrackOrder.find(t => t.id === trackId);
const isVideo = media && (media.type === 'video' || media.category === 'video');
const canAddToPlaylist = !isVideo;

menuContent.innerHTML = `
    <button onclick="playTrackNext('${trackId}'); hideContextMenu();">
        <i class="fas fa-forward"></i> 
        <span>Play Next</span>
    </button>
    <button onclick="addToQueue('${trackId}'); hideContextMenu();">
        <i class="fas fa-plus"></i> 
        <span>Add to Queue</span>
    </button>
    ${canAddToPlaylist ? `<button onclick="showAddPlaylistModal('${trackName.replace(/'/g, "\\'")}', '${trackId}'); hideContextMenu();">
        <i class="fas fa-list-ul"></i> 
        <span>Add to Playlist</span>
    </button>` : ''}
    <div class="menu-separator"></div>
    <button onclick="toggleFavorite('${trackId}'); hideContextMenu();">
        <i class="${isFavorite ? 'fas fa-heart' : 'far fa-heart'}"></i> 
        <span>${isFavorite ? 'Remove from Liked Songs' : 'Add to Liked Songs'}</span>
    </button>
`; 

const rect = e.currentTarget.getBoundingClientRect(); 
let x = rect.right; 
let y = rect.top; 
const menuWidth = 220; 
const menuHeight = menuContent.offsetHeight || 150; 

if (x + menuWidth > window.innerWidth) { 
    x = rect.left - menuWidth; 
} 
if (y + menuHeight > window.innerHeight) { 
    y = window.innerHeight - menuHeight - 10; 
}
if (x < 0) x = 10;
if (y < 0) y = 10;

menu.style.setProperty('--menu-x', `${x}px`); 
menu.style.setProperty('--menu-y', `${y}px`); 
menu.classList.remove('hidden'); 
document.addEventListener('click', hideContextMenu, { once: true }); 
    }
    function hideContextMenu() { 
const menu = getElement('contextMenuModal');
menu.classList.add('hidden'); 
document.removeEventListener('click', hideContextMenu); 
    }
    function toggleTheme() { appState.theme = appState.theme === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', appState.theme); updateThemeIcon(); saveUserData(); showToast(`${appState.theme.toUpperCase()} Mode activated.`, 'info'); }
    
    // Clear all cached data
    async function clearAllData() {
hideClearDataModal();
try {
    // Clear IndexedDB
    await db.delete();
    
    // Clear localStorage but keep force clear flag
    const cookiesEnabled = localStorage.getItem('tiio_cookies_enabled');
    localStorage.clear();
    localStorage.setItem('tiio_force_clear_cache', 'true');
    if (cookiesEnabled) {
        localStorage.setItem('tiio_cookies_enabled', cookiesEnabled);
    }
    appState.omdbKey = '';
    persistOmdbKey('');
    const omdbInput = getElement('omdbKey');
    if (omdbInput) {
        omdbInput.value = '';
    }
    updateOmdbKeyStatus('');
    
    // Reset app state
    appState.favorites = new Set();
    appState.recentTracks = [];
    appState.playlists = {};
    appState.folders = {};
    appState.watchProgress = {};
    appState.currentTrackIndex = 0;
    appState.isPlaying = false;
    appState.metadata = {};
    
    // Stop playback
    if (howlInstance) {
        howlInstance.stop();
        howlInstance.unload();
        howlInstance = null;
    }
    
    showToast('All data cleared! Reloading app...', 'success');
    
    // Reload app after 1 second
    setTimeout(() => {
        location.reload();
    }, 1000);
} catch (error) {
    console.error('Error clearing data:', error);
    showToast('Error clearing data. Try restarting the app.', 'error');
}
    }
    
    async function syncMediaData() {
hideContextMenu();
if (typeof navigator !== 'undefined' && !navigator.onLine) {
    showToast('Wi-Fi is required to sync media metadata.', 'error');
    return;
}

if (!Array.isArray(appState.allMedia) || appState.allMedia.length === 0) {
    showToast('No media found to sync metadata.', 'info');
    return;
}

const syncToast = showToast('Syncing media metadata...', 'info', 999999);
const dismissToast = () => {
    if (syncToast && syncToast.parentNode) {
        syncToast.classList.replace('animate__fadeInRight', 'animate__fadeOutRight');
        syncToast.addEventListener('animationend', () => syncToast.remove(), { once: true });
    }
};

const metadataKeys = getMetadataApiKeys();
const omdbEnabled = !!metadataKeys.omdb;

const targets = new Map();
const registerTarget = (media) => {
    if (!media) return;
    const category = media.category || media.type;
    if (!isMetadataCategorySupported(category)) return;
    const key = getMediaKey(media);
    if (!key || targets.has(key)) return;
    targets.set(key, media);
};

appState.allMedia.forEach(registerTarget);

appState.tracks.forEach(registerTarget);
appState.movies.forEach(registerTarget);
appState.videos.forEach(registerTarget);
appState.audiobooks.forEach(collection => {
    registerTarget(collection);
    (collection?.episodes || []).forEach(registerTarget);
});
appState.podcasts.forEach(collection => {
    registerTarget(collection);
    (collection?.episodes || []).forEach(registerTarget);
});
Object.values(appState.shows).forEach(show => {
    registerTarget(show);
    (show?.episodes || []).forEach(registerTarget);
});

if (targets.size === 0) {
    dismissToast();
    showToast('No supported media items require metadata sync.', 'info');
    return;
}

appState.metadata = appState.metadata || {};

let successCount = 0;
let skippedCount = 0;
let freshCount = 0;
let errorCount = 0;

const queuedTargets = Array.from(targets.entries()).slice(0, METADATA_MAX_RESULTS_PER_SYNC);
const truncatedCount = targets.size - queuedTargets.length;

for (const [key, media] of queuedTargets) {
    try {
        const existing = appState.metadata[key];
        if (existing && isMetadataFresh(existing)) {
            freshCount++;
            continue;
        }

        const metadata = await fetchMetadataForMedia(media);
        if (metadata) {
            const timestamp = Date.now();
            const enriched = { ...(existing || {}), ...metadata, syncedAt: timestamp };
            appState.metadata[key] = enriched;
            if (db.metadata) {
                await db.metadata.put({ mediaKey: key, data: enriched, syncedAt: timestamp });
            }
            successCount++;
        } else {
            skippedCount++;
        }
    } catch (error) {
        console.warn('Metadata sync error:', error);
        errorCount++;
    }
}

applyMetadataToLibrary();
updateAllDisplays();
await saveUserData();

dismissToast();

if (successCount === 0) {
    if (freshCount > 0 && errorCount === 0 && skippedCount === 0) {
        showToast('All metadata is already up to date.', 'success');
        return;
    }
    if (errorCount > 0) {
        showToast(`Metadata sync failed for ${errorCount} items. Check your connection and try again.`, 'error');
        return;
    }
    if (!omdbEnabled && queuedTargets.length > 0) {
        showToast('Metadata sync skipped: add an OMDb API key in settings to fetch movie and show details.', 'info');
        return;
    }
    if (skippedCount > 0) {
        showToast('No metadata matches were found. Try refining filenames or enabling additional providers.', 'info');
        return;
    }
    showToast('No metadata updates were required.', 'info');
    return;
}

const summaryParts = [];
summaryParts.push(`${successCount} updated`);
if (freshCount) summaryParts.push(`${freshCount} up-to-date`);
if (skippedCount) summaryParts.push(`${skippedCount} no match`);
if (errorCount) summaryParts.push(`${errorCount} failed`);
if (truncatedCount > 0) summaryParts.push(`${truncatedCount} queued (run again)`);
const summary = `Metadata sync complete: ${summaryParts.join(', ')}.`;
const toastType = errorCount > 0 ? 'warning' : (skippedCount > 0 ? 'info' : 'success');
showToast(summary, toastType);
    }

    // Rescan media library without restarting
    async function rescanMediaLibrary() {
hideRescanMediaModal();
showToast('Rescanning media library...', 'info');

try {
    // Stop playback
    if (howlInstance) {
        howlInstance.stop();
        howlInstance.unload();
        howlInstance = null;
    }
    
    // Clear current media arrays
    appState.tracks = [];
    appState.videos = [];
    appState.movies = [];
    appState.shows = {};
    appState.podcasts = [];
    appState.audiobooks = [];
    appState.allMedia = [];
    appState.originalTrackOrder = [];
    appState.currentTrackIndex = 0;
    appState.isPlaying = false;
    
    // Clear database cache completely
    try {
        await db.media.clear();
        await db.shows.clear();
    } catch (dbError) {
        console.warn('Could not clear database cache:', dbError);
    }
    
    // Clear localStorage cache
    localStorage.removeItem('mediaCache');
    localStorage.removeItem('lastScanTime');
    
    // Force rescan from filesystem
    await scanMediaLibrary();
    
    // Update all displays
    updateAllDisplays();
    
    // Go to home page
    showPage('home');
    
    const totalMedia = appState.tracks.length + appState.videos.length + appState.movies.length + 
                      Object.keys(appState.shows).length + appState.podcasts.length + appState.audiobooks.length;
    
    showToast(`Media library refreshed! Found ${totalMedia} items.`, 'success');
} catch (error) {
    console.error('Error rescanning:', error);
    showToast('Error rescanning library. Try restarting the app.', 'error');
}
    }

