import { initForm } from './form.js';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Vite rewrites these imports to the emitted, hashed asset URLs at build time.
// Only the animated files are collected here; posters stay on the <img> tags.
const characterAssetUrls = import.meta.glob('./assets/characters/character-[0-9][0-9].webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const characterAnimations = {};
for (const [assetPath, url] of Object.entries(characterAssetUrls)) {
  const match = assetPath.match(/character-(\d{2})\.webp$/);
  if (match) characterAnimations[match[1]] = url;
}

function initScrollTargets() {
  document.addEventListener('click', (event) => {
    const targetElement = event.target instanceof Element
      ? event.target.closest('[data-scroll-target]')
      : null;
    if (!targetElement) return;

    const targetId = targetElement.getAttribute('data-scroll-target');
    const target = targetId ? document.getElementById(targetId) : null;
    if (!target) return;

    event.preventDefault();
    target.scrollIntoView({
      behavior: prefersReducedMotion.matches ? 'auto' : 'smooth',
      block: 'start',
    });
  });
}

function initRealityStory() {
  const root = document.getElementById('reality-story');
  if (!root) return;

  const buttons = Array.from(root.querySelectorAll('.story-topics button'));
  const panels = Array.from(root.querySelectorAll('.story-scene'));
  const prev = document.getElementById('story-prev');
  const next = document.getElementById('story-next');
  const count = document.getElementById('story-count');
  if (!buttons.length || !panels.length || !prev || !next || !count) return;

  let active = 0;

  function show(index, animate = true) {
    active = Math.max(0, Math.min(panels.length - 1, index));
    buttons.forEach((button, buttonIndex) => {
      button.setAttribute('aria-selected', String(buttonIndex === active));
      button.tabIndex = buttonIndex === active ? 0 : -1;
    });
    panels.forEach((panel, panelIndex) => {
      panel.hidden = panelIndex !== active;
      panel.classList.remove('animate');
      if (panelIndex === active && animate) {
        void panel.offsetWidth;
        panel.classList.add('animate');
      }
    });
    prev.disabled = active === 0;
    next.disabled = active === panels.length - 1;
    count.textContent = `Conversation ${active + 1} of ${panels.length}`;
  }

  root.classList.add('is-enhanced');
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => show(index));
    button.addEventListener('keydown', (event) => {
      let nextIndex = index;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % buttons.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index + buttons.length - 1) % buttons.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = buttons.length - 1;
      else return;
      event.preventDefault();
      show(nextIndex);
      buttons[nextIndex].focus();
    });
  });
  prev.addEventListener('click', () => show(active - 1));
  next.addEventListener('click', () => show(active + 1));
  show(0, false);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        panels[active].classList.add('animate');
        observer.disconnect();
      }
    }, { threshold: 0.25 });
    observer.observe(root);
  } else {
    panels[0].classList.add('animate');
  }
}

