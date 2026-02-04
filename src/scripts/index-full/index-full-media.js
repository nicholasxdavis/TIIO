// --- MEDIA SCANNING ---
async function scanMediaLibrary() {
let loadingToast = null;
const dismissLoadingToast = () => {
    if (loadingToast && loadingToast.parentNode) {
        loadingToast.classList.replace('animate__fadeInRight', 'animate__fadeOutRight');
        loadingToast.addEventListener('animationend', () => loadingToast.remove(), { once: true });
    }
};
loadingToast = showToast('Scanning media library...', 'info', 999999);

try {
    const mediaFiles = {
        music: [],
        videos: [],
        movies: [],
        shows: {},
        audiobooks: [],
        podcasts: [],
        audiobookChapters: [],
        podcastEpisodes: []
    };
    const podcastCollectionsMap = new Map();
    const audiobookCollectionsMap = new Map();
    const podcastSingles = [];
    const audiobookSingles = [];

// 1. SCAN ADD-ON FOLDER (Primary source for users)
if (window.electron && window.electron.scanFolder) {
    try {
        
        const addOnPath = await resolveAddOnBasePath();
        if (!addOnPath) {
            console.warn('Add-on folder path could not be resolved.');
            throw new Error('Add-on folder path could not be resolved.');
        }
        
        
        const allExtensions = [
            ...MEDIA_TYPES.audio,
            ...MEDIA_TYPES.video,
            ...MEDIA_TYPES.audiobook,
            ...MEDIA_TYPES.podcast
        ];
        
        const addOnFiles = await window.electron.scanFolder(addOnPath, allExtensions);
        
        // Validate and categorize each file
        let validFiles = 0;
        let skippedFiles = 0;
        
        for (let index = 0; index < addOnFiles.length; index++) {
            const file = addOnFiles[index];
            // Validate file exists and has proper extension
            if (!file || !file.path || !file.name) {
                console.warn('Invalid file object:', file);
                skippedFiles++;
                continue;
            }
            
            const categorization = categorizeMediaFile(file.path, file.name);
            if (!categorization) {
                console.warn(`Skipped uncategorized file: ${file.name}`);
                skippedFiles++;
                continue;
            }
            
            validFiles++;
            
            const parsed = parseArtistAndTitle(file.name);
            const mediaId = `addon-${index}`;
            
            // Use direct file path - Electron handles it properly
            const embeddedCover = file.embeddedCover || null;
            const title = parsed.title || cleanFileName(file.name);
            const baseTitle = parsed.baseTitle || cleanFileName(file.name);
            const displayArtist = parsed.artist || parsed.primaryArtist || 'Unknown Artist';
            const primaryArtistName = parsed.primaryArtist || displayArtist;
            const coverFallback = title ? generateCover(title, index) : generateCover(file.name, index);
            const coverSource = embeddedCover ? 'embedded' : 'generated';
            const mediaItem = {
                id: mediaId,
                name: title,
                displayName: title,
                baseTitle,
                artist: displayArtist,
                primaryArtist: primaryArtistName,
                featuredArtists: parsed.featuredArtists || [],
                normalizedTitle: baseTitle,
                normalizedArtist: primaryArtistName,
                file: file.path,
                type: categorization.type,
                category: categorization.category,
                duration: 0,
                coverUrl: embeddedCover || coverFallback,
                coverSource,
                originalCoverUrl: embeddedCover || coverFallback,
                originalCoverSource: coverSource
            };

            const mediaKey = getMediaKey(mediaItem);
            if (mediaKey && appState.metadata && appState.metadata[mediaKey]) {
                applyMetadataToMedia(mediaItem, appState.metadata[mediaKey]);
            }

            if (categorization.category === 'music' && file.audio) {
                if (typeof upsertAudioFeaturesForTrack === 'function') {
                    try {
                        upsertAudioFeaturesForTrack(mediaItem, file.audio);
                    } catch (audioError) {
                        console.warn('Audio feature assignment failed:', audioError);
                    }
                } else {
                    mediaItem.audioFeatures = file.audio;
                }
            }
            if (file.audio?.durationSeconds && (!mediaItem.duration || mediaItem.duration === 0)) {
                mediaItem.duration = file.audio.durationSeconds;
            }
            if (file.audio?.year && !mediaItem.releaseYear) {
                mediaItem.releaseYear = file.audio.year;
            }
            
            // Add to appropriate category
            if (categorization.category === 'show') {
                const showInfo = parseShowInfo(file.path);
                const { showName, season, episode, seasonName } = showInfo;
                if (!mediaFiles.shows[showName]) {
                    const generatedCover = generateCover(showName, 0);
                    const showId = `show-${slugify(showName)}`;
                    mediaFiles.shows[showName] = {
                        id: showId,
                        name: showName,
                        category: 'show',
                        type: 'video',
                        isCollection: true,
                        episodes: [],
                        coverUrl: generatedCover,
                        coverSource: 'generated',
                        originalCoverUrl: generatedCover,
                        originalCoverSource: 'generated'
                    };
                }
                if (embeddedCover) {
                    mediaFiles.shows[showName].coverUrl = embeddedCover;
                    mediaFiles.shows[showName].coverSource = 'embedded';
                    mediaFiles.shows[showName].originalCoverUrl = embeddedCover;
                    mediaFiles.shows[showName].originalCoverSource = 'embedded';
                }
                const episodeId = `show-${slugify(showName)}-s${season}e${episode}`;
                mediaFiles.shows[showName].episodes.push({
                    ...mediaItem,
                    showName,
                    season,
                    seasonName,
                    episode,
                    name: `S${season}E${episode}`,
                    id: episodeId,
                    category: 'show'
                });
            } else if (categorization.category === 'movie') {
                mediaFiles.movies.push(mediaItem);
            } else if (categorization.category === 'podcast') {
                const collectionInfo = getCollectionInfo(file.path, 'podcast');
                const collectionId = collectionInfo ? `podcast-${collectionInfo.slug}` : mediaItem.id;
                const episodeItem = {
                    ...mediaItem,
                    collectionType: 'podcast',
                    collectionId,
                    seriesName: collectionInfo ? collectionInfo.name : undefined
                };
                if (collectionInfo && collectionInfo.subpath.length) {
                    episodeItem.seasonName = cleanText(collectionInfo.subpath[collectionInfo.subpath.length - 1]);
                }
                mediaFiles.podcastEpisodes.push(episodeItem);
                if (collectionInfo) {
                    let collection = podcastCollectionsMap.get(collectionInfo.slug);
                    if (!collection) {
                        const generatedCover = generateCover(collectionInfo.name, podcastCollectionsMap.size);
                        collection = {
                            id: collectionId,
                            name: collectionInfo.name,
                            coverUrl: embeddedCover || generatedCover,
                            coverSource: embeddedCover ? 'embedded' : 'generated',
                            originalCoverUrl: embeddedCover || generatedCover,
                            originalCoverSource: embeddedCover ? 'embedded' : 'generated',
                            category: 'podcast',
                            type: 'audio',
                            collectionType: 'podcast',
                            isCollection: true,
                            episodes: [],
                            episodeCount: 0,
                            itemLabel: 'Episode',
                            file: '',
                            artist: 'Podcast Series'
                        };
                        podcastCollectionsMap.set(collectionInfo.slug, collection);
                    }
                    if (episodeItem.coverUrl && (!collection.coverUrl || collection.coverSource === 'generated')) {
                        collection.coverUrl = episodeItem.coverUrl;
                        collection.coverSource = episodeItem.coverSource || collection.coverSource;
                        collection.originalCoverUrl = episodeItem.coverUrl;
                        collection.originalCoverSource = episodeItem.coverSource || collection.originalCoverSource;
                    }
                    if (!collection.file) {
                        collection.file = episodeItem.file;
                    }
                    collection.episodes.push(episodeItem);
                    collection.episodeCount = collection.episodes.length;
                } else {
                    podcastSingles.push({
                        id: episodeItem.id,
                        name: episodeItem.name,
                        coverUrl: episodeItem.coverUrl,
                        coverSource: episodeItem.coverSource,
                        originalCoverUrl: episodeItem.originalCoverUrl,
                        originalCoverSource: episodeItem.originalCoverSource,
                        category: 'podcast',
                        type: 'audio',
                        collectionType: 'podcast',
                        isCollection: false,
                        collectionId,
                        episodes: [episodeItem],
                        episodeCount: 1,
                        itemLabel: 'Episode',
                        file: episodeItem.file,
                        artist: episodeItem.artist
                    });
                }
            } else if (categorization.category === 'audiobook') {
                const collectionInfo = getCollectionInfo(file.path, 'audiobook');
                const collectionId = collectionInfo ? `audiobook-${collectionInfo.slug}` : mediaItem.id;
                const chapterItem = {
                    ...mediaItem,
                    collectionType: 'audiobook',
                    collectionId,
                    seriesName: collectionInfo ? collectionInfo.name : undefined
                };
                if (collectionInfo && collectionInfo.subpath.length) {
                    chapterItem.chapterGroup = cleanText(collectionInfo.subpath.join(' / '));
                }
                mediaFiles.audiobookChapters.push(chapterItem);
                if (collectionInfo) {
                    let collection = audiobookCollectionsMap.get(collectionInfo.slug);
                    if (!collection) {
                        const generatedCover = generateCover(collectionInfo.name, audiobookCollectionsMap.size);
                        collection = {
                            id: collectionId,
                            name: collectionInfo.name,
                            coverUrl: embeddedCover || generatedCover,
                            coverSource: embeddedCover ? 'embedded' : 'generated',
                            originalCoverUrl: embeddedCover || generatedCover,
                            originalCoverSource: embeddedCover ? 'embedded' : 'generated',
                            category: 'audiobook',
                            type: 'audio',
                            collectionType: 'audiobook',
                            isCollection: true,
                            episodes: [],
                            episodeCount: 0,
                            itemLabel: 'Chapter',
                            file: '',
                            artist: 'Audiobook Collection'
                        };
                        audiobookCollectionsMap.set(collectionInfo.slug, collection);
                    }
                    if (chapterItem.coverUrl && (!collection.coverUrl || collection.coverSource === 'generated')) {
                        collection.coverUrl = chapterItem.coverUrl;
                        collection.coverSource = chapterItem.coverSource || collection.coverSource;
                        collection.originalCoverUrl = chapterItem.coverUrl;
                        collection.originalCoverSource = chapterItem.coverSource || collection.originalCoverSource;
                    }
                    if (!collection.file) {
                        collection.file = chapterItem.file;
                    }
                    collection.episodes.push(chapterItem);
                    collection.episodeCount = collection.episodes.length;
                } else {
                    audiobookSingles.push({
                        id: chapterItem.id,
                        name: chapterItem.name,
                        coverUrl: chapterItem.coverUrl,
                        coverSource: chapterItem.coverSource,
                        originalCoverUrl: chapterItem.originalCoverUrl,
                        originalCoverSource: chapterItem.originalCoverSource,
                        category: 'audiobook',
                        type: 'audio',
                        collectionType: 'audiobook',
                        isCollection: false,
                        collectionId,
                        episodes: [chapterItem],
                        episodeCount: 1,
                        itemLabel: 'Chapter',
                        file: chapterItem.file,
                        artist: chapterItem.artist
                    });
                }
            } else if (categorization.category === 'video') {
                mediaFiles.videos.push(mediaItem);
            } else if (categorization.category === 'music') {
                mediaFiles.music.push(mediaItem);
            }
        }
        
        podcastCollectionsMap.forEach(collection => {
            collection.episodeCount = collection.episodes.length;
            if (!collection.coverUrl) {
                const fallback = generateCover(collection.name, collection.episodeCount);
                collection.coverUrl = fallback;
                collection.coverSource = 'generated';
                collection.originalCoverUrl = collection.originalCoverUrl || fallback;
                collection.originalCoverSource = collection.originalCoverSource || 'generated';
            }
            const count = collection.episodeCount;
            const label = collection.itemLabel ?? 'Episode';
            collection.artist = `${count} ${label}${count === 1 ? '' : 's'}`;
        });
        audiobookCollectionsMap.forEach(collection => {
            collection.episodeCount = collection.episodes.length;
            if (!collection.coverUrl) {
                const fallback = generateCover(collection.name, collection.episodeCount);
                collection.coverUrl = fallback;
                collection.coverSource = 'generated';
                collection.originalCoverUrl = collection.originalCoverUrl || fallback;
                collection.originalCoverSource = collection.originalCoverSource || 'generated';
            }
            const count = collection.episodeCount;
            const label = collection.itemLabel ?? 'Chapter';
            collection.artist = `${count} ${label}${count === 1 ? '' : 's'}`;
        });
        mediaFiles.podcasts = [
            ...podcastSingles,
            ...Array.from(podcastCollectionsMap.values())
        ];
        mediaFiles.audiobooks = [
            ...audiobookSingles,
            ...Array.from(audiobookCollectionsMap.values())
        ];
        
        if (skippedFiles > 0) {
            showToast(`Skipped ${skippedFiles} invalid files`, 'warning', 3000);
        }
    } catch (error) {
        console.error('[Scan] Error scanning add-on folder:', error);
        showToast(`Error accessing add-on folder: ${error.message}`, 'error');
    }
} else {
    console.warn('[Scan] Electron API not available - cannot scan add-on folder');
    showToast('Running in browser mode - add media to add-on folder and use Electron app', 'warning');
}

// No fallback files - only scan add-on folder

mediaFiles.music.forEach((track) => {
    queueAutomaticCoverArtFetch(track);
});

const metadataTargets = new Set();
mediaFiles.movies.forEach(item => metadataTargets.add(item));
Object.values(mediaFiles.shows).forEach(show => metadataTargets.add(show));
mediaFiles.podcasts.forEach(item => metadataTargets.add(item));
mediaFiles.audiobooks.forEach(item => metadataTargets.add(item));

metadataTargets.forEach(item => {
    if (item) {
        queueMediaMetadataFetch(item);
    }
});

    const musicTracks = mediaFiles.music.slice();
    const podcastEpisodes = mediaFiles.podcastEpisodes.map(ep => ({...ep}));
    const audiobookChapters = mediaFiles.audiobookChapters.map(chapter => ({...chapter}));
    // Load media into app state
    appState.musicLibrary = musicTracks.slice();
    refreshArtistLibrary(appState.musicLibrary);
    appState.tracks = musicTracks.slice();
    appState.videos = mediaFiles.videos;
    appState.movies = mediaFiles.movies;
    appState.shows = mediaFiles.shows;
    appState.audiobooks = mediaFiles.audiobooks;
    appState.podcasts = mediaFiles.podcasts;
    appState.audiobookChapters = audiobookChapters;
    appState.podcastEpisodes = podcastEpisodes;

    if (currentPodcastCollection) {
        const refreshedPodcast = appState.podcasts.find(p => p.id === currentPodcastCollection.id);
        currentPodcastCollection = refreshedPodcast || null;
    }
    if (currentAudiobookCollection) {
        const refreshedAudiobook = appState.audiobooks.find(a => a.id === currentAudiobookCollection.id);
        currentAudiobookCollection = refreshedAudiobook || null;
    }

// Generate real thumbnails for videos and movies (if possible)
if (canGenerateVideoThumbnails()) {
    const generateThumbnails = async () => {
        const videoMedia = [...mediaFiles.videos, ...mediaFiles.movies];
        let successCount = 0;
        for (const media of videoMedia) {
            try {
                const thumbnail = await generateVideoThumbnail(media.file);
                if (thumbnail) {
                    media.coverUrl = thumbnail;
                    successCount++;
                }
            } catch (e) {
                // Silent fail - will use generated cover
            }
        }
        if (successCount > 0) {
            updateAllDisplays();
        }
    };
    
    // Generate thumbnails in the background (don't block UI)
    generateThumbnails();
} else {
}

// Create combined media list
const showEpisodes = Object.values(mediaFiles.shows).flatMap(show => show.episodes);
const audiobookItems = audiobookChapters.map(chapter => ({...chapter, globalId: chapter.id}));
const podcastItems = podcastEpisodes.map(episode => ({...episode, globalId: episode.id}));
appState.allMedia = [
    ...mediaFiles.music.map(m => ({...m, globalId: m.id})),
    ...mediaFiles.videos.map(m => ({...m, globalId: m.id})),
    ...mediaFiles.movies.map(m => ({...m, globalId: m.id})),
    ...showEpisodes.map(m => ({...m, globalId: m.id})),
    ...audiobookItems,
    ...podcastItems
];

appState.originalTrackOrder = musicTracks.slice();

applyTrackCoverOverrides();
applyMetadataToLibrary();

if (typeof maybeGenerateAutoCollections === 'function') {
    try {
        await maybeGenerateAutoCollections({ reason: 'scan-complete', force: true });
    } catch (autoError) {
        console.warn('Automatic collection refresh failed:', autoError);
    }
}

// Update track count
const trackCountEl = getElement('trackCount');
if (trackCountEl) {
    const count = appState.tracks.length;
    trackCountEl.textContent = `${count} ${count === 1 ? 'track' : 'tracks'}`;
}

    if (appState.tracks.length > 0) {
        appState.currentTrackIndex = Math.min(appState.currentTrackIndex, appState.tracks.length - 1);
        loadTrack(appState.currentTrackIndex, false);
    }
    
    const totalMedia = mediaFiles.music.length + mediaFiles.videos.length + mediaFiles.movies.length + 
                      showEpisodes.length + podcastEpisodes.length + audiobookChapters.length;
    
    appState.lastScanTimestamp = Date.now();
    try {
        localStorage.setItem('tiio_last_scan', String(appState.lastScanTimestamp));
    } catch (timestampError) {
        console.warn('Unable to persist last scan timestamp:', timestampError);
    }

    dismissLoadingToast();
    showToast(`Found ${totalMedia} media items`, 'success');

    try {
        await saveUserData();
    } catch (persistError) {
        console.warn('Unable to persist scan metadata:', persistError);
    }
    
} catch (error) {
    console.error('[Scan] Media scan error:', error);
    dismissLoadingToast();
    showToast('Error scanning media library. Check console for details.', 'error');
}
}

