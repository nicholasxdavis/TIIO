// --- PAGE & CONTENT RENDERING ---
    function showPage(page) { 
hideContextMenu(); 

const existingSearchPage = document.getElementById('searchResultsPage');
if (existingSearchPage && page !== 'search') {
    existingSearchPage.classList.add('hidden');
    existingSearchPage.style.display = 'none';
    existingSearchPage.style.visibility = 'hidden';
}

let targetPageId = page.startsWith('customPlaylist_') ? 'dynamicPlaylist' : page; 
document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden')); 
const targetEl = getElement(`${targetPageId}Page`);
if (targetEl) targetEl.classList.remove('hidden'); 
// Queue is now a slide-out sidebar, not dependent on page 

// Hide search bar on preview pages
const searchBar = document.getElementById('topSearchBar');
const searchWrapper = document.getElementById('topSearchWrapper');
const topBackBtn = document.getElementById('artistProfileBackBtn');
const mainContentEl = document.getElementById('mainContent');
const isArtistPage = page === 'artistProfile';

if (mainContentEl) {
    mainContentEl.classList.toggle('main-content--artist', isArtistPage);
}
if (searchBar) {
    const hideEntireBar =
        ['videoPreview', 'showDetail', 'podcastDetail', 'audiobookDetail', 'settings', 'addOnManager'].includes(page)
        || page.startsWith('customPlaylist_');

    if (hideEntireBar) {
        searchBar.style.display = 'none';
        searchBar.classList.remove('artist-back-only');
    } else {
        searchBar.style.display = 'flex';
        searchBar.classList.toggle('artist-back-only', isArtistPage);
    }

    if (!hideEntireBar) {
        if (searchWrapper) {
            searchWrapper.style.display = isArtistPage ? 'none' : 'block';
        }
        if (topBackBtn) {
            topBackBtn.style.display = isArtistPage ? 'inline-flex' : 'none';
            topBackBtn.classList.toggle('hidden', !isArtistPage);
        }
    } else if (topBackBtn) {
        topBackBtn.style.display = 'none';
    }
}

// Update active nav state
document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
const activeNav = document.querySelector(`[onclick="showPage('${page}')"]`);
if (activeNav) activeNav.classList.add('active');

if (page.startsWith('customPlaylist_')) {
    const playlistName = page.substring('customPlaylist_'.length);
    appState.activePlaylist = playlistName;
    appState.activePlaylistOptions = playlistName;
    updateDynamicPlaylistPage(playlistName);
} else {
    appState.activePlaylist = null;
}
appState.currentPage = page; 
if (page === 'music') {
    restoreMusicQueueFromLibrary();
}
updatePageContent(); 
    }
    function updatePageContent() { 
switch (appState.currentPage) { 
    case 'home': updateHomePage(); break;
    case 'music': updateMusicPageGrid(); break; 
    case 'videos': updateVideosPage(); break;
    case 'movies': updateMoviesPage(); break;
    case 'videoPreview': break; // Content already populated
    case 'showDetail': break; // Content already populated
    case 'podcastDetail':
        if (currentPodcastCollection) renderPodcastDetailPage(currentPodcastCollection, true);
        break;
    case 'audiobookDetail':
        if (currentAudiobookCollection) renderAudiobookDetailPage(currentAudiobookCollection, true);
        break;
    case 'audiobooks': updateAudiobooksPage(); break;
    case 'podcasts': updatePodcastsPage(); break;
    case 'favorites': updateFavoritesPage(); break; 
    case 'allMedia': updateAllMediaPage(); break; 
    case 'yourMedia': updateYourMediaPage(); break;
    case 'recent': updateRecentPage(); break; 
    case 'addOnManager': updateAddOnManagerPage(); break; 
    case 'artistProfile': updateArtistProfilePage(); break;
} 
    }
    
    function updateHomePage() {
// Recently Played
const recentGrid = getElement('homeRecentGrid');
const recentTracks = appState.recentTracks.slice(0, 8).map(trackId => {
    return appState.allMedia.find(m => (m.globalId || m.id) === trackId) || 
           appState.originalTrackOrder.find(t => t.id === trackId);
}).filter(Boolean);

if (recentTracks.length > 0) {
    recentGrid.innerHTML = recentTracks.map(media => {
        const playbackId = media.globalId || media.id;
        const pIdx = appState.tracks.findIndex(t => t.id === playbackId);
        const isCurrent = pIdx === appState.currentTrackIndex;
        const decoratedMedia = prepareRecentlyPlayedMedia(media);
        const displayType = decoratedMedia.type || media.type || 'audio';
        return createMediaItemHTML(decoratedMedia, playbackId, isCurrent, true, 'grid', displayType);
    }).join('');
} else {
    recentGrid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-clock',
        title: 'No recently played items',
        message: 'Your recently played media will appear here.',
        extraClasses: 'col-span-full py-12'
    });
}

// Your Music
const musicGrid = getElement('homeMusicGrid');
const musicTracks = appState.originalTrackOrder.slice(0, 8);
if (typeof ensureAutoCollectionsBootstrap === 'function') {
    ensureAutoCollectionsBootstrap({ reason: 'home-update' });
}
if (musicTracks.length > 0) {
    musicGrid.innerHTML = musicTracks.map(track => {
        const isCurrent = track.id === appState.tracks[appState.currentTrackIndex]?.id;
        return createMediaItemHTML(track, track.id, isCurrent, true, 'grid', 'audio');
    }).join('');
} else {
    musicGrid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-music',
        title: 'No music tracks found',
        message: 'Add music files to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/music/</code>',
        extraClasses: 'col-span-full py-12'
    });
}

// Artists
const artistsSection = getElement('homeArtistsSection');
const artistsGrid = getElement('homeArtistsGrid');
if (artistsSection && artistsGrid) {
    const artistLibrary = ensureArtistLibrary();
    const visibleArtists = artistLibrary.filter(artist => !artist.isUnknown && artist.trackCount > 0);
    if (visibleArtists.length > 0) {
        artistsSection.style.display = 'block';
        const featuredArtists = visibleArtists.slice(0, 6);
        artistsGrid.innerHTML = featuredArtists.map(artist => renderArtistCard(artist, { variant: 'home' })).join('');
    } else {
        artistsSection.style.display = 'none';
        artistsGrid.innerHTML = '';
    }
}

// Auto Radios
const autoEnabled = appState.autoCollectionSettings?.enabled !== false;
const autoPlaylistsSection = getElement('homeAutoPlaylistsSection');
const autoPlaylistsGrid = getElement('homeAutoPlaylistsGrid');
const autoRadios = autoEnabled ? (appState.autoCollections?.playlists || []).filter(item => Array.isArray(item.trackIds) && item.trackIds.length) : [];
if (autoPlaylistsSection && autoPlaylistsGrid) {
    if (!autoEnabled) {
        autoPlaylistsSection.style.display = 'none';
    } else if (autoRadios.length === 0) {
        autoPlaylistsSection.style.display = 'block';
        autoPlaylistsGrid.innerHTML = getEmptyStateHTML({
            icon: 'fas fa-broadcast-tower',
            title: 'Radios are warming up',
            message: 'Add at least 10 songs to your library to build weekly stations.',
            extraClasses: 'col-span-full py-10'
        });
    } else {
        autoPlaylistsSection.style.display = 'block';
        autoPlaylistsGrid.innerHTML = autoRadios.map(collection => createAutoCollectionCard(collection, 'radio')).join('');
    }
}

// Videos
const videosGrid = getElement('homeVideosGrid');
const videos = appState.videos.slice(0, 8);
if (videos.length > 0) {
    videosGrid.innerHTML = videos.map(video => {
        return createMediaItemHTML(video, video.id, false, true, 'grid', 'video');
    }).join('');
} else {
    videosGrid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-video',
        title: 'No videos found',
        message: 'Add video files to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/videos/</code>',
        extraClasses: 'col-span-full py-12'
    });
}

// Movies
const moviesGrid = getElement('homeMoviesGrid');
const movies = appState.movies.slice(0, 8);
if (movies.length > 0) {
    moviesGrid.innerHTML = movies.map(movie => {
        return createMediaItemHTML(movie, movie.id, false, true, 'grid', 'video');
    }).join('');
} else {
    moviesGrid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-film',
        title: 'No movies found',
        message: 'Add movie files to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/movies/</code>',
        extraClasses: 'col-span-full py-12'
    });
}

// TV Shows
const showsGrid = getElement('homeShowsGrid');
const showsSection = getElement('homeShowsSection');
const shows = Object.values(appState.shows);
if (shows.length > 0) {
    showsSection.style.display = 'block';
    showsGrid.innerHTML = shows.map(show => {
        return `
            <div class="media-card group cursor-pointer" onclick="showShowDetail('${show.name}')">
                <div class="relative mb-2">
                    <div class="aspect-video rounded overflow-hidden bg-gray-800 relative shadow-lg">
                        <img src="${show.coverUrl}" class="w-full h-full object-cover" onerror="this.src='${generateCover(show.name, 0)}'">
                        <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button class="w-12 h-12 bg-white rounded-full flex items-center justify-center hover:scale-110 hover:bg-gray-100 transition-all shadow-xl">
                                <i class="fas fa-play text-black text-base ml-0.5"></i>
                            </button>
                        </div>
                    </div>
                </div>
                <div class="min-w-0">
                    <div class="font-medium text-sm text-white truncate mb-1">${show.name}</div>
                    <div class="text-gray-400 text-xs">${show.episodes.length} Episodes</div>
                </div>
            </div>
        `;
    }).join('');
} else {
    showsSection.style.display = 'none';
}

// Podcasts
const homePodcastsGrid = getElement('homePodcastsGrid');
const homePodcastsSection = getElement('homePodcastsSection');
if (appState.podcasts && appState.podcasts.length > 0) {
    if (homePodcastsSection) homePodcastsSection.style.display = 'block';
    if (homePodcastsGrid) {
        homePodcastsGrid.innerHTML = appState.podcasts.slice(0, 8).map((podcast) => {
            const decorated = { ...podcast, collectionAction: 'detail' };
            return createMediaItemHTML(decorated, podcast.id, false, true, 'grid', 'audio');
        }).join('');
    }
} else {
    if (homePodcastsSection) homePodcastsSection.style.display = 'none';
}

// Audiobooks
const homeAudiobooksGrid = getElement('homeAudiobooksGrid');
const homeAudiobooksSection = getElement('homeAudiobooksSection');
if (appState.audiobooks && appState.audiobooks.length > 0) {
    if (homeAudiobooksSection) homeAudiobooksSection.style.display = 'block';
    if (homeAudiobooksGrid) {
        homeAudiobooksGrid.innerHTML = appState.audiobooks.slice(0, 8).map((book) => {
            const decorated = { ...book, collectionAction: 'detail' };
            return createMediaItemHTML(decorated, book.id, false, true, 'grid', 'audio');
        }).join('');
    }
} else {
    if (homeAudiobooksSection) homeAudiobooksSection.style.display = 'none';
}

// Continue Watching
const continueWatchingGrid = getElement('continueWatchingGrid');
const continueWatching = Object.keys(appState.watchProgress)
    .map(mediaId => {
        const media = appState.allMedia.find(m => (m.globalId || m.id) === mediaId);
        if (!media || (media.type !== 'video' && media.category !== 'video')) return null;
        const progress = appState.watchProgress[mediaId];
        if (progress.currentTime < 10 || progress.currentTime / progress.duration > 0.9) return null; // Skip if just started or almost finished
        return {media, progress};
    })
    .filter(Boolean)
    .sort((a, b) => (b.progress.lastWatched || 0) - (a.progress.lastWatched || 0))
    .slice(0, 8)
    .map(item => item.media);

