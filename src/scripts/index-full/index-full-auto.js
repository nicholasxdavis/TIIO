// --- AUTOMATIC PLAYLIST & RADIO ENGINE ---
(function () {
    if (typeof window === 'undefined') return;

    const DEFAULT_REFRESH_INTERVAL = typeof WEEK_IN_MS === 'number' ? WEEK_IN_MS : 7 * 24 * 60 * 60 * 1000;
    const DEFAULT_SETTINGS = {
        minTrackRequirement: 10,
        batchSize: 5,
        refreshIntervalMs: DEFAULT_REFRESH_INTERVAL,
        playlistTargetLength: 16,
        radioTargetLength: 26
    };
    const NOTE_INDEX = {
        C: 0,
        'C#': 1,
        DB: 1,
        D: 2,
        'D#': 3,
        EB: 3,
        E: 4,
        F: 5,
        'F#': 6,
        GB: 6,
        G: 7,
        'G#': 8,
        AB: 8,
        A: 9,
        'A#': 10,
        BB: 10,
        B: 11,
        CB: 11
    };
    const PLAYLIST_NAME_PATTERNS = [
        (genre) => `${genre} Flow Mix`,
        (genre) => `${genre} Groove Session`,
        (genre) => `${genre} Skyline Blend`,
        (genre) => `${genre} Afterglow`
    ];
    const RADIO_NAME_PATTERNS = [
        (genre) => `${genre} Pulse Radio`,
        (genre) => `${genre} Frequency FM`,
        (genre) => `${genre} Continuum`,
        (genre) => `${genre} Airwave`
    ];
    const TRANSITION_WEIGHTS = {
        bpm: 0.35,
        energy: 0.25,
        key: 0.18,
        genre: 0.1,
        mood: 0.06,
        recency: 0.06
    };

    let autoCollectionRefreshTimer = null;
    let autoCollectionMaintenanceTimer = null;
    let autoCollectionsBootstrapRequested = false;
    const normalizeCollectionType = (type) => {
        const normalized = (type || 'radio').toLowerCase();
        if (normalized === 'playlist') return 'radio';
        return normalized;
    };

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function toNumber(value) {
        if (typeof value === 'number' && Number.isFinite(value)) return value;
        if (typeof value === 'string') {
            const parsed = Number.parseFloat(value);
            if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
                return parsed;
            }
        }
        return null;
    }

    function ensureAutoCollectionState() {
        appState.audioFeatures = appState.audioFeatures || {};
        appState.autoCollections = appState.autoCollections || { playlists: [], radios: [] };
        appState.autoCollectionMeta = appState.autoCollectionMeta || { lastGeneratedAt: null, nextRefreshAt: null };
        appState.autoCollectionSettings = appState.autoCollectionSettings || {
            enabled: true,
            minTrackRequirement: DEFAULT_SETTINGS.minTrackRequirement,
            batchSize: DEFAULT_SETTINGS.batchSize,
            refreshIntervalMs: DEFAULT_SETTINGS.refreshIntervalMs,
            playlistTargetLength: DEFAULT_SETTINGS.playlistTargetLength,
            radioTargetLength: DEFAULT_SETTINGS.radioTargetLength
        };
        if (typeof appState.autoCollectionSettings.minTrackRequirement !== 'number') {
            appState.autoCollectionSettings.minTrackRequirement = DEFAULT_SETTINGS.minTrackRequirement;
        }
        if (typeof appState.autoCollectionSettings.batchSize !== 'number') {
            appState.autoCollectionSettings.batchSize = DEFAULT_SETTINGS.batchSize;
        }
        if (typeof appState.autoCollectionSettings.refreshIntervalMs !== 'number') {
            appState.autoCollectionSettings.refreshIntervalMs = DEFAULT_SETTINGS.refreshIntervalMs;
        }
        if (typeof appState.autoCollectionSettings.playlistTargetLength !== 'number') {
            appState.autoCollectionSettings.playlistTargetLength = DEFAULT_SETTINGS.playlistTargetLength;
        }
        if (typeof appState.autoCollectionSettings.radioTargetLength !== 'number') {
            appState.autoCollectionSettings.radioTargetLength = DEFAULT_SETTINGS.radioTargetLength;
        }
    }

    function getAutoCollectionById(id) {
        if (!id) return null;
        ensureAutoCollectionState();
        const allCollections = [
            ...(appState.autoCollections?.playlists || []),
            ...(appState.autoCollections?.radios || [])
        ];
        return allCollections.find((collection) => collection.id === id) || null;
    }

    function ensureAutoCollectionCover(collection) {
        if (!collection) return null;
        if (collection.coverUrl) {
            return collection.coverUrl;
        }
        const trackIds = Array.isArray(collection.trackIds) ? collection.trackIds : [];
        const coverTrackId = collection.coverTrackId || (trackIds.length ? trackIds[0] : null);
        const coverTrack = coverTrackId ? getMediaById(coverTrackId) : null;
        const fallbackLabel = collection.name || collection.genre || (collection.type === 'radio' ? 'Radio' : 'Mix');
        const coverUrl = coverTrack?.coverUrl || coverTrack?.originalCoverUrl || generateCover(fallbackLabel, 0);
        collection.coverTrackId = coverTrackId || collection.coverTrackId;
        collection.coverUrl = coverUrl;
        return coverUrl;
    }

    function calculateAutoCollectionDuration(collection) {
        if (!collection) return 0;
        const trackIds = Array.isArray(collection.trackIds) ? collection.trackIds : [];
        return trackIds.reduce((total, trackId) => {
            const track = getMediaById(trackId);
            return total + (track ? getMediaDuration(track) : 0);
        }, 0);
    }

    function ensureAutoPlaylistEntry(collection) {
        if (!collection?.liked) return;
        ensureAutoCollectionCover(collection);
        const trackIds = Array.isArray(collection.trackIds) ? collection.trackIds.filter(Boolean) : [];
        if (!trackIds.length) return;

        appState.playlists = appState.playlists || {};
        appState.playlistOrder = Array.isArray(appState.playlistOrder) ? appState.playlistOrder : [];

        let playlistKey = collection.playlistKey;
        if (!playlistKey || !appState.playlists[playlistKey] || appState.playlists[playlistKey].autoCollectionId !== collection.id) {
            const baseName = collection.name || (collection.type === 'radio' ? 'Auto Radio' : 'Auto Playlist');
            let candidate = baseName;
            let attempt = 1;
            while (
                appState.playlists[candidate] &&
                appState.playlists[candidate].autoCollectionId !== collection.id
            ) {
                attempt += 1;
                candidate = `${baseName} (Auto ${attempt})`;
            }
            playlistKey = candidate;
            collection.playlistKey = playlistKey;
        }

        const duration = calculateAutoCollectionDuration(collection);
        appState.playlists[playlistKey] = {
            ...(appState.playlists[playlistKey] || {}),
            tracks: [...trackIds],
            description: collection.description || '',
            cover: collection.coverUrl || ensureAutoCollectionCover(collection),
            createdAt: collection.createdAt || Date.now(),
            updatedAt: Date.now(),
            duration,
            autoCollectionId: collection.id,
            autoCollectionType: collection.type,
            autoGenerated: true
        };

        if (!appState.playlistOrder.includes(playlistKey)) {
            appState.playlistOrder.push(playlistKey);
        }

        if (typeof updateCustomPlaylists === 'function') {
            updateCustomPlaylists();
        }
    }

    function removeAutoPlaylistEntry(collection) {
        if (!collection?.playlistKey) return;
        const playlistKey = collection.playlistKey;
        if (appState.playlists?.[playlistKey]?.autoCollectionId === collection.id) {
            delete appState.playlists[playlistKey];
        }
        if (Array.isArray(appState.playlistOrder)) {
            const index = appState.playlistOrder.indexOf(playlistKey);
            if (index !== -1) {
                appState.playlistOrder.splice(index, 1);
            }
        }
        collection.playlistKey = null;
        if (typeof updateCustomPlaylists === 'function') {
            updateCustomPlaylists();
        }
    }

    function findBestMatchingCollection(target, previousList = []) {
        let bestMatch = null;
        let bestScore = 0;
        const targetGenre = (target.genre || '').toLowerCase();
        const targetSeed = target.seedTrackId || (target.trackIds ? target.trackIds[0] : null);
        const targetType = normalizeCollectionType(target.type);
        previousList.forEach((candidate, index) => {
            if (!candidate) return;
            const candidateType = normalizeCollectionType(candidate.type);
            if (candidateType !== targetType) return;
            const candidateGenre = (candidate.genre || '').toLowerCase();
            const genreScore = candidateGenre && targetGenre && candidateGenre === targetGenre ? 3 : 0;
            const candidateSeed = candidate.seedTrackId || (candidate.trackIds ? candidate.trackIds[0] : null);
            const seedScore = candidateSeed && targetSeed && candidateSeed === targetSeed ? 4 : 0;
            const overlap = Array.isArray(candidate.trackIds) && Array.isArray(target.trackIds)
                ? candidate.trackIds.filter((id) => target.trackIds.includes(id)).length
                : 0;
            const overlapScore = overlap >= 8 ? 4 : overlap >= 4 ? 3 : overlap >= 2 ? 2 : overlap > 0 ? 1 : 0;
            const score = genreScore + seedScore + overlapScore;
            if (score > bestScore) {
                bestScore = score;
                bestMatch = { candidate, index };
            }
        });
        if (bestMatch && bestScore >= 3) {
            return bestMatch;
        }
        return null;
    }

    function mergeGeneratedCollections(newCollections = [], previousCollections = []) {
        const remainingPrevious = [...previousCollections];
        newCollections.forEach((collection) => {
            const match = findBestMatchingCollection(collection, remainingPrevious);
            if (match) {
                const { candidate, index } = match;
                collection.id = candidate.id;
                collection.liked = candidate.liked;
                collection.playlistKey = candidate.playlistKey;
                collection.coverUrl = candidate.coverUrl || collection.coverUrl;
                collection.createdAt = candidate.createdAt || collection.createdAt;
                remainingPrevious.splice(index, 1);
            } else {
                collection.liked = false;
            }
            collection.type = normalizeCollectionType(collection.type);
        });

        const carryOver = remainingPrevious
            .filter((item) => item && item.liked)
            .map((item) => ({
                ...item,
                type: normalizeCollectionType(item.type)
            }));
        const mergedCollections = [...newCollections, ...carryOver];
        const refreshInterval = appState.autoCollectionSettings?.refreshIntervalMs || DEFAULT_SETTINGS.refreshIntervalMs;
        mergedCollections.forEach((collection) => {
            collection.type = normalizeCollectionType(collection.type);
            collection.expiresAt = Date.now() + refreshInterval;
        });

        return mergedCollections;
    }

    function normalizeMusicalKey(key) {
        if (!key || typeof key !== 'string') return null;
        const sanitized = key
            .trim()
            .replace(/♭/g, 'b')
            .replace(/♯/g, '#')
            .replace(/\s+/g, '')
            .toUpperCase();
        const match = sanitized.match(/^([A-G](?:#|B)?)(MAJ|M|MIN)?$/);
        if (!match) {
            return { raw: key, label: key };
        }
        const [, note, modeRaw] = match;
        const index = NOTE_INDEX[note] ?? null;
        let mode = 'major';
        if (modeRaw === 'M' || modeRaw === 'MAJ') {
            mode = 'major';
        } else if (modeRaw === 'MIN') {
            mode = 'minor';
        } else if (sanitized.endsWith('M') && sanitized !== `${note}M`) {
            mode = 'minor';
        }
        const label = `${note}${mode === 'minor' ? 'm' : ''}`;
        return {
            raw: key,
            label,
            index,
            mode,
            modeCode: mode === 'minor' ? 1 : 0
        };
    }

    function calculateKeyDistance(a, b) {
        if (!a || !b) return 0.6;
        if (typeof a.index !== 'number' || typeof b.index !== 'number') {
            return a.label === b.label ? 0 : 0.6;
        }
        const rawDiff = Math.abs(a.index - b.index);
        const semitoneDistance = Math.min(rawDiff, 12 - rawDiff);
        let normalized = semitoneDistance / 6; // 0 (same) -> 2 (tritone)
        if (a.modeCode !== b.modeCode) {
            normalized += 0.25;
        }
        return clamp(normalized, 0, 1);
    }

    function mergeArraysUnique(base = [], extra = []) {
        const set = new Set();
        const merged = [];
        [...base, ...extra].forEach((item) => {
            if (!item || typeof item !== 'string') return;
            const value = item.trim();
            if (!value.length) return;
            const key = value.toLowerCase();
            if (!set.has(key)) {
                set.add(key);
                merged.push(value);
            }
        });
        return merged;
    }

    function normalizeAudioFeatures(media, raw = {}) {
        if (!media && !raw) return null;
        const fallbackMetadata = media?.metadata || {};

        const bpm = toNumber(raw.bpm ?? fallbackMetadata.bpm);
        const energy = raw.energy != null ? clamp(toNumber(raw.energy) ?? 0.5, 0, 1) : null;
        let durationSeconds = toNumber(
            raw.durationSeconds ??
                (raw.durationMs ? raw.durationMs / 1000 : null) ??
                media?.duration ??
                fallbackMetadata.duration ??
                fallbackMetadata.durationSeconds
        );
        if (!durationSeconds || durationSeconds <= 0) {
            const durationFallbacks = [
                fallbackMetadata.length,
                fallbackMetadata.lengthSeconds,
                fallbackMetadata.trackTimeMillis ? fallbackMetadata.trackTimeMillis / 1000 : null,
                media?.length,
                media?.durationEstimate
            ];
            for (const candidate of durationFallbacks) {
                const parsed = toNumber(candidate);
                if (parsed && parsed > 0) {
                    durationSeconds = parsed;
                    break;
                }
            }
        }
        const rating = toNumber(raw.rating ?? fallbackMetadata.rating ?? media?.rating);
        const year = toNumber(raw.year ?? fallbackMetadata.releaseYear ?? media?.releaseYear);
        const sampleRate = toNumber(raw.sampleRate ?? fallbackMetadata.sampleRate);
        const bitRate = toNumber(raw.bitRate ?? fallbackMetadata.bitRate);
        const loudness = toNumber(raw.loudness ?? fallbackMetadata.loudness);
        const replayGain = toNumber(raw.replayGain ?? fallbackMetadata.replayGain);
        const normalizedGenres = mergeArraysUnique(raw.genres, mergeArraysUnique(media?.genres, fallbackMetadata.genres));
        const normalizedMoods = mergeArraysUnique(raw.moods, mergeArraysUnique(media?.moods, fallbackMetadata.moods));
        const keyInfo = normalizeMusicalKey(raw.key ?? fallbackMetadata.key);

        const features = {
            id: media?.id || null,
            libraryKey: typeof getMediaKey === 'function' ? getMediaKey(media) : media?.file || media?.id || null,
            bpm: bpm ?? null,
            tempoBand: bpm ? Math.round(bpm / 5) * 5 : null,
            key: keyInfo?.label || null,
            keyIndex: keyInfo?.index ?? null,
            keyMode: keyInfo?.mode ?? null,
            keyModeCode: keyInfo?.modeCode ?? null,
            energy: energy ?? null,
            energyBand: energy != null ? Math.round(energy * 10) / 10 : null,
            durationSeconds: durationSeconds ?? null,
            durationMs: durationSeconds ? Math.round(durationSeconds * 1000) : null,
            primaryGenre: raw.primaryGenre || normalizedGenres[0] || null,
            genres: normalizedGenres,
            moods: normalizedMoods,
            rating: rating ?? null,
            year: year ?? null,
            sampleRate: sampleRate ?? null,
            bitRate: bitRate ?? null,
            codec: raw.codec || fallbackMetadata.codec || null,
            loudness: loudness ?? null,
            replayGain: replayGain ?? null,
            lossless: typeof raw.lossless === 'boolean' ? raw.lossless : undefined,
            analyzerVersion: raw.analyzerVersion || '1.0.0'
        };

        return features;
    }

    function attachFeaturesToMedia(media, features) {
        if (!media || !features) return;
        media.audioFeatures = { ...features };
        if (features.durationSeconds && (!media.duration || media.duration === 0)) {
            media.duration = features.durationSeconds;
        }
        if (!media.releaseYear && features.year) {
            media.releaseYear = features.year;
        }
        if ((!media.genres || media.genres.length === 0) && features.genres?.length) {
            media.genres = [...features.genres];
        }
        if (!media.primaryGenre && features.primaryGenre) {
            media.primaryGenre = features.primaryGenre;
        }
    }

    function upsertAudioFeaturesForTrack(media, rawAudio) {
        ensureAutoCollectionState();
        if (!media) return;
        if (!rawAudio && media.audioFeatures) {
            rawAudio = media.audioFeatures;
        }
        const features = normalizeAudioFeatures(media, rawAudio);
        if (!features) return;
        const mediaKey = features.libraryKey;
        if (!mediaKey) return;
        attachFeaturesToMedia(media, features);
        appState.audioFeatures[mediaKey] = { ...features };
        if (typeof scheduleUserDataSave === 'function') {
            scheduleUserDataSave(2000);
        }
        requestAutoCollectionRefresh({ reason: 'audio-features', delay: 2500 });
    }

    function getAudioFeaturesForTrack(track, { ensure = false } = {}) {
        if (!track) return null;
        const mediaKey =
            (typeof getMediaKey === 'function' ? getMediaKey(track) : null) || track.file || track.id || track.name;
        if (!mediaKey) return null;
        let features = appState.audioFeatures?.[mediaKey] || null;
        if (!features && track.audioFeatures) {
            features = track.audioFeatures;
            appState.audioFeatures = appState.audioFeatures || {};
            appState.audioFeatures[mediaKey] = { ...features };
        }
        if (!features && ensure) {
            const normalized = normalizeAudioFeatures(track, track.audioFeatures || track.metadata || {});
            if (normalized) {
                attachFeaturesToMedia(track, normalized);
                appState.audioFeatures = appState.audioFeatures || {};
                appState.audioFeatures[mediaKey] = { ...normalized };
                features = normalized;
            }
        }
        return features ? { ...features } : null;
    }

    function collectLibraryFeatureEntries() {
        ensureAutoCollectionState();
        const library = Array.isArray(appState.musicLibrary) ? appState.musicLibrary : [];
        const entries = [];
        for (const track of library) {
            if (!isMusicLibraryMedia(track)) continue;
            const features = getAudioFeaturesForTrack(track, { ensure: true });
            if (!features) continue;
        if (!features.durationSeconds || features.durationSeconds <= 0) {
            features.durationSeconds = 180;
            features.durationMs = 180000;
        }
            entries.push({ track, features });
        }
        return entries;
    }

    function clusterTracksByGenre(entries) {
        const clusters = new Map();
        entries.forEach((entry) => {
            const genre = entry.features.primaryGenre || entry.features.genres?.[0] || 'Mixed';
            const key = genre || 'Mixed';
            if (!clusters.has(key)) {
                clusters.set(key, []);
            }
            clusters.get(key).push(entry);
        });
        return clusters;
    }

    function pickSeedFromCluster(cluster, usedSeeds) {
        if (!cluster || !cluster.length) return null;
        const available = cluster.filter((entry) => !usedSeeds.has(entry.track.id));
        const source = available.length ? available : cluster;
        return source[Math.floor(Math.random() * source.length)];
    }

    function isTransitionCompatible(a, b) {
        if (!a || !b) return true;
        if (a.bpm && b.bpm) {
            const delta = Math.abs(a.bpm - b.bpm);
            const maxAllowed = Math.max(8, Math.max(a.bpm, b.bpm) * 0.12);
            if (delta > maxAllowed) return false;
        }
        if (a.energy != null && b.energy != null) {
            if (Math.abs(a.energy - b.energy) > 0.45) return false;
        }
        if (a.keyIndex != null && b.keyIndex != null) {
            if (calculateKeyDistance(a, b) > 0.75) return false;
        }
        return true;
    }

    function computeGenreScore(a, b, preferredGenre) {
        const genresA = a.genres || [];
        const genresB = b.genres || [];
        const shared = genresA.some((genre) => genresB.includes(genre));
        if (shared) return 0;
        if (preferredGenre && (genresA.includes(preferredGenre) || genresB.includes(preferredGenre))) {
            return 0.3;
        }
        return 1;
    }

    function computeMoodScore(a, b) {
        if (!a.moods?.length || !b.moods?.length) return 0.5;
        const shared = a.moods.some((mood) => b.moods.includes(mood));
        return shared ? 0 : 0.6;
    }

    function computeRecencyScore(a, b) {
        if (!a.year || !b.year) return 0.5;
        const diff = Math.abs(a.year - b.year);
        return clamp(diff / 20, 0, 1);
    }

    function calculateTransitionScore(a, b, options) {
        if (!a || !b) return 1;
        const weights = options?.weights || TRANSITION_WEIGHTS;
        let score = 0;

        if (a.bpm && b.bpm) {
            const delta = Math.abs(a.bpm - b.bpm);
            const maxDiff = Math.max(8, Math.max(a.bpm, b.bpm) * 0.12);
            score += weights.bpm * clamp(delta / maxDiff, 0, 1);
        } else {
            score += weights.bpm * 0.6;
        }

        if (a.energy != null && b.energy != null) {
            const delta = Math.abs(a.energy - b.energy);
            score += weights.energy * clamp(delta / 0.5, 0, 1);
        } else {
            score += weights.energy * 0.4;
        }

        score += weights.key * calculateKeyDistance(a, b);
        score += weights.genre * computeGenreScore(a, b, options?.preferredGenre);
        score += weights.mood * computeMoodScore(a, b);
        score += weights.recency * computeRecencyScore(a, b);

        return clamp(score, 0, 1.5);
    }

    function pickNextEntry(current, candidates, usedIds, options) {
        const scored = [];
        for (const candidate of candidates) {
            if (usedIds.has(candidate.track.id)) continue;
            if (!isTransitionCompatible(current.features, candidate.features)) continue;
            const score = calculateTransitionScore(current.features, candidate.features, options);
            scored.push({ candidate, score });
        }
        if (!scored.length) {
            const fallback = candidates.find((entry) => !usedIds.has(entry.track.id));
            return fallback || null;
        }
        scored.sort((a, b) => a.score - b.score);
        const takeTop = Math.max(1, Math.ceil(scored.length * 0.25));
        const subset = scored.slice(0, takeTop);
        return subset[Math.floor(Math.random() * subset.length)].candidate;
    }

    function buildSequence(seedEntry, allEntries, targetLength, options = {}) {
        if (!seedEntry) return null;
        const usedIds = new Set();
        const sequence = [];
        const workingPool = allEntries.slice();

        function consume(entry) {
            sequence.push(entry);
            usedIds.add(entry.track.id);
            const index = workingPool.findIndex((item) => item.track.id === entry.track.id);
            if (index >= 0) {
                workingPool.splice(index, 1);
            }
        }

        consume(seedEntry);

        while (sequence.length < targetLength && workingPool.length > 0) {
            const current = sequence[sequence.length - 1];
            const next = pickNextEntry(current, workingPool, usedIds, options);
            if (!next) break;
            consume(next);
        }

        return sequence;
    }

    function analyzeSequence(sequence) {
        const stats = {
            trackCount: sequence.length,
            averageBpm: null,
            bpmRange: null,
            averageEnergy: null,
            energyRange: null,
            dominantGenre: null,
            dominantMoods: []
        };
        if (!sequence.length) {
            return stats;
        }
        const bpmValues = [];
        const energyValues = [];
        const genreCounts = new Map();
        const moodCounts = new Map();

        sequence.forEach((entry) => {
            const { features } = entry;
            if (typeof features.bpm === 'number') bpmValues.push(features.bpm);
            if (typeof features.energy === 'number') energyValues.push(features.energy);
            if (features.primaryGenre) {
                const key = features.primaryGenre;
                genreCounts.set(key, (genreCounts.get(key) || 0) + 1);
            } else if (features.genres?.length) {
                const key = features.genres[0];
                genreCounts.set(key, (genreCounts.get(key) || 0) + 1);
            }
            (features.moods || []).forEach((mood) => {
                moodCounts.set(mood, (moodCounts.get(mood) || 0) + 1);
            });
        });

        if (bpmValues.length) {
            const sum = bpmValues.reduce((acc, value) => acc + value, 0);
            stats.averageBpm = Math.round((sum / bpmValues.length) * 10) / 10;
            stats.bpmRange = [Math.min(...bpmValues), Math.max(...bpmValues)];
        }

        if (energyValues.length) {
            const sum = energyValues.reduce((acc, value) => acc + value, 0);
            stats.averageEnergy = Math.round((sum / energyValues.length) * 100) / 100;
            stats.energyRange = [Math.min(...energyValues), Math.max(...energyValues)];
        }

        if (genreCounts.size) {
            const sortedGenres = [...genreCounts.entries()].sort((a, b) => b[1] - a[1]);
            stats.dominantGenre = sortedGenres[0][0];
        }

        if (moodCounts.size) {
            const sortedMoods = [...moodCounts.entries()].sort((a, b) => b[1] - a[1]);
            stats.dominantMoods = sortedMoods.slice(0, 3).map((item) => item[0]);
        }

        return stats;
    }

    function generateCollectionName(type, genre, index) {
        const safeGenre = genre || 'Hybrid';
        if (type === 'radio') {
            const pattern = RADIO_NAME_PATTERNS[index % RADIO_NAME_PATTERNS.length];
            return pattern(safeGenre);
        }
        const pattern = PLAYLIST_NAME_PATTERNS[index % PLAYLIST_NAME_PATTERNS.length];
        return pattern(safeGenre);
    }

    function buildCollectionDescription(type, genre, stats) {
        const pieces = [];
        pieces.push(type === 'radio' ? 'Continuous radio built offline.' : 'Auto radio curated for smooth transitions.');
        if (genre) {
            pieces.push(`Focus: ${genre}`);
        }
        if (stats.averageBpm) {
            pieces.push(`Avg BPM ${stats.averageBpm}`);
        }
        if (typeof stats.averageEnergy === 'number') {
            pieces.push(`Energy ${(stats.averageEnergy * 100).toFixed(0)}%`);
        }
        if (stats.dominantMoods?.length) {
            pieces.push(`Moods: ${stats.dominantMoods.join(', ')}`);
        }
        return pieces.join(' · ');
    }

    function buildCollectionObject(sequenceEntries, type, seedEntry, index, context) {
        const stats = analyzeSequence(sequenceEntries);
        const trackIds = sequenceEntries.map((entry) => entry.track.id);
        const now = Date.now();
        const refreshInterval = appState.autoCollectionSettings?.refreshIntervalMs || DEFAULT_SETTINGS.refreshIntervalMs;
        const genreLabel = context?.genreLabel || stats.dominantGenre || seedEntry.features.primaryGenre || 'Hybrid';

        return {
            id: `auto-${type}-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
            type,
            name: generateCollectionName(type, genreLabel, index),
            description: buildCollectionDescription(type, genreLabel, stats),
            trackIds,
            trackCount: trackIds.length,
            seedTrackId: seedEntry.track.id,
            coverTrackId: trackIds[0],
            genre: genreLabel,
            stats,
            moods: stats.dominantMoods,
            createdAt: now,
            updatedAt: now,
            expiresAt: now + refreshInterval,
            refreshIntervalMs: refreshInterval,
            source: 'auto-generator',
            reason: context?.reason || 'auto',
            liked: false,
            version: '1.0.0'
        };
    }

    function generateAutoCollectionsBatch(entries, settings) {
        const results = { playlists: [], radios: [] };
        if (!entries.length) {
            return results;
        }

        const clusterMap = clusterTracksByGenre(entries);
        const clusters = [...clusterMap.entries()].sort((a, b) => b[1].length - a[1].length);
        if (!clusters.length) {
            return results;
        }

        const batchSize = Math.max(1, settings.batchSize || DEFAULT_SETTINGS.batchSize);
        const targetLength = Math.max(10, settings.playlistTargetLength || DEFAULT_SETTINGS.playlistTargetLength);
        const usedSeeds = new Set();

        for (let i = 0; i < batchSize; i++) {
            if (!clusters.length) break;
            const [genreLabel, clusterEntries] = clusters[i % clusters.length];
            const seedEntry = pickSeedFromCluster(clusterEntries, usedSeeds);
            if (!seedEntry) continue;
            usedSeeds.add(seedEntry.track.id);

            const sequenceEntries = buildSequence(seedEntry, entries, targetLength, {
                preferredGenre: genreLabel
            });
            if (!sequenceEntries || !sequenceEntries.length) continue;

            const minimumLength = Math.min(8, targetLength);
            if (sequenceEntries.length < minimumLength) continue;

            const collection = buildCollectionObject(sequenceEntries, 'radio', seedEntry, i, {
                genreLabel,
                reason: 'clustered'
            });
            results.playlists.push(collection);
        }

        if (!results.playlists.length && entries.length >= Math.max(8, settings.minTrackRequirement)) {
            const seedEntry = entries[0];
            const sequenceEntries = buildSequence(seedEntry, entries, DEFAULT_SETTINGS.playlistTargetLength);
            if (sequenceEntries && sequenceEntries.length >= 6) {
                results.playlists.push(
                    buildCollectionObject(sequenceEntries, 'radio', seedEntry, results.playlists.length, {
                        genreLabel: 'Hybrid',
                        reason: 'fallback'
                    })
                );
            }
        }

        return results;
    }

    function shouldRegenerateCollections({ force = false } = {}) {
        ensureAutoCollectionState();
        if (force) return true;
        if (!appState.autoCollections?.playlists?.length && !appState.autoCollections?.radios?.length) {
            return true;
        }
        const lastGenerated = appState.autoCollectionMeta?.lastGeneratedAt || 0;
        const interval = appState.autoCollectionSettings?.refreshIntervalMs || DEFAULT_SETTINGS.refreshIntervalMs;
        if (!lastGenerated) return true;
        return Date.now() - lastGenerated >= interval;
    }

    async function maybeGenerateAutoCollections({ force = false, reason = 'manual' } = {}) {
        ensureAutoCollectionState();
        if (!appState.autoCollectionSettings.enabled) {
            return false;
        }

        const entries = collectLibraryFeatureEntries();
        if (entries.length < appState.autoCollectionSettings.minTrackRequirement) {
            return false;
        }

        const shouldRefresh = shouldRegenerateCollections({ force });
        if (!shouldRefresh) {
            scheduleAutoCollectionMaintenance();
            return false;
        }

        const previousCollections = [
            ...(Array.isArray(appState.autoCollections?.playlists) ? appState.autoCollections.playlists : []),
            ...(Array.isArray(appState.autoCollections?.radios) ? appState.autoCollections.radios : [])
        ];

        const generationSettings = {
            minTrackRequirement: appState.autoCollectionSettings.minTrackRequirement,
            batchSize: Math.max(appState.autoCollectionSettings.batchSize || DEFAULT_SETTINGS.batchSize, 6),
            refreshIntervalMs: appState.autoCollectionSettings.refreshIntervalMs,
            playlistTargetLength: appState.autoCollectionSettings.playlistTargetLength,
            radioTargetLength: appState.autoCollectionSettings.radioTargetLength
        };

        const generated = generateAutoCollectionsBatch(entries, generationSettings);
        if (!generated.playlists.length) {
            console.warn('[AutoCollections] Generation produced no radios.');
            return false;
        }

        const mergedCollections = mergeGeneratedCollections(generated.playlists, previousCollections).slice(0, generationSettings.batchSize);

        appState.autoCollections = {
            playlists: mergedCollections.map((collection) => ({
                ...collection,
                type: 'radio'
            })),
            radios: []
        };

        const mergedAll = [...appState.autoCollections.playlists];
        mergedAll.forEach((collection) => {
            ensureAutoCollectionCover(collection);
            if (collection.liked) {
                ensureAutoPlaylistEntry(collection);
            } else if (collection.playlistKey) {
                removeAutoPlaylistEntry(collection);
            }
        });

        const now = Date.now();
        appState.autoCollectionMeta.lastGeneratedAt = now;
        appState.autoCollectionMeta.nextRefreshAt = now + generationSettings.refreshIntervalMs;


        if (typeof scheduleUserDataSave === 'function') {
            scheduleUserDataSave(1500);
        }
        scheduleAutoCollectionMaintenance();
        if (appState.currentPage === 'home' && typeof updateHomePage === 'function') {
            updateHomePage();
        }
        return true;
    }

    function requestAutoCollectionRefresh({ reason = 'manual', delay = 1800, force = false } = {}) {
        ensureAutoCollectionState();
        if (autoCollectionRefreshTimer) {
            clearTimeout(autoCollectionRefreshTimer);
        }
        autoCollectionRefreshTimer = setTimeout(() => {
            autoCollectionRefreshTimer = null;
            maybeGenerateAutoCollections({ reason, force }).catch((error) => {
                console.warn('[AutoCollections] Refresh failed:', error);
            });
        }, Math.max(0, delay));
    }

    function scheduleAutoCollectionMaintenance() {
        ensureAutoCollectionState();
        if (autoCollectionMaintenanceTimer) {
            clearTimeout(autoCollectionMaintenanceTimer);
            autoCollectionMaintenanceTimer = null;
        }
        if (!appState.autoCollectionSettings.enabled) {
            return;
        }
        const nextAt = appState.autoCollectionMeta?.nextRefreshAt;
        const now = Date.now();
        let delay = appState.autoCollectionSettings.refreshIntervalMs || DEFAULT_SETTINGS.refreshIntervalMs;
        if (nextAt) {
            delay = Math.max(0, nextAt - now);
        }
        delay = clamp(delay, 5 * 60 * 1000, appState.autoCollectionSettings.refreshIntervalMs || DEFAULT_REFRESH_INTERVAL);
        autoCollectionMaintenanceTimer = setTimeout(() => {
            autoCollectionMaintenanceTimer = null;
            maybeGenerateAutoCollections({ reason: 'scheduled' }).catch((error) => {
                console.warn('[AutoCollections] Scheduled refresh failed:', error);
            });
        }, delay);
    }

    function ensureAutoCollectionsBootstrap({ reason = 'ui-trigger' } = {}) {
        ensureAutoCollectionState();
        if (autoCollectionsBootstrapRequested) return;
        if (appState.autoCollectionSettings?.enabled === false) return;
        const minRequired = appState.autoCollectionSettings?.minTrackRequirement ?? DEFAULT_SETTINGS.minTrackRequirement;
        const musicLibrary = Array.isArray(appState.musicLibrary) ? appState.musicLibrary : [];
        const eligibleMusicCount = typeof isMusicLibraryMedia === 'function'
            ? musicLibrary.filter(isMusicLibraryMedia).length
            : musicLibrary.length;
        if (eligibleMusicCount < minRequired) return;
        const hasCollections =
            (appState.autoCollections?.playlists?.length || 0) + (appState.autoCollections?.radios?.length || 0);
        if (hasCollections > 0) return;
        autoCollectionsBootstrapRequested = true;
        requestAutoCollectionRefresh({ reason, delay: 150, force: true });
    }

    function hydrateAutoCollectionsFromStorage() {
        ensureAutoCollectionState();
        scheduleAutoCollectionMaintenance();
        const likedCollections = [
            ...(appState.autoCollections?.playlists || []),
            ...(appState.autoCollections?.radios || [])
        ].filter((collection) => collection && collection.liked);
        likedCollections.forEach((collection) => {
            collection.type = 'radio';
            ensureAutoCollectionCover(collection);
            ensureAutoPlaylistEntry(collection);
        });
        appState.autoCollections.radios = [];
        ensureAutoCollectionsBootstrap({ reason: 'hydrate' });
    }

    function startAutoCollectionPlayback(collectionId) {
        const collection = getAutoCollectionById(collectionId);
        if (!collection) {
            showToast('Auto collection unavailable.', 'error');
            return;
        }
        const trackIds = Array.isArray(collection.trackIds) ? collection.trackIds : [];
        const tracks = trackIds.map((id) => getMediaById(id)).filter(Boolean);
        if (!tracks.length) {
            showToast('No playable tracks found for this collection.', 'warning');
            return;
        }
        appState.tracks = [...tracks];
        appState.originalTrackOrder = [...tracks];
        appState.currentTrackIndex = 0;
        appState.isShuffled = false;
        if (typeof saveUserData === 'function') {
            saveUserData();
        }
        if (typeof loadTrack === 'function') {
            loadTrack(0, true);
        }
        if (typeof updateShuffleUI === 'function') {
            updateShuffleUI();
        }
        if (typeof updateAllDisplays === 'function') {
            updateAllDisplays();
        }
        showToast(`Playing "${collection.name || (collection.type === 'radio' ? 'Auto Radio' : 'Auto Playlist')}"`, 'success');
    }

    function toggleAutoCollectionLike(collectionId) {
        const collection = getAutoCollectionById(collectionId);
        if (!collection) {
            showToast('Auto collection not found.', 'error');
            return;
        }
        collection.liked = !collection.liked;
        if (collection.liked) {
            ensureAutoCollectionCover(collection);
            ensureAutoPlaylistEntry(collection);
            showToast('Pinned to your sidebar.', 'success', 2500);
        } else {
            removeAutoPlaylistEntry(collection);
            showToast('Unpinned from your sidebar.', 'info', 2000);
        }
        if (typeof scheduleUserDataSave === 'function') {
            scheduleUserDataSave(1200);
        }
        if (appState.currentPage === 'home' && typeof updateHomePage === 'function') {
            updateHomePage();
        }
    }

    hydrateAutoCollectionsFromStorage();

    window.upsertAudioFeaturesForTrack = upsertAudioFeaturesForTrack;
    window.getAudioFeaturesForTrack = getAudioFeaturesForTrack;
    window.maybeGenerateAutoCollections = maybeGenerateAutoCollections;
    window.requestAutoCollectionRefresh = requestAutoCollectionRefresh;
    window.scheduleAutoCollectionMaintenance = scheduleAutoCollectionMaintenance;
    window.startAutoCollectionPlayback = startAutoCollectionPlayback;
    window.toggleAutoCollectionLike = toggleAutoCollectionLike;
    window.ensureAutoCollectionsBootstrap = ensureAutoCollectionsBootstrap;
})();

