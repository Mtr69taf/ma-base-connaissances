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
let pendingPage = 0; // page demandée par une note

function parseRoute() {
  const [route = '', ...parts] = location.hash.replace(/^#\/?/, '').split('/');
  try { return { route, parts: parts.map(decodeURIComponent) }; }
  catch { return { route: 'inconnu', parts: [] }; }
}

const SIMPLE_VIEWS = {
  '': Views.home, documents: () => Views.catalogue(listState), lectures: Views.lectures, credits: Views.credits,
};
/* Adresses de l'ancienne version du site. */
const MOVED = { rayons: 'documents', favoris: 'lectures', recents: 'lectures', stats: 'lectures' };

/* Filtres de la liste affichée : gardés pour « Documents », remis à zéro pour chaque dossier. */
const freshList = pa => ({ pa, text: '', status: '', sort: 'folder' });
const listState = freshList([]);
let folderState = null;
const activeList = () => (parseRoute().route === 'dossier' ? folderState : listState);
function refreshList() { $('list').innerHTML = Views.listing(activeList()); }

function currentPage() {
  const { route: asked, parts } = parseRoute();
  const route = MOVED[asked] || asked;
  if (route === 'dossier') {
    folderState = freshList(parts);
    return { html: Views.folder(parts), tab: '', category: Library.category(parts) };
  }
  if (route === 'doc') {
    const doc = Library.find(parts.slice(0, -1), parts.at(-1));
    if (!doc) return { html: Views.missing('Ce document n\'existe pas ou a été déplacé.') };
    return { html: Views.reader(doc), tab: '', doc, category: Library.category(doc.pa, doc.name) };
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
  const startPage = pendingPage;
  clicked = false;
  morphSource = null;
  pendingPage = 0;
  shownHash = location.hash;
  Reader.close();
  if (!page.doc && document.body.classList.contains('focus')) toggleFocus(false);

  const swap = () => {
    category = page.category || 'default';

    document.body.classList.toggle('reading', Boolean(page.doc));
    $('view').innerHTML = page.html;
    if (!sameRoute) scrollTo({ top, behavior: 'instant' });
    markTab(page.tab);
    if (page.doc) startReader(page.doc, startPage);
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

function startReader(doc, startPage) {
  if (!doc.gp.startsWith('local:')) Store.addHistory(doc);
  const ui = {
    scroller: $('scroller'), pages: $('pages'), loading: $('readerLoading'), loadingText: $('readerText'),
    input: $('pageInput'), total: $('pageTotal'), percent: $('zoomPercent'), bar: $('readerBar'),
    onSave: () => markDone(Store.isDone(doc.gp)),
  };
  ui.input.addEventListener('change', () => Reader.goTo(ui.input.value));
  ui.input.addEventListener('focus', () => ui.input.select());
  markDone(Store.isDone(doc.gp));
  Reader.open(doc, ui, page => toast(`Reprise à la page ${page}`), startPage).then(() => {
    if (ui.scroller.isConnected && Reader.active) readerEnd.hidden = false;
  }).catch(error => {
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
  if (parseRoute().route === 'lectures') navigate();
}

/* ---------- Suivi de lecture, notes, sauvegarde ---------- */
function markDone(done) {
  const button = $('doneButton');
  button.setAttribute('aria-pressed', done);
  button.querySelector('span').textContent = done ? 'Terminé' : 'Marquer comme terminé';
}

function showPanel(name) {
  const doc = currentDoc();
  $('panel').hidden = false;
  document.querySelectorAll('.tool').forEach(b => b.setAttribute('aria-pressed', b.dataset.panel === name));
  document.querySelectorAll('[data-act="panel-tab"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.value === name));
  const body = $('panelBody');
  body.dataset.panel = name;
  if (name === 'outline') showOutline(body);
  if (name === 'find') {
    body.innerHTML = `<label class="filter">${icon('search')}<input id="findText" type="search" placeholder="Mot ou expression" aria-label="Chercher dans ce document" autocomplete="off"></label><p class="none" id="findStatus"></p><div id="findResults"></div>`;
    $('findText').focus();
  }
  if (name === 'notes') {
    body.innerHTML = `<form id="noteForm"><textarea id="noteText" rows="4" required aria-label="Nouvelle note" placeholder="Une idée sur cette page…"></textarea><button class="button main">Ajouter à la page ouverte</button></form><div id="noteList">${Views.noteList(doc)}</div>`;
    $('noteText').focus();
  }
}
function closePanel() {
  $('panel').hidden = true;
  Reader.find('', () => {});
  document.querySelectorAll('.tool').forEach(b => b.setAttribute('aria-pressed', false));
}
function currentDoc() {
  const { parts } = parseRoute();
  return Library.find(parts.slice(0, -1), parts.at(-1));
}

async function showOutline(body) {
  body.innerHTML = '<p class="none">Lecture du sommaire…</p>';
  const entries = await Reader.outline();
  if (!body.isConnected || body.dataset.panel !== 'outline') return;
  body.innerHTML = entries?.length
    ? `<div class="outline">${entries.map(({ title: name, page, depth }) => `<button data-act="goto" data-page="${page}" style="--depth:${depth}"><span>${esc(name)}</span><small>${page}</small></button>`).join('')}</div>`
    : `<p class="none">${entries ? 'Ce document n\'a pas de sommaire. Essaie « Chercher » pour trouver un passage.' : 'Le document charge encore. Rouvre le sommaire dans un instant.'}</p>`;
}

let findTimer;
function findInDocument() {
  clearTimeout(findTimer);
  findTimer = setTimeout(async () => {
    const box = $('findResults');
    if (!box) return;
    const query = $('findText').value.trim();
    box.replaceChildren();
    $('findStatus').textContent = query ? 'Recherche…' : '';
    const found = await Reader.find(query, (page, extract) => {
      box.insertAdjacentHTML('beforeend', `<button class="extract" data-act="goto" data-page="${page}"><small>Page ${page}</small>${highlight(extract, [plain(query)])}</button>`);
    });
    if (!found || !box.isConnected || !query) {
      if (query && !Reader.active && box.isConnected) $('findStatus').textContent = 'Le document charge encore.';
      return;
    }
    $('findStatus').textContent = found.pages ? `Trouvé sur ${plural(found.pages, 'page')}`
      : found.hasText ? 'Aucun passage trouvé.' : 'Ce document est une image scannée : son texte ne peut pas être cherché.';
  }, 250);
}

function saveBackup() {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(new Blob([Store.exportAll()], { type: 'application/json' }));
  anchor.download = 'bibliotheque-sauvegarde.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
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
  if ($('homeSearch')) { scrollTo({ top: 0, behavior: 'smooth' }); $('homeSearch').focus(); return; }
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
  $('results').innerHTML = query ? Views.results(query, highlight) : '<p class="none">Écris un titre, un thème ou un dossier.</p>';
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

/* Champs qui filtrent la page pendant la frappe. */
document.addEventListener('input', ({ target }) => {
  if (target.id === 'homeSearch') {
    const query = target.value.trim();
    $('homeBody').hidden = Boolean(query);
    $('homeResults').hidden = !query;
    $('homeResults').innerHTML = query ? Views.results(query, highlight) : '';
  } else if (target.id === 'listText') { activeList().text = target.value; refreshList(); }
  else if (target.id === 'listSubject') { listState.pa = target.value ? [target.value] : []; refreshList(); }
  else if (target.id === 'listSort') { listState.sort = target.value; refreshList(); }
  else if (target.id === 'findText') findInDocument();
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'noteForm') return;
  event.preventDefault();
  const doc = currentDoc(), text = $('noteText').value.trim();
  if (!text) return;
  if (!Store.addNote(doc.gp, Reader.page, text)) return toast('Note non enregistrée : ce navigateur bloque le stockage');
  $('noteText').value = '';
  $('noteList').innerHTML = Views.noteList(doc);
  toast(`Note ajoutée à la page ${Reader.page}`);
});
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
  status: button => {
    listState.status = button.dataset.value;
    button.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === button));
    refreshList();
  },
  'reset-list': () => {
    if (activeList() === folderState) folderState = freshList(folderState.pa); else Object.assign(listState, freshList([]));
    navigate();
  },
  forget: button => { Store.forget(button.dataset.gp); navigate(); toast('Retiré de tes lectures'); },
  done: button => {
    const done = button.getAttribute('aria-pressed') !== 'true';
    Store.setDone(button.dataset.gp, done);
    markDone(done);
    toast(done ? 'Document terminé' : 'Remis dans les lectures en cours');
  },
  panel: button => (button.getAttribute('aria-pressed') === 'true' ? closePanel() : showPanel(button.dataset.panel)),
  'panel-tab': button => showPanel(button.dataset.value),
  'close-panel': closePanel,
  goto: button => {
    Reader.goTo(button.dataset.page);
    if (innerWidth < 760) closePanel();
  },
  'delete-note': button => {
    if (!confirm('Supprimer cette note ?')) return;
    Store.deleteNote(button.dataset.gp, button.dataset.id);
    if (Reader.active) $('noteList').innerHTML = Views.noteList(currentDoc()); else navigate();
    toast('Note supprimée');
  },
  export: saveBackup,
  import: () => $('backupInput').click(),
  page: button => Reader.step(Number(button.dataset.step)),
  zoom: button => Reader.zoom(Number(button.dataset.step)),
  fit: () => Reader.fit(),
  download: () => Reader.save() || toast('Le document charge encore'),
};

document.addEventListener('click', event => {
  const button = event.target.closest('[data-act]');
  if (event.target.closest('#menu button, #menu a')) $('menu').hidePopover();
  if (button) return ACTIONS[button.dataset.act](button);
  const anchor = event.target.closest('a[href^="#/"]');
  if (anchor && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    clicked = true;
    morphSource = anchor.matches('[data-morph]') ? anchor : null;
    pendingPage = Number(anchor.dataset.page) || 0;
    if ($('search').open) $('search').close();
    if (anchor.getAttribute('href') === location.hash) scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (event.target === $('search')) $('search').close();
});

$('folderInput').addEventListener('change', event => {
  openLocalFolder(event.target.files);
  event.target.value = '';
});

$('backupInput').addEventListener('change', async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  if (!Store.importAll(await file.text())) return toast('Ce fichier n\'est pas une sauvegarde de la bibliothèque');
  navigate();
  toast('Sauvegarde restaurée');
});

/* ---------- Clavier ---------- */
document.addEventListener('keydown', event => {
  if (root.dataset.locked !== undefined) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); return; }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && Reader.active) { event.preventDefault(); showPanel('find'); return; }
  if ($('search').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape' && $('panel') && !$('panel').hidden) return closePanel();
  if (event.target.matches('input, textarea, select')) {
    if (event.key === 'Enter' && event.target.id === 'pageInput') event.target.blur();
    if (event.key === 'Enter' && event.target.id === 'homeSearch') $('homeResults').querySelector('.result')?.click();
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
else if (matchMedia('(pointer: fine)').matches) $('password').focus();
