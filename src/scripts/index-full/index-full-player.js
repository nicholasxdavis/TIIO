// --- PLAYER LOGIC (Howler.js) ---
    const COLLECTION_PROGRESS_SAVE_INTERVAL_MS = 4000;
    let lastCollectionProgressPersist = 0;

    function isVideoPlayerOpen() {
try {
    const container = window?.netflixPlayerContainer;
    return Boolean(container && document.body.contains(container));
} catch (error) {
    console.warn('Unable to detect active video player:', error);
    return false;
}
    }

    function stopVideoPlaybackForAudio(reason = 'audio playback requested') {
if (!isVideoPlayerOpen()) {
    return false;
}

try {
    const activeVideo = window.netflixPlayerVideo;
    if (activeVideo && !activeVideo.paused) {
        activeVideo.pause();
    }
} catch (error) {
    console.warn('Unable to pause active video playback:', error);
}

try {
    if (typeof window.closeNetflixPlayer === 'function') {
        window.closeNetflixPlayer();
    } else if (window.netflixPlayerContainer) {
        window.netflixPlayerContainer.remove();
        window.netflixPlayerContainer = null;
        window.netflixPlayerVideo = null;
    }
} catch (error) {
    console.warn('Unable to close active video player:', error);
}

appState.activePlaybackContext = 'audio';
appState.lastPlaybackInterruption = {
    type: 'video',
    reason,
    trackId: appState.currentTrackId,
    timestamp: Date.now()
};
return true;
    }

    function pauseAudioPlaybackForVideo(reason = 'video playback started') {
if (howlInstance && appState.isPlaying) {
    howlInstance.pause();
    appState.isPlaying = false;
    const icon = getElement('playPauseIcon');
    if (icon) icon.className = 'fas fa-play';
    updateCollectionWatchProgress({ force: true });
    updateAllDisplays();
}

appState.activePlaybackContext = 'video';
appState.lastPlaybackInterruption = {
    type: 'audio',
    reason,
    trackId: appState.currentTrackId,
    timestamp: Date.now()
};
    }

    if (typeof window !== 'undefined') {
window.isVideoPlayerOpen = isVideoPlayerOpen;
window.stopVideoPlaybackForAudio = stopVideoPlaybackForAudio;
window.pauseAudioPlaybackForVideo = pauseAudioPlaybackForVideo;
    }

    function playTrack(index) { 
if (index < 0 || index >= appState.tracks.length) return; 
const requestedTrack = appState.tracks[index];
if (!requestedTrack) return;

const requestedTrackId = requestedTrack.globalId || requestedTrack.id || null;
const currentPlayingId = appState.currentTrackId;

if (
    index === appState.currentTrackIndex &&
    appState.isPlaying &&
    currentPlayingId &&
    requestedTrackId === currentPlayingId
) { 
    playPause(); 
    return; 
} 

stopVideoPlaybackForAudio('audio playback started');

appState.currentTrackIndex = index; 
appState.currentTrackId = requestedTrackId;

loadTrack(index); 
if (requestedTrackId) {
    appState.recentTracks = [requestedTrackId, ...appState.recentTracks.filter(i => i !== requestedTrackId)].slice(0, 50); 
}
saveUserData(); 
playPause(true); 
    }

    function playTrackById(trackId) {
if (!trackId) return;
const normalizedId = trackId;
let queueIndex = appState.tracks.findIndex(track => (track.globalId || track.id) === normalizedId);
if (queueIndex !== -1) {
    playTrack(queueIndex);
    return;
}

const track = appState.musicLibrary.find(t => (t.globalId || t.id) === normalizedId)
    || appState.allMedia.find(m => (m.globalId || m.id) === normalizedId);

if (!track) {
    showToast('Track unavailable. Try refreshing your library.', 'error');
    return;
}

if (isPodcastOrAudiobookMedia(track)) {
    showToast('Play podcasts and audiobooks from their detail pages.', 'info');
    return;
}

appState.tracks.push(track);
if (!Array.isArray(appState.musicLibrary)) {
    appState.musicLibrary = [];
}
if (!appState.musicLibrary.some(t => (t.globalId || t.id) === normalizedId)) {
    appState.musicLibrary.push(track);
}
syncOriginalTrackOrder({ force: true });
queueIndex = appState.tracks.length - 1;
playTrack(queueIndex);
    }
    
    function loadTrack(index, play = false) { 
if (index < 0 || index >= appState.tracks.length) return; 
const track = appState.tracks[index]; 
appState.currentTrackId = track?.globalId || track?.id || appState.currentTrackId;

// Stop and unload previous track
if (howlInstance) {
    howlInstance.unload();
    howlInstance = null;
}

// Create new Howler instance with error handling
howlInstance = new Howl({
    src: [track.file],
    html5: true, // Use HTML5 Audio API for better compatibility
    volume: appState.volume,
    rate: appState.playbackSpeed,
    onload: () => {
        if (track.duration === 0) {
            track.duration = howlInstance.duration();
        }
        getElement('totalDuration').textContent = formatTime(howlInstance.duration());
    },
    onloaderror: (id, error) => {
        console.error('Error loading track:', track.name, error);
        showToast(`Cannot play "${track.name}" - File may be corrupted or missing`, 'error');
        nextTrack(); // Skip to next track
    },
    onplayerror: (id, error) => {
        console.error('Error playing track:', track.name, error);
        showToast(`Playback error for "${track.name}"`, 'error');
    },
    onplay: () => {
        appState.isPlaying = true;
        const icon = getElement('playPauseIcon');
        if (icon) icon.className = 'fas fa-pause';
        updateAllDisplays();
    },
    onpause: () => {
        appState.isPlaying = false;
        updateCollectionWatchProgress({ force: true });
        const icon = getElement('playPauseIcon');
        if (icon) icon.className = 'fas fa-play';
        updateAllDisplays();
    },
    onend: () => {
        updateCollectionWatchProgress({ force: true, markComplete: true });
        if (appState.repeatMode === 'one') {
            // Repeat current track
            howlInstance.seek(0);
            howlInstance.play();
        } else if (appState.autoplayEnabled || appState.repeatMode === 'all') {
            nextTrack();
        } else {
            appState.isPlaying = false;
            const icon = getElement('playPauseIcon');
            if (icon) icon.className = 'fas fa-play';
            updateAllDisplays();
        }
    },
    onseek: () => {
        // Update progress when seeking
        updateProgress();
    }
});

// Update UI
const trackNameEl = getElement('currentTrackName');
const artistEl = getElement('currentArtist');
const artEl = getElement('bottomPlayerArt');

const displayTitle = track.displayName || track.name;
const displayArtist = track.artist || track.primaryArtist || track.metadata?.artist || 'Unknown Artist';
if (trackNameEl) trackNameEl.textContent = displayTitle;
if (artistEl) artistEl.textContent = displayArtist;
if (artEl) {
    artEl.style.backgroundImage = `url('${track.coverUrl}')`;
    artEl.style.backgroundSize = 'cover';
    artEl.style.backgroundPosition = 'center';
    artEl.innerHTML = '';
}
queueAutomaticCoverArtFetch(track);
loadLyricsForTrack(track);
updateAllDisplays();

if (play) {
    howlInstance.play();
}
    }
    
    function playPause(forcePlay = false) { 
if (!appState.tracks.length || !howlInstance) return; 
if (!forcePlay && isVideoPlayerOpen()) {
    showToast('Close the video player to resume music or podcast playback.', 'info', 2400);
    return;
}
const icon = getElement('playPauseIcon');

if (!howlInstance) {
    // If no track loaded, load the first one
    if (appState.tracks.length > 0) {
        loadTrack(0, true);
    }
    return;
}

if (appState.isPlaying && !forcePlay) { 
    howlInstance.pause(); 
    appState.isPlaying = false; 
    if (icon) icon.className = 'fas fa-play'; 
} else { 
    howlInstance.play(); 
    appState.isPlaying = true; 
    if (icon) icon.className = 'fas fa-pause'; 
}
appState.activePlaybackContext = appState.isPlaying ? 'audio' : 'idle';
updateAllDisplays(); 
    }
    
    function nextTrack() {
if (appState.repeatMode === 'one') {
    // Repeat current track
    if (howlInstance) {
        howlInstance.seek(0);
        howlInstance.play();
    }
    return;
}

const nextIndex = (appState.currentTrackIndex + 1) % appState.tracks.length;
if (appState.repeatMode === 'all' || nextIndex !== 0) {
    playTrack(nextIndex);
} else {
    // End of playlist, stop if not repeating all
    if (howlInstance) {
        howlInstance.stop();
        appState.isPlaying = false;
        const icon = getElement('playPauseIcon');
        if (icon) icon.className = 'fas fa-play';
        updateAllDisplays();
    }
}
    }
    
    function previousTrack() {
if (howlInstance && howlInstance.seek() > 3) {
    // If more than 3 seconds into track, restart it
    howlInstance.seek(0);
    return;
}
const prevIndex = (appState.currentTrackIndex - 1 + appState.tracks.length) % appState.tracks.length;
playTrack(prevIndex);
    }
    
    function toggleRepeatMode() {
const modes = ['off', 'all', 'one'];
const currentIndex = modes.indexOf(appState.repeatMode);
appState.repeatMode = modes[(currentIndex + 1) % modes.length];

updateRepeatUI();

if (appState.repeatMode === 'off') {
    showToast('Repeat off', 'info');
} else if (appState.repeatMode === 'all') {
    showToast('Repeat all', 'info');
} else {
    showToast('Repeat one', 'info');
}
saveUserData();
    }
    
    function setPlaybackSpeed(speed) {
appState.playbackSpeed = speed;
if (howlInstance) {
    howlInstance.rate(speed);
}
const playbackSpeedText = getElement('playbackSpeedText');
if (playbackSpeedText) {
    playbackSpeedText.textContent = `${speed}x`;
}

// Update active state in speed menu
const speedMenu = getElement('speedMenu');
if (speedMenu) {
    speedMenu.querySelectorAll('button').forEach(btn => {
        btn.classList.remove('bg-primary/20');
        if (btn.textContent.trim() === `${speed}x`) {
            btn.classList.add('bg-primary/20');
        }
    });
}
    }
    
    function togglePlaybackSpeed() {
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
const currentIndex = speeds.indexOf(appState.playbackSpeed);
const nextIndex = (currentIndex + 1) % speeds.length;
setPlaybackSpeed(speeds[nextIndex]);
    }
    
    function setVolume(value, save = true) { 
const v = parseFloat(value) / 100; 
appState.volume = v; 
if (howlInstance) {
    howlInstance.volume(v);
}
const volumeSlider = getElement('volumeSlider');
if (volumeSlider) {
    volumeSlider.value = value;
    volumeSlider.style.setProperty('--volume-percent', `${value}%`);
}
const volumeText = getElement('volumeText');
if (volumeText) {
    volumeText.textContent = `${Math.round(value)}%`;
}

// Update volume icon
const volumeIcon = getElement('volumeIcon');
if (volumeIcon) {
    if (v === 0) {
        volumeIcon.className = 'fas fa-volume-mute';
    } else if (v < 0.5) {
        volumeIcon.className = 'fas fa-volume-down';
    } else {
        volumeIcon.className = 'fas fa-volume-up';
    }
}

if (save) saveUserData(); 
    }
    
    function skipBackward10() {
if (howlInstance) {
    const newTime = Math.max(0, howlInstance.seek() - 10);
    howlInstance.seek(newTime);
    updateProgress();
    showToast('Rewind 10s', 'info', 1000);
}
    }
    
    function skipForward10() {
if (howlInstance) {
    const newTime = Math.min(howlInstance.duration(), howlInstance.seek() + 10);
    howlInstance.seek(newTime);
    updateProgress();
    showToast('Skip 10s', 'info', 1000);
}
    }
    
    function adjustVolume(delta) {
const volumeSlider = document.getElementById('volumeSlider');
if (volumeSlider) {
    const currentValue = parseInt(volumeSlider.value, 10);
    const newVolume = Math.max(0, Math.min(100, Math.round(currentValue + delta * 100)));
    setVolume(newVolume, false);
    showToast(`Volume: ${newVolume}%`, 'info', 1000);
}
    }
    
    function toggleMute() {
const volumeSlider = getElement('volumeSlider');
if (!volumeSlider) return;

const currentVolume = parseFloat(volumeSlider.value);

if (currentVolume > 0) {
    appState.lastVolume = currentVolume;
    setVolume(0, false);
} else {
    setVolume(appState.lastVolume || 80, false);
}
saveUserData();
    }

    function initVolumeControlInteractions() {
const playerRight = document.getElementById('playerRight');
const volumeControl = playerRight?.querySelector('.volume-control');
if (!playerRight || !volumeControl) {
    return;
}

let hovering = false;
let focusing = false;
let touchTimeoutId = null;

const updateState = () => {
    if (hovering || focusing) {
        playerRight.classList.add('volume-expanded');
    } else {
        playerRight.classList.remove('volume-expanded');
    }
};

volumeControl.addEventListener('mouseenter', () => {
    hovering = true;
    updateState();
});

volumeControl.addEventListener('mouseleave', () => {
    hovering = false;
    updateState();
});

volumeControl.addEventListener('focusin', () => {
    focusing = true;
    updateState();
});

volumeControl.addEventListener('focusout', (event) => {
    if (!volumeControl.contains(event.relatedTarget)) {
        focusing = false;
        updateState();
    }
});

volumeControl.addEventListener('touchstart', () => {
    focusing = true;
    updateState();
    if (touchTimeoutId) {
        clearTimeout(touchTimeoutId);
    }
    touchTimeoutId = setTimeout(() => {
        focusing = false;
        updateState();
    }, 2000);
}, { passive: true });

updateState();
    }
    
    function shuffleArray(source = []) {
const array = [...source];
for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
}
return array;
    }
    
    function shufflePlaylist() { 
if (!Array.isArray(appState.tracks) || !appState.tracks.length) {
    showToast('Nothing in the queue to shuffle.', 'info', 2000);
    return;
}
const currentTrack = appState.tracks[appState.currentTrackIndex];
if (!currentTrack) return;

if (!appState.isShuffled) {
    syncOriginalTrackOrder({ force: true });
    const shuffled = typeof _ !== 'undefined' && _.shuffle
        ? _.shuffle(appState.tracks)
        : shuffleArray(appState.tracks);
    appState.tracks = shuffled;
    const newIndex = appState.tracks.findIndex(track => track.id === currentTrack.id);
    appState.currentTrackIndex = newIndex === -1 ? 0 : newIndex;
    appState.isShuffled = true;
    showToast('Shuffle on', 'info', 2000);
    } else {
    const restored = appState.originalTrackOrder.length
        ? appState.originalTrackOrder.map(track => track)
        : [...appState.tracks];
    let newIndex = restored.findIndex(track => track.id === currentTrack.id);
    if (newIndex === -1) newIndex = 0;
    appState.tracks = restored;
    appState.currentTrackIndex = newIndex;
    appState.isShuffled = false;
    showToast('Shuffle off', 'info', 2000);
}

updateShuffleUI();
saveUserData();
updateAllDisplays(); 
    }
    
    function toggleFavorite(id = null) { 
let trackId = id;
if (trackId === null || trackId === undefined) {
    trackId = appState.tracks[appState.currentTrackIndex]?.id;
}
if (trackId === undefined) return;

// Convert to string for consistent Set handling
trackId = String(trackId);

// Find media item (could be in any collection)
let media = appState.allMedia.find(m => String(m.globalId || m.id) === trackId) || 
           appState.originalTrackOrder.find(t => String(t.id) === trackId);

if (!media) return;

let message; 
if (appState.favorites.has(trackId)) { 
    appState.favorites.delete(trackId); 
    message = `Removed "${media.name}" from favorites.`; 
} else { 
    appState.favorites.add(trackId); 
    message = `Added "${media.name}" to favorites!`; 
} 
saveUserData(); 
updateAllDisplays(); 
showToast(message, 'info'); 
    }
    
    function seek(e) { 
if (!howlInstance) return; 
const duration = howlInstance.duration(); 
if (!duration) return; 
const rect = e.currentTarget.getBoundingClientRect(); 
const percent = (e.clientX - rect.left) / rect.width; 
const seekTime = Math.max(0, Math.min(percent * duration, duration)); 
howlInstance.seek(seekTime); 
updateProgress(); 
    }
    
    function seekFromInput(value) {
if (!howlInstance) return;
const duration = howlInstance.duration();
if (!duration) return;
const seekTime = (parseFloat(value) / 100) * duration;
howlInstance.seek(seekTime);
updateProgress();
    }
    
    function updateProgress() {
if (!howlInstance) return;
const currentTime = howlInstance.seek() || 0;
const duration = howlInstance.duration() || 0;
const percent = duration > 0 ? (currentTime / duration) * 100 : 0;

// Update both progress bars (old and new)
getElement('progressBar').style.width = `${percent}%`;
const topProgressBarFill = getElement('topProgressBarFill');
if (topProgressBarFill) {
    topProgressBarFill.style.width = `${percent}%`;
}

const seekInput = getElement('seekInput');
if (seekInput) {
    seekInput.value = percent;
}
getElement('currentTime').textContent = formatTime(currentTime);
updateLyricHighlight(currentTime);
if (voiceDetector && typeof voiceDetector.updateLyricTime === 'function') {
    voiceDetector.updateLyricTime(currentTime);
}
updateCollectionWatchProgress({ currentTime, duration });
    }

    function updateCollectionWatchProgress({ currentTime = null, duration = null, force = false, markComplete = false } = {}) {
if (!Array.isArray(appState.tracks) || appState.tracks.length === 0) return;
const track = appState.tracks[appState.currentTrackIndex];
if (!track) return;
if (!isPodcastOrAudiobookMedia(track)) return;

const mediaId = track.globalId || track.id;
if (!mediaId) return;

let resolvedDuration = 0;
if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
    resolvedDuration = duration;
} else if (howlInstance && typeof howlInstance.duration === 'function') {
    const howlDuration = howlInstance.duration();
    if (typeof howlDuration === 'number' && Number.isFinite(howlDuration) && howlDuration > 0) {
        resolvedDuration = howlDuration;
    }
}
if (!resolvedDuration && typeof track.duration === 'number' && Number.isFinite(track.duration) && track.duration > 0) {
    resolvedDuration = track.duration;
}
if (!resolvedDuration) return;

