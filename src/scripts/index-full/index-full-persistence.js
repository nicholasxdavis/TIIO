// --- PERSISTENCE WITH DEXIE ---
    async function saveUserData() { 
try {
    const omdbInput = getElement('omdbKey');
    if (omdbInput) {
        const value = omdbInput.value.trim();
        if (value !== (appState.omdbKey || '')) {
            appState.omdbKey = value;
        }
    }
    persistOmdbKey(appState.omdbKey);

    // Save main settings
    const data = { 
        favorites: [...appState.favorites], 
        recentTracks: appState.recentTracks, 
        volume: appState.volume, 
        theme: appState.theme, 
        currentTrackIndex: appState.currentTrackIndex, 
        autoplayEnabled: getElement('autoplayToggle')?.checked !== false,
        viewMode: appState.viewMode,
        repeatMode: appState.repeatMode,
        playbackSpeed: appState.playbackSpeed,
        isShuffled: appState.isShuffled,
        playlistOrder: appState.playlistOrder,
        trackCovers: appState.trackCovers || {},
        omdbKey: appState.omdbKey || '',
        lyricProviders: appState.lyricProviders || defaultLyricProviderSettings(),
        lastScanTimestamp: appState.lastScanTimestamp || null,
        autoCollectionMeta: appState.autoCollectionMeta || null,
        autoCollectionSettings: appState.autoCollectionSettings || null
    };
    await db.userdata.put({ key: 'settings', ...data });
    
    // Save playlists
    await db.playlists.clear();
    for (const [name, playlist] of Object.entries(appState.playlists)) {
        await db.playlists.put({ 
            name, 
            tracks: playlist.tracks || [], 
            description: playlist.description || '', 
            cover: playlist.cover || '',
            createdAt: playlist.createdAt || null,
            updatedAt: playlist.updatedAt || null,
            duration: playlist.duration || 0
        });
    }
    
    // Save folders
    await db.folders.clear();
    for (const [name, folder] of Object.entries(appState.folders)) {
        await db.folders.put({ 
            name, 
            path: folder.path || '', 
            mediaCount: folder.mediaCount || 0, 
            lastScanned: folder.lastScanned,
            description: folder.description || '',
            media: folder.media || []
        });
    }
    
    // Save favorites
    await db.favorites.clear();
    for (const favId of appState.favorites) {
        await db.favorites.put({ id: favId });
    }
    
    // Save watch progress
    await db.watchProgress.clear();
    for (const [mediaId, progress] of Object.entries(appState.watchProgress)) {
        await db.watchProgress.put({ 
            mediaId, 
            currentTime: progress.currentTime, 
            duration: progress.duration, 
            lastWatched: progress.lastWatched 
        });
    }

    if (db?.audioFeatures) {
        try {
            await db.audioFeatures.clear();
            const featureEntries = Object.entries(appState.audioFeatures || {});
            for (const [mediaKey, featureData] of featureEntries) {
                if (!mediaKey || !featureData) continue;
                await db.audioFeatures.put({ mediaKey, data: featureData });
            }
        } catch (featureError) {
            console.warn('Unable to persist audio feature cache:', featureError);
        }
    }

    if (db?.autoCollections) {
        try {
            await db.autoCollections.clear();
            const playlistCollections = (appState.autoCollections?.playlists || []).filter(item => item && item.id);
            const radioCollections = (appState.autoCollections?.radios || []).filter(item => item && item.id);
            for (const collection of [...playlistCollections, ...radioCollections]) {
                await db.autoCollections.put(collection);
            }
        } catch (collectionError) {
            console.warn('Unable to persist auto collections:', collectionError);
        }
    }
    
} catch (e) { 
    console.error('Dexie Save Error:', e); 
} 
    }
    
    async function loadUserData() { 
try {
    appState.metadata = {};
    // Check for existing localStorage data and migrate to Dexie
    const oldData = localStorage.getItem('bn-music-data');
    if (oldData) {
        const parsed = JSON.parse(oldData);
        
        // Migrate to new structure
        appState.favorites = new Set(parsed.favorites || []);
        appState.playlists = parsed.playlists || {};
        appState.playlistOrder = parsed.playlistOrder || Object.keys(appState.playlists);
        appState.folders = parsed.folders || {};
        appState.recentTracks = parsed.recentTracks || [];
        appState.volume = parsed.volume ?? 0.8;
        appState.currentTrackIndex = parsed.currentTrackIndex ?? 0;
        appState.theme = parsed.theme || 'dark';
        appState.autoplayEnabled = parsed.autoplayEnabled !== false;
        appState.viewMode = parsed.viewMode || 'grid';
        appState.repeatMode = parsed.repeatMode || 'off';
        appState.isShuffled = parsed.isShuffled || false;
        appState.playbackSpeed = parsed.playbackSpeed || 1;
        appState.watchProgress = parsed.watchProgress || {};
        
        // Save to Dexie
        await saveUserData();
        
        // Remove old localStorage
        localStorage.removeItem('bn-music-data');
    }
    
    // Load main settings
    const settings = await db.userdata.get('settings');
    if (settings) {
        Object.assign(appState, {
            favorites: new Set(settings.favorites || []),
            recentTracks: settings.recentTracks || [],
            volume: settings.volume ?? 0.8,
            currentTrackIndex: settings.currentTrackIndex ?? 0,
            theme: settings.theme || 'dark',
            autoplayEnabled: settings.autoplayEnabled !== false,
            viewMode: settings.viewMode || 'grid',
            repeatMode: settings.repeatMode || 'off',
            playbackSpeed: settings.playbackSpeed || 1,
            isShuffled: settings.isShuffled || false,
            lastScanTimestamp: settings.lastScanTimestamp || null
        });
        appState.autoCollectionMeta = {
            lastGeneratedAt: settings.autoCollectionMeta?.lastGeneratedAt ?? appState.autoCollectionMeta?.lastGeneratedAt ?? null,
            nextRefreshAt: settings.autoCollectionMeta?.nextRefreshAt ?? appState.autoCollectionMeta?.nextRefreshAt ?? null
        };
        if (settings.autoCollectionSettings) {
            appState.autoCollectionSettings = {
                enabled: settings.autoCollectionSettings.enabled !== false,
                minTrackRequirement: settings.autoCollectionSettings.minTrackRequirement ?? 10,
                batchSize: settings.autoCollectionSettings.batchSize ?? 5,
                refreshIntervalMs: settings.autoCollectionSettings.refreshIntervalMs ?? WEEK_IN_MS,
                playlistTargetLength: settings.autoCollectionSettings.playlistTargetLength ?? 16,
                radioTargetLength: settings.autoCollectionSettings.radioTargetLength ?? 26
            };
        }

        if (!appState.lastScanTimestamp) {
            const storedLastScan = Number(localStorage.getItem('tiio_last_scan'));
            if (!Number.isNaN(storedLastScan) && storedLastScan > 0) {
                appState.lastScanTimestamp = storedLastScan;
            }
        }
        
        document.documentElement.setAttribute('data-theme', appState.theme);
        updateThemeIcon();
        if (getElement('autoplayToggle')) getElement('autoplayToggle').checked = appState.autoplayEnabled;
        if (getElement('autoCollectionsToggle')) getElement('autoCollectionsToggle').checked = appState.autoCollectionSettings?.enabled !== false;
        if (settings.lyricProviders) {
            appState.lyricProviders = {
                ...defaultLyricProviderSettings(),
                ...settings.lyricProviders,
                genius: {
                    ...defaultLyricProviderSettings().genius,
                    ...(settings.lyricProviders?.genius || {})
                }
            };
            applyLyricProviderSettingsToUI(appState.lyricProviders);
        } else {
            applyLyricProviderSettingsToUI(defaultLyricProviderSettings());
        }
        const storedOmdbKey = settings?.omdbKey || '';
        if (storedOmdbKey) {
            appState.omdbKey = storedOmdbKey;
            persistOmdbKey(storedOmdbKey);
        } else {
            const fetchedKeys = getMetadataApiKeys();
            appState.omdbKey = fetchedKeys.omdb || '';
        }
        const omdbInput = getElement('omdbKey');
        if (omdbInput) {
            omdbInput.value = appState.omdbKey || '';
        }
        updateOmdbKeyStatus(appState.omdbKey);
        setVolume(appState.volume * 100, false);
        setPlaybackSpeed(appState.playbackSpeed);
        setViewMode(appState.viewMode);
        updateShuffleUI();
        updateRepeatUI();
    }
    
    // Load playlists
    const playlists = await db.playlists.toArray();
    appState.playlists = {};
    for (const playlist of playlists) {
        const createdAt = playlist.createdAt || Date.now();
        const updatedAt = playlist.updatedAt || createdAt;
        appState.playlists[playlist.name] = {
            tracks: playlist.tracks || [],
            description: playlist.description || '',
            cover: playlist.cover || '',
            createdAt,
            updatedAt,
            duration: playlist.duration || 0
        };
    }
    const loadedOrder = Array.isArray(settings?.playlistOrder) ? settings.playlistOrder : null;
    const existingNames = Object.keys(appState.playlists);
    appState.playlistOrder = loadedOrder ? loadedOrder.filter(name => appState.playlists[name]) : [...existingNames];
    existingNames.forEach(name => {
        if (!appState.playlistOrder.includes(name)) {
            appState.playlistOrder.push(name);
        }
    });
    
    // Load folders
    const folders = await db.folders.toArray();
    appState.folders = {};
    for (const folder of folders) {
        appState.folders[folder.name] = {
            path: folder.path || '',
            mediaCount: folder.mediaCount || 0,
            lastScanned: folder.lastScanned,
            description: folder.description || '',
            media: folder.media || []
        };
    }
    
    // Load favorites
    const favorites = await db.favorites.toArray();
    appState.favorites = new Set(favorites.map(f => f.id));
    
    // Load watch progress
    const watchProgress = await db.watchProgress.toArray();
    appState.watchProgress = {};
    for (const progress of watchProgress) {
        appState.watchProgress[progress.mediaId] = {
            currentTime: progress.currentTime,
            duration: progress.duration,
            lastWatched: progress.lastWatched
        };
    }
    if (db.metadata) {
        try {
            const metadataRecords = await db.metadata.toArray();
            appState.metadata = {};
            metadataRecords.forEach(record => {
                const stored = record?.data && typeof record.data === 'object' ? record.data : {};
                if (!record?.mediaKey) return;
                const metadata = { ...stored };
                if (record.syncedAt && !metadata.syncedAt) {
                    metadata.syncedAt = record.syncedAt;
                }
                appState.metadata[record.mediaKey] = metadata;
            });
        } catch (metaError) {
            console.warn('Unable to load cached metadata:', metaError);
        }
    }

    if (db.audioFeatures) {
        try {
            const storedFeatures = await db.audioFeatures.toArray();
            appState.audioFeatures = appState.audioFeatures || {};
            storedFeatures.forEach(entry => {
                if (!entry?.mediaKey || !entry?.data) return;
                appState.audioFeatures[entry.mediaKey] = entry.data;
            });
        } catch (featureError) {
            console.warn('Unable to load audio feature cache:', featureError);
        }
    }

    if (db.autoCollections) {
        try {
            const storedCollections = await db.autoCollections.toArray();
            const autoPlaylists = [];
            const autoRadios = [];
            storedCollections.forEach(collection => {
                if (!collection?.id) return;
                if (collection.type === 'radio') {
                    autoRadios.push(collection);
                } else {
                    autoPlaylists.push(collection);
                }
            });
            appState.autoCollections = {
                playlists: autoPlaylists,
                radios: autoRadios
            };
        } catch (collectionError) {
            console.warn('Unable to load auto collections cache:', collectionError);
            appState.autoCollections = appState.autoCollections || { playlists: [], radios: [] };
        }
    }
    if (typeof scheduleAutoCollectionMaintenance === 'function') {
        scheduleAutoCollectionMaintenance();
    }
    
} catch (e) { 
    console.error('Dexie Load Error:', e); 
} 
    }

