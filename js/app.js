/* Chef d'orchestre : entrée, navigation, transitions, recherche, musique, raccourcis. */

const $ = id => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(resolve => setTimeout(resolve, calm.matches ? 0 : ms));

let category = 'default';
let ready = false;

/* ---------- Message bref ---------- */
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2400);
}

/* ---------- Thème ---------- */
function applyTheme(theme) { root.dataset.theme = theme; }
function toggleTheme() {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  Store.setTheme(theme);
  const change = () => applyTheme(theme);
  if (document.startViewTransition && !calm.matches) document.startViewTransition(change).ready.catch(() => {});
  else change();
}

/* ---------- Navigation ----------
   L'adresse (#/dossier/…, #/doc/…) décrit la page : le bouton Retour du navigateur fonctionne. */
const scrollPositions = new Map();
let shownHash = null;
let clicked = false;
let morphSource = null;

function parseRoute() {
  const [route = '', ...parts] = location.hash.replace(/^#\/?/, '').split('/');
  try { return { route, parts: parts.map(decodeURIComponent) }; }
  catch { return { route: 'inconnu', parts: [] }; }
}

const SIMPLE_VIEWS = {
  '': Views.home, rayons: Views.tree, favoris: Views.favorites, recents: Views.recents, stats: Views.stats,
  credits: Views.credits,
};

function currentPage() {
  const { route, parts } = parseRoute();
  if (route === 'dossier') return { html: Views.folder(parts), tab: 'rayons', category: Library.category(parts) };
  if (route === 'doc') {
    const doc = Library.find(parts.slice(0, -1), parts.at(-1));
    if (!doc) return { html: Views.missing('Ce document n\'existe pas ou a été déplacé.') };
    return { html: Views.reader(doc), tab: 'rayons', doc, category: Library.category(doc.pa, doc.name) };
  }
  const view = SIMPLE_VIEWS[route];
  return view ? { html: view(), tab: route } : { html: Views.missing('Cette page n\'existe pas.') };
}

function navigate() {
  if (!ready) return;
  if (shownHash !== null) scrollPositions.set(shownHash, scrollY);
  const page = currentPage();
  const top = clicked ? 0 : scrollPositions.get(location.hash) || 0;
  const sameRoute = shownHash === location.hash;
  const source = morphSource;
  clicked = false;
  morphSource = null;
  shownHash = location.hash;
  Reader.close();
  if (!page.doc && document.body.classList.contains('focus')) toggleFocus(false);

  const swap = () => {
    category = page.category || 'default';

    document.body.classList.toggle('reading', Boolean(page.doc));
    $('view').innerHTML = page.html;
    if (!sameRoute) scrollTo({ top, behavior: 'instant' });
    markTab(page.tab);
    if (page.doc) startReader(page.doc);
    document.title = page.doc ? title(page.doc.name) : 'Bibliothèque · Matis Tafaro';
  };
  if (!document.startViewTransition || calm.matches || sameRoute) return swap();

  // La carte touchée se transforme en bandeau du dossier.
  if (source?.isConnected) {
    document.querySelectorAll('.band').forEach(band => { band.style.viewTransitionName = 'none'; });
    source.style.viewTransitionName = 'band';
  }
  const transition = document.startViewTransition(swap);
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}

function markTab(name) {
  const pill = $('pill');
  let active = null;
  document.querySelectorAll('.tabs a').forEach(tab => {
    const on = tab.dataset.tab === name;
    if (on) { tab.setAttribute('aria-current', 'page'); active = tab; } else tab.removeAttribute('aria-current');
  });
  pill.style.opacity = active ? 1 : 0;
  if (active) {
    pill.style.width = `${active.offsetWidth}px`;
    pill.style.transform = `translateX(${active.offsetLeft}px)`;
  }
}

function startReader(doc) {
  if (!doc.gp.startsWith('local:')) Store.addHistory(doc);
  const ui = {
    scroller: $('scroller'), pages: $('pages'), loading: $('readerLoading'), loadingText: $('readerText'),
    input: $('pageInput'), total: $('pageTotal'), percent: $('zoomPercent'), bar: $('readerBar'),
  };
  ui.input.addEventListener('change', () => Reader.goTo(ui.input.value));
  ui.input.addEventListener('focus', () => ui.input.select());
  Reader.open(doc, ui, page => toast(`Reprise à la page ${page}`)).catch(error => {
    if (!ui.loading.isConnected) return;
    console.warn(error);
    ui.loading.innerHTML = '<p>Impossible d\'ouvrir ce document. Vérifie ta connexion, puis réessaie.</p>';
  });
}

/* ---------- Bibliothèque ---------- */
async function loadLibrary() {
  ready = false;
  $('view').innerHTML = Views.loading();
  try {
    const fresh = await Library.loadGitHub();
    if (!fresh) toast('GitHub ne répond pas : dernière liste connue affichée');
  } catch (error) {
    $('view').innerHTML = Views.failure(error.message);
    return;
  }
  ready = true;
  $('localBar').hidden = true;
  shownHash = null;
  navigate();
}

function openLocalFolder(files) {
  const count = Library.loadLocal(files);
  if (!count) return toast('Aucun PDF dans ce dossier');
  ready = true;
  $('localName').textContent = Library.localName;
  $('localBar').hidden = false;
  scrollPositions.clear();
  toast(`${plural(count, 'document')} chargé${count > 1 ? 's' : ''}`);
  clicked = true;
  if (['', '#/'].includes(location.hash)) { shownHash = null; navigate(); } else location.hash = '#/';
}

/* ---------- Favoris ---------- */
function toggleFavorite(gp) {
  const doc = Library.docs.find(d => d.gp === gp) || Store.favorites().concat(Store.history()).find(d => d.gp === gp);
  if (!doc) return;
  const added = Store.toggleFavorite(doc);
  toast(added ? 'Ajouté aux favoris' : 'Retiré des favoris');
  document.querySelectorAll('[data-act="favorite"]').forEach(button => {
    if (button.dataset.gp === gp) button.setAttribute('aria-pressed', added);
  });
  if (location.hash === '#/favoris') navigate();
}

/* ---------- Focus et musique ---------- */
function toggleFocus(force) {
  const on = document.body.classList.toggle('focus', force);
  toast(on ? 'Mode focus : F ou Échap pour quitter' : 'Mode focus désactivé');
}

function toggleMusic() {
  const panel = $('music');
  const open = panel.hidden;
  panel.hidden = !open;
  $('musicButton').setAttribute('aria-pressed', open);
  if (!open) { $('musicFrame').replaceChildren(); return; }
  const { label, id } = MUSIC[category] || MUSIC.default;
  $('musicLabel').textContent = `Ambiance : ${label}`;
  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube.com/embed/${id}?autoplay=1&loop=1&playlist=${id}`;
  frame.allow = 'autoplay; encrypted-media';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.title = `Musique : ${label}`;
  $('musicFrame').replaceChildren(frame);
}

/* ---------- Recherche ---------- */
let selected = 0;
function openSearch() {
  if (!ready || $('search').open) return;
  $('searchInput').value = '';
  $('search').showModal();
  showResults();
}

/* Surligne sans tenir compte des accents : on compare caractère par caractère. */
function highlight(text, words) {
  const chars = [...text];
  const flat = chars.map(c => plain(c)[0] || ' ').join('');
  const marks = new Set();
  for (const word of words) {
    for (let at = flat.indexOf(word); at >= 0; at = flat.indexOf(word, at + 1)) {
      for (let i = 0; i < word.length; i++) marks.add(at + i);
    }
  }
  return chars.map((c, i) => (marks.has(i) ? `<mark>${esc(c)}</mark>` : esc(c))).join('').replaceAll('</mark><mark>', '');
}

function showResults() {
  const query = $('searchInput').value.trim();
  const words = plain(query).split(/\s+/).filter(Boolean);
  const known = list => list.map(d => Library.find(d.pa, d.name)).filter(Boolean);
  const groups = query
    ? [['Documents', Library.search(query)]]
    : [['Favoris', known(Store.favorites()).slice(0, 5)], ['Récents', known(Store.history()).slice(0, 6)]];
  const html = groups.filter(([, docs]) => docs.length).map(([label, docs]) => `<h2>${label}</h2>${docs.map(doc =>
    `<a class="result" href="${docLink(doc)}" style="${style(Library.category(doc.pa, doc.name))}"><b></b>
      <span><strong>${highlight(title(doc.name), words)}</strong><small>${esc(doc.pa.join(' / '))}</small></span></a>`).join('')}`).join('');
  $('results').innerHTML = html
    || `<p>${query ? `Aucun résultat pour « ${esc(query)} »` : 'Écris un titre, un thème ou un dossier.'}</p>`;
  selected = 0;
  select(0);
}

function select(delta) {
  const items = [...$('results').querySelectorAll('.result')];
  if (!items.length) return;
  selected = (selected + delta + items.length) % items.length;
  items.forEach((item, i) => item.classList.toggle('on', i === selected));
  if (delta) items[selected].scrollIntoView({ block: 'nearest' });
}

$('searchInput').addEventListener('input', showResults);
$('search').addEventListener('keydown', event => {
  if (event.key === 'ArrowDown') { event.preventDefault(); select(1); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); select(-1); }
  else if (event.key === 'Enter' && event.target === $('searchInput')) {
    event.preventDefault();
    $('results').querySelector('.result.on')?.click();
  }
});

/* ---------- Clics ---------- */
const ACTIONS = {
  search: openSearch,
  theme: toggleTheme,
  music: toggleMusic,
  focus: () => toggleFocus(),
  upload: () => $('folderInput').click(),
  online: () => { location.hash = '#/'; loadLibrary(); },
  reload: loadLibrary,
  favorite: button => toggleFavorite(button.dataset.gp),
  'clear-favorites': () => { Store.clearFavorites(); navigate(); toast('Favoris effacés'); },
  'clear-history': () => { Store.clearHistory(); navigate(); toast('Historique effacé'); },
  page: button => Reader.step(Number(button.dataset.step)),
  zoom: button => Reader.zoom(Number(button.dataset.step)),
  fit: () => Reader.fit(),
  download: () => Reader.save() || toast('Le document charge encore'),
  shelf: button => $('shelf').scrollBy({ left: button.dataset.dir * innerWidth * 0.7, behavior: calm.matches ? 'instant' : 'smooth' }),
};

document.addEventListener('click', event => {
  const button = event.target.closest('[data-act]');
  if (button) return ACTIONS[button.dataset.act](button);
  const anchor = event.target.closest('a[href^="#/"]');
  if (anchor && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    clicked = true;
    morphSource = anchor.matches('[data-morph]') ? anchor : null;
    if ($('search').open) $('search').close();
    if (anchor.getAttribute('href') === location.hash) scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (event.target === $('search')) $('search').close();
});

$('folderInput').addEventListener('change', event => {
  openLocalFolder(event.target.files);
  event.target.value = '';
});

/* ---------- Clavier ---------- */
document.addEventListener('keydown', event => {
  if (root.dataset.locked !== undefined) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); return; }
  if ($('search').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.matches('input, textarea')) {
    if (event.key === 'Enter') event.target.blur();
    return;
  }
  const key = event.key.toLowerCase();
  if (key === 'escape' && document.body.classList.contains('focus')) toggleFocus(false);
  else if (key === 'f') toggleFocus();
  else if (key === 't') toggleTheme();
  else if (key === 'backspace') {
    const { route, parts } = parseRoute();
    if (route === 'dossier' || route === 'doc') {
      event.preventDefault();
      clicked = true;
      location.hash = folderLink(parts.slice(0, -1));
    }
  } else if (Reader.active) {
    if (key === 'arrowright' || key === 'pagedown') { event.preventDefault(); Reader.step(1); }
    else if (key === 'arrowleft' || key === 'pageup') { event.preventDefault(); Reader.step(-1); }
  }
});

/* ---------- Entrée et mot de passe ---------- */
/* Renvoie ce qu'il faut retenir pour la session, ou null si le mot de passe est faux. */
async function checkPassword(password) {
  if (VAULT) {
    const access = await Vault.open(VAULT, password);
    return access && JSON.stringify(access);
  }
  return await sha256(password) === CONFIG.passwordHash ? '1' : null;
}

function unlock(session) {
  if (VAULT) Library.access = JSON.parse(session);
  delete root.dataset.locked;
  $('gate').remove();
  $('app').inert = false;
  loadLibrary();
}

const SESSION_KEY = VAULT ? 'vault' : 'ok';

$('enter').addEventListener('click', async () => {
  $('gate').dataset.step = 'password';
  await wait(700);
  $('password').focus();
});

$('passwordForm').addEventListener('submit', async event => {
  event.preventDefault();
  const input = $('password');
  const session = await checkPassword(input.value);
  if (session) {
    sessionStorage.setItem(SESSION_KEY, session);
    $('gate').dataset.step = 'open';
    await wait(650);
    unlock(session);
    return;
  }
  $('passwordError').textContent = 'Mot de passe incorrect.';
  input.value = '';
  input.focus();
  if (!calm.matches) {
    input.animate({ transform: ['translateX(0)', 'translateX(-8px)', 'translateX(8px)', 'translateX(0)'] }, { duration: 280 });
  }
});

/* ---------- Démarrage ---------- */
applyTheme(Store.theme());
document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
addEventListener('hashchange', navigate);
addEventListener('resize', () => markTab(document.querySelector('.tabs [aria-current]')?.dataset.tab));
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 24), { passive: true });
if (sessionStorage.getItem(SESSION_KEY)) unlock(sessionStorage.getItem(SESSION_KEY));
