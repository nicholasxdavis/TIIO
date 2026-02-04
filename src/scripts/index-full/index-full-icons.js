(() => {
  const lucide = window.lucide;
  if (!lucide || !lucide.icons) {
    console.warn('[Icons] Lucide not available, retaining Font Awesome fallback.');
    return;
  }

  const { icons } = lucide;
  const ICON_CLASS_REGEX = /^fa[srldb]?$/;

const ICON_MAP = {
  'fa-arrow-left': ['ArrowLeft'],
  'fa-book-open': ['BookOpen'],
  'fa-clock': ['Clock', 'Clock3'],
  'fa-cloud-download-alt': ['DownloadCloud', 'CloudDownload'],
  'fa-cog': ['Settings', 'Cog'],
  'fa-compact-disc': ['Disc'],
  'fa-ellipsis-h': ['Ellipsis', 'MoreHorizontal'],
  'fa-film': ['Film', 'Clapperboard'],
  'fa-folder-open': ['FolderOpen'],
  'fa-folder-tree': ['FolderTree', 'TreePine', 'GitBranch'],
  'fa-heart': ['Heart'],
  'fa-home': ['Home'],
  'fa-image': ['Image'],
  'fa-list': ['List', 'ListChecks'],
  'fa-music': ['Music'],
  'fa-play': ['Play'],
  'fa-plus': ['Plus'],
  'fa-podcast': ['Podcast', 'Radio'],
  'fa-repeat': ['Repeat2', 'Repeat'],
  'fa-search': ['Search'],
  'fa-shuffle': ['Shuffle'],
  'fa-sliders-h': ['SlidersHorizontal', 'Sliders'],
  'fa-step-backward': ['SkipBack', 'Rewind'],
  'fa-step-forward': ['SkipForward', 'FastForward'],
  'fa-sync-alt': ['RefreshCcw', 'RefreshCw'],
  'fa-th': ['Grid', 'Grid2X2'],
  'fa-times': ['X'],
  'fa-trash-alt': ['Trash2', 'Trash'],
  'fa-volume-up': ['Volume2', 'Volume'],
  'fa-window-maximize': ['Maximize', 'Expand'],
  'fa-window-minimize': ['Minus', 'Subtract']
};

function toKebabCase(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

function findLucideIcon(iconClass) {
  const candidates = ICON_MAP[iconClass];
  if (!candidates) return null;
  return candidates.find(candidate => icons[candidate]);
}

function enhanceIcon(element) {
  if (element.dataset.lucideApplied === 'true') return;

  const classes = Array.from(element.classList);
  const iconClass = classes.find(cls => ICON_MAP[cls]);

  if (!iconClass) return;

  const lucideName = findLucideIcon(iconClass);
  if (!lucideName) return;

  const lucideIcon = icons[lucideName];
  if (!lucideIcon || typeof lucideIcon.toSvg !== 'function') return;

  element.dataset.lucideApplied = 'true';
  element.setAttribute('data-lucide-applied', 'true');

  const svgMarkup = lucideIcon.toSvg({
    class: `lucide lucide-${toKebabCase(lucideName)}`
  });

  element.classList.add('lucide-icon');
  element.setAttribute('data-lucide', lucideName);
  element.innerHTML = svgMarkup;

  // Ensure Font Awesome pseudo-elements do not render on top of Lucide
  if (!element.dataset.faOriginalClasses) {
    const faClasses = classes.filter(cls => ICON_CLASS_REGEX.test(cls));
    if (faClasses.length > 0) {
      element.dataset.faOriginalClasses = faClasses.join(' ');
    }
  }
}

  function scanAndEnhanceIcons(root = document) {
    const iconElements = root.querySelectorAll('i[class*="fa-"]:not([data-lucide-applied])');
  iconElements.forEach(enhanceIcon);
}

  function observeIconInsertions() {
    const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches && node.matches('i[class*="fa-"]')) {
            enhanceIcon(node);
          }
          if (node.querySelectorAll) {
            scanAndEnhanceIcons(node);
          }
        });
      } else if (mutation.type === 'attributes' && mutation.target instanceof HTMLElement) {
        const target = mutation.target;
        if (mutation.attributeName === 'class' && target.matches('i[class*="fa-"]')) {
          enhanceIcon(target);
        }
      }
    }
  });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      scanAndEnhanceIcons();
      observeIconInsertions();
    });
  } else {
    scanAndEnhanceIcons();
    observeIconInsertions();
  }
})();