if (continueWatching.length > 0) {
    continueWatchingGrid.innerHTML = continueWatching.map(media => {
        const progress = appState.watchProgress[media.globalId || media.id];
        const progressPercent = progress ? (progress.currentTime / progress.duration) * 100 : 0;
        const mediaId = media.globalId || media.id;
        const mediaFile = escapeForInlineJs(media.file);
        
        return `
            <div class="media-card group cursor-pointer" onclick="showVideoPreview('${mediaFile}')">
                <div class="relative mb-2">
                    <div class="aspect-video rounded overflow-hidden bg-gray-800 relative shadow-lg">
                        <video class="w-full h-full object-cover" muted preload="metadata" playsinline>
                            <source src="${media.file}#t=0.1">
                        </video>
                        <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button class="w-12 h-12 bg-white rounded-full flex items-center justify-center hover:scale-110 transition-all shadow-xl">
                                <i class="fas fa-play text-black text-base ml-0.5"></i>
                            </button>
                        </div>
                        <div class="absolute bottom-0 left-0 right-0 h-1.5 bg-gray-700 rounded-b">
                            <div class="h-full bg-primary transition-all rounded-bl" style="width: ${progressPercent}%"></div>
                        </div>
                    </div>
                </div>
                <div class="min-w-0">
                    <div class="font-medium text-sm text-white truncate">${media.name}</div>
                    <div class="text-xs text-gray-400">${Math.round(progressPercent)}% watched</div>
                </div>
            </div>
        `;
    }).join('');
} else {
    continueWatchingGrid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-play-circle',
        title: 'Nothing to continue',
        message: 'Start watching something to pick up where you left off.',
        extraClasses: 'col-span-full py-12'
    });
}
    }

    function prepareRecentlyPlayedMedia(media) {
if (!media || !isPodcastOrAudiobookMedia(media)) {
    return media;
}

const normalizedCollectionType = (media.collectionType || media.category || '').toLowerCase();
const isPodcast = normalizedCollectionType === 'podcast';
const isAudiobook = normalizedCollectionType === 'audiobook';
if (!isPodcast && !isAudiobook) {
    return media;
}

let collectionId = media.collectionId;
if (!collectionId) {
    const candidateCollections = isPodcast ? appState.podcasts : appState.audiobooks;
    if (Array.isArray(candidateCollections)) {
        const mediaId = media.globalId || media.id;
        const matchingCollection = candidateCollections.find(collection =>
            Array.isArray(collection?.episodes) && collection.episodes.some(item => (item.globalId || item.id) === mediaId)
        );
        if (matchingCollection) {
            collectionId = matchingCollection.id;
        }
    }
}

if (!collectionId) {
    return media;
}

return {
    ...media,
    forceCollectionPreview: true,
    previewCollectionId: collectionId,
    previewCollectionType: normalizedCollectionType
};
    }

    function renderArtistCard(artist, options = {}) {
const variant = options.variant || 'home';
if (!artist) return '';
const safeId = escapeForInlineJs(artist.id);
const safeName = escapeHtml(artist.name);
const coverUrl = escapeHtml(artist.coverUrl);
const meta = formatArtistMeta(artist);
const safeMeta = escapeHtml(meta);

if (variant === 'search') {
    return `
        <div class="flex items-center gap-4 p-3 rounded-xl glass-card hover:bg-white/5 cursor-pointer transition"
             onclick="openArtistProfile('${safeId}', 'search')" title="View ${safeName}">
            <img src="${coverUrl}" alt="${safeName}" class="w-16 h-16 rounded-full object-cover ring-2 ring-white/10 shadow-md" loading="lazy">
            <div class="min-w-0 flex-1">
                <div class="text-base font-semibold text-white truncate">${safeName}</div>
                ${meta ? `<div class="text-sm text-gray-400 truncate">${safeMeta}</div>` : ''}
            </div>
            <i class="fas fa-chevron-right text-gray-500"></i>
        </div>
    `;
}

return `
    <div class="home-artist-card cursor-pointer group"
         onclick="openArtistProfile('${safeId}', 'home')" title="View ${safeName}">
        <div class="relative mx-auto w-24 h-24">
            <img src="${coverUrl}" alt="${safeName}" class="w-24 h-24 rounded-full object-cover shadow-lg ring-2 ring-white/15 group-hover:ring-primary/70 transition" loading="lazy">
        </div>
        <div class="text-center">
            <div class="text-sm font-semibold text-white truncate mb-1">${safeName}</div>
            ${meta ? `<div class="text-xs text-gray-400 truncate">${safeMeta}</div>` : ''}
        </div>
    </div>
`;
    }

    function formatCompactNumber(value) {
if (!value || Number.isNaN(value)) return '0';
try {
    return new Intl.NumberFormat(undefined, {
        notation: 'compact',
        maximumFractionDigits: 1
    }).format(value);
} catch (error) {
    return String(value);
}
    }

    function getArtistPlayableTracks(artist) {
if (!artist || !Array.isArray(artist.tracks)) return [];
return artist.tracks.filter(track => track && !isPodcastOrAudiobookMedia(track));
    }

    function buildArtistInsights(artist) {
const insights = {
    stats: [],
    albumCount: 0,
    yearRange: '',
    trackCount: 0
};
if (!artist) return insights;

const tracks = Array.isArray(artist.tracks) ? artist.tracks : [];
const trackCount = artist.trackCount || tracks.length;
insights.trackCount = trackCount;
    // Track count is surfaced elsewhere; skip adding a stat card for it.

const albums = new Set();
const years = [];
tracks.forEach((track) => {
    if (!track) return;
    const albumName = cleanText(track.album || track.collectionName || '');
    if (albumName) {
        albums.add(albumName);
    }
    const rawYear = track.releaseYear || track.metadata?.year;
    if (rawYear) {
        const parsed = Number.parseInt(rawYear, 10);
        if (!Number.isNaN(parsed)) {
            years.push(parsed);
        }
    }
});

const albumCount = albums.size;
insights.albumCount = albumCount;
if (albumCount) {
    insights.stats.push({
        label: albumCount === 1 ? 'Album/Collection' : 'Albums/Collections',
        value: formatCompactNumber(albumCount)
    });
}

    // Total playtime stat card removed per latest artist page design.

if (years.length > 0) {
    years.sort((a, b) => a - b);
    const earliest = years[0];
    const latest = years[years.length - 1];
    insights.yearRange = earliest === latest ? `${earliest}` : `${earliest} – ${latest}`;
    insights.stats.push({
        label: 'Years',
        value: insights.yearRange
    });
}

return insights;
    }

    function getArtistTopGenres(artist, limit = 4) {
if (!artist || !Array.isArray(artist.tracks) || !artist.tracks.length) return [];
const counts = new Map();

const addGenre = (genre) => {
    const cleaned = cleanText(genre);
    if (!cleaned) return;
    const normalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    const current = counts.get(normalized) || 0;
    counts.set(normalized, current + 1);
};

artist.tracks.forEach((track) => {
    if (!track) return;
    const candidates = [];
    if (Array.isArray(track.genres)) candidates.push(...track.genres);
    if (Array.isArray(track.metadata?.genres)) candidates.push(...track.metadata.genres);
    if (track.genre) candidates.push(track.genre);
    if (track.metadata?.genre) candidates.push(track.metadata.genre);

    if (!candidates.length) return;

    const seen = new Set();
    candidates.forEach((value) => {
        if (!value) return;
        const parts = Array.isArray(value)
            ? value
            : String(value).split(/[,/|;]+/g);
        parts.forEach((part) => {
            const cleaned = cleanText(part);
            if (!cleaned) return;
            const normalized = cleaned.toLowerCase();
            if (normalized && !seen.has(normalized)) {
                seen.add(normalized);
                addGenre(cleaned);
            }
        });
    });
});

return Array.from(counts.entries())
    .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        return a[0].localeCompare(b[0]);
    })
    .slice(0, limit)
    .map(([genre]) => genre);
    }

    function queueArtistTracks(artist, { shuffle = false, play = false } = {}) {
const playableTracks = getArtistPlayableTracks(artist);
if (!playableTracks.length) {
    showToast('No songs available for this artist yet.', 'info');
    return;
}

const queueOrder = shuffle ? shuffleList(playableTracks) : playableTracks.slice();
let addedCount = 0;

queueOrder.forEach((track) => {
    if (!track) return;
    const trackId = track.globalId || track.id;
    if (!trackId) return;
    const alreadyInQueue = appState.tracks.some(item => (item.globalId || item.id) === trackId);
    if (alreadyInQueue) return;

    appState.tracks.push(track);
    if (isMusicLibraryMedia(track)) {
        if (!Array.isArray(appState.musicLibrary)) {
            appState.musicLibrary = [];
        }
        if (!appState.musicLibrary.some(item => (item.globalId || item.id) === trackId)) {
            appState.musicLibrary.push(track);
        }
    }
    addedCount += 1;
});

if (addedCount > 0) {
    if (typeof syncOriginalTrackOrder === 'function') {
        syncOriginalTrackOrder({ force: true });
    }
    if (typeof saveUserData === 'function') {
        saveUserData();
    }
    if (typeof updateAllDisplays === 'function') {
        updateAllDisplays();
    }
    showToast(`${addedCount} track${addedCount === 1 ? '' : 's'} added to your queue.`, 'success');
} else if (!play) {
    showToast('All songs are already in your queue.', 'info');
}

if (play) {
    const firstTrack = queueOrder[0];
    if (firstTrack) {
        playTrackById(firstTrack.globalId || firstTrack.id);
    } else {
        showToast('No playable songs for this artist yet.', 'info');
    }
}
    }

    function openArtistProfile(identifier, source = appState.currentPage || 'home') {
const artist = typeof identifier === 'string' ? getArtistEntry(identifier) : identifier;
if (!artist) {
    showToast('Artist not found.', 'error');
    return;
}

if (appState.currentPage !== 'artistProfile') {
    appState.previousPageBeforeArtistProfile = appState.currentPage || source || 'home';
}

appState.artistProfileSearch = '';
appState.currentArtistProfile = artist.id;
appState.lastDetailFallback = 'artistProfile';
showPage('artistProfile');
updateArtistProfilePage();
    }

    function closeArtistProfile() {
const fallback = appState.previousPageBeforeArtistProfile || 'home';
appState.currentArtistProfile = null;
showPage(fallback);
    }

    function updateArtistProfilePage() {
const page = getElement('artistProfilePage');
if (!page) return;
const artistId = appState.currentArtistProfile;
const artist = artistId ? getArtistEntry(artistId) : null;

const hero = getElement('artistProfileHero');
const backdrop = getElement('artistProfileBackdrop');
const avatar = getElement('artistProfileAvatar');
const titleEl = getElement('artistProfileName');
const metaEl = getElement('artistProfileMeta');
const statsEl = getElement('artistProfileStats');
const tagsEl = getElement('artistProfileTags');
const summaryEl = getElement('artistProfileSummary');
const emptyState = getElement('artistProfileEmpty');
const allSongsCountEl = getElement('artistAllSongsCount');
const backBtn = getElement('artistProfileBackBtn');
const playBtn = getElement('artistProfilePlayBtn');
const shuffleBtn = getElement('artistProfileShuffleBtn');
const allSongsWrapper = getElement('artistAllSongsListWrapper');
const allSongsSearchInput = getElement('artistAllSongsSearch');

if (backBtn) {
    backBtn.onclick = () => closeArtistProfile();
}

const disableActionButton = (button) => {
    if (!button) return;
    button.disabled = true;
    button.setAttribute('aria-disabled', 'true');
    button.classList.add('is-disabled');
    button.onclick = null;
};

if (!artist) {
    if (hero) hero.style.backgroundImage = '';
    if (backdrop) backdrop.style.backgroundImage = '';
    if (avatar) {
        avatar.src = '';
        avatar.alt = 'Artist avatar';
    }
    if (titleEl) titleEl.textContent = 'Artist not found';
    if (metaEl) metaEl.textContent = '';
    if (statsEl) {
        statsEl.innerHTML = '';
        statsEl.classList.add('hidden');
    }
    if (tagsEl) {
        tagsEl.innerHTML = '';
        tagsEl.classList.add('hidden');
    }
    if (summaryEl) {
        summaryEl.textContent = '';
        summaryEl.classList.add('hidden');
    }
    if (allSongsCountEl) allSongsCountEl.textContent = '';
    if (emptyState) {
        emptyState.classList.remove('hidden');
        emptyState.innerHTML = getEmptyStateHTML({
            icon: 'fas fa-user-slash',
            title: 'Artist not found',
            message: 'Try refreshing your library or searching for another artist.'
        });
    }
    if (allSongsWrapper) allSongsWrapper.classList.add('hidden');
    const allSongsList = getElement('artistAllSongsList');
    if (allSongsList) allSongsList.innerHTML = '';
    const allSongsEmpty = getElement('artistAllSongsEmpty');
    if (allSongsEmpty) {
        allSongsEmpty.classList.remove('hidden');
        allSongsEmpty.textContent = 'No songs available for this artist yet.';
    }
    if (allSongsSearchInput) {
        allSongsSearchInput.value = '';
        allSongsSearchInput.disabled = true;
    }
        disableActionButton(playBtn);
        disableActionButton(shuffleBtn);
    return;
}

if (emptyState) {
    emptyState.classList.add('hidden');
    emptyState.innerHTML = '';
}

const coverUrl = artist.coverUrl || generateCover(artist.name, 0);
if (backdrop) {
    backdrop.style.backgroundImage = `linear-gradient(135deg, rgba(18, 18, 18, 0.88), rgba(18, 18, 18, 0.2)), url('${coverUrl}')`;
}
if (avatar) {
    avatar.src = coverUrl;
    avatar.alt = artist.name;
}
if (titleEl) titleEl.textContent = artist.name;
if (metaEl) metaEl.textContent = formatArtistMeta(artist) || 'No songs available yet';
if (allSongsCountEl) {
    const trackTotal = artist.trackCount || (Array.isArray(artist.tracks) ? artist.tracks.length : 0);
    allSongsCountEl.textContent = trackTotal
        ? `${trackTotal} ${trackTotal === 1 ? 'song' : 'songs'}`
        : 'No songs';
}

const insights = buildArtistInsights(artist);
if (statsEl) {
    if (insights.stats.length) {
        statsEl.innerHTML = insights.stats.map((stat) => `
            <div class="artist-profile__stat">
                <span class="artist-profile__stat-value">${escapeHtml(stat.value)}</span>
                <span class="artist-profile__stat-label">${escapeHtml(stat.label)}</span>
            </div>
        `).join('');
        statsEl.classList.remove('hidden');
    } else {
        statsEl.innerHTML = '';
        statsEl.classList.add('hidden');
    }
}

if (summaryEl) {
    const summaryParts = [];
    if (insights.albumCount) {
        summaryParts.push(`${insights.albumCount} ${insights.albumCount === 1 ? 'album' : 'albums'}`);
    }
    if (insights.yearRange) {
        summaryParts.push(`From ${insights.yearRange}`);
    }
    summaryEl.textContent = summaryParts.length ? summaryParts.join(' • ') : '';
    summaryEl.classList.toggle('hidden', summaryParts.length === 0);
}

const topGenres = getArtistTopGenres(artist, 4);
if (tagsEl) {
    if (topGenres.length) {
        tagsEl.innerHTML = topGenres.map(genre => `<span class="artist-profile__tag">${escapeHtml(genre)}</span>`).join('');
        tagsEl.classList.remove('hidden');
    } else {
        tagsEl.innerHTML = '';
        tagsEl.classList.add('hidden');
    }
}

const playableTracks = getArtistPlayableTracks(artist);
const hasPlayableTracks = playableTracks.length > 0;
const enableActionButton = (button, handler) => {
    if (!button) return;
    button.disabled = !hasPlayableTracks;
    button.setAttribute('aria-disabled', hasPlayableTracks ? 'false' : 'true');
    button.classList.toggle('is-disabled', !hasPlayableTracks);
    button.onclick = hasPlayableTracks ? handler : null;
};

        enableActionButton(playBtn, () => queueArtistTracks(artist, { play: true }));
        enableActionButton(shuffleBtn, () => queueArtistTracks(artist, { shuffle: true, play: true }));

if (allSongsSearchInput) {
    const hasTracks = Array.isArray(artist.tracks) && artist.tracks.length > 0;
    allSongsSearchInput.disabled = !hasTracks;
    allSongsSearchInput.value = appState.artistProfileSearch || '';
    const handleSearchInput = (e) => {
        appState.artistProfileSearch = e.target.value;
        renderArtistAllSongs(artist);
    };
    allSongsSearchInput.oninput = handleSearchInput;
    allSongsSearchInput.onkeydown = (e) => {
        if (e.key === 'Escape') {
            if (allSongsSearchInput.value !== '') {
                e.preventDefault();
                allSongsSearchInput.value = '';
                allSongsSearchInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
    };
}

renderArtistAllSongs(artist);
    }

    function shuffleList(items = []) {
const copy = Array.isArray(items) ? items.slice() : [];
for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
}
return copy;
    }

    function createArtistTrackLookup(artist) {
const lookup = new Map();
if (!artist || !Array.isArray(artist.tracks)) return lookup;
artist.tracks.forEach((track) => {
    const normalized = normalizeTrackNameForMatch(track?.displayName || track?.name);
    if (normalized && !lookup.has(normalized)) {
        lookup.set(normalized, track);
    }
});
return lookup;
    }

    function getLocalArtistTopTracks(artist, { randomize = false, limit = ARTIST_TOP_SONG_LIMIT } = {}) {
if (!artist || !Array.isArray(artist.tracks)) return [];
const tracks = artist.tracks.slice();
tracks.sort((a, b) => {
    const playsA = a?.metadata?.playCount || 0;
    const playsB = b?.metadata?.playCount || 0;
    if (playsB !== playsA) return playsB - playsA;
    const yearA = a.releaseYear || a?.metadata?.year || 0;
    const yearB = b.releaseYear || b?.metadata?.year || 0;
    if (yearB !== yearA) return yearB - yearA;
    const nameA = (a.name || a.displayName || '').toLowerCase();
    const nameB = (b.name || b.displayName || '').toLowerCase();
    return nameA.localeCompare(nameB);
});
const collection = randomize ? shuffleList(tracks) : tracks;
return collection.slice(0, Math.min(limit, collection.length));
    }

    function renderArtistAllSongs(artist) {
const list = getElement('artistAllSongsList');
const empty = getElement('artistAllSongsEmpty');
const wrapper = getElement('artistAllSongsListWrapper');
const countEl = getElement('artistAllSongsCount');
const searchInput = getElement('artistAllSongsSearch');
const header = getElement('artistAllSongsHeader');
if (!list || !empty) return;

const searchValue = appState.artistProfileSearch || '';
const normalizedQuery = searchValue.trim().toLowerCase();
const tracks = Array.isArray(artist?.tracks) ? artist.tracks.slice() : [];
const totalTracks = tracks.length;

if (searchInput) {
    searchInput.disabled = totalTracks === 0;
}

if (!artist || totalTracks === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    empty.textContent = 'No songs available for this artist yet.';
    if (wrapper) wrapper.classList.add('hidden');
    if (header) header.classList.add('hidden');
    if (countEl) countEl.textContent = 'No songs';
    return;
}

let filteredTracks = tracks;
if (normalizedQuery) {
    filteredTracks = tracks.filter((track) => {
        const title = (track?.displayName || track?.name || '').toLowerCase();
        const album = (track?.album || track?.collectionName || track?.metadata?.album || '').toLowerCase();
        return title.includes(normalizedQuery) || album.includes(normalizedQuery);
    });
}

const hasResults = filteredTracks.length > 0;
if (countEl) {
    if (normalizedQuery) {
        countEl.textContent = hasResults
            ? `${filteredTracks.length} result${filteredTracks.length === 1 ? '' : 's'}`
            : 'No matches';
    } else {
        countEl.textContent = totalTracks
            ? `${totalTracks} ${totalTracks === 1 ? 'song' : 'songs'}`
            : 'No songs';
    }
}

if (!hasResults) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    const safeQuery = escapeHtml(searchValue.trim());
    empty.textContent = safeQuery
        ? `No songs match "${safeQuery}" yet.`
        : 'No songs available for this artist yet.';
    if (wrapper) wrapper.classList.add('hidden');
    if (header) header.classList.add('hidden');
    return;
}

list.innerHTML = filteredTracks.map((track, index) => renderArtistTrackRow(track, index, {
    artistName: artist.name,
    context: 'all'
})).join('');
empty.classList.add('hidden');
if (wrapper) wrapper.classList.remove('hidden');
if (header) header.classList.remove('hidden');
    }

    function renderArtistTrackRow(track, index, { artistName = '', context = 'all' } = {}) {
if (!track) return '';
const trackId = track.globalId || track.id;
if (!trackId) return '';

const queueIndex = appState.tracks.findIndex(t => (t.globalId || t.id) === trackId);
const safeTrackId = escapeForInlineJs(trackId);
const playAction = queueIndex >= 0
    ? `playTrack(${queueIndex})`
    : `playTrackById('${safeTrackId}')`;

const isCurrent = appState.tracks[appState.currentTrackIndex]?.id === trackId;
const title = escapeHtml(track.displayName || track.name || 'Untitled Track');
const albumName = cleanText(track.album || track.collectionName || '');
const normalizedArtist = normalizeArtistName(track.artist || artistName || 'Unknown Artist');

const subtitleParts = [];
if (albumName) {
    subtitleParts.push(escapeHtml(albumName));
}
if (normalizedArtist && (!albumName || albumName.toLowerCase() !== normalizedArtist.toLowerCase())) {
    subtitleParts.push(escapeHtml(normalizedArtist));
}
const subtitle = subtitleParts.filter(Boolean).join(' • ');
const durationSeconds = getMediaDuration(track);
const durationText = durationSeconds ? formatDurationCompact(durationSeconds) : '\u2014';
const addedAt = track.addedAt || track.metadata?.addedAt || track.createdAt || track.importedAt || track.fileModified || null;
let addedDate = '\u2014';
if (addedAt) {
    const dateObj = new Date(addedAt);
    if (!Number.isNaN(dateObj.getTime())) {
        addedDate = dateObj.toLocaleDateString();
    }
}

const indicator = isCurrent && appState.isPlaying
    ? '<i class="fas fa-volume-up text-primary" aria-hidden="true"></i>'
    : `<span>${index + 1}</span>`;

const rowClasses = ['spotify-track-row', 'group', 'artist-track-row'];
if (isCurrent) {
    rowClasses.push('spotify-track-row--active');
}

const titleClass = isCurrent ? 'spotify-track-title text-primary' : 'spotify-track-title';
const coverFallback = generateCover(track.displayName || track.name || 'Track', index);
const coverUrl = escapeHtml(track.coverUrl || coverFallback);
const safeContextName = escapeForInlineJs(track.displayName || track.name || 'Track');

return `
    <div class="${rowClasses.join(' ')}" onclick="${playAction}" data-index="${index}">
        <div class="spotify-track-number">${indicator}</div>
        <div class="spotify-track-info min-w-0">
            <div class="flex items-center gap-3 min-w-0 flex-1">
                <div class="spotify-track-cover">
                    <img src="${coverUrl}" alt="" class="rounded flex-shrink-0 object-cover" onerror="this.src='${coverFallback}'">
                    <button class="spotify-track-cover-play" onclick="event.stopPropagation(); ${playAction}">
                        <i class="fas fa-play"></i>
                    </button>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="${titleClass}">${title}</div>
                    ${subtitle ? `<div class="spotify-track-artist">${subtitle}</div>` : '<div class="spotify-track-artist">&nbsp;</div>'}
                </div>
            </div>
        </div>
        <div class="spotify-track-duration text-right">
            <span class="text-white/60">${escapeHtml(durationText)}</span>
        </div>
        <div class="spotify-track-date text-right">
            <span class="spotify-track-date-text">${escapeHtml(addedDate)}</span>
            <button class="artist-track-row__more"
                    onclick="event.stopPropagation();showContextMenu(event, '${safeContextName}', '${safeTrackId}', ${queueIndex})"
                    title="More options"
                    aria-label="More options">
                <i class="fas fa-ellipsis-h" aria-hidden="true"></i>
            </button>
        </div>
    </div>
`;
    }
    
    function updateYourMediaPage() {
const continueWatchingContainer = getElement('yourMediaContinueWatching');

// Check if there's any media at all
const hasMovies = appState.movies && appState.movies.length > 0;
const hasShows = appState.shows && Object.keys(appState.shows).length > 0;
const hasVideos = appState.videos && appState.videos.length > 0;
const hasAnyMedia = hasMovies || hasShows || hasVideos;

// Show empty state if no media
if (!hasAnyMedia) {
    const yourMediaPage = getElement('yourMediaPage');
    if (yourMediaPage) {
        yourMediaPage.innerHTML = `
            <div class="py-24">
                ${getEmptyStateHTML({
                    icon: 'fas fa-clapperboard',
                    title: 'Your media library is empty',
                    message: 'Add movies to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/movies/</code><br>Add TV shows to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/shows/ShowName/</code><br>Add videos to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/videos/</code>',
                    buttonText: 'Open Add-On Folder',
                    buttonAction: "showPage('addOnManager')",
                    extraClasses: 'max-w-xl mx-auto gap-4'
                })}
            </div>
        `;
    }
    return;
}

// Continue Watching - Netflix style horizontal scroll
const continueWatching = Object.keys(appState.watchProgress)
    .map(mediaId => {
        const media = appState.allMedia.find(m => (m.globalId || m.id) === mediaId);
        if (!media || (media.type !== 'video' && media.category !== 'video' && media.category !== 'movie' && media.category !== 'show')) return null;
        const progress = appState.watchProgress[mediaId];
        if (progress.currentTime < 10 || progress.currentTime / progress.duration > 0.9) return null;
        return {media, progress};
    })
    .filter(Boolean)
    .sort((a, b) => (b.progress.lastWatched || 0) - (a.progress.lastWatched || 0));

if (continueWatching.length > 0) {
    continueWatchingContainer.innerHTML = continueWatching.map(({media, progress}) => {
        const progressPercent = (progress.currentTime / progress.duration) * 100;
        const mediaId = media.globalId || media.id;
        const mediaFile = escapeForInlineJs(media.file);
        
        return `
            <div class="flex-shrink-0 w-48 group cursor-pointer" onclick="showVideoPreview('${mediaFile}')">
                <div class="relative mb-2">
                    <div class="aspect-video rounded overflow-hidden bg-gray-800 relative shadow-lg">
                        <video class="w-full h-full object-cover" muted preload="metadata" playsinline>
                            <source src="${media.file}#t=0.1">
                        </video>
                        <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button class="w-12 h-12 bg-white rounded-full flex items-center justify-center hover:scale-110 transition-all shadow-xl">
                                <i class="fas fa-play text-black text-base ml-0.5"></i>
                            </button>
                        </div>
                        <div class="absolute bottom-0 left-0 right-0 h-1.5 bg-gray-700 rounded-b">
                            <div class="h-full bg-primary transition-all rounded-bl" style="width: ${progressPercent}%"></div>
                        </div>
                    </div>
                </div>
                <div class="min-w-0">
                    <div class="font-medium text-sm text-white truncate mb-0.5">${media.name}</div>
                    <div class="text-xs text-gray-400">${Math.round(progressPercent)}% watched</div>
                </div>
            </div>
        `;
    }).join('');
} else {
    continueWatchingContainer.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-play-circle',
        title: 'Nothing to continue',
        message: 'Start watching something to pick up where you left off.',
        extraClasses: 'py-16 w-full'
    });
}

