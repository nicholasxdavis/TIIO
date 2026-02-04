// --- SEARCH FUNCTIONALITY ---
    function showSearchResults(query) {
hideContextMenu();
const rawQuery = (query || '').trim();
const normalizedQuery = rawQuery.toLowerCase();
appState.searchQuery = normalizedQuery;
if (normalizedQuery && appState.currentPage !== 'search' && !appState.previousPageBeforeSearch) {
    appState.previousPageBeforeSearch = appState.currentPage || 'home';
}

const safeQuery = rawQuery
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Ensure we only ever keep one search results page in the DOM
const existingSearchPages = Array.from(document.querySelectorAll('#searchResultsPage'));
existingSearchPages.slice(1).forEach(node => node.remove());

// Create search results page if it doesn't exist
let searchPage = document.getElementById('searchResultsPage');
if (!searchPage) {
    searchPage = document.createElement('div');
    searchPage.id = 'searchResultsPage';
    searchPage.className = 'page-content hidden glass-card p-6';
    getElement('musicPage').parentElement.appendChild(searchPage);
}

if (!elementCache.has('searchResultsPage') || elementCache.get('searchResultsPage') !== searchPage) {
    elementCache.set('searchResultsPage', searchPage);
}

// If there's no query, either restore the previous page or show the search prompt
if (!normalizedQuery) {
    if (appState.previousPageBeforeSearch) {
        let fallbackPage = appState.previousPageBeforeSearch || appState.lastDetailFallback || appState.currentPage || 'music';
        appState.previousPageBeforeSearch = null;
        appState.searchQuery = '';

        if (searchPage) {
            searchPage.classList.add('hidden');
            searchPage.style.display = 'none';
            searchPage.style.visibility = 'hidden';
        }

        if (!fallbackPage || fallbackPage === 'search') {
            fallbackPage = 'music';
        }

        showPage(fallbackPage);
        return;
    }

    searchPage.innerHTML = `
        <div class="flex flex-col items-center justify-center py-16 text-center space-y-4">
            <i class="fas fa-search text-4xl text-gray-500"></i>
            <div>
                <h2 class="text-xl font-semibold mb-1">Search your library</h2>
                <p class="text-sm text-gray-400">Start typing to find songs, albums, playlists, folders, podcasts, and more.</p>
            </div>
        </div>
    `;
    
    document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
    searchPage.classList.remove('hidden');
    searchPage.style.display = 'block';
    searchPage.style.visibility = 'visible';
    appState.currentPage = 'search';
    
    const mainContent = getElement('mainContent');
    if (mainContent) {
        mainContent.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
}

const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
const getFieldValue = (value) => (value || '').toString().toLowerCase();
const scoreFieldMatch = (fieldValue, weightStart = 100, weightContains = 50) => {
    if (!fieldValue || !normalizedQuery) return 0;
    const idx = fieldValue.indexOf(normalizedQuery);
    if (idx === -1) return 0;
    if (idx === 0) return weightStart;
    return Math.max(weightContains - idx, 5);
};

const seenTrackIds = new Set();
const trackMatches = [];
for (const media of appState.allMedia || []) {
    const mediaId = media?.globalId || media?.id;
    if (!mediaId || seenTrackIds.has(mediaId)) continue;
    
    const fields = [
        getFieldValue(media.displayName || media.name),
        getFieldValue(media.artist),
        getFieldValue(media.album || media.albumName),
        getFieldValue(media.category || media.type),
        getFieldValue(media.seriesName),
        getFieldValue(media.collectionTitle),
        ...(Array.isArray(media.tags) ? media.tags.map(getFieldValue) : [])
    ];
    
    if (queryTokens.length && !queryTokens.every(token => fields.some(field => field.includes(token)))) {
        continue;
    }
    
    let score = 0;
    score += scoreFieldMatch(fields[0], 180, 80);
    score += scoreFieldMatch(fields[1], 120, 60);
    score += scoreFieldMatch(fields[2], 80, 40);
    score += scoreFieldMatch(fields[3], 40, 20);
    
    if (!score) {
        // Fallback: give a tiny score if any field matches the tokens individually
        const tokenScore = queryTokens.reduce((acc, token) => {
            const tokenMatches = fields.some(field => field.includes(token));
            return tokenMatches ? acc + 10 : acc;
        }, 0);
        score += tokenScore;
    }
    
    if (score > 0 || queryTokens.length === 0) {
        trackMatches.push({ media, score, name: fields[0] });
        seenTrackIds.add(mediaId);
    }
}

trackMatches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.name || '').localeCompare(b.name || '');
});

