// The Worker sends index.html for every unknown path (single-page-application mode).
// This shows a friendly "not found" page for those paths, with links home and to the hub.
export function showNotFoundIfUnknownPath(knownPaths = ['/']) {
  if (knownPaths.includes(window.location.pathname)) return false;

  const robots = document.querySelector('meta[name="robots"]');
  if (robots) robots.content = 'noindex';
  document.title = `Page not found · ${document.title}`;

  const hub = document.querySelector('[data-hub-link]')?.getAttribute('href') ?? '/';
  const main = document.querySelector('main');
  main.className = 'app not-found';
  main.replaceChildren();

  const h1 = document.createElement('h1');
  h1.textContent = 'This page does not exist';
  const p = document.createElement('p');
  const home = document.createElement('a');
  home.href = '/';
  home.textContent = 'Open the app';
  const hubLink = document.createElement('a');
  hubLink.href = hub;
  hubLink.textContent = 'see all the apps';
  p.append(home, ', or ', hubLink, '.');
  main.append(h1, p);
  return true;
}