// Movies Section
const moviesGrid = getElement('yourMediaMoviesGrid');
const moviesSection = getElement('yourMediaMoviesSection');
const movies = appState.movies;
if (movies.length > 0) {
    moviesSection.style.display = 'block';
    moviesGrid.innerHTML = movies.map(movie => {
        const progress = appState.watchProgress[movie.id];
        const progressPercent = progress ? (progress.currentTime / progress.duration) * 100 : 0;
        return createMediaItemHTML(movie, movie.id, false, true, 'grid', 'video', progressPercent);
    }).join('');
} else {
    moviesSection.style.display = 'none';
}

// TV Shows Section
const showsGrid = getElement('yourMediaShowsGrid');
const showsSection = getElement('yourMediaShowsSection');
const shows = Object.values(appState.shows);
if (shows.length > 0) {
    showsSection.style.display = 'block';
    showsGrid.innerHTML = shows.map(show => {
        return `
            <div class="media-card group cursor-pointer" onclick="showShowDetail('${show.name}')">
                <div class="relative mb-2">
                    <div class="aspect-video rounded overflow-hidden bg-gray-800 relative shadow-lg">
                        <img src="${show.coverUrl}" class="w-full h-full object-cover" onerror="this.src='${generateCover(show.name, 0)}'">
                        <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button class="w-12 h-12 bg-white rounded-full flex items-center justify-center hover:scale-110 hover:bg-gray-100 transition-all shadow-xl">
                                <i class="fas fa-play text-black text-base ml-0.5"></i>
                            </button>
                        </div>
                    </div>
                </div>
                <div class="min-w-0">
                    <div class="font-medium text-sm text-white truncate mb-1">${show.name}</div>
                    <div class="text-gray-400 text-xs">${show.episodes.length} Episodes</div>
                </div>
            </div>
        `;
    }).join('');
} else {
    showsSection.style.display = 'none';
}

