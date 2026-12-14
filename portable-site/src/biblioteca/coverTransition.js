// Let the browser follow the original link, including new tabs and keyboard activation.
let selectedCover;
window.addEventListener('click', (event) => {
  selectedCover = null;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;
  selectedCover = event.target.closest?.('a.work-card-cover');
});

window.addEventListener('pageswap', ({ viewTransition, activation }) => {
  const link = selectedCover;
  selectedCover = null;
  if (!viewTransition) return;
  // Skipped transitions reject ready, including ordinary Back and Forward.
  viewTransition.ready.catch(() => {});
  const image = link?.querySelector('.cover--image img');
  // Only expand a loaded thumbnail on a new navigation, never on history traversal.
  if (!image?.isConnected || !image.naturalWidth || activation?.navigationType !== 'push' ||
      activation.entry.url !== link.href || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    viewTransition.skipTransition();
    return;
  }
  const root = document.documentElement;
  root.style.viewTransitionName = 'catalog-background';
  image.style.viewTransitionName = 'root';
  viewTransition.finished.then(() => {
    root.style.removeProperty('view-transition-name');
    image.style.removeProperty('view-transition-name');
  });
});