let effectiveTime = null;
if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
    effectiveTime = currentTime;
}
if (markComplete) {
    effectiveTime = resolvedDuration;
}
if (effectiveTime === null) {
    let seekPosition = 0;
    if (howlInstance && typeof howlInstance.seek === 'function') {
        const seekValue = howlInstance.seek();
        if (typeof seekValue === 'number' && Number.isFinite(seekValue)) {
            seekPosition = seekValue;
        }
    }
    effectiveTime = seekPosition;
}
const clampedTime = Math.max(0, Math.min(effectiveTime, resolvedDuration));
const now = Date.now();

appState.watchProgress[mediaId] = {
    currentTime: clampedTime,
    duration: resolvedDuration,
    lastWatched: now
};

if (force || (now - lastCollectionProgressPersist) > COLLECTION_PROGRESS_SAVE_INTERVAL_MS) {
    lastCollectionProgressPersist = now;
    saveUserData();
}
    }

    function syncOriginalTrackOrder({ force = false } = {}) {
if (appState.tracks.some(isPodcastOrAudiobookMedia)) {
    return;
}
if (!Array.isArray(appState.tracks)) {
    appState.originalTrackOrder = [];
    return;
}
if (!Array.isArray(appState.originalTrackOrder)) {
    appState.originalTrackOrder = [];
}
if (!appState.isShuffled || force) {
    appState.originalTrackOrder = appState.tracks.map(track => track);
    return;
}

const currentIds = new Set(appState.tracks.map(track => track?.id));
const updated = [];
appState.originalTrackOrder.forEach(track => {
    if (track && currentIds.has(track.id)) {
        updated.push(track);
        currentIds.delete(track.id);
    }
});
appState.tracks.forEach(track => {
    if (track && currentIds.has(track.id)) {
        updated.push(track);
        currentIds.delete(track.id);
    }
});
appState.originalTrackOrder = updated;
    }

    function restoreMusicQueueFromLibrary(force = false) {
const library = Array.isArray(appState.musicLibrary) ? appState.musicLibrary : [];
const shouldRestore = force || appState.tracks.some(isPodcastOrAudiobookMedia);
if (!shouldRestore) return;

appState.activeCollectionQueue = null;
appState.tracks = library.map(track => track);
appState.originalTrackOrder = library.map(track => track);
appState.currentTrackIndex = appState.tracks.length > 0 ? Math.min(appState.currentTrackIndex, appState.tracks.length - 1) : 0;
if (appState.currentTrackIndex < 0) appState.currentTrackIndex = 0;
appState.isPlaying = false;

if (howlInstance) {
    try {
        howlInstance.stop();
    } catch (stopError) {
        console.warn('Unable to stop current playback before restoring music queue:', stopError);
    }
    howlInstance.unload();
    howlInstance = null;
}

updateAllDisplays();
saveUserData();
    }

    function playTrackNext(trackId) { 
hideContextMenu(); 
const trackToMove = appState.allMedia.find(m => (m.globalId || m.id) === trackId) || 
                   appState.originalTrackOrder.find(t => t.id === trackId);
if (!trackToMove) return; 
if (isPodcastOrAudiobookMedia(trackToMove)) {
    showToast('Play podcasts and audiobooks from their detail pages to build a queue.', 'info');
    return;
}
const currentQueueIndex = appState.tracks.findIndex(t => t.id === trackId); 
if (currentQueueIndex !== -1) { 
    appState.tracks.splice(currentQueueIndex, 1); 
} 
const insertIndex = appState.currentTrackIndex + 1; 
appState.tracks.splice(insertIndex, 0, trackToMove); 
if (currentQueueIndex !== -1 && currentQueueIndex < appState.currentTrackIndex) { 
    appState.currentTrackIndex--; 
} 
syncOriginalTrackOrder();
saveUserData();
showToast(`"${trackToMove.name}" set to play next.`, 'success'); 
updateAllDisplays();
    }

    function addToQueue(trackId) { 
hideContextMenu(); 
const trackToAdd = appState.allMedia.find(m => (m.globalId || m.id) === trackId) || 
                  appState.originalTrackOrder.find(t => t.id === trackId);
if (!trackToAdd) return; 

if (isPodcastOrAudiobookMedia(trackToAdd)) {
    showToast('Play podcasts and audiobooks from their detail pages to add them in order.', 'info');
    return;
}
// Check if track is already in queue
const isAlreadyInQueue = appState.tracks.some(t => (t.globalId || t.id) === trackId);

if (isAlreadyInQueue) {
    showToast(`"${trackToAdd.name}" is already in queue.`, 'info');
    return;
}

// Add to end of queue
appState.tracks.push(trackToAdd); 
if (isMusicLibraryMedia(trackToAdd)) {
    if (!Array.isArray(appState.musicLibrary)) {
        appState.musicLibrary = [];
    }
    if (!appState.musicLibrary.some(track => track.id === trackToAdd.id)) {
        appState.musicLibrary.push(trackToAdd);
    }
}
syncOriginalTrackOrder();
saveUserData();
showToast(`"${trackToAdd.name}" added to queue.`, 'success'); 
updateAllDisplays();
    }