// Videos Section
const videosGrid = getElement('yourMediaVideosGrid');
const videosSection = getElement('yourMediaVideosSection');
const videos = appState.videos;
if (videos.length > 0) {
    videosSection.style.display = 'block';
    videosGrid.innerHTML = videos.map(video => {
        const progress = appState.watchProgress[video.id];
        const progressPercent = progress ? (progress.currentTime / progress.duration) * 100 : 0;
        return createMediaItemHTML(video, video.id, false, true, 'grid', 'video', progressPercent);
    }).join('');
} else {
    videosSection.style.display = 'none';
}
    }
    function updateVideosPage() {
const grid = getElement('videosGrid');
const videos = appState.videos;
if (videos.length === 0) {
    grid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-video',
        title: 'No videos found',
        message: 'Add videos to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/videos/</code>',
        buttonText: 'Open Add-On Folder',
        buttonAction: "showPage('addOnManager')",
        extraClasses: 'col-span-full py-16'
    });
    return;
}
grid.innerHTML = videos.map((video, index) => createMediaItemHTML(video, video.id, false, 'grid', 'video')).join('');
    }
    function updateMoviesPage() {
const grid = getElement('moviesGrid');
const movies = appState.movies;
if (movies.length === 0) {
    grid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-film',
        title: 'No movies found',
        message: 'Add movies to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/movies/</code>',
        buttonText: 'Open Add-On Folder',
        buttonAction: "showPage('addOnManager')",
        extraClasses: 'col-span-full py-16'
    });
    return;
}
grid.innerHTML = movies.map((movie, index) => createMediaItemHTML(movie, movie.id, false, 'grid', 'video')).join('');
    }
    function updateAudiobooksPage() {
const grid = getElement('audiobooksGrid');
const list = getElement('audiobooksList');
const countEl = getElement('audiobooksCount');
const audiobooks = appState.audiobooks || [];

if (countEl) {
    const chapterCount = appState.audiobookChapters?.length || 0;
    countEl.textContent = `${chapterCount} chapter${chapterCount !== 1 ? 's' : ''}`;
}

if (audiobooks.length === 0) {
    if (list) list.classList.remove('hidden');
    if (grid) grid.classList.add('hidden');
    if (list) list.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-book-open',
        title: 'No audiobooks found',
        message: 'Add audiobooks to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/audiobooks/</code>',
        buttonText: 'Open Add-On Folder',
        buttonAction: "showPage('addOnManager')",
        extraClasses: 'py-16'
    });
    return;
}

// Show grid view for audiobooks
if (list) list.classList.add('hidden');
if (grid) {
    grid.classList.remove('hidden');
    grid.innerHTML = audiobooks.map((book) => {
        const decorated = { ...book, collectionAction: 'detail' };
        return createMediaItemHTML(decorated, book.id, false, true, 'grid', 'audio');
    }).join('');
}
    }
    
    function updatePodcastsPage() {
const grid = getElement('podcastsGrid');
const list = getElement('podcastsList');
const countEl = getElement('podcastsCount');
const podcasts = appState.podcasts || [];

if (countEl) {
    const episodesCount = appState.podcastEpisodes?.length || 0;
    countEl.textContent = `${episodesCount} episode${episodesCount !== 1 ? 's' : ''}`;
}

if (podcasts.length === 0) {
    if (list) list.classList.remove('hidden');
    if (grid) grid.classList.add('hidden');
    if (list) list.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-podcast',
        title: 'No podcasts found',
        message: 'Add podcasts to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/podcasts/</code>',
        buttonText: 'Open Add-On Folder',
        buttonAction: "showPage('addOnManager')",
        extraClasses: 'py-16'
    });
    return;
}

// Show grid view for podcasts
if (list) list.classList.add('hidden');
if (grid) {
    grid.classList.remove('hidden');
    grid.innerHTML = podcasts.map((podcast) => {
        const decorated = { ...podcast, collectionAction: 'detail' };
        return createMediaItemHTML(decorated, podcast.id, false, true, 'grid', 'audio');
    }).join('');
}
    }
    function updateAllMediaPage() {
const grid = getElement('allMediaGrid');
const list = getElement('allMediaList');
const allMedia = appState.allMedia;

if (allMedia.length === 0) {
    if (grid) grid.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-layer-group',
        title: 'No media yet',
        message: 'Add media to your library to see it here.',
        buttonText: 'Open Add-On Folder',
        buttonAction: "showPage('addOnManager')",
        extraClasses: 'col-span-full py-16'
    });
    if (list) list.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-layer-group',
        title: 'No media yet',
        message: 'Add media to your library to see it here.',
        buttonText: 'Open Add-On Folder',
        buttonAction: "showPage('addOnManager')",
        extraClasses: 'py-16'
    });
    return;
}