function initMotion() {
  if (prefersReducedMotion.matches || !('IntersectionObserver' in window)) return;

  // Replay each effect on a fresh viewport visit. Hysteresis prevents flicker
  // if a user scrolls a few pixels around the entrance threshold.
  const entrances = new Map();
  const near = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const states = entrances.get(entry.target);
      if (!states) return;
      states.forEach((state) => {
        if (!entry.isIntersecting || entry.intersectionRatio === 0) leave(state);
        else if (entry.intersectionRatio >= state.threshold) enter(state);
      });
    });
  }, { threshold: [0, 0.12, 0.15, 0.4], rootMargin: '0px 0px -12px 0px' });

  function enter(state) {
    if (state.active || prefersReducedMotion.matches || document.hidden) return;
    state.active = true;
    state.play();
  }
  function leave(state) {
    if (!state.active) return;
    state.active = false;
    state.stop();
  }
  function watch(node, play, stop = () => {}, threshold = 0.12) {
    if (!node) return;
    const state = { play, stop, threshold, active: false };
    if (!entrances.has(node)) {
      entrances.set(node, []);
      near.observe(node);
    }
    entrances.get(node).push(state);
  }
  function viewRatio(node) {
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return 0;
    const width = Math.max(0, Math.min(rect.right, document.documentElement.clientWidth) - Math.max(rect.left, 0));
    const height = Math.max(0, Math.min(rect.bottom, innerHeight - 12) - Math.max(rect.top, 0));
    return (width * height) / (rect.width * rect.height);
  }
  function resetAll() {
    entrances.forEach((states) => states.forEach(leave));
  }
  function replayVisible() {
    if (prefersReducedMotion.matches || document.hidden) return;
    entrances.forEach((states, node) => {
      const ratio = viewRatio(node);
      states.forEach((state) => {
        if (ratio >= state.threshold) enter(state);
      });
    });
  }
  function effect(node, kind, delay = 0) {
    watch(
      node,
      () => {
        node.style.setProperty('--tx-delay', `${delay}ms`);
        node.classList.add(kind);
      },
      () => node.classList.remove(kind),
    );
  }
  function reveal(selector, kind, stagger = 0) {
    document.querySelectorAll(selector).forEach((node, index) => {
      effect(node, kind, (index % 3) * stagger);
    });
  }

  reveal('.band .section-head .intro,.band .section-head .meta-section-label,.hero-text>.badge,.hero-text>.lead,.hero-platforms,.big-cta>p,.footer-brand,.footer-nav', 'tx-enter');
  reveal('.meta-copy>.meta-index,.meta-copy>.meta-learning,.proof-card,.case-preview .card,.industry-grid>div,.application>div,.application form,.price,.fee-math,.bar,.audience-point,.compare article,.faq-list details,.entry-copy,.landing-notepad,.client-steps,.chips,.profit-layout .metric', 'tx-enter', 65);

  // Refined copy motion. Inline word spans deliberately retain normal wrapping and semantics.
  function stagedText(node, base = 0, step = 52, threshold = 0.15) {
    if (!node || node.dataset.txTextPrepared) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode(text) {
        return /\S/.test(text.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const raw = [];
    while (walker.nextNode()) raw.push(walker.currentNode);
    const total = raw.reduce((sum, text) => sum + (text.data.match(/\S+/g) || []).length, 0);
    if (!total) return;

    let order = 0;
    const interval = Math.min(step, 520 / Math.max(total - 1, 1));
    raw.forEach((text) => {
      const fragment = document.createDocumentFragment();
      text.data.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          fragment.append(document.createTextNode(part));
          return;
        }
        const word = document.createElement('span');
        word.className = 'tx-word';
        word.textContent = part;
        word.style.setProperty('--tx-word-delay', `${Math.round(base + (order++) * interval)}ms`);
        fragment.append(word);
      });
      text.replaceWith(fragment);
    });
    node.dataset.txTextPrepared = 'true';
    watch(
      node,
      () => node.classList.add('tx-text-active'),
      () => node.classList.remove('tx-text-active'),
      threshold,
    );
  }

  document.querySelectorAll('h2').forEach((node) => stagedText(node, 0, 56, 0.15));
  document.querySelectorAll('.meta-copy>h3').forEach((node) => stagedText(node, 0, 55, 0.15));
  document.querySelectorAll('.meta-copy>.meta-quote').forEach((node) => stagedText(node, 100, 42, 0.15));
  document.querySelectorAll('.take-copy>.take-main,.take-copy>.take-side').forEach((node) => {
    stagedText(node, node.classList.contains('take-side') ? 120 : 0, 44, 0.15);
  });
  document.querySelectorAll('.hero-text>.hand').forEach((node) => stagedText(node, 70, 60, 0.15));

  // The hero's question and punchline appear in order, without animating its bubble or changing the layout.
  const heroHeadline = document.querySelector('.hero-question-scene h1');
  if (heroHeadline) {
    const lines = Array.from(heroHeadline.querySelectorAll('.hero-title-line,.hero-title-punch'));
    lines.forEach((line, index) => line.style.setProperty('--tx-line-delay', `${index * 280}ms`));
    watch(
      heroHeadline,
      () => lines.forEach((line) => line.classList.add('tx-line-active')),
      () => lines.forEach((line) => line.classList.remove('tx-line-active')),
      0.15,
    );
  }

  // Let the words arrive before the highlighter sweeps or hand-drawn ring closes.
  document.querySelectorAll('.marker,.take-marker').forEach((node) => {
    const parent = node.closest('[data-tx-text-prepared]');
    if (parent) {
      const first = node.querySelector('.tx-word');
      const delay = first ? parseInt(first.style.getPropertyValue('--tx-word-delay'), 10) || 0 : 0;
      node.style.setProperty('--tx-ink-delay', `${Math.min(650, delay + 180)}ms`);
    }
  });
  document.querySelectorAll('.take-copy .take-ring,.sketch-ring').forEach((node) => {
    const first = node.querySelector('.tx-word');
    const delay = first ? parseInt(first.style.getPropertyValue('--tx-word-delay'), 10) || 0 : 0;
    node.style.setProperty('--tx-ring-delay', `${Math.min(660, delay + 180)}ms`);
  });

  // Supplied character animations play only while visible. The animated WebP is
  // requested on first entry; the poster remains the fallback and reduced-motion state.
  document.querySelectorAll('img[data-character-gif]').forEach((img) => {
    const poster = img.getAttribute('src');
    const animated = characterAnimations[img.dataset.characterGif];
    if (!poster || !animated) return;
    let playing = false;

    function playCharacter() {
      if (playing) return;
      playing = true;
      img.src = animated;
      img.dataset.characterPlaying = 'true';
    }
    function stopCharacter() {
      if (!playing) return;
      playing = false;
      img.src = poster;
      delete img.dataset.characterPlaying;
    }
    watch(img, playCharacter, stopCharacter, 0.15);
  });

  reveal('.marker,.take-marker', 'tx-ink');
  reveal('.take-copy .take-ring,.sketch-ring', 'tx-ring');
  document.querySelectorAll('.flow-row.destinations>*').forEach((node, index) => {
    node.style.setProperty('--tx-delay', `${index * 110}ms`);
  });
  if (document.querySelector('#funnel .flow')) effect(document.querySelector('#funnel .flow'), 'tx-flow');
  if (document.querySelector('.schedule-clock')) effect(document.querySelector('.schedule-clock'), 'tx-clock');

  document.querySelectorAll('.stats b,.big90 .metric b').forEach((node) => {
    const original = node.textContent;
    const goal = Number(original.trim());
    if (!Number.isFinite(goal)) return;
    let frame = 0;
    function stopCount() {
      cancelAnimationFrame(frame);
      frame = 0;
      node.textContent = original;
    }
    watch(node, () => {
      stopCount();
      const start = performance.now();
      node.textContent = '0';
      function tick(time) {
        const progress = Math.min(1, Math.max(0, (time - start) / 1150));
        node.textContent = progress === 1
          ? original
          : String(Math.round(goal * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1 && !prefersReducedMotion.matches && !document.hidden) {
          frame = requestAnimationFrame(tick);
        } else {
          stopCount();
        }
      }
      frame = requestAnimationFrame(tick);
    }, stopCount);
  });

  document.querySelectorAll('.hero-text>.button,.big-cta>.button,.price .button,.footer-bottom>.button').forEach((node) => {
    effect(node, 'tx-nudge');
  });

  // Speech bubbles appear in reading order, then stay visible. No auto tab switching.
  function resetDialogue(root, state) {
    state.timers.forEach(clearTimeout);
    state.timers = [];
    state.playing = false;
    root.classList.remove('tx-conversation', 'speaking-left', 'speaking-right');
    root.querySelectorAll('.is-active-turn,.is-active-speaker').forEach((node) => {
      node.classList.remove('is-active-turn', 'is-active-speaker');
    });
  }
  function beginDialogue(root, state) {
    if (state.playing || prefersReducedMotion.matches) return;
    resetDialogue(root, state);
    state.playing = true;
    const turns = state.turns;
    const step = turns.length > 2 ? 1450 : 1750;
    turns.forEach((turn, index) => {
      turn.style.setProperty('--tx-turn', `${index * step}ms`);
      const cloud = turn.closest('.duo-cloud') || turn;
      if (!cloud.classList.contains('tx-cloud')) cloud.classList.add('tx-cloud');
      if (!cloud.hasAttribute('data-tx-delay')) {
        cloud.style.setProperty('--tx-turn', `${index * step}ms`);
        cloud.setAttribute('data-tx-delay', '');
      }
    });
    root.classList.add('tx-conversation');
    const speak = (index) => {
      root.classList.remove('speaking-left', 'speaking-right');
      root.querySelectorAll('.is-active-turn,.is-active-speaker').forEach((node) => {
        node.classList.remove('is-active-turn', 'is-active-speaker');
      });
      const turn = turns[index];
      const cloud = turn.closest('.duo-cloud');
      turn.classList.add('is-active-turn');
      if (cloud) cloud.classList.add('is-active-speaker');
      const side = turn.dataset.side || (cloud && cloud.classList.contains('right') ? 'right' : 'left');
      void root.offsetWidth;
      root.classList.add(`speaking-${side}`);
    };
    speak(0);
    for (let index = 1; index < turns.length; index += 1) {
      state.timers.push(setTimeout(() => speak(index), index * step));
    }
    state.timers.push(setTimeout(() => {
      root.classList.remove('tx-conversation', 'speaking-left', 'speaking-right');
      root.querySelectorAll('.is-active-turn,.is-active-speaker').forEach((node) => {
        node.classList.remove('is-active-turn', 'is-active-speaker');
      });
    }, (turns.length - 1) * step + 1400));
  }

  document.querySelectorAll('[data-dialogue]').forEach((root) => {
    const turns = Array.from(root.querySelectorAll('[data-turn]'))
      .sort((a, b) => Number(a.dataset.turn) - Number(b.dataset.turn));
    if (!turns.length) return;
    const state = { turns, timers: [], playing: false };
    watch(root, () => beginDialogue(root, state), () => resetDialogue(root, state), 0.15);
  });

  // Also replay visible effects after the browser tab or history entry is revisited.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetAll();
    else replayVisible();
  });
  window.addEventListener('pagehide', resetAll);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      resetAll();
      replayVisible();
    }
  });
  prefersReducedMotion.addEventListener('change', () => {
    if (prefersReducedMotion.matches) resetAll();
    else replayVisible();
  });
}

initForm();
initScrollTargets();
initRealityStory();
initMotion();
