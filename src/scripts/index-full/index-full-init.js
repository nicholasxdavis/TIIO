// --- EVENT LISTENERS & INIT ---
    async function initApp() { 
const startTime = performance.now();

// Electron availability checked silently

initCoverGenerator();

await loadUserData();
initMetadataSettings();
initVoiceDetector();
initLyricSettings();

const scanStart = performance.now();
await scanMediaLibrary(); 
perfMetrics.mediaLoadTime = Math.round(performance.now() - scanStart);

setupEventListeners(); 
initVolumeControlInteractions();

const renderStart = performance.now();
showPage(appState.currentPage);
perfMetrics.firstRenderTime = Math.round(performance.now() - renderStart);

// Initialize volume slider CSS variable
const volumeSlider = getElement('volumeSlider');
if (volumeSlider) {
    volumeSlider.style.setProperty('--volume-percent', `${volumeSlider.value}%`);
}

// App initialization complete

showToast('TIIO Media Player initialized!', 'success'); 
    }
    function setupEventListeners() { 
// Drag and drop support for main content
const mainContent = document.getElementById('mainContent');
if (mainContent) {
    mainContent.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        mainContent.classList.add('drag-over');
    });
    
    mainContent.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        mainContent.classList.remove('drag-over');
    });
    
    mainContent.addEventListener('drop', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        mainContent.classList.remove('drag-over');
        
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
            showToast(`Drag & drop is not yet supported. Please add files to the add-on folder manually.`, 'info', 5000);
            setTimeout(() => showPage('addOnManager'), 2000);
        }
    });
}

// Global keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Don't trigger shortcuts when typing in input fields
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    const lowerKey = e.key.toLowerCase();
    const videoOpen = typeof window !== 'undefined' && typeof window.isVideoPlayerOpen === 'function' && window.isVideoPlayerOpen();
    if (videoOpen) {
        const allowSearchShortcut = lowerKey === 's' && (e.ctrlKey || e.metaKey);
        const suppressedKeys = [' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'm', 's', 'r', 'f', 'l', 'q', 'escape'];
        if (!allowSearchShortcut && suppressedKeys.includes(lowerKey)) {
            return;
        }
    }
    
    switch(lowerKey) {
        case ' ':
            e.preventDefault();
            playPause();
            break;
        case 'arrowleft':
            e.preventDefault();
            if (e.shiftKey) {
                previousTrack();
            } else {
                skipBackward10();
            }
            break;
        case 'arrowright':
            e.preventDefault();
            if (e.shiftKey) {
                nextTrack();
            } else {
                skipForward10();
            }
            break;
        case 'arrowup':
            e.preventDefault();
            adjustVolume(0.1);
            break;
        case 'arrowdown':
            e.preventDefault();
            adjustVolume(-0.1);
            break;
        case 'm':
            e.preventDefault();
            toggleMute();
            break;
        case 's':
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                showSearchPage();
            } else {
                shufflePlaylist();
            }
            break;
        case 'r':
            e.preventDefault();
            toggleRepeatMode();
            break;
        case 'f':
            if (!e.ctrlKey && !e.metaKey) {
                const favId = appState.tracks[appState.currentTrackIndex]?.id;
                if (favId) toggleFavorite(favId);
            }
            break;
        case 'l':
            if (!e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                toggleLyricsPanel();
            }
            break;
        case 'q':
            e.preventDefault();
            toggleQueue();
            break;
        case 'escape':
            e.preventDefault();
            hideContextMenu();
            closeMarkdownModal();
            closeQueue();
            closeLyricsPanel();
            break;
    }
});

// Progress update loop for Howler.js
setInterval(() => {
    if (howlInstance && appState.isPlaying) {
        updateProgress();
    }
}, 100); // Update every 100ms for smooth progress