// Use grid view for All Media with smaller cards
if (grid) {
    grid.classList.remove('hidden');
    if (list) list.classList.add('hidden');
    grid.innerHTML = allMedia.map((media, index) => {
        const isCurrent = media.id === appState.tracks[appState.currentTrackIndex]?.id;
        return createMediaItemHTML(media, media.globalId || media.id, isCurrent, true, 'grid', media.type || 'audio');
    }).join('');
} else if (list) {
    list.classList.remove('hidden');
list.innerHTML = allMedia.map((media, index) => {
    const isCurrent = media.id === appState.tracks[appState.currentTrackIndex]?.id;
        return createMediaItemHTML(media, media.globalId || media.id, isCurrent, true, 'list', media.type || 'audio');
}).join('');
}
    }
    function updateDynamicPlaylistPage(playlistName) { 
const titleEl = getElement('dynamicPlaylistTitle');
const descEl = getElement('dynamicPlaylistDescription');
const countEl = getElement('dynamicPlaylistCount');
const durationEl = getElement('dynamicPlaylistDuration');
const emptyEl = getElement('dynamicPlaylistEmpty');
const wrapperEl = getElement('dynamicPlaylistTracksWrapper');
const tracksList = getElement('dynamicPlaylistTracks'); 
const tracksHeader = getElement('dynamicPlaylistTracksHeader');
const heroEl = getElement('dynamicPlaylistHero');
const controlsEl = getElement('dynamicPlaylistControls');

const playlist = appState.playlists[playlistName];
if (!playlist || !titleEl) {
    if (tracksList) {
        tracksList.innerHTML = '<p class="text-gray-400 text-center py-8">Playlist not found.</p>';
    }
    if (emptyEl) emptyEl.classList.add('hidden');
    if (wrapperEl) wrapperEl.classList.add('hidden');
    if (tracksHeader) tracksHeader.classList.add('hidden');
    return;
}

if (!playlist.addedAtMap || typeof playlist.addedAtMap !== 'object') {
    playlist.addedAtMap = {};
}

appState.activePlaylistOptions = playlistName;
appState.activePlaylist = playlistName;

titleEl.textContent = playlistName;
titleEl.dataset.playlistName = playlistName;
initPlaylistTitleEditing();

if (descEl) {
    if (playlist.description) {
        descEl.textContent = playlist.description;
        descEl.style.display = 'block';
    } else {
        descEl.textContent = '';
        descEl.style.display = 'none';
    }
}

const trackIds = Array.isArray(playlist.tracks) ? [...playlist.tracks] : Array.isArray(playlist) ? [...playlist] : [];
playlist.tracks = trackIds;
const trackCount = trackIds.length;

if (countEl) {
    countEl.textContent = `${trackCount} ${trackCount === 1 ? 'song' : 'songs'}`;
}

const totalDuration = calculatePlaylistDuration(trackIds);
playlist.duration = totalDuration;
if (durationEl) {
    const durationText = totalDuration > 0 ? ` \u2022 ${formatDurationLong(totalDuration)}` : '';
    durationEl.textContent = durationText;
}

// Update hero background based on cover
updatePlaylistCoverDisplay(playlistName, playlist);

if (trackCount === 0) {
    if (emptyEl) {
        emptyEl.classList.remove('hidden');
        renderEmptyState(emptyEl, {
            icon: 'fas fa-music',
            title: "Let's find something for your playlist",
            message: 'Search for songs to add to your playlist',
            buttonText: 'Add Songs',
            buttonAction: 'openPlaylistAddTracksModal()'
        });
    }
    if (wrapperEl) wrapperEl.classList.add('hidden');
    if (tracksHeader) tracksHeader.classList.add('hidden');
    if (heroEl) heroEl.classList.add('hidden');
    if (controlsEl) controlsEl.classList.add('hidden');
    if (tracksList) tracksList.innerHTML = '';
    return; 
} 

if (emptyEl) emptyEl.classList.add('hidden');
if (wrapperEl) wrapperEl.classList.remove('hidden');
if (tracksHeader) tracksHeader.classList.remove('hidden');
if (heroEl) heroEl.classList.remove('hidden');
if (controlsEl) controlsEl.classList.remove('hidden');

if (tracksList) {
    const rows = trackIds.map((trackId, index) => {
        const track = getMediaById(trackId);
        if (!track) {
            return '';
        }
        const isCurrent = appState.tracks[appState.currentTrackIndex]?.id === trackId;
        return createPlaylistTrackRow(track, trackId, index, playlistName, isCurrent);
}).join(''); 
    tracksList.innerHTML = rows || '<p class="text-gray-400 text-center py-6">No playable tracks found.</p>';
    attachPlaylistTrackDragHandlers(playlistName);
}
    }

    function initPlaylistTitleEditing() {
const titleEl = getElement('dynamicPlaylistTitle');
if (!titleEl || titleEl.dataset.editableInitialized === 'true') {
    return;
}
titleEl.setAttribute('contenteditable', 'true');
titleEl.setAttribute('spellcheck', 'false');
titleEl.dataset.editableInitialized = 'true';
titleEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
        event.preventDefault();
        titleEl.blur();
    }
});
titleEl.addEventListener('focus', () => {
    titleEl.dataset.previousValue = titleEl.textContent.trim();
});
titleEl.addEventListener('blur', handlePlaylistTitleBlur);
    }

    function handlePlaylistTitleBlur() {
const titleEl = getElement('dynamicPlaylistTitle');
if (!titleEl) return;
const previousName = titleEl.dataset.playlistName || '';
const newNameRaw = cleanText(titleEl.textContent.trim());

if (!previousName) {
    titleEl.textContent = newNameRaw || previousName;
    return;
}

if (!newNameRaw) {
    titleEl.textContent = previousName;
    showToast('Playlist name cannot be empty.', 'error');
    return;
}

if (newNameRaw === previousName) {
    titleEl.textContent = previousName;
    return;
}

if (appState.playlists[newNameRaw]) {
    titleEl.textContent = previousName;
    showToast('A playlist with that name already exists.', 'error');
    return;
}

const playlist = appState.playlists[previousName];
if (!playlist) {
    titleEl.textContent = previousName;
    return;
}

delete appState.playlists[previousName];
appState.playlists[newNameRaw] = playlist;
playlist.updatedAt = Date.now();

if (Array.isArray(appState.playlistOrder)) {
    appState.playlistOrder = appState.playlistOrder.map(name => name === previousName ? newNameRaw : name);
}

if (appState.activePlaylist === previousName) {
    appState.activePlaylist = newNameRaw;
}
if (appState.activePlaylistOptions === previousName) {
    appState.activePlaylistOptions = newNameRaw;
}

saveUserData();
titleEl.dataset.playlistName = newNameRaw;
titleEl.textContent = newNameRaw;
updateCustomPlaylists();
showToast(`Playlist renamed to "${newNameRaw}"`, 'success');
showPage(`customPlaylist_${newNameRaw}`);
    }

    function updateMusicPageGrid() {
const query = appState.searchQuery.toLowerCase();
const libraryTracks = Array.isArray(appState.musicLibrary) ? appState.musicLibrary : [];
const baseTracks = libraryTracks.filter(isMusicLibraryMedia);
const tracks = query
    ? baseTracks.filter(t => (t.name || t.displayName || '').toLowerCase().includes(query))
    : baseTracks;

// Update track count
const trackCountEl = getElement('trackCount');
if (trackCountEl) {
    const count = tracks.length;
    trackCountEl.textContent = `${count} ${count === 1 ? 'track' : 'tracks'}`;
}

// Render based on current view mode
if (appState.viewMode === 'grid') {
    const grid = getElement('allSongsGrid');
    const list = getElement('allSongsList');
    const compact = getElement('allSongsCompact');
    grid.classList.remove('hidden');
    if (list) list.classList.add('hidden');
    if (compact) compact.classList.add('hidden');
    
    if (!tracks.length) {
        grid.innerHTML = getEmptyStateHTML({
            icon: 'fas fa-compact-disc',
            title: 'No music tracks found',
            message: 'Add music files to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/music/</code>',
            buttonText: 'Open Add-On Folder',
            buttonAction: "showPage('addOnManager')",
            extraClasses: 'col-span-full py-16'
        });
        return;
    }
    grid.innerHTML = tracks.map(t => createTrackItemHTML(t, t.id, t.id === appState.tracks[appState.currentTrackIndex]?.id, false, 'grid')).join('');
} else if (appState.viewMode === 'list') {
    const grid = getElement('allSongsGrid');
    const list = getElement('allSongsList');
    const compact = getElement('allSongsCompact');
    if (grid) grid.classList.add('hidden');
    list.classList.remove('hidden');
    if (compact) compact.classList.add('hidden');
    
    if (!tracks.length) {
        list.innerHTML = getEmptyStateHTML({
            icon: 'fas fa-compact-disc',
            title: 'No music tracks found',
            message: 'Add music files to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/music/</code>',
            buttonText: 'Open Add-On Folder',
            buttonAction: "showPage('addOnManager')",
            extraClasses: 'py-16'
        });
        return;
    }
    list.innerHTML = tracks.map(t => createTrackItemHTML(t, t.id, t.id === appState.tracks[appState.currentTrackIndex]?.id, false, 'list')).join('');
} else if (appState.viewMode === 'compact') {
    const grid = getElement('allSongsGrid');
    const list = getElement('allSongsList');
    const compact = getElement('allSongsCompact');
    if (grid) grid.classList.add('hidden');
    if (list) list.classList.add('hidden');
    compact.classList.remove('hidden');
    
    if (!tracks.length) {
        compact.innerHTML = getEmptyStateHTML({
            icon: 'fas fa-compact-disc',
            title: 'No music tracks found',
            message: 'Add music files to <code class="bg-white/5 px-2 py-1 rounded text-xs">add-on/music/</code>',
            buttonText: 'Open Add-On Folder',
            buttonAction: "showPage('addOnManager')",
            extraClasses: 'py-16'
        });
        return;
    }
    compact.innerHTML = tracks.map(t => createTrackItemHTML(t, t.id, t.id === appState.tracks[appState.currentTrackIndex]?.id, false, 'compact')).join('');
}
    }
    
    function setViewMode(mode) {
appState.viewMode = mode;

// Update button active states
document.querySelectorAll('.view-mode-btn').forEach(btn => {
    btn.classList.remove('bg-white/20', 'bg-green-500', 'text-green-400');
    if (btn.getAttribute('data-mode') === mode) {
        btn.classList.add('bg-white/20', 'text-white');
    }
});

// Update the display
updateMusicPageGrid();
saveUserData();
    }
    function updateFavoritesPage() { 
const favoritesGrid = getElement('favoritesGrid'); 
let mediaToRender = appState.allMedia.filter(media => appState.favorites.has(media.globalId || media.id)); 
if (mediaToRender.length === 0) { 
    favoritesGrid.innerHTML = '<div class="col-span-full text-center py-8 text-gray-400">No favorite media yet. Add some!</div>'; 
    return; 
} 
const html = mediaToRender.map(media => {
    const isCurrent = (media.globalId || media.id) === appState.tracks[appState.currentTrackIndex]?.id;
    return createMediaItemHTML(media, media.globalId || media.id, isCurrent, true, 'grid', media.type || 'audio');
}).join(''); 
favoritesGrid.innerHTML = html; 
    }
    function updateRecentPage() { 
const recentGrid = getElement('recentGrid'); 
const recentTracks = appState.recentTracks.slice(0, 20).map(trackId => {
    return appState.allMedia.find(m => (m.globalId || m.id) === trackId) || 
           appState.originalTrackOrder.find(t => t.id === trackId);
}).filter(Boolean);
if (recentTracks.length === 0) { 
    recentGrid.innerHTML = '<div class="col-span-full text-center py-8 text-gray-400">No recently played tracks.</div>'; 
    return; 
} 
const html = recentTracks.map(track => {
    const trackId = track.globalId || track.id;
    const pIdx = appState.tracks.findIndex(t => t.id === trackId);
    const isCurrent = pIdx === appState.currentTrackIndex;
    return createMediaItemHTML(track, trackId, isCurrent, true, 'grid', track.type || 'audio');
}).join(''); 
recentGrid.innerHTML = html; 
    }
    const renderPlayingQueue = () => {
const queueList = getElement('playingQueueList');
if (!queueList) return;

const queueMeta = getElement('queueMeta');
const clearButton = getElement('clearQueueButton');

const tracks = Array.isArray(appState.tracks) ? appState.tracks : [];
const totalTracks = tracks.length;

if (queueMeta) {
    if (!totalTracks) {
        queueMeta.textContent = 'Queue is empty';
    } else {
        const totalDurationSeconds = tracks.reduce((sum, track) => {
            const rawDuration = track?.duration ?? track?.metadata?.duration ?? track?.length ?? track?.durationSeconds ?? 0;
            if (typeof rawDuration === 'number' && Number.isFinite(rawDuration)) return sum + rawDuration;
            if (typeof rawDuration === 'string' && rawDuration.includes(':')) {
                const parts = rawDuration.split(':').map(Number);
                if (parts.length === 2) return sum + (parts[0] * 60 + parts[1]);
                if (parts.length === 3) return sum + (parts[0] * 3600 + parts[1] * 60 + parts[2]);
            }
            return sum;
        }, 0);
        const trackLabel = `${totalTracks} ${totalTracks === 1 ? 'track' : 'tracks'}`;
        const upcomingCount = Math.max(totalTracks - (appState.currentTrackIndex + 1), 0);
        const upcomingLabel = upcomingCount > 0 ? ` \u2022 ${upcomingCount} upcoming` : '';
        const durationLabel = totalDurationSeconds > 0 ? ` \u2022 ${formatTime(totalDurationSeconds)}` : '';
        queueMeta.textContent = `${trackLabel}${upcomingLabel}${durationLabel}`;
    }
}

if (clearButton) {
    const disableClear = totalTracks <= 1;
    clearButton.disabled = disableClear;
    clearButton.setAttribute('aria-disabled', disableClear ? 'true' : 'false');
}

if (!totalTracks) {
    queueList.innerHTML = '<div class="queue-empty-state"><strong>Your queue is empty</strong><span>Add something from your library to start listening.</span></div>';
    attachQueueDragHandlers();
    return;
}

let previousMarkup = '';
let currentMarkup = '';
let nextMarkup = '';

tracks.forEach((track, index) => {
    const itemHtml = createQueueItemHTML(track, track.id, index === appState.currentTrackIndex, index);
    if (index < appState.currentTrackIndex) {
        previousMarkup += itemHtml;
    } else if (index === appState.currentTrackIndex) {
        currentMarkup += itemHtml;
    } else {
        nextMarkup += itemHtml;
    }
});

const sections = [];
if (previousMarkup) {
    sections.push('<div class="queue-section-label">Previously Played</div>' + previousMarkup);
}
if (currentMarkup) {
    if (sections.length) sections.push('<div class="queue-divider"></div>');
    sections.push('<div class="queue-section-label">Now Playing</div>' + currentMarkup);
}
if (nextMarkup) {
    if (sections.length) sections.push('<div class="queue-divider"></div>');
    sections.push('<div class="queue-section-label">Up Next</div>' + nextMarkup);
}

queueList.innerHTML = sections.join('') || currentMarkup;
attachQueueDragHandlers();
    };
    
    function createQueueItemHTML(track, id, isCurrent, index) {
if (!track) return '';

const safeId = escapeForInlineJs(id);
const displayName = track.displayName || track.name || 'Untitled';
const safeName = escapeForInlineJs(displayName);
const isFav = appState.favorites.has(id);

const subtitleParts = [];
if (track.artist) subtitleParts.push(track.artist);
else if (track.album) subtitleParts.push(track.album);
else if (track.collectionName) subtitleParts.push(track.collectionName);
else if (track.seriesName) subtitleParts.push(track.seriesName);

const rawDuration = track.duration ?? track.metadata?.duration ?? track.length ?? track.durationSeconds ?? null;
let durationText = '';
if (typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0) {
    durationText = formatTime(rawDuration);
} else if (typeof rawDuration === 'string' && rawDuration.trim()) {
    durationText = rawDuration.trim();
}
if (durationText) subtitleParts.push(durationText);

const subtitleText = subtitleParts.join(' \u2022 ') || 'Unknown Artist';
const safeSubtitle = escapeForInlineJs(subtitleText);
const badgeText = isCurrent ? (appState.isPlaying ? 'Playing' : 'Paused') : '';
const queueItemClasses = ['queue-item'];
if (isCurrent) queueItemClasses.push('queue-item-current', 'badged');

const fallbackCover = generateCover(displayName || 'Track', 0);
const coverSrc = track.coverUrl || fallbackCover;

const ariaParts = [displayName];
if (isCurrent) ariaParts.push(appState.isPlaying ? 'playing now' : 'paused');
if (durationText) ariaParts.push(durationText);
const ariaLabel = escapeForInlineJs(ariaParts.join(', '));

return `<div class="${queueItemClasses.join(' ')}" draggable="true" data-index="${index}" data-track-id="${safeId}" role="button" tabindex="0" aria-pressed="${isCurrent ? 'true' : 'false'}" aria-label="${ariaLabel}">
    <i class="fas fa-grip-vertical queue-drag-handle" aria-hidden="true"></i>
    <img src="${coverSrc}" class="queue-cover" onerror="this.src='${fallbackCover}'" alt="" role="presentation">
    <div class="queue-info">
        ${badgeText ? `<span class="queue-badge">${badgeText}</span>` : ''}
        <div class="queue-title-primary">
            <span title="${safeName}">${displayName}</span>
        </div>
        <div class="queue-title-secondary" title="${safeSubtitle}">${subtitleText}</div>
    </div>
    <div class="queue-actions-inline">
        <button type="button" class="text-gray-400 hover:text-white p-1.5" onclick="event.stopPropagation();toggleFavorite('${safeId}')" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${isFav ? 'true' : 'false'}">
            <i class="${isFav ? 'fas fa-heart favorite-active' : 'far fa-heart'}"></i>
        </button>
        <button type="button" class="text-gray-400 hover:text-white p-1.5" onclick="event.stopPropagation();removeFromQueue(${index})" title="Remove from queue" aria-label="Remove from queue">
            <i class="fas fa-times text-xs"></i>
        </button>
    </div>
</div>`;
    }
    
    function removeFromQueue(index) {
if (index < 0 || index >= appState.tracks.length) return;
const removedTrack = appState.tracks[index];

// If removing current track, handle it
if (index === appState.currentTrackIndex) {
    if (appState.tracks.length > 1) {
        const nextIndex = index < appState.tracks.length - 1 ? index : index - 1;
        appState.tracks.splice(index, 1);
        appState.currentTrackIndex = Math.max(0, nextIndex - (index < nextIndex ? 1 : 0));
        if (appState.currentTrackIndex < appState.tracks.length) {
            loadTrack(appState.currentTrackIndex, appState.isPlaying);
        }
    } else {
        appState.tracks = [];
        appState.currentTrackIndex = 0;
        if (howlInstance) {
            howlInstance.stop();
            howlInstance.unload();
            howlInstance = null;
        }
        appState.isPlaying = false;
    }
} else {
    appState.tracks.splice(index, 1);
    if (index < appState.currentTrackIndex) {
        appState.currentTrackIndex--;
    }
}

syncOriginalTrackOrder();
saveUserData();
updateAllDisplays();
showToast(`Removed "${removedTrack.name}" from queue`, 'info');
    }
    
    function attachQueueDragHandlers() {
const queueItems = document.querySelectorAll('.queue-item');
queueItems.forEach(item => {
    item.addEventListener('dragstart', (e) => {
        appState.draggedItem = parseInt(item.dataset.index, 10);
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    });
    
    item.addEventListener('dragend', (e) => {
        item.classList.remove('dragging');
        document.querySelectorAll('.queue-item').forEach(i => i.classList.remove('drag-over'));
    });
    
    item.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const targetIndex = parseInt(e.currentTarget.dataset.index);
        if (targetIndex !== appState.draggedItem) {
            document.querySelectorAll('.queue-item').forEach(i => i.classList.remove('drag-over'));
            e.currentTarget.classList.add('drag-over');
        }
    });
    
    item.addEventListener('drop', (e) => {
        e.preventDefault();
        const targetIndex = parseInt(e.currentTarget.dataset.index);
        if (appState.draggedItem !== null && appState.draggedItem !== targetIndex) {
            const draggedTrack = appState.tracks[appState.draggedItem];
            appState.tracks.splice(appState.draggedItem, 1);
            appState.tracks.splice(targetIndex, 0, draggedTrack);
            
            // Update current track index
            if (appState.draggedItem === appState.currentTrackIndex) {
                appState.currentTrackIndex = targetIndex;
            } else if (appState.currentTrackIndex === targetIndex) {
                appState.currentTrackIndex = appState.draggedItem < targetIndex ? appState.currentTrackIndex + 1 : appState.currentTrackIndex - 1;
            } else if (appState.draggedItem < appState.currentTrackIndex && targetIndex >= appState.currentTrackIndex) {
                appState.currentTrackIndex--;
            } else if (appState.draggedItem > appState.currentTrackIndex && targetIndex <= appState.currentTrackIndex) {
                appState.currentTrackIndex++;
            }
            
            syncOriginalTrackOrder();
            saveUserData();
            updateAllDisplays();
        }
        document.querySelectorAll('.queue-item').forEach(i => i.classList.remove('drag-over'));
    });

    item.addEventListener('click', () => {
        const targetIndex = parseInt(item.dataset.index, 10);
        if (Number.isNaN(targetIndex)) return;
        if (targetIndex === appState.currentTrackIndex) {
            if (!appState.isPlaying) {
                playPause(true);
            }
        } else {
            playTrack(targetIndex);
        }
    });

    item.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            const targetIndex = parseInt(item.dataset.index, 10);
            if (Number.isNaN(targetIndex)) return;
            if (targetIndex === appState.currentTrackIndex && !appState.isPlaying) {
                playPause(true);
            } else {
                playTrack(targetIndex);
            }
        }
    });
});
    }

    function clearQueue(options = {}) {
const preserveCurrent = options?.preserveCurrent ?? true;
if (!Array.isArray(appState.tracks) || appState.tracks.length === 0) {
    showToast('Queue is already empty', 'info', 2000);
    return;
}

appState.activeCollectionQueue = null;

if (preserveCurrent) {
    if (appState.tracks.length <= 1) {
        showToast('Nothing else in the queue to clear', 'info', 2000);
        return;
    }
    const currentTrack = appState.tracks[appState.currentTrackIndex];
    appState.tracks = currentTrack ? [currentTrack] : [];
    appState.currentTrackIndex = currentTrack ? 0 : 0;
    syncOriginalTrackOrder({ force: true });
    saveUserData();
    updateAllDisplays();
    showToast('Upcoming tracks cleared', 'info', 2000);
    return;
}

appState.tracks = [];
appState.currentTrackIndex = 0;

if (howlInstance) {
    howlInstance.stop();
    howlInstance.unload();
    howlInstance = null;
}

appState.isPlaying = false;
syncOriginalTrackOrder({ force: true });
saveUserData();
updateAllDisplays();
showToast('Queue cleared', 'info', 2000);
    }

    function toggleQueue(forceOpen) {
const container = getElement('playingQueueContainer');
if (!container) return;

const isOpen = container.classList.contains('queue-open');
const willOpen = typeof forceOpen === 'boolean' ? forceOpen : !isOpen;

if (willOpen && typeof closeLyricsPanel === 'function') {
    closeLyricsPanel();
}

container.classList.toggle('queue-open', willOpen);
container.setAttribute('aria-hidden', willOpen ? 'false' : 'true');
document.body.classList.toggle('queue-open', willOpen);

if (willOpen) {
    renderPlayingQueue();
    requestAnimationFrame(() => {
        if (typeof container.focus === 'function') {
            try {
                container.focus({ preventScroll: true });
            } catch (err) {
                container.focus();
            }
        }
    });
} else {
    container.blur();
}
    }

    function closeQueue() {
toggleQueue(false);
    }

    function openQueue() {
toggleQueue(true);
    }
    
    function showSearchPage() {
hideContextMenu();

// Update active nav state
document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
const searchNav = document.querySelector('[onclick="showSearchPage()"]');
if (searchNav) searchNav.classList.add('active');

document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
const searchInput = getElement('searchInput');
if (searchInput) {
    searchInput.focus();
    if (searchInput.value.trim()) {
        showSearchResults(searchInput.value.trim());
    } else {
        // Show search page with empty state
        let searchPage = getElement('searchResultsPage');
        if (!searchPage) {
            searchPage = document.createElement('div');
            searchPage.id = 'searchResultsPage';
            searchPage.className = 'page-content glass-card p-6';
            getElement('musicPage').parentElement.appendChild(searchPage);
        }
        searchPage.classList.remove('hidden');
        searchPage.innerHTML = `
            <h2 class="text-3xl font-bold mb-6 text-white">Search</h2>
            <p class="text-gray-400">Start typing to search for music, playlists, and more...</p>
        `;
        appState.currentPage = 'search';
    }
}
    }
    
