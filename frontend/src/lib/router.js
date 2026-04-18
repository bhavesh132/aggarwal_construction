import { writable, derived } from 'svelte/store';

const _pathname = writable(window.location.pathname);
const _params = writable({});

// Intercept anchor clicks for SPA navigation (prevent full page reload)
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (!href || href.startsWith('http') || href.startsWith('//') ||
      href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#')) return;
  if (a.target === '_blank') return;
  e.preventDefault();
  goto(href);
});

window.addEventListener('popstate', () => {
  _pathname.set(window.location.pathname);
  _params.set({});
});

export const page = derived([_pathname, _params], ([$pathname, $params]) => ({
  url: { pathname: $pathname },
  params: $params,
}));

export function goto(path) {
  history.pushState({}, '', path);
  _pathname.set(path);
  _params.set({});
}

export function _setParams(params) {
  _params.set(params || {});
}

export { _pathname };
