(() => {
  const root = document.documentElement;
  root.style.setProperty('--ambient-offset', -(Date.now() % 38000) + 'ms');

  document.addEventListener('DOMContentLoaded', initializeSite, { once: true });
})();

function initializeSite() {
  const frame = document.querySelector('.site-frame');
  const menuLinks = [...frame.querySelectorAll('.site-nav > a:not(.brand-link)')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const directory = new URL('.', location.href);
  const sectionPaths = new Set(
    ['', 'index.html', 'merch.html', 'portfolio.html', 'mood-video.html', 'hostage.html', 'city.html', 'golf-club.html', 'untitled.html', 'nostalgia.html']
      .map(file => new URL(file, directory).pathname)
  );
  let main = frame.querySelector('main');
  let displayedPage = new URL(location.href);
  let pending;
  let animation;


  let stopPagePlayback = initializeProductPage(main);
  if (!['http:', 'https:'].includes(location.protocol)) return;
  history.scrollRestoration = 'manual';

  // Warm only the HTML for the other menu sections on unrestricted connections.
  if (!navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType)) {
    window.addEventListener('load', () => {
      for (const link of menuLinks) {
        if (link.hasAttribute('aria-current')) continue;
        const hint = document.createElement('link');
        hint.rel = 'prefetch';
        hint.as = 'document';
        hint.href = link.href;
        document.head.append(hint);
      }
    }, { once: true });
  }

  function pagePath(url) {
    return url.pathname === directory.pathname ? directory.pathname + 'index.html' : url.pathname;
  }

  function isSamePage(first, second) {
    return pagePath(first) === pagePath(second) && first.search === second.search;
  }

  function scrollToPosition(top) {
    window.scrollTo({ top, left: 0, behavior: 'instant' });
  }

  function updateMenu(links) {
    menuLinks.forEach((link, index) => {
      const replacement = links[index];
      link.setAttribute('href', replacement.getAttribute('href'));
      const current = replacement.getAttribute('aria-current');
      if (current) link.setAttribute('aria-current', current);
      else link.removeAttribute('aria-current');
    });
  }

  async function changePage(url, { fromHistory = false, scrollY = 0 } = {}) {
    if (pending) {
      pending.abort();
      animation?.cancel();
    }
    const request = new AbortController();
    pending = request;
    try {
      const samePage = isSamePage(url, displayedPage);
      const needsHistoryEntry = !fromHistory && !isSamePage(url, new URL(location.href));
      let destination;
      let nextMain;
      let nextLinks;
      if (!samePage) {
        const response = await fetch(url.href, { signal: request.signal });
        if (!response.ok || response.redirected) throw new Error('Section unavailable');
        destination = new DOMParser().parseFromString(await response.text(), 'text/html');
        nextMain = destination.querySelector('.site-frame > main');
        nextLinks = destination.querySelectorAll('.site-nav > a:not(.brand-link)');
        if (!nextMain || nextLinks.length !== menuLinks.length) throw new Error('Invalid section');
      }

      if (request.signal.aborted) return;
      if (samePage && !needsHistoryEntry && window.scrollY === scrollY) return;

      const opacity = getComputedStyle(main).opacity;
      animation?.cancel();
      if (!reducedMotion.matches) {
        animation = main.animate([{ opacity }, { opacity: 0 }], {
          duration: 180, easing: 'ease-in', fill: 'forwards'
        });
        await animation.finished;
      }
      if (request.signal.aborted) return;

      if (needsHistoryEntry) {
        history.replaceState({ ...history.state, sectionScrollY: window.scrollY }, '');
        history.pushState({ sectionScrollY: 0 }, '', url.href);
      }

      if (nextMain) {
        const restoreFocus = main.contains(document.activeElement);
        const previousMain = main;
        main = document.importNode(nextMain, true);
        stopPagePlayback?.();
        previousMain.replaceWith(main);
        document.title = destination.title;
        updateMenu(nextLinks);
        displayedPage = url;
        stopPagePlayback = initializeProductPage(main);
        if (restoreFocus) {
          main.tabIndex = -1;
          main.focus({ preventScroll: true });
        }
      }

      scrollToPosition(scrollY);
      animation?.cancel();
      if (!reducedMotion.matches) {
        animation = main.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 250, easing: 'ease-out'
        });
      }
    } catch {
      if (request.signal.aborted) return;
      if (fromHistory) location.reload();
      else location.assign(url.href);
    } finally {
      if (pending === request) pending = undefined;
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download') || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const url = new URL(link.href);
    if (url.origin !== location.origin || !sectionPaths.has(url.pathname)) return;
    if (url.hash && (url.hash !== '#top' || !link.closest('.site-nav'))) return;
    event.preventDefault();

    void changePage(url);
  });

  window.addEventListener('popstate', (event) => {
    void changePage(new URL(location.href), {
      fromHistory: true,
      scrollY: event.state?.sectionScrollY ?? 0
    });
  });
}