function updateCustomFolders() {
    // Folders section is now replaced with "Your Uploads" which shows add-on manager
    // This function is kept for backward compatibility but does nothing
}
    
    async function updateAddOnManagerPage() {

// Calculate counts for folder cards
const musicCount = appState.tracks?.filter(t => t.category === 'music' || t.file?.includes('add-on/music')).length || 0;
const moviesCount = appState.movies?.length || 0;
const showsCount = Object.keys(appState.shows || {}).length;
const videosCount = appState.videos?.length || 0;
const podcastsCount = appState.podcasts?.length || 0;
const audiobooksCount = appState.audiobooks?.length || 0;
const totalItems = musicCount + moviesCount + showsCount + videosCount + podcastsCount + audiobooksCount;
const screenCount = moviesCount + videosCount + showsCount;
const narrativeCount = podcastsCount + audiobooksCount;
const lastScanTimestamp = appState.lastScanTimestamp || Number(localStorage.getItem('tiio_last_scan'));

const heroTotal = getElement('addOnHeroTotal');
if (heroTotal) {
    heroTotal.textContent = totalItems.toLocaleString();
}
const heroAudio = getElement('addOnHeroAudio');
if (heroAudio) {
    heroAudio.textContent = musicCount.toLocaleString();
}
const heroScreen = getElement('addOnHeroScreen');
if (heroScreen) {
    heroScreen.textContent = screenCount.toLocaleString();
}
const heroNarrative = getElement('addOnHeroNarrative');
if (heroNarrative) {
    heroNarrative.textContent = narrativeCount.toLocaleString();
}
const heroUpdated = getElement('addOnHeroUpdated');
if (heroUpdated) {
    heroUpdated.textContent = lastScanTimestamp && !Number.isNaN(lastScanTimestamp)
        ? new Date(lastScanTimestamp).toLocaleString()
        : 'Never';
}

// Show folder structure
const foldersList = getElement('addOnFoldersList');
if (foldersList) {
    const folders = [
        { name: 'music', label: 'Music', icon: 'fa-music', count: musicCount },
        { name: 'movies', label: 'Movies', icon: 'fa-film', count: moviesCount },
        { name: 'shows', label: 'Shows', icon: 'fa-tv', count: showsCount },
        { name: 'videos', label: 'Videos', icon: 'fa-video', count: videosCount },
        { name: 'podcasts', label: 'Podcasts', icon: 'fa-podcast', count: podcastsCount },
        { name: 'audiobooks', label: 'Audiobooks', icon: 'fa-book-open', count: audiobooksCount }
    ];
    
    foldersList.innerHTML = folders.map(folder => `
        <button type="button" class="addon-card" onclick="openAddOnFolder('${folder.name}')">
            <div class="addon-card__icon">
                <i class="fas ${folder.icon}"></i>
            </div>
            <div class="addon-card__body">
                <div class="addon-card__title">${folder.label}</div>
                <div class="addon-card__meta">${folder.count.toLocaleString()} ${folder.count === 1 ? 'item' : 'items'}</div>
                <div class="addon-card__path">add-on/${folder.name}/</div>
            </div>
            <div class="addon-card__chevron">
                <i class="fas fa-arrow-up-right"></i>
            </div>
        </button>
    `).join('');
}

// Show help files
const helpFiles = getElement('addOnHelpFiles');
if (helpFiles) {
    const guides = [
        { name: 'How to Add Media', file: 'HOW_TO_ADD_MEDIA.md', icon: 'fa-question-circle' },
        { name: 'Folder Structure', file: 'FOLDER_STRUCTURE.md', icon: 'fa-diagram-project' },
        { name: 'Quick Start Guide', file: 'README.txt', icon: 'fa-book' }
    ];
    
    helpFiles.innerHTML = guides.map(guide => {
        const safeFile = escapeForInlineJs(guide.file);
        const safeName = escapeForInlineJs(guide.name);
        return `
        <div class="addon-help-card">
            <div class="addon-help-card__icon">
                <i class="fas ${guide.icon}"></i>
            </div>
            <div class="addon-help-card__body">
                <div class="addon-help-card__title">${guide.name}</div>
                <div class="addon-help-card__meta">${guide.file}</div>
            </div>
            <button type="button" class="addon-help-card__action" onclick="openHelpFile('${safeFile}', '${safeName}')">
                <span>Open</span>
                <i class="fas fa-arrow-right"></i>
            </button>
        </div>
    `;
    }).join('');
}
    }
    
    async function openAddOnFolder(folderName) {
if (window.electron && window.electron.openExternal) {
    try {
        const addOnPath = await resolveAddOnBasePath();
        if (!addOnPath) {
            showToast('Add-on path unavailable in this mode.', 'info');
            return;
        }

        const separator = getPathSeparator();
        const fullPath = folderName ? `${addOnPath}${addOnPath.endsWith(separator) ? '' : separator}${folderName}` : addOnPath;
        await window.electron.openExternal(fullPath);
        showToast(`Opening add-on/${folderName || ''} folder...`, 'info');
    } catch (error) {
        console.error('Error opening folder:', error);
        showToast('Error opening folder', 'error');
    }
} else {
    showToast(`Path: add-on/${folderName || ''}/`, 'info', 5000);
}
    }
    
    async function openHelpFile(fileName, displayName = '') {
const fallbackTitle = displayName || cleanText(fileName.replace(/\.[^.]+$/, '').replace(/[\-_]/g, ' '));
showMarkdownModal(fallbackTitle, '_Loading guide..._', { fileName });

let content = '';
let fullPath = null;
let basePath = null;
const separator = getPathSeparator();

try {
    basePath = await resolveAddOnBasePath();

    if (window.electron && window.electron.readTextFile && basePath) {
        fullPath = `${basePath}${basePath.endsWith(separator) ? '' : separator}${fileName}`;
        const exists = await window.electron.exists(fullPath);
        if (!exists) {
            throw new Error('Guide not found on disk');
        }
        content = await window.electron.readTextFile(fullPath);
        showMarkdownModal(fallbackTitle, content, { fileName, fullPath });
        return;
    }

    const response = await fetch(`add-on/${fileName}`);
    if (!response.ok) {
        throw new Error(`Guide fetch failed: ${response.status}`);
    }
    content = await response.text();
    showMarkdownModal(fallbackTitle, content, { fileName, webPath: `add-on/${fileName}` });
    } catch (error) {
        console.error('Error opening help file:', error);
    closeMarkdownModal();
    showToast('Unable to display guide inside the app. Opening externally...', 'error');

    try {
        if (window.electron && window.electron.openExternal) {
            if (!fullPath) {
                basePath = basePath || await resolveAddOnBasePath();
                if (basePath) {
                    fullPath = `${basePath}${basePath.endsWith(separator) ? '' : separator}${fileName}`;
                }
            }
            if (fullPath) {
                await window.electron.openExternal(fullPath);
                return;
            }
        }
    } catch (fallbackError) {
        console.error('Failed external open fallback:', fallbackError);
    }

    window.open(`add-on/${fileName}`, '_blank');
}
    }
    
    function updateCustomPlaylists() {
const container = getElement('customPlaylists');
if (!container) return;

const allPlaylists = appState.playlists || {};
const orderedNames = (Array.isArray(appState.playlistOrder) && appState.playlistOrder.length
    ? appState.playlistOrder
    : Object.keys(allPlaylists))
    .filter(name => allPlaylists[name]);

if (!orderedNames.length) {
    container.innerHTML = '<p class="text-xs text-gray-500 text-center py-2">No playlists created yet</p>';
    return;
}

const rows = orderedNames.map(name => {
    const playlist = allPlaylists[name];
    const trackIds = Array.isArray(playlist.tracks) ? playlist.tracks : [];
    const trackCount = trackIds.length;
    const durationSeconds = trackCount ? calculatePlaylistDuration(trackIds) : 0;
    if (playlist.duration !== durationSeconds) {
        playlist.duration = durationSeconds;
    }
    const durationLabel = durationSeconds ? formatDurationLong(durationSeconds) : '0 min';
    const metaLabel = trackCount
        ? `${trackCount} ${trackCount === 1 ? 'song' : 'songs'} \u2022 ${durationLabel}`
        : 'Empty playlist';
    const coverUrl = playlist.cover
        ? (typeof playlist.cover === 'string' && playlist.cover.startsWith('data:') ? playlist.cover : toFileUrl(playlist.cover))
        : '';
    const safeCoverUrl = coverUrl ? coverUrl.replace(/'/g, "\\'") : '';
    const fallbackInitial = name.charAt(0).toUpperCase();
    const escapedName = escapeForInlineJs(name);
    const isActive = appState.activePlaylist === name;

    return `
    <div class="playlist-nav-item group${isActive ? ' playlist-nav-item--active' : ''}" draggable="true" data-playlist="${escapedName}">
        <button type="button" class="playlist-nav-button${isActive ? ' playlist-nav-button--active' : ''}" onclick="showPage('customPlaylist_${escapedName}')">
            <div class="playlist-nav-cover ${coverUrl ? '' : 'playlist-nav-cover--fallback'}"${coverUrl ? ` style="background-image: url('${safeCoverUrl}')" ` : ''}>
                ${coverUrl ? '' : `<span>${fallbackInitial}</span>`}
            </div>
            <div class="playlist-nav-meta">
                <span class="playlist-nav-title">${name}</span>
                <span class="playlist-nav-subtitle">${metaLabel}</span>
            </div>
            <span class="playlist-nav-actions opacity-0 group-hover:opacity-100" role="button" tabindex="0" aria-label="Playlist options" onclick="event.preventDefault(); event.stopPropagation(); openPlaylistOptions(event, '${escapedName}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault(); event.stopPropagation(); openPlaylistOptions(event, '${escapedName}');}">
            <i class="fas fa-ellipsis-h"></i>
            </span>
        </button>
    </div>`;
}).join('');

container.innerHTML = rows;
attachPlaylistNavHandlers();
    }

    function attachPlaylistNavHandlers() {
const items = document.querySelectorAll('.playlist-nav-item');
items.forEach(item => {
    const playlistName = item.dataset.playlist;
    item.addEventListener('dragstart', (event) => {
        appState.draggedPlaylist = playlistName;
        item.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
    });

    item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        appState.draggedPlaylist = null;
        document.querySelectorAll('.playlist-nav-item').forEach(node => node.classList.remove('drag-over'));
    });

    item.addEventListener('dragover', (event) => {
        event.preventDefault();
        const targetName = item.dataset.playlist;
        if (targetName && targetName !== appState.draggedPlaylist) {
            document.querySelectorAll('.playlist-nav-item').forEach(node => node.classList.remove('drag-over'));
            item.classList.add('drag-over');
        }
    });

    item.addEventListener('drop', (event) => {
        event.preventDefault();
        const targetName = item.dataset.playlist;
        const draggedName = appState.draggedPlaylist;
        if (!draggedName || !targetName || draggedName === targetName) {
            return;
        }
        const order = Array.isArray(appState.playlistOrder) ? [...appState.playlistOrder] : [];
        const fromIndex = order.indexOf(draggedName);
        const toIndex = order.indexOf(targetName);
        if (fromIndex === -1 || toIndex === -1) {
            return;
        }
        order.splice(fromIndex, 1);
        order.splice(toIndex, 0, draggedName);
        appState.playlistOrder = order;
        appState.draggedPlaylist = null;
        document.querySelectorAll('.playlist-nav-item').forEach(node => node.classList.remove('drag-over'));
        saveUserData();
        updateCustomPlaylists();
    });
});
    }

    function calculatePlaylistDuration(trackIds = []) {
if (!Array.isArray(trackIds) || trackIds.length === 0) {
    return 0;
}
return trackIds.reduce((total, trackId) => {
    const media = getMediaById(trackId);
    return total + getMediaDuration(media);
}, 0);
    }

    function updatePlaylistCoverDisplay(playlistName, playlist) {
const coverContainer = getElement('dynamicPlaylistCover');
const coverInitial = getElement('dynamicPlaylistCoverInitial');
const coverImage = getElement('dynamicPlaylistCoverImage');
const heroEl = getElement('dynamicPlaylistHero');
if (!coverContainer) return;

if (playlist?.cover) {
    const coverSource = typeof playlist.cover === 'string' && playlist.cover.startsWith('data:')
        ? playlist.cover
        : toFileUrl(playlist.cover);
    if (coverImage) {
        coverImage.src = coverSource;
        coverImage.classList.remove('hidden');
    }
    if (coverInitial) coverInitial.classList.add('hidden');
    
    // Extract dominant color from cover for hero background (simplified - use gradient)
    if (heroEl) {
        heroEl.style.background = 'linear-gradient(180deg, rgba(83,83,83,1) 0%, rgba(18,18,18,1) 100%)';
    }
} else {
    if (coverImage) {
        coverImage.src = '';
        coverImage.classList.add('hidden');
    }
    if (coverInitial) {
        coverInitial.textContent = (playlistName || 'PL').slice(0, 2).toUpperCase();
        coverInitial.classList.remove('hidden');
    }
    
    // Default gradient background
    if (heroEl) {
        heroEl.style.background = 'linear-gradient(180deg, rgba(83,83,83,1) 0%, rgba(18,18,18,1) 100%)';
    }
}
    }

    function createPlaylistTrackRow(track, trackId, index, playlistName, isCurrent) {
const safePlaylist = escapeForInlineJs(playlistName);
const safeTrackId = escapeForInlineJs(trackId);
const playlist = appState.playlists?.[playlistName] || {};
const title = track.displayName || track.name || 'Untitled';
const artist = track.artist || track.album || track.seriesName || 'Unknown Artist';
const trackKey = String(trackId);
const addedAt = playlist.addedAtMap?.[trackKey] || track.addedAt || track.metadata?.addedAt || playlist.createdAt || null;
const addedDate = addedAt ? new Date(addedAt).toLocaleDateString() : '\u2014';
const durationText = formatDurationCompact(getMediaDuration(track));
const coverUrl = track.coverUrl || generateCover(title, 0);
const isPlaying = isCurrent && appState.isPlaying;

// Find track index in current queue for play action
const pIdx = appState.tracks.findIndex(t => t.id === trackId);
const playAction = pIdx >= 0 ? `playTrack(${pIdx})` : `addToQueue('${safeTrackId}'); playTrack(${appState.tracks.length})`;

return `
    <div class="spotify-track-row group${isCurrent ? ' spotify-track-row--active' : ''}" draggable="true" data-index="${index}" data-track-id="${safeTrackId}" onclick="${playAction}">
        <div class="spotify-track-number">
            ${isPlaying ? '<i class="fas fa-volume-up text-primary"></i>' : `<span>${index + 1}</span>`}
        </div>
        <div class="spotify-track-info min-w-0">
            <div class="flex items-center gap-3 min-w-0 flex-1">
                <div class="spotify-track-cover">
                    <img src="${coverUrl}" alt="" class="rounded flex-shrink-0 object-cover" onerror="this.src='${generateCover(title, 0)}'">
                    <button class="spotify-track-cover-play" onclick="event.stopPropagation(); ${playAction}">
                        <i class="fas fa-play"></i>
                    </button>
                </div>
                <div class="min-w-0 flex-1">
                    <div class="spotify-track-title${isCurrent ? ' text-primary' : ''}">${title}</div>
                    <div class="spotify-track-artist">${artist}</div>
                </div>
            </div>
        </div>
        <div class="spotify-track-duration text-right">
            <span class="text-white/60">${durationText}</span>
        </div>
        <div class="spotify-track-date text-right">
            <span class="spotify-track-date-text">${addedDate}</span>
            <button class="spotify-track-remove opacity-0 group-hover:opacity-100" onclick="event.stopPropagation(); removeTrackFromPlaylist('${safePlaylist}', '${safeTrackId}', event)" title="Remove from playlist">
                <i class="fas fa-times text-white/60 hover:text-white"></i>
            </button>
        </div>
    </div>
`;
    }

    function attachPlaylistTrackDragHandlers(playlistName) {
const container = getElement('dynamicPlaylistTracks');
if (!container) return;
const rows = container.querySelectorAll('.spotify-track-row');
rows.forEach(row => {
    row.addEventListener('dragstart', (event) => {
        appState.draggedPlaylistTrackIndex = parseInt(row.dataset.index, 10);
        row.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
    });

    row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        appState.draggedPlaylistTrackIndex = null;
        container.querySelectorAll('.spotify-track-row').forEach(item => item.classList.remove('drag-over'));
    });

    row.addEventListener('dragover', (event) => {
        event.preventDefault();
        const targetIndex = parseInt(row.dataset.index, 10);
        if (targetIndex !== appState.draggedPlaylistTrackIndex) {
            container.querySelectorAll('.spotify-track-row').forEach(item => item.classList.remove('drag-over'));
            row.classList.add('drag-over');
        }
    });

    row.addEventListener('drop', (event) => {
        event.preventDefault();
        const targetIndex = parseInt(row.dataset.index, 10);
        const fromIndex = appState.draggedPlaylistTrackIndex;
        if (fromIndex === null || fromIndex === targetIndex) {
            return;
        }
        reorderPlaylistTracks(playlistName, fromIndex, targetIndex);
        appState.draggedPlaylistTrackIndex = null;
    });
});
    }

    function reorderPlaylistTracks(playlistName, fromIndex, toIndex) {
const playlist = appState.playlists[playlistName];
if (!playlist || !Array.isArray(playlist.tracks)) return;
const tracks = [...playlist.tracks];
const [moved] = tracks.splice(fromIndex, 1);
tracks.splice(toIndex, 0, moved);
playlist.tracks = tracks;
playlist.updatedAt = Date.now();
saveUserData();
updateDynamicPlaylistPage(playlistName);
updateCustomPlaylists();
    }

    function removeTrackFromPlaylist(playlistName, trackId, event) {
event?.stopPropagation?.();
const playlist = appState.playlists[playlistName];
if (!playlist || !Array.isArray(playlist.tracks)) return;
const index = playlist.tracks.indexOf(trackId);
if (index === -1) return;
playlist.tracks.splice(index, 1);
playlist.updatedAt = Date.now();
playlist.duration = calculatePlaylistDuration(playlist.tracks);
    if (playlist.addedAtMap && typeof playlist.addedAtMap === 'object') {
delete playlist.addedAtMap[String(trackId)];
    }
saveUserData();
updateDynamicPlaylistPage(playlistName);
updateCustomPlaylists();
showToast('Removed track from playlist.', 'info', 2000);
    }

    function openPlaylistOptions(event, playlistName) {
event?.stopPropagation?.();
const targetName = playlistName || appState.activePlaylistOptions || appState.activePlaylist;
if (!targetName || !appState.playlists[targetName]) return;
appState.activePlaylistOptions = targetName;
const menu = getElement('playlistOptionsMenu');
if (!menu) return;

const rect = event?.currentTarget?.getBoundingClientRect?.() || { top: 100, right: 100, bottom: 120, left: 80, width: 0, height: 0 };

const wasHidden = menu.classList.contains('hidden');
if (wasHidden) {
    menu.classList.remove('hidden');
    menu.style.visibility = 'hidden';
}
const menuRect = menu.getBoundingClientRect();
const menuWidth = menuRect.width || 220;
const menuHeight = menuRect.height || 180;
if (wasHidden) {
    menu.style.visibility = '';
    menu.classList.add('hidden');
}

let left = rect.right - menuWidth;
if (left < 16) left = rect.left;
if (left < 16) left = 16;

let top = rect.bottom + 8;
if (top + menuHeight > window.innerHeight - 16) {
    top = rect.top - menuHeight - 8;
}
if (top < 16) top = 16;

menu.style.left = `${left}px`;
menu.style.top = `${top}px`;
menu.classList.remove('hidden');
    }

    function closePlaylistOptions() {
const menu = getElement('playlistOptionsMenu');
if (menu) menu.classList.add('hidden');
    }

    function promptRenamePlaylist() {
const playlistName = appState.activePlaylistOptions || appState.activePlaylist;
const playlist = appState.playlists[playlistName];
if (!playlist) return;
closePlaylistOptions();
const newNameRaw = prompt('Rename playlist', playlistName);
if (newNameRaw === null) return;
const newName = cleanText(newNameRaw.trim());
if (!newName) {
    showToast('Playlist name cannot be empty.', 'error');
    return;
}
if (newName === playlistName) return;
if (appState.playlists[newName]) {
    showToast('A playlist with that name already exists.', 'error');
    return;
}

delete appState.playlists[playlistName];
appState.playlists[newName] = playlist;
playlist.updatedAt = Date.now();
appState.playlistOrder = (appState.playlistOrder || []).map(name => name === playlistName ? newName : name);
appState.activePlaylistOptions = newName;
appState.activePlaylist = newName;

saveUserData();
updateCustomPlaylists();
showToast(`Playlist renamed to "${newName}"`, 'success');
if (appState.currentPage === `customPlaylist_${playlistName}`) {
    showPage(`customPlaylist_${newName}`);
}
    }

    function openPlaylistDetailsModal(playlistName) {
const targetName = playlistName || appState.activePlaylistOptions || appState.activePlaylist;
const playlist = appState.playlists[targetName];
if (!playlist) return;
closePlaylistOptions();
appState.activePlaylistOptions = targetName;
const modal = getElement('playlistDetailsModal');
if (!modal) return;
const titleInput = getElement('playlistDetailsTitle');
const descriptionInput = getElement('playlistDetailsDescription');
if (titleInput) titleInput.value = targetName;
if (descriptionInput) descriptionInput.value = playlist.description || '';
updatePlaylistDetailsCoverPreview(playlist.cover, targetName);
modal.classList.replace('modal-hidden', 'modal-visible');
    }

    function closePlaylistDetailsModal() {
const modal = getElement('playlistDetailsModal');
if (modal) modal.classList.replace('modal-visible', 'modal-hidden');
    }

    function updatePlaylistDetailsCoverPreview(coverPath, playlistName) {
const preview = getElement('playlistDetailsCoverPreview');
if (!preview) return;
if (coverPath) {
    const resolvedCover = typeof coverPath === 'string' && coverPath.startsWith('data:')
        ? coverPath
        : toFileUrl(coverPath);
    preview.style.backgroundImage = `url('${resolvedCover}')`;
    preview.style.backgroundSize = 'cover';
    preview.style.backgroundPosition = 'center';
    preview.innerHTML = '';
} else {
    preview.style.backgroundImage = 'none';
    preview.innerHTML = '<span>No Cover</span>';
}
preview.dataset.playlist = playlistName || appState.activePlaylistOptions || '';
    }

    function savePlaylistDetails() {
const playlistName = appState.activePlaylistOptions || appState.activePlaylist;
const playlist = appState.playlists[playlistName];
if (!playlist) return;
const titleInput = getElement('playlistDetailsTitle');
const descriptionInput = getElement('playlistDetailsDescription');
const newName = cleanText(titleInput?.value?.trim() || playlistName);
const newDescription = descriptionInput?.value?.trim() || '';

if (!newName) {
    showToast('Playlist name cannot be empty.', 'error');
    return;
}

if (newName !== playlistName && appState.playlists[newName]) {
    showToast('A playlist with that name already exists.', 'error');
    return;
}

delete appState.playlists[playlistName];
playlist.description = newDescription;
playlist.updatedAt = Date.now();
appState.playlists[newName] = playlist;
appState.playlistOrder = (appState.playlistOrder || []).map(name => name === playlistName ? newName : name);
appState.activePlaylistOptions = newName;
appState.activePlaylist = newName;

saveUserData();
updateCustomPlaylists();
updateDynamicPlaylistPage(newName);
closePlaylistDetailsModal();
showToast('Playlist details updated.', 'success');
if (appState.currentPage === `customPlaylist_${playlistName}`) {
    showPage(`customPlaylist_${newName}`);
}
    }

    function openPlaylistCoverEditor(event) {
event?.preventDefault?.();
event?.stopPropagation?.();
changePlaylistCover({ fromDetails: true });
    }

    function handlePlaylistCoverKey(event) {
if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openPlaylistCoverEditor(event);
}
    }

    async function changePlaylistCover(options = {}) {
const { fromDetails = false } = options;
const playlistName = appState.activePlaylistOptions || appState.activePlaylist;
const playlist = appState.playlists[playlistName];
if (!playlist) return;

const handleCoverUpdate = (coverValue) => {
    playlist.cover = coverValue;
    playlist.updatedAt = Date.now();
    saveUserData();
    updatePlaylistCoverDisplay(playlistName, playlist);
    updateCustomPlaylists();
    if (fromDetails) {
        updatePlaylistDetailsCoverPreview(coverValue, playlistName);
    }
    showToast('Playlist cover updated.', 'success');
};

closePlaylistOptions();

if (window.electron?.importPlaylistCover) {
const basePath = await resolveAddOnBasePath();
if (!basePath) {
    showToast('Unable to resolve add-on folder for covers.', 'error');
    return;
}

try {
    const newCoverPath = await window.electron.importPlaylistCover({ basePath, playlistId: slugify(playlistName) });
    if (!newCoverPath) {
        return;
    }

    if (playlist.cover && playlist.cover !== newCoverPath) {
        await window.electron.removePlaylistCover?.(playlist.cover);
    }

        handleCoverUpdate(newCoverPath);
} catch (error) {
    console.error('Playlist cover update failed:', error);
    showToast('Failed to update playlist cover.', 'error');
}
    return;
}

const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = 'image/*';
fileInput.style.display = 'none';

fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.remove();
    if (!file) {
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        const result = event.target?.result;
        if (typeof result !== 'string') {
            showToast('Failed to read cover image.', 'error');
            return;
        }
        handleCoverUpdate(result);
    };
    reader.onerror = () => {
        showToast('Failed to read cover image.', 'error');
    };
    reader.readAsDataURL(file);
});

