// Keep each return point with its own history entry, including duplicate cards.
let selectedCover;
function rememberCover(link) {
  const rail = link.closest('.shelf-rail');
  const point = {
    work: new URL(link.href).pathname,
    top: link.getBoundingClientRect().top,
    shelf: rail?.scrollLeft ?? null,
    query: document.querySelector('#catalog-search').value,
    order: document.querySelector('.catalog-order select').value,
    status: document.querySelector('.filter-selects label:last-child select').value,
  };
  const nav = window.navigation;
  nav.updateCurrentEntry({ state: { ...nav.currentEntry.getState(), catalogPoint: point } });
}

window.addEventListener('click', (event) => {
  selectedCover = null;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a');
  if (!link) return;
  const nav = window.navigation;
  if (link.matches('.work-card-cover')) {
    selectedCover = link;
    if (nav?.currentEntry) rememberCover(link);
    return;
  }
  // A direct visit, a new tab or another site's referral keeps the ordinary href.
  if (!nav?.currentEntry || link.href !== new URL(import.meta.env.BASE_URL, location.origin).href) return;
  const previous = nav.entries().slice(0, nav.currentEntry.index).reverse()
    .find(entry => !entry.sameDocument);
  if (previous?.getState()?.catalogPoint?.work !== location.pathname) return;
  event.preventDefault();
  nav.traverseTo(previous.key).committed.catch(error => {
    if (error.name !== 'AbortError') location.assign(link.href);
  });
});

function pairCover(image, transition) {
  const root = document.documentElement;
  root.style.viewTransitionName = 'catalog-background';
  image.style.viewTransitionName = 'root';
  transition.finished.then(() => {
    root.style.removeProperty('view-transition-name');
    image.style.removeProperty('view-transition-name');
  });
}

window.addEventListener('pageswap', ({ viewTransition, activation }) => {
  const link = selectedCover;
  selectedCover = null;
  if (!viewTransition) return;
  viewTransition.ready.catch(() => {});
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return viewTransition.skipTransition();
  if (activation?.navigationType === 'traverse' &&
      activation.entry.getState()?.catalogPoint?.work === location.pathname) return;
  const image = link?.querySelector('.cover--image img');
  if (!image?.isConnected || !image.naturalWidth || activation?.navigationType !== 'push' ||
      activation.entry.url !== link.href) {
    viewTransition.skipTransition();
    return;
  }
  pairCover(image, viewTransition);
});

export function returnPoint() {
  const nav = window.navigation;
  if (nav?.activation?.navigationType !== 'traverse') return;
  const point = nav.currentEntry?.getState()?.catalogPoint;
  if (point && nav.activation.from?.url && new URL(nav.activation.from.url).pathname === point.work) return point;
}

function positionCard(point) {
  const cards = [...document.querySelectorAll('.work-card-cover')].filter(link => link.pathname === point.work);
  const link = cards.find(card => !!card.closest('.shelf-rail') === (point.shelf !== null)) ?? cards[0];
  if (!link) return;
  const rail = link.closest('.shelf-rail');
  if (rail) rail.scrollTo({ left: point.shelf, behavior: 'instant' });
  const rect = link.getBoundingClientRect();
  const top = Math.max(document.querySelector('.library-header').offsetHeight, Math.min(point.top, innerHeight - rect.height));
  window.scrollBy({ top: rect.top - top, behavior: 'instant' });
  link.focus({ preventScroll: true });
  return link.querySelector('.cover--image img');
}

window.addEventListener('pagereveal', ({ viewTransition }) => {
  const point = returnPoint();
  if (!point) return;
  const image = positionCard(point);
  if (!viewTransition) return;
  if (!image) return viewTransition.skipTransition();
  document.documentElement.classList.add('returning-to-catalog');
  pairCover(image, viewTransition);
  viewTransition.finished.then(() => document.documentElement.classList.remove('returning-to-catalog'));
});
