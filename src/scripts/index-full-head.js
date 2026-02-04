// Fallback if Tailwind CDN fails (offline mode)
if (typeof tailwind === 'undefined') {
  console.warn('Tailwind CDN unavailable, using inline styles');
}

// Icon fallback system
window.iconFallbackLoaded = false;

function loadLocalIcons() {
  if (window.iconFallbackLoaded) return;
  window.iconFallbackLoaded = true;

  console.warn('Font Awesome CDN unavailable - using local SVG icons');

  // Icon mapping: Font Awesome class -> Local SVG file
  const iconMap = {
    'fa-home': 'home',
    'fa-music': 'music',
    'fa-compact-disc': 'compact-disc',
    'fa-film': 'film',
    'fa-video': 'video',
    'fa-tv': 'tv',
    'fa-podcast': 'podcast',
    'fa-microphone-lines': 'podcast',
    'fa-book-open': 'book-open',
    'fa-folder-open': 'folder-open',
    'fa-search': 'search',
    'fa-wifi': 'wifi',
  };

  // Add CSS to hide Font Awesome icons and show inline SVGs
  const style = document.createElement('style');
  style.textContent = `
        .fa, .fas, .far, .fab {
            display: inline-block;
            width: 1em;
            height: 1em;
            vertical-align: -0.125em;
        }
        .local-icon {
            display: inline-block;
            width: 1em;
            height: 1em;
            vertical-align: -0.125em;
        }
        .local-icon svg {
            width: 100%;
            height: 100%;
            fill: currentColor;
        }
    `;
  document.head.appendChild(style);

  // Replace icons after DOM loads
  setTimeout(() => {
    document.querySelectorAll('i[class*="fa-"]').forEach(icon => {
      const classes = Array.from(icon.classList);
      const iconClass = classes.find(c => iconMap[c]);

      if (iconClass && iconMap[iconClass]) {
        const svgFile = iconMap[iconClass];
        const span = document.createElement('span');
        span.className = 'local-icon ' + icon.className.replace(/fa[sr]?/g, '').trim();

        // Load SVG inline
        fetch(`ui/icons/${svgFile}.svg`)
          .then(r => r.text())
          .then(svg => {
            span.innerHTML = svg;
            icon.replaceWith(span);
          })
          .catch(e => {
            console.warn(`Failed to load icon: ${svgFile}`, e);
            // Fallback to Unicode
            const unicode = {
              home: 'ðŸ ',
              music: 'ðŸŽµ',
              'compact-disc': 'ðŸ’¿',
              film: 'ðŸŽ¬',
              video: 'ðŸ“¹',
              tv: 'ðŸ“º',
              podcast: 'ðŸŽ™ï¸',
              'book-open': 'ðŸ“–',
              'folder-open': 'ðŸ“',
              search: 'ðŸ”',
              wifi: 'ðŸ“¡',
            };
            span.textContent = unicode[svgFile] || 'â€¢';
            icon.replaceWith(span);
          });
      }
    });
  }, 500);
}

// Check if Font Awesome loaded after 2 seconds
setTimeout(() => {
  const testIcon = document.createElement('i');
  testIcon.className = 'fas fa-home';
  testIcon.style.position = 'absolute';
  testIcon.style.visibility = 'hidden';
  document.body.appendChild(testIcon);

  const computed = window.getComputedStyle(testIcon);
  const fontFamily = computed.getPropertyValue('font-family');

  if (!fontFamily.includes('Font Awesome')) {
    loadLocalIcons();
  }

  document.body.removeChild(testIcon);
}, 2000);
