// --- UI & NOTIFICATIONS ---
    function showToast(message, type = 'info', duration = 3000) { 
const c = getElement('toastContainer'); 
const t = document.createElement('div'); 
t.className = `animate__animated animate__fadeInRight toast-${type}`; 
// Remove emojis from message
t.textContent = message.replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '').trim();
c.appendChild(t); 

// Auto-dismiss if duration is set
if (duration && duration < 900000) {
    setTimeout(() => { 
        t.classList.replace('animate__fadeInRight', 'animate__fadeOutRight'); 
        t.addEventListener('animationend', () => t.remove(), { once: true }); 
    }, duration);
}

return t; // Return toast element for manual dismissal
    }
    function updateThemeIcon() { 
const themeIcon = getElement('themeIcon');
if (themeIcon) {
    themeIcon.className = `fas fa-${appState.theme === 'dark' ? 'moon' : 'sun'} text-gray-400`;
}
    }
    function updateFavoriteButton() {
const favoriteBtn = getElement('favoriteBtn');
if (!favoriteBtn) return;
const currentTrack = appState.tracks[appState.currentTrackIndex];
if (!currentTrack) return;
const isFavorite = appState.favorites.has(currentTrack.id);
const icon = favoriteBtn.querySelector('i');
if (icon) {
    icon.className = isFavorite ? 'fas fa-heart favorite-active' : 'far fa-heart';
}
    }

    function updateShuffleUI() {
const shuffleBtn = getElement('shuffleBtn');
const shuffleIcon = getElement('shuffleIcon');
if (shuffleBtn) {
    shuffleBtn.classList.toggle('active', !!appState.isShuffled);
}
if (shuffleIcon) {
    shuffleIcon.classList.toggle('text-orange-400', !!appState.isShuffled);
    shuffleIcon.classList.toggle('text-gray-400', !appState.isShuffled);
}
    }

    function updateRepeatUI() {
const repeatBtn = getElement('repeatBtn');
const repeatIcon = getElement('repeatIcon');
const mode = appState.repeatMode || 'off';
if (repeatBtn) {
    repeatBtn.classList.toggle('active', mode !== 'off');
    repeatBtn.dataset.mode = mode;
}
if (repeatIcon) {
    repeatIcon.className = 'fas fa-repeat';
    repeatIcon.classList.toggle('text-orange-400', mode !== 'off');
    repeatIcon.classList.toggle('text-gray-400', mode === 'off');
    if (mode === 'one') {
        repeatIcon.classList.add('fa-repeat');
    }
}
    }
    function showModal(id) { 
const modal = getElement(id);
if (modal) modal.classList.replace('modal-hidden', 'modal-visible');
    }
    function hideModal(id) { 
const modal = getElement(id);
if (modal) modal.classList.replace('modal-visible', 'modal-hidden');
    }
    function updateAllDisplays() { 
updatePageContent(); 
updateFavoriteButton(); 
updateCustomPlaylists(); 
updateCustomFolders();
updateShuffleUI();
updateRepeatUI();
renderPlayingQueue(); 
syncVoiceDetectorSchedule();
    }
    
    function applyLyricProviderSettingsToUI(settings = appState.lyricProviders || defaultLyricProviderSettings()) {
const resolved = {
    ...defaultLyricProviderSettings(),
    ...settings,
    genius: {
        ...defaultLyricProviderSettings().genius,
        ...(settings?.genius || {})
    }
};
appState.lyricProviders = resolved;

const ovhToggle = getElement('lyricsOvhToggle');
const lrclibToggle = getElement('lrclibToggle');
const geniusToggle = getElement('geniusToggle');
const geniusClientId = getElement('geniusClientId');
const geniusClientSecret = getElement('geniusClientSecret');
const geniusAccessToken = getElement('geniusAccessToken');

if (ovhToggle) ovhToggle.checked = !!resolved.lyricsOvh.enabled;
if (lrclibToggle) lrclibToggle.checked = !!resolved.lrclib.enabled;
if (geniusToggle) geniusToggle.checked = !!resolved.genius.enabled;
if (geniusClientId) geniusClientId.value = resolved.genius.clientId || '';
if (geniusClientSecret) geniusClientSecret.value = resolved.genius.clientSecret || '';
if (geniusAccessToken) geniusAccessToken.value = resolved.genius.accessToken || '';
    }

    function updateLyricProviderSettings({ save = true } = {}) {
const ovhToggle = getElement('lyricsOvhToggle');
const lrclibToggle = getElement('lrclibToggle');
const geniusToggle = getElement('geniusToggle');
const geniusClientId = getElement('geniusClientId');
const geniusClientSecret = getElement('geniusClientSecret');
const geniusAccessToken = getElement('geniusAccessToken');

const current = appState.lyricProviders || defaultLyricProviderSettings();

appState.lyricProviders = {
    lyricsOvh: { enabled: ovhToggle ? ovhToggle.checked : current.lyricsOvh.enabled },
    lrclib: { enabled: lrclibToggle ? lrclibToggle.checked : current.lrclib.enabled },
    genius: {
        enabled: geniusToggle ? geniusToggle.checked : current.genius.enabled,
        clientId: geniusClientId ? geniusClientId.value.trim() : current.genius.clientId,
        clientSecret: geniusClientSecret ? geniusClientSecret.value.trim() : current.genius.clientSecret,
        accessToken: geniusAccessToken ? geniusAccessToken.value.trim() : current.genius.accessToken
    }
};

if (save) {
    saveUserData();
}
    }

    function initLyricSettings() {
applyLyricProviderSettingsToUI(appState.lyricProviders);
const listeners = [
    getElement('lyricsOvhToggle'),
    getElement('lrclibToggle'),
    getElement('geniusToggle')
].filter(Boolean);
listeners.forEach((el) => {
    el.addEventListener('change', () => updateLyricProviderSettings());
});

const inputs = [
    getElement('geniusClientId'),
    getElement('geniusClientSecret'),
    getElement('geniusAccessToken')
].filter(Boolean);
inputs.forEach((input) => {
    const handler = () => updateLyricProviderSettings();
    input.addEventListener('change', handler);
    input.addEventListener('blur', handler);
});
    }

    function persistOmdbKey(key) {
try {
    if (key) {
        localStorage.setItem('tiio_omdb_key', key);
        localStorage.setItem('tiio_metadata_keys', JSON.stringify({ omdb: key }));
    } else {
        localStorage.removeItem('tiio_omdb_key');
        localStorage.removeItem('tiio_metadata_keys');
    }
} catch (error) {
    console.warn('Unable to persist OMDb key:', error);
}
    }

    function updateOmdbKeyStatus(key, options = {}) {
const { pending = false } = options;
const statusEl = getElement('omdbKeyStatus');
if (!statusEl) return;

statusEl.classList.remove('text-green-400', 'text-amber-400', 'text-gray-500');

if (pending) {
    statusEl.textContent = 'Unsaved changes. Click save to update.';
    statusEl.classList.add('text-amber-400');
    return;
}

if (key) {
    statusEl.textContent = 'Key saved locally. Metadata sync will use OMDb for movies and shows.';
    statusEl.classList.add('text-green-400');
} else {
    statusEl.textContent = 'No OMDb key saved. Metadata will use limited defaults.';
    statusEl.classList.add('text-gray-500');
}
    }

    function saveOmdbKeyFromInput(rawValue = '') {
const key = (rawValue || '').trim();
appState.omdbKey = key;
persistOmdbKey(key);
updateOmdbKeyStatus(key);
saveUserData();
showToast(key ? 'OMDb API key saved.' : 'OMDb API key cleared.', key ? 'success' : 'info');
    }

    function initMetadataSettings() {
const omdbInput = getElement('omdbKey');
if (!omdbInput || omdbInput.dataset.bound === 'true') {
    updateOmdbKeyStatus(omdbInput ? omdbInput.value.trim() : appState.omdbKey);
    return;
}

const saveBtn = getElement('omdbKeySaveBtn');
const clearBtn = getElement('omdbKeyClearBtn');

omdbInput.addEventListener('input', () => {
    const value = omdbInput.value.trim();
    const pending = value !== (appState.omdbKey || '');
    updateOmdbKeyStatus(value, { pending });
});

omdbInput.addEventListener('keyup', (event) => {
    if (event.key === 'Enter') {
        saveOmdbKeyFromInput(omdbInput.value);
        omdbInput.blur();
    }
});

if (saveBtn) {
    saveBtn.addEventListener('click', () => {
        saveOmdbKeyFromInput(omdbInput.value);
    });
}

if (clearBtn) {
    clearBtn.addEventListener('click', () => {
        omdbInput.value = '';
        saveOmdbKeyFromInput('');
    });
}

omdbInput.dataset.bound = 'true';
const initialValue = omdbInput.value.trim() || appState.omdbKey || '';
omdbInput.value = initialValue;
updateOmdbKeyStatus(initialValue);
    }

    function initVoiceDetector() {
if (voiceDetector || !window.VoiceDetector) {
    return;
}
try {
    voiceDetector = VoiceDetector.fromHowler({
        threshold: 0.02,
        holdMs: 220,
        smoothing: 0.65,
        onLyricWindowEnter: ({ lyricTime }) => {
            if (typeof lyricTime === 'number' && Number.isFinite(lyricTime)) {
                updateLyricHighlight(lyricTime);
            }
        }
    });
    syncVoiceDetectorSchedule();
} catch (error) {
    console.warn('Voice detector could not be initialised:', error);
    voiceDetector = null;
}
    }