document.body.appendChild(fileInput);
fileInput.click();
    }

    async function removePlaylistCover() {
const playlistName = appState.activePlaylistOptions || appState.activePlaylist;
const playlist = appState.playlists[playlistName];
if (!playlist || !playlist.cover) {
    showToast('No cover set for this playlist.', 'info');
    return;
}

try {
    if (playlist.cover && !String(playlist.cover).startsWith('data:')) {
    await window.electron?.removePlaylistCover?.(playlist.cover);
    }
} catch (error) {
    console.warn('Failed to remove playlist cover file:', error);
}

playlist.cover = '';
playlist.updatedAt = Date.now();
saveUserData();
updatePlaylistCoverDisplay(playlistName, playlist);
updatePlaylistDetailsCoverPreview('', playlistName);
updateCustomPlaylists();
showToast('Playlist cover removed.', 'info');
    }

    function openTrackCoverModal(trackId) {
if (!trackId) return;
if (!window.electron?.importTrackCover) {
    showToast('Cover uploads are only available in the desktop app.', 'info');
    return;
}

const track = getMediaById(trackId);
if (!track) {
    showToast('Track not found.', 'error');
    return;
}

const previousPath = appState.trackCovers?.[trackId] || '';
const previewUrl = previousPath ? toFileUrl(previousPath) : track.coverUrl;
const state = {
    trackId,
    trackName: track.name || 'Unknown Track',
    artist: track.artist || '',
    previousPath,
    selectedPath: previousPath,
    previewUrl,
    defaultUrl: track.originalCoverUrl || track.coverUrl,
    removeRequested: false,
    isDirty: false,
    initials: (track.name || 'A').slice(0, 2).toUpperCase(),
    importedPaths: []
};

appState.pendingTrackCover = state;
updateTrackCoverModalUI();

const modal = getElement('trackCoverModal');
if (modal) {
    modal.classList.replace('modal-hidden', 'modal-visible');
}
    }

    async function closeTrackCoverModal(options = {}) {
const state = appState.pendingTrackCover;
if (state && Array.isArray(state.importedPaths) && state.importedPaths.length) {
    const keepSelected = options?.keepSelected && !state.removeRequested && state.selectedPath;
    const keepPath = keepSelected ? state.selectedPath : null;
    const pendingRemoval = state.importedPaths.filter(path => path && path !== keepPath);
    for (const path of pendingRemoval) {
        try {
            await window.electron?.removeTrackCover?.(path);
        } catch (error) {
            console.warn('Failed to clean up temporary cover:', error);
        }
    }
}

const modal = getElement('trackCoverModal');
if (modal) {
    modal.classList.replace('modal-visible', 'modal-hidden');
}
appState.pendingTrackCover = null;
    }

    function updateTrackCoverModalUI() {
const state = appState.pendingTrackCover;
if (!state) return;

const previewEl = getElement('trackCoverPreview');
const subtitleEl = getElement('trackCoverSubtitle');
const statusEl = getElement('trackCoverStatus');
const fileNameEl = getElement('trackCoverFileName');
const removeBtn = getElement('trackCoverRemoveBtn');
const saveBtn = getElement('trackCoverSaveBtn');

if (subtitleEl) {
    subtitleEl.textContent = state.artist ? `${state.trackName} \u2022 ${state.artist}` : state.trackName;
}

if (previewEl) {
    if (state.previewUrl) {
        previewEl.style.backgroundImage = `url('${state.previewUrl}')`;
        previewEl.textContent = '';
    } else {
        previewEl.style.backgroundImage = 'none';
        previewEl.textContent = state.initials || '\u266b';
    }
}

if (statusEl) {
    if (state.removeRequested) {
        statusEl.textContent = 'Default cover will be used';
    } else if (state.selectedPath && state.selectedPath !== state.previousPath) {
        statusEl.textContent = 'New cover selected';
    } else if (state.previousPath) {
        statusEl.textContent = 'Custom cover in use';
    } else {
        statusEl.textContent = 'Generated cover in use';
    }
}

if (fileNameEl) {
    const currentPath = state.removeRequested ? '' : state.selectedPath;
    fileNameEl.textContent = currentPath ? currentPath.split(/[\\\/]/).pop() : '';
}

if (removeBtn) {
    const disable = !state.previousPath;
    removeBtn.disabled = disable;
    removeBtn.classList.toggle('opacity-50', disable);
    removeBtn.style.opacity = disable ? '0.4' : '1';
    removeBtn.style.pointerEvents = disable ? 'none' : 'auto';
}

if (saveBtn) {
    saveBtn.disabled = !state.isDirty;
}
    }

    async function selectTrackCoverFile() {
const state = appState.pendingTrackCover;
if (!state) return;

if (!window.electron?.importTrackCover) {
    showToast('Cover uploads are only available in the desktop app.', 'info');
    return;
}

const basePath = await resolveAddOnBasePath();
if (!basePath) {
    showToast('Unable to resolve add-on folder for covers.', 'error');
    return;
}

try {
    const newCoverPath = await window.electron.importTrackCover({ basePath, trackId: slugify(state.trackId || state.trackName) });
    if (!newCoverPath) {
        return;
    }

    state.importedPaths = Array.isArray(state.importedPaths) ? state.importedPaths : [];
    state.importedPaths.push(newCoverPath);
    state.selectedPath = newCoverPath;
    state.previewUrl = toFileUrl(newCoverPath);
    state.removeRequested = false;
    state.isDirty = newCoverPath !== state.previousPath;
    updateTrackCoverModalUI();
} catch (error) {
    console.error('Track cover selection failed:', error);
    showToast('Failed to import cover image.', 'error');
}
    }

    function resetTrackCoverSelection() {
const state = appState.pendingTrackCover;
if (!state) return;

state.selectedPath = '';
state.previewUrl = state.defaultUrl || '';
state.removeRequested = Boolean(state.previousPath);
state.isDirty = state.removeRequested;
updateTrackCoverModalUI();
    }

    async function saveTrackCoverSelection() {
const state = appState.pendingTrackCover;
if (!state) {
    await closeTrackCoverModal();
    return;
}

if (!state.isDirty) {
    await closeTrackCoverModal();
    return;
}

const trackId = state.trackId;
const previousPath = state.previousPath;

try {
    if (state.removeRequested) {
        if (previousPath) {
            await window.electron?.removeTrackCover?.(previousPath);
        }
        if (appState.trackCovers) {
            delete appState.trackCovers[trackId];
        }
    } else if (state.selectedPath) {
        if (!appState.trackCovers) appState.trackCovers = {};
        if (previousPath && previousPath !== state.selectedPath) {
            await window.electron?.removeTrackCover?.(previousPath);
        }
        appState.trackCovers[trackId] = state.selectedPath;
    }

    applyTrackCoverOverrides();
    await saveUserData();
    updateAllDisplays();
    showToast('Track cover updated.', 'success');
    await closeTrackCoverModal({ keepSelected: !state.removeRequested && Boolean(state.selectedPath) });
} catch (error) {
    console.error('Track cover update failed:', error);
    showToast('Failed to update track cover.', 'error');
    await closeTrackCoverModal();
}
    }

    function openPlaylistAddTracksModal(playlistName) {
const targetName = playlistName || appState.activePlaylistOptions || appState.activePlaylist;
const playlist = appState.playlists[targetName];
if (!playlist) return;
closePlaylistOptions();
appState.activePlaylistOptions = targetName;

const currentIds = new Set(playlist.tracks || []);
const available = appState.allMedia
    .filter(media => media && media.type !== 'video' && media.category !== 'video')
    .filter(media => {
        const id = media.globalId || media.id;
        return id && !currentIds.has(id);
    })
    .map(media => ({
        id: media.globalId || media.id,
        title: media.displayName || media.name || 'Untitled',
        artist: media.artist || media.album || media.seriesName || 'Unknown Artist',
        duration: getMediaDuration(media),
        media
    }));

appState.playlistAddTracks = {
    playlistName: targetName,
    tracks: available,
    filtered: available
};

const titleSpan = getElement('playlistAddTracksTitle');
if (titleSpan) titleSpan.textContent = targetName;
const subtitle = getElement('playlistAddTracksSubtitle');
if (subtitle) subtitle.textContent = `${available.length} track${available.length === 1 ? '' : 's'} available`;
const searchInput = getElement('playlistAddTracksSearch');
if (searchInput) {
    searchInput.value = '';
    setTimeout(() => searchInput.focus(), 0);
}

renderPlaylistAddTracksList();
const modal = getElement('playlistAddTracksModal');
if (modal) modal.classList.replace('modal-hidden', 'modal-visible');
    }

    function closePlaylistAddTracksModal() {
const modal = getElement('playlistAddTracksModal');
if (modal) modal.classList.replace('modal-visible', 'modal-hidden');
appState.playlistAddTracks = null;
    }

    function renderPlaylistAddTracksList() {
const state = appState.playlistAddTracks;
const listEl = getElement('playlistAddTracksList');
if (!state || !listEl) return;

if (!state.filtered.length) {
    listEl.innerHTML = getEmptyStateHTML({
        icon: 'fas fa-music',
        title: 'No tracks match your search',
        message: 'Try a different keyword or clear your filter.',
        extraClasses: 'py-16'
    });
    return;
}

listEl.innerHTML = state.filtered.map(item => {
    const safeId = escapeForInlineJs(item.id);
    const cover = item.media?.coverUrl || generateCover(item.title, 0);
    return `
        <div class="app-modal__list-item" onclick="addTrackToPlaylistFromModal('${safeId}')">
            <div class="app-modal__list-item-info">
                <div class="app-modal__list-item-icon"><img src="${cover}" alt="" class="w-full h-full object-cover rounded-lg"></div>
                <div class="app-modal__list-item-text">
                    <div class="app-modal__list-item-title">${item.title}</div>
                    <div class="app-modal__list-item-subtitle">${item.artist}</div>
                </div>
                </div>
            <div class="app-modal__list-item-meta">
                <span>${formatDurationCompact(item.duration)}</span>
                <button type="button" class="app-modal__pill-btn" onclick="event.stopPropagation(); addTrackToPlaylistFromModal('${safeId}')">Add</button>
            </div>
        </div>
    `;
}).join('');
    }

    function filterPlaylistAddTracks() {
const state = appState.playlistAddTracks;
if (!state) return;
const searchInput = getElement('playlistAddTracksSearch');
const query = searchInput?.value?.toLowerCase() || '';
if (!query) {
    state.filtered = state.tracks;
} else {
    state.filtered = state.tracks.filter(item => (
        item.title.toLowerCase().includes(query) ||
        (item.artist && item.artist.toLowerCase().includes(query))
    ));
}
renderPlaylistAddTracksList();
    }

    function addTrackToPlaylistFromModal(trackId) {
const state = appState.playlistAddTracks;
if (!state) return;
addTrackToPlaylistAndStay(state.playlistName, trackId);
const remaining = state.tracks.filter(item => item.id !== trackId);
state.tracks = remaining;
state.filtered = remaining;
renderPlaylistAddTracksList();
const subtitle = getElement('playlistAddTracksSubtitle');
if (subtitle) subtitle.textContent = `${remaining.length} track${remaining.length === 1 ? '' : 's'} available`;
    }

    function addTrackToPlaylistAndStay(playlistName, trackId) {
const playlist = appState.playlists[playlistName];
if (!playlist) return;
if (!Array.isArray(playlist.tracks)) {
    playlist.tracks = Array.isArray(playlist) ? [...playlist] : [];
}
if (playlist.tracks.includes(trackId)) {
    showToast('Track already in playlist.', 'info');
    return;
}
playlist.tracks.push(trackId);
    if (!playlist.addedAtMap || typeof playlist.addedAtMap !== 'object') {
playlist.addedAtMap = {};
    }
    playlist.addedAtMap[String(trackId)] = Date.now();
playlist.updatedAt = Date.now();
playlist.duration = calculatePlaylistDuration(playlist.tracks);
saveUserData();
updateDynamicPlaylistPage(playlistName);
updateCustomPlaylists();
showToast('Track added to playlist!', 'success', 2000);
    }

    function playPlaylist() {
const playlistName = appState.activePlaylist || appState.activePlaylistOptions;
const playlist = appState.playlists[playlistName];
if (!playlist) {
    showToast('Select a playlist first.', 'info');
    return;
}
const trackIds = playlist.tracks || [];
if (!trackIds.length) {
    showToast('Playlist is empty.', 'info');
    return;
}
const tracks = trackIds.map(id => getMediaById(id)).filter(Boolean);
if (!tracks.length) {
    showToast('No playable tracks in this playlist.', 'error');
    return;
}
appState.tracks = [...tracks];
appState.originalTrackOrder = [...tracks];
appState.currentTrackIndex = 0;
appState.isShuffled = false;
saveUserData();
loadTrack(0, true);
updateShuffleUI();
updateAllDisplays();
showToast(`Playing "${playlistName}"`, 'success');
    }

    function shuffleCurrentPlaylist() {
const playlistName = appState.activePlaylist || appState.activePlaylistOptions;
const playlist = appState.playlists[playlistName];
if (!playlist) {
    showToast('Select a playlist first.', 'info');
    return;
}
const trackIds = playlist.tracks || [];
if (trackIds.length === 0) {
    showToast('Playlist is empty.', 'info');
    return;
}
const tracks = trackIds.map(id => getMediaById(id)).filter(Boolean);
if (!tracks.length) {
    showToast('No playable tracks in this playlist.', 'error');
    return;
}
const originalOrder = [...tracks];
const shuffled = shuffleArray(tracks);
appState.tracks = shuffled;
appState.originalTrackOrder = originalOrder;
appState.currentTrackIndex = 0;
appState.isShuffled = true;
loadTrack(0, true);
updateShuffleUI();
saveUserData();
updateAllDisplays();
showToast(`Shuffling "${playlistName}"`, 'success');
    }

    document.addEventListener('click', (event) => {
if (!event.target.closest('#playlistOptionsMenu') && !event.target.closest('.playlist-nav-actions')) {
    closePlaylistOptions();
}
    });

    window.addEventListener('keydown', (event) => {
if (event.key === 'Escape') {
    closePlaylistOptions();
    closePlaylistDetailsModal();
    closePlaylistAddTracksModal();
}
    });

