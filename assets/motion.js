(() => {
  document.querySelectorAll('[data-embed]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = button.dataset.embed;
      frame.title = button.dataset.title;
      frame.referrerPolicy = new URL(frame.src).hostname === 'www.youtube-nocookie.com'
        ? 'strict-origin-when-cross-origin'
        : 'no-referrer';
      frame.allow = 'fullscreen; picture-in-picture';
      frame.allowFullscreen = true;
      button.insertAdjacentElement('afterend', frame);
      frame.focus();
      button.remove();
    }, { once: true });
  });

  const filter = document.querySelector('[data-filters]');
  if (filter) {
    const cards = Array.from(document.querySelectorAll('#work [data-project]'));
    const buttons = Array.from(filter.querySelectorAll('[data-filter]'));
    const status = filter.querySelector('[data-filter-status]');
    filter.hidden = false;
    function select(selection) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === selection));
      for (const card of cards) {
        card.hidden = selection !== 'all' && !card.dataset.domain.split(' ').includes(selection);
      }
      const shown = cards.filter(card => !card.hidden).length;
      status.textContent = shown + (shown === 1 ? ' project shown' : ' projects shown');
    }
    function readSelection() {
      const requested = new URLSearchParams(location.search).get('focus');
      select(buttons.some(button => button.dataset.filter === requested) ? requested : 'all');
    }
    readSelection();
    window.addEventListener('popstate', readSelection);
    filter.addEventListener('click', event => {
      const choice = event.target.closest('[data-filter]');
      if (!choice) return;
      const selection = choice.dataset.filter;
      const url = new URL(location.href);
      if (selection === 'all') url.searchParams.delete('focus');
      else url.searchParams.set('focus', selection);
      if (url.href !== location.href) history.replaceState(null, '', url.href);
      select(selection);
    });
  }

  const menu = document.querySelector('.mobile-nav');
  if (menu) {
    menu.addEventListener('click', event => {
      if (event.target.closest('a')) menu.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      menu.querySelector('summary').focus();
    });
  }

  const cleanPath = value => value.replace(/index\.html$/, '');
  const sectionNavs = Array.from(document.querySelectorAll('[data-section-nav]')).map(nav => {
    return Array.from(nav.querySelectorAll('a[href]')).flatMap(link => {
      if (!link.hash || cleanPath(link.pathname) !== cleanPath(location.pathname)) return [];
      const target = document.getElementById(link.hash.slice(1));
      return target ? [{ link, target }] : [];
    });
  }).filter(entries => entries.length);
  if (sectionNavs.length) {
    const header = document.querySelector('.site-header');
    let navigationFrame = 0;
    function markCurrentSection() {
      navigationFrame = 0;
      const threshold = Math.max(100, header.getBoundingClientRect().bottom + 28);
      const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 3;
      for (const entries of sectionNavs) {
        const anchor = entries.find(({ link }) => link.hash === location.hash);
        let active = atBottom ? entries.at(-1) : entries.findLast(({ target }) => target.getBoundingClientRect().top <= threshold);
        // Experience and education share a row on wide screens.
        if (anchor && active && Math.abs(anchor.target.getBoundingClientRect().top - active.target.getBoundingClientRect().top) < 4) {
          active = anchor;
        }
        for (const entry of entries) {
          if (entry === active) entry.link.setAttribute('aria-current', 'location');
          else entry.link.removeAttribute('aria-current');
        }
      }
    }
    function scheduleNavigation() {
      if (!navigationFrame) navigationFrame = requestAnimationFrame(markCurrentSection);
    }
    window.addEventListener('scroll', scheduleNavigation, { passive: true });
    window.addEventListener('resize', scheduleNavigation, { passive: true });
    window.addEventListener('hashchange', scheduleNavigation);
    markCurrentSection();
  }

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('[data-hero]');
  const canvas = hero?.querySelector('[data-field]');
  const context = canvas?.getContext('2d');
  const story = document.querySelector('[data-story]');
  if (story) story.classList.add('story-enabled');
  const steps = story ? Array.from(story.querySelectorAll('[data-step]')) : [];
  const reduced = () => preference.matches;
  let frame = 0;
  let width = 0;
  let height = 0;
  let previousShift = -1;
  let points = [];

  const clamp = value => Math.max(0, Math.min(1, value));
  const noise = value => {
    const raw = Math.sin(value * 127.1 + 18.7) * 43758.5453;
    return raw - Math.floor(raw);
  };

  function sizeField() {
    if (!context) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.65);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);

    const columns = width > 800 ? 86 : 56;
    points = Array.from({ length: columns * 60 }, (_, index) => {
      const u = (index % columns - columns * .5 + noise(index) * .8) / (columns * .5);
      const v = (Math.floor(index / columns) + noise(index + 11) * .7) / 60;
      const ridge = Math.sin(u * 4.8 + v * 8.7) * .07 + Math.cos(u * 9.1 - v * 6.4) * .028;
      const peak = Math.exp(-((u - .25) ** 2 * 4.8 + (v - .39) ** 2 * 10)) * .2;
      return [u, v, ridge + peak, noise(index + 23)];
    });
    previousShift = -1;
    update();
  }

  function drawField(shift) {
    if (!context || !width || !height || previousShift === shift) return;
    previousShift = shift;
    context.clearRect(0, 0, width, height);
    for (const [u, v, elevation, grain] of points) {
      const depth = .34 + v * .73;
      const x = width * (.64 + u * .76 * depth - shift * .06);
      const y = height * (.05 + v * .95 + u * .13 - elevation - shift * (.12 + v * .18));
      const lit = grain + elevation * 1.5;
      context.fillStyle = lit > 1.03 ? '#f0b184' : lit > .65 ? '#a0b29f' : '#839583';
      context.globalAlpha = (.14 + grain * .5) * (.44 + depth * .56);
      const size = .64 + depth * grain * 1.36;
      context.fillRect(x, y, size, size);
    }
    context.globalAlpha = .65;
    context.strokeStyle = '#ffac7688';
    context.lineWidth = 1;
    for (let index = 0; index < 3; index++) {
      const x = width * (.63 + index * .12);
      const y = height * (.25 + index * .08 - shift * .15);
      context.beginPath();
      context.moveTo(x - 8, y);
      context.lineTo(x + 8, y);
      context.moveTo(x, y - 8);
      context.lineTo(x, y + 8);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function updateStory() {
    if (!story) return;
    if (reduced()) {
      story.dataset.active = '0';
      story.style.removeProperty('--story-progress');
      return;
    }
    const bounds = story.getBoundingClientRect();
    const marker = window.innerHeight * .48;
    const progress = clamp((marker - bounds.top) / Math.max(1, bounds.height));
    let active = 0;
    for (const step of steps) {
      if (step.getBoundingClientRect().top <= marker) active = Number(step.dataset.step);
    }
    story.dataset.active = String(active);
    story.style.setProperty('--story-progress', progress.toFixed(3));
  }

  function update() {
    frame = 0;
    const bounds = hero?.getBoundingClientRect();
    if (bounds && (bounds.bottom > 0 || previousShift < 0)) {
      drawField(reduced() ? 0 : clamp(-bounds.top / Math.max(1, bounds.height)));
    }
    updateStory();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  if (hero || story) {
    sizeField();
    window.addEventListener('resize', sizeField, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    preference.addEventListener('change', schedule);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (!reduced() && typeof entry.target.animate === 'function') {
          entry.target.animate(
            [{ opacity: .62, transform: 'translateY(17px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 540, easing: 'cubic-bezier(.16, 1, .3, 1)' },
          );
        }
        observer.unobserve(entry.target);
      }
    }, { threshold: .12 });
    for (const item of document.querySelectorAll('[data-reveal]')) observer.observe(item);
  }
})();