// Advanced Search - works across all media types, playlists, folders
let searchTimeout;
const searchInput = getElement('searchInput');
if (searchInput) {
    const performSearch = (query) => {
        const trimmed = (query || '').trim();
        showSearchResults(trimmed);
    };
    
    const debouncedSearch = typeof _ !== 'undefined' && _.debounce ? 
        _.debounce((e) => {
            performSearch(e.target.value);
        }, 300) :
        (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                performSearch(e.target.value);
            }, 300);
        };
    
    searchInput.addEventListener('input', debouncedSearch);
    
    // Search on Enter key
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(searchTimeout);
            performSearch(e.target.value);
        }
    });
}
const autoCollectionsToggle = getElement('autoCollectionsToggle');
if (autoCollectionsToggle) {
    const currentEnabled = appState.autoCollectionSettings?.enabled !== false;
    autoCollectionsToggle.checked = currentEnabled;
    autoCollectionsToggle.addEventListener('change', (e) => {
        appState.autoCollectionSettings = appState.autoCollectionSettings || {
            enabled: true,
            minTrackRequirement: 10,
            batchSize: 5,
            refreshIntervalMs: WEEK_IN_MS,
            playlistTargetLength: 16,
            radioTargetLength: 26
        };
        appState.autoCollectionSettings.enabled = e.target.checked;
        if (e.target.checked) {
            requestAutoCollectionRefresh({ reason: 'settings-toggle', delay: 300 });
        } else {
            scheduleAutoCollectionMaintenance();
        }
        saveUserData();
        if (appState.currentPage === 'home') {
            updateHomePage();
        }
    });
}
    }
    // Global error handler
    window.addEventListener('error', (e) => {
console.error('Global error:', e.error);
if (typeof showToast === 'function') {
    showToast('An error occurred. Please try refreshing.', 'error');
}
    });
    
    window.addEventListener('unhandledrejection', (e) => {
console.error('Unhandled promise rejection:', e.reason);
if (typeof showToast === 'function') {
    showToast('Operation failed. Please try again.', 'error');
}
    });
    
    if (window.electron) {
console.log('[Electron] API detected!', {
    hasSelectFolder: !!window.electron.selectFolder,
    hasScanFolder: !!window.electron.scanFolder,
    hasReadDir: !!window.electron.readDir,
    isElectron: window.electron.isElectron,
    platform: window.electron.platform
});
    } else {
console.warn('[Electron] API not detected - running in browser mode');
    }
    
    // Production logging (only errors in production)
    // In Electron, check if we're served from file:// (production) vs http:// (dev)
    const isProduction = window.location.protocol === 'file:' || 
                (!window.location.href.includes('localhost') && !window.location.href.includes('127.0.0.1'));
    
    if (isProduction) {
        // Production mode - suppress console.log but keep errors
        const originalLog = console.log;
        console.log = () => {}; // Suppress logs
        console.originalLog = originalLog; // Keep for debugging
    }
    
    // Hide loading screen after init
    function hideLoadingScreen() {
const loadingScreen = document.getElementById('loadingScreen');
if (loadingScreen) {
    loadingScreen.style.opacity = '0';
    setTimeout(() => {
        loadingScreen.remove();
    }, 500);
}
    }
    
    window.addEventListener('DOMContentLoaded', () => {
try {
    // Load cookies preference
    initApp().then(() => {
        // Hide loading screen after app is initialized
        setTimeout(hideLoadingScreen, 300);
    }).catch((error) => {
        console.error('Init error:', error);
        hideLoadingScreen();
        showToast('Failed to load media library', 'error');
    });
} catch (error) {
    console.error('Failed to initialize app:', error);
    hideLoadingScreen();
    document.body.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; height: 100vh; background: #121212; color: white; flex-direction: column; gap: 20px;">
            <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: #e2742f;"></i>
            <h1 style="font-size: 24px; font-weight: bold;">Failed to Start TIIO</h1>
            <p style="color: #b3b3b3;">Please restart the application.</p>
            <button onclick="location.reload()" style="background: #e2742f; color: white; padding: 12px 24px; border: none; border-radius: 8px; cursor: pointer; font-weight: 600;">
                Reload App
            </button>
        </div>
    `;
}
    });