const totalTrackMatches = trackMatches.length;
const maxResults = normalizedQuery.length <= 2 ? 12 : 40;
const trimmedTrackMatches = trackMatches.slice(0, maxResults).map(entry => entry.media);

const artistLibrary = ensureArtistLibrary();
const artistMatches = [];
if (normalizedQuery) {
    artistLibrary.forEach(artist => {
        if (!artist || artist.isUnknown) return;
        const nameLower = artist.name.toLowerCase();
        if (!nameLower.includes(normalizedQuery)) {
            const tokensMatch = queryTokens.length > 1 && queryTokens.every(token => nameLower.includes(token));
            if (!tokensMatch) return;
        }
        let score = 0;
        if (nameLower.startsWith(normalizedQuery)) {
            score += 200;
        } else if (nameLower.includes(normalizedQuery)) {
            score += 120 - nameLower.indexOf(normalizedQuery);
        }
        queryTokens.forEach(token => {
            if (nameLower.startsWith(token)) score += 40;
        });
        score += artist.trackCount * 2;
        artistMatches.push({ artist, score });
    });
}

artistMatches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.artist.name.localeCompare(b.artist.name);
});

const trimmedArtistMatches = artistMatches.slice(0, 8).map(entry => entry.artist);

const results = {
    tracks: trimmedTrackMatches,
    artists: trimmedArtistMatches,
    playlists: Object.keys(appState.playlists).filter(name => 
        name.toLowerCase().includes(normalizedQuery)
    ),
    folders: Object.keys(appState.folders).filter(name => 
        name.toLowerCase().includes(normalizedQuery) ||
        appState.folders[name].path?.toLowerCase().includes(normalizedQuery)
    )
};

const totalResultsFull = totalTrackMatches + results.playlists.length + results.folders.length;
const totalArtistResults = results.artists.length;
const combinedResultsTotal = totalResultsFull + totalArtistResults;
const showTrimmedNotice = totalTrackMatches > results.tracks.length && results.tracks.length > 0;
const resultsSummary = showTrimmedNotice
    ? `Showing top ${results.tracks.length} of ${totalTrackMatches} media matches • ${combinedResultsTotal} total results for "${safeQuery}"`
    : `Found ${combinedResultsTotal} results for "${safeQuery}"`;
const showMediaSection = results.tracks.length > 0;
const showPlaylistsSection = results.playlists.length > 0;
const showFoldersSection = results.folders.length > 0;
const showArtistsSection = results.artists.length > 0;

searchPage.innerHTML = `
    <div class="mb-6">
        <h2 class="text-xl font-medium mb-2">Search Results</h2>
        <p class="text-sm text-gray-400">${resultsSummary}</p>
    </div>
    
    ${showArtistsSection ? `
        <div class="mb-6" id="searchArtistsSection">
            <h3 class="text-lg font-medium mb-4 text-primary">Artists (${results.artists.length})</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4" id="searchArtistsGrid"></div>
        </div>
    ` : ''}
    
    ${showMediaSection ? `
        <div class="mb-6" id="searchMediaSection">
            <h3 class="text-lg font-medium mb-4 text-primary">Media (${results.tracks.length})</h3>
            ${showTrimmedNotice ? `
                <p class="text-xs text-gray-500 mb-3 uppercase tracking-wide">Refine your search to see more exact matches</p>
            ` : ''}
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-5" id="searchMediaGrid"></div>
        </div>
    ` : ''}
    
    ${showPlaylistsSection ? `
        <div class="mb-6" id="searchPlaylistsSection">
            <h3 class="text-lg font-medium mb-4 text-primary">Playlists (${results.playlists.length})</h3>
            <div class="space-y-2" id="searchPlaylistsList"></div>
        </div>
    ` : ''}
    
    ${showFoldersSection ? `
        <div class="mb-6" id="searchFoldersSection">
            <h3 class="text-lg font-medium mb-4 text-primary">Folders (${results.folders.length})</h3>
            <div class="space-y-2" id="searchFoldersList"></div>
        </div>
    ` : ''}
    
    ${combinedResultsTotal === 0 ? `
        <div class="text-center py-12">
            <i class="fas fa-search text-gray-500 text-4xl mb-4"></i>
            <p class="text-gray-400">No results found for "${safeQuery}"</p>
            <p class="text-sm text-gray-500 mt-2">Try searching for artist names, track titles, or playlist names</p>
        </div>
    ` : ''}
`;

