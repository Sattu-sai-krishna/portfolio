(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const nav = one('#navigation');
  const menuButton = one('#toggle');
  const links = all('nav a');
  const sections = links.map(link => one(link.hash));
  const themeButton = one('#theme');
  const dialog = one('dialog');
  const projects = all('.summary h3 a');
  const copyButton = one('#copy-email');
  const setIcon = (button, id) => button.querySelector('use').setAttribute('href', '#' + id);
  const save = (key, value) => { try { localStorage.setItem('sk-' + key, value); } catch {} };

  function setTheme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    themeButton.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
    setIcon(themeButton, dark ? 'sun' : 'moon');
    one('meta[name="theme-color"]').content = dark ? '#151514' : '#fcfcfa';
  }
  setTheme(root.dataset.theme === 'dark');
  themeButton.addEventListener('click', () => {
    setTheme(root.dataset.theme !== 'dark');
    save('theme', root.dataset.theme);
  });

  function showMenu(open) {
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    nav.classList.toggle('visible', open);
    setIcon(menuButton, open ? 'close' : 'menu');
  }
  menuButton.addEventListener('click', () => {
    const opening = !nav.classList.contains('visible');
    showMenu(opening);
    if (opening) (one('nav [aria-current]') || links[0]).focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    if (nav.classList.contains('visible') && !menuButton.contains(event.target)) showMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (nav.classList.contains('visible') && !event.target.closest('header')) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('visible')) {
      showMenu(false);
      menuButton.focus();
    }
  });
  matchMedia('(min-width:761px)').addEventListener('change', () => showMenu(false));
  let active;
  function updateNav() {
    const marker = one('header').offsetHeight + Math.min(innerHeight * .26, 185);
    let index = sections.findLastIndex(item => item.getBoundingClientRect().top <= marker);
    if (scrollY + innerHeight >= root.scrollHeight - 3) index = sections.length - 1;
    if (index === active) return;
    active = Math.max(0,index);
    links.forEach((link,i) => {
      if (i === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', updateNav, {passive:true});
  addEventListener('resize', updateNav);
  addEventListener('load', updateNav);
  updateNav();

  const layoutButtons = all('[data-view]');
  function applyLayout(view) {
    one('.projects').dataset.layout = view;
    layoutButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  }
  try { if (localStorage.getItem('sk-view') === 'list') applyLayout('list'); } catch {}
  layoutButtons.forEach(button => button.addEventListener('click', () => {
    applyLayout(button.dataset.view);
    save('view', button.dataset.view);
  }));

  // Each project has its own bookmarkable URL. Browser Back closes the detail view.
  let opener;
  function renderCase() {
    const link = projects.find(item => item.hash === location.hash);
    if (!link) {
      if (dialog.open) dialog.close();
      return;
    }
    opener = link;
    const content = one(link.hash).content.cloneNode(true);
    content.querySelector('h2').id = 'case-title';
    one('.case-copy').replaceChildren(content);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function closeCase() {
    if (history.state?.portfolioProject) history.back();
    else {
      history.replaceState(null, '', '#projects');
      dialog.close();
      one('#projects').scrollIntoView({behavior:'instant'});
    }
  }
  projects.forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({portfolioProject:true}, '', link.hash);
    renderCase();
  }));
  dialog.addEventListener('cancel', event => {event.preventDefault(); closeCase();});
  dialog.addEventListener('click', event => {if (event.target === dialog) closeCase();});
  dialog.addEventListener('close', () => {
    if (location.hash === '#demo') {
      one('#demo').scrollIntoView();
      one('#question').focus({preventScroll:true});
    } else opener?.focus({preventScroll:true});
  });
  one('#close-case').addEventListener('click', closeCase);
  addEventListener('popstate', renderCase);
  addEventListener('hashchange', renderCase);
  renderCase();

  let copiedTimer;
  copyButton.addEventListener('click', async () => {
    const email = one('.email-line a');
    let copied = false;
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      copied = true;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try {copied = document.execCommand('copy');} catch {}
      if (copied) selection.removeAllRanges();
    }
    if (copied) setIcon(copyButton, 'check');
    one('#copy-status').textContent = copied ? 'Email address copied' : 'Email selected. Use your device’s Copy command.';
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      setIcon(copyButton, 'copy');
      one('#copy-status').textContent = '';
    }, 3000);
  });
})();