// Render results
if (showMediaSection) {
    const grid = document.getElementById('searchMediaGrid');
    if (grid) {
        const mediaCards = results.tracks.map(media => {
            const mediaId = media.globalId || media.id;
            const pIdx = appState.tracks.findIndex(t => (t.globalId || t.id) === mediaId);
        const isCurrent = pIdx === appState.currentTrackIndex;
            return createMediaItemHTML(media, mediaId, isCurrent, true, 'grid', media.type);
    }).join('');
        grid.innerHTML = mediaCards || '<p class="text-sm text-gray-500">Media hidden due to an unexpected rendering issue.</p>';
        grid.style.display = mediaCards ? 'grid' : 'none';
    }
}

if (showArtistsSection) {
    const grid = document.getElementById('searchArtistsGrid');
    if (grid) {
        grid.innerHTML = results.artists.map(artist => renderArtistCard(artist, { variant: 'search' })).join('');
    }
}

if (showPlaylistsSection) {
    const list = document.getElementById('searchPlaylistsList');
    if (list) {
    list.innerHTML = results.playlists.map(name => {
        const playlist = appState.playlists[name];
        const trackCount = Array.isArray(playlist) ? playlist.length : (playlist.tracks ? playlist.tracks.length : 0);
        return `
            <div class="flex items-center justify-between p-3 rounded-xl glass-card hover:bg-white/5 cursor-pointer transition-all" onclick="showPage('customPlaylist_${name}')">
                <div class="flex items-center space-x-3">
                    <i class="fas fa-list-music text-primary"></i>
                    <div>
                        <div class="font-medium">${name}</div>
                        <div class="text-xs text-gray-500">${trackCount} tracks</div>
                    </div>
                </div>
                <i class="fas fa-chevron-right text-gray-400"></i>
            </div>
        `;
    }).join('');
    }
}

if (showFoldersSection) {
    const list = document.getElementById('searchFoldersList');
    if (list) {
    list.innerHTML = results.folders.map(name => {
        const folder = appState.folders[name];
        return `
            <div class="flex items-center justify-between p-3 rounded-xl glass-card hover:bg-white/5 cursor-pointer transition-all" onclick="showFolderPage('${name}')">
                <div class="flex items-center space-x-3">
                    <i class="fas fa-folder text-primary"></i>
                    <div>
                        <div class="font-medium">${name}</div>
                        <div class="text-xs text-gray-500">${folder.mediaCount || 0} items \u2022 ${folder.path}</div>
                    </div>
                </div>
                <i class="fas fa-chevron-right text-gray-400"></i>
            </div>
        `;
    }).join('');
    }
}

document.querySelectorAll('.page-content').forEach(el => el.classList.add('hidden'));
searchPage.classList.remove('hidden');
searchPage.style.display = 'block';
searchPage.style.visibility = 'visible';
appState.currentPage = 'search';

const mainContent = getElement('mainContent');
if (mainContent) {
    mainContent.scrollTo({ top: 0, behavior: 'smooth' });
}
    }
    
    // Performance monitoring
    const perfMetrics = {
startTime: Date.now(),
mediaLoadTime: 0,
firstRenderTime: 0
    };

