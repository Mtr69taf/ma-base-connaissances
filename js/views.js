/* Les pages du site. Chaque fonction renvoie le HTML d'une vue. */

const ICONS = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  shelves: '<path d="M5 4v16M9 4v16M13 4v16M16.5 4.6l4 15M3 20h18"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  chart: '<path d="M5 20v-7M12 20V4M19 20v-11"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  focus: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  folder: '<path d="M3.5 6h6l2 2.5h9V19h-17z"/>',
  file: '<path d="M6 3.5h8l4.5 4.5v12.500H6zM14 3.500V8h4.500"/>',
  left: '<path d="m14.500 5-7 7 7 7"/>',
  right: '<path d="m9.500 5 7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  download: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 9.500l5-5 5 5M5 20h14"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  note: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 9h7M8.5 12.500h4"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  image: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const icon = name =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const title = name => name.replace(/\.pdf$/i, '').replace(/_/g, ' ');
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const pick = list => list[Math.floor(Math.random() * list.length)];
const link = (route, parts = []) => `#/${[route, ...parts.map(encodeURIComponent)].join('/')}`;
const folderLink = pa => (pa.length ? link('dossier', pa) : '#/');
const docLink = doc => link('doc', [...doc.pa, doc.name]);
const style = category => `--c:${CATEGORIES[category].color};--on:${CATEGORIES[category].ink}`;


function fileSize(bytes) {
  if (!bytes) return '';
  const mb = bytes / 1048576;
  return mb >= 1 ? `${mb.toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

const Views = (() => {
  const isLocal = doc => doc.gp.startsWith('local:');

  function favoriteButton(doc) {
    if (isLocal(doc)) return '';
    const on = Store.isFavorite(doc.gp);
    return `<button class="round fav" data-act="favorite" data-gp="${esc(doc.gp)}" aria-pressed="${on}"
      aria-label="Favori : ${esc(title(doc.name))}" title="Favori">${icon('star')}</button>`;
  }

  function readState(doc) {
    if (Store.isDone(doc.gp)) return 'Terminé';
    const { page, total } = Store.position(doc.gp);
    return total ? `Page ${page} sur ${total}` : '';
  }

  /* base : dossier déjà annoncé au-dessus de la liste, donc pas répété sur la ligne. */
  function docRow(doc, { base = [], action = '' } = {}) {
    const done = Store.isDone(doc.gp);
    const progress = done ? 0 : Math.round(Store.progress(doc.gp) * 100);
    const details = [doc.pa.slice(base.length).join(' / '), readState(doc) || fileSize(doc.size)];
    return `<li class="doc${done ? ' done' : ''}" style="${style(Library.category(doc.pa, doc.name))}">
      <a href="${docLink(doc)}">
        <span class="cover" aria-hidden="true">${artImage(artFor(doc.pa), { small: true })}</span>
        <span class="doc-text"><strong>${esc(title(doc.name))}</strong>
        <small>${details.filter(Boolean).map(esc).join(' · ')}</small></span>
      </a>${action}${favoriteButton(doc)}
      ${progress ? `<i class="read" style="width:${progress}%"></i>` : ''}
    </li>`;
  }
  const docList = (docs, options) => `<ul class="docs">${docs.map(d => docRow(d, options)).join('')}</ul>`;

  function folderCard(pa) {
    const node = Library.node(pa);
    const inside = [
      node.folders.size && plural(node.folders.size, 'dossier'),
      plural(Library.count(node), 'document'),
    ].filter(Boolean).join(' · ');
    return `<a class="card" data-morph href="${folderLink(pa)}">
      ${artImage(artFor(pa), { small: true })}
      <strong>${esc(pa.at(-1))}</strong><small>${inside}</small></a>`;
  }
  const folderGrid = (names, pa = []) =>
    `<div class="cards">${names.map(name => `<div class="reveal">${folderCard([...pa, name])}</div>`).join('')}</div>`;

  const quote = category => {
    const { q, a } = pick(QUOTES[category] || QUOTES.default);
    return `<blockquote><p>« ${esc(q)} »</p><cite>${esc(a)}</cite></blockquote>`;
  };

  const empty = (text, action = '') => `<div class="empty"><p>${esc(text)}</p>${action}</div>`;
  const caption = key => `<a class="caption" href="#/credits">${esc(ART[key].title)}, ${esc(ART[key].author)}</a>`;
  const head = (label, text, art) =>
    `<header class="band short">${artImage(art)}<h1>${esc(label)}</h1><p>${esc(text)}</p></header>`;

  /* ---------- Accueil : chercher, reprendre, choisir un sujet ---------- */
  function resumeCard(doc) {
    return `<a class="resume" href="${docLink(doc)}">
      <span class="resume-art">${artImage(artFor(doc.pa), { small: true })}</span>
      <span class="doc-text"><strong>${esc(title(doc.name))}</strong><small>${readState(doc)}</small>
      <i class="gauge"><em style="width:${Math.max(3, Store.progress(doc.gp) * 100)}%"></em></i></span></a>`;
  }

  /* Un sujet et ses dossiers, pour y aller en un clic. */
  function subject(name) {
    const node = Library.node([name]);
    const folders = [...node.folders].sort((a, b) => Library.count(b[1]) - Library.count(a[1]));
    const shown = folders.slice(0, folders.length > 4 ? 3 : 4);
    const links = shown.map(([child, inner]) =>
      `<li><a href="${folderLink([name, child])}"><span>${esc(child)}</span><small>${Library.count(inner)}</small></a></li>`);
    if (folders.length > shown.length) {
      links.push(`<li><a href="${folderLink([name])}"><span>Voir les ${folders.length} dossiers</span>${icon('right')}</a></li>`);
    }
    return `<article class="subject reveal">${folderCard([name])}${links.length ? `<ul>${links.join('')}</ul>` : ''}</article>`;
  }

  function home() {
    const { root, docs, localName } = Library;
    const reading = localName ? [] : Library.reading().slice(0, 3);
    return `<section class="hero">
        ${artImage('bibliotheque')}
        <h1>${localName ? esc(localName) : 'Le savoir de Matis'}</h1>
        <p>${plural(docs.length, 'document')}${localName ? ' de ton ordinateur, lus directement dans ce navigateur' : `, ${plural(root.folders.size, 'sujet')}`}</p>
        <label class="search-big">${icon('search')}
          <input id="homeSearch" type="search" placeholder="Titre, thème ou dossier" aria-label="Chercher dans la bibliothèque" autocomplete="off"><kbd>Ctrl K</kbd></label>
      </section>
      <section class="block" id="homeResults" hidden></section>
      <div id="homeBody">
      ${reading.length ? `<section class="block"><div class="line"><h2>Reprendre</h2><a class="more" href="#/lectures">Mes lectures${icon('right')}</a></div>
        <div class="resumes">${reading.map(resumeCard).join('')}</div></section>` : ''}
      ${root.folders.size ? `<section class="block"><div class="line"><h2>Les sujets</h2><a class="more" href="#/documents">Tous les documents${icon('right')}</a></div>
        <div class="cards subjects">${[...root.folders.keys()].map(subject).join('')}</div></section>` : ''}
      ${root.files.length ? `<section class="block"><h2>Documents</h2>${docList(root.files)}</section>` : ''}
      </div>`;
  }

  /* ---------- Listes filtrables (page d'un dossier et « Tous les documents ») ---------- */
  function listing({ pa, text, status, sort }) {
    const words = plain(text).split(/\s+/).filter(Boolean);
    const docs = Library.all(pa).filter(doc => {
      const key = plain(`${doc.name} ${doc.pa.join(' ')}`);
      const state = Store.isDone(doc.gp) ? 'done' : Store.progress(doc.gp) ? 'reading' : 'new';
      return words.every(word => key.includes(word)) && (!status || status === state);
    });
    if (!docs.length) return empty('Aucun document ne correspond.', '<button class="button" data-act="reset-list">Tout afficher</button>');
    if (sort === 'name') return docList(Library.byName(docs));

    const groups = new Map();
    for (const doc of docs) {
      const name = doc.pa[pa.length] || '';
      groups.set(name, [...(groups.get(name) || []), doc]);
    }
    return [...groups].map(([name, list]) => {
      if (!name) return docList(list, { base: pa });
      const path = [...pa, name];
      return `<section class="group"><h3><a href="${folderLink(path)}">${esc(name)}${icon('right')}</a><small>${list.length}</small></h3>
        ${docList(list, { base: path })}</section>`;
    }).join('');
  }

  const filterBox = (label, value = '') => `<label class="filter">${icon('search')}
    <input id="listText" type="search" value="${esc(value)}" placeholder="${esc(label)}" aria-label="${esc(label)}" autocomplete="off"></label>`;

  function folder(pa) {
    const node = Library.node(pa);
    if (!node) return missing('Ce dossier n\'existe pas ou a été déplacé.');
    const art = artFor(pa);
    const total = Library.count(node);
    const crumbs = [`<a href="#/">Accueil</a>`, ...pa.slice(0, -1).map((name, i) =>
      `<a href="${folderLink(pa.slice(0, i + 1))}">${esc(name)}</a>`)];
    return `<header class="band">
        ${artImage(art)}
        <nav class="crumbs" aria-label="Chemin">${crumbs.join('<i>/</i>')}</nav>
        <h1>${esc(pa.at(-1))}</h1>
        <p>${plural(total, 'document')}${node.folders.size ? ` · ${plural(node.folders.size, 'dossier')}` : ''}</p>
        ${quote(Library.category(pa))}
        ${caption(art)}
      </header>
      ${node.folders.size > 1 ? `<section class="block"><h2>Dossiers</h2>${folderGrid([...node.folders.keys()], pa)}</section>` : ''}
      <section class="block"><div class="line"><h2>${node.folders.size ? 'Tous les documents du dossier' : 'Documents'}</h2>
        ${total > 6 ? filterBox('Filtrer ce dossier') : ''}</div>
        <div id="list">${listing({ pa, text: '', status: '', sort: 'folder' })}</div></section>`;
  }

  const choice = (act, value, label, current) =>
    `<button data-act="${act}" data-value="${esc(value)}" aria-pressed="${value === current}">${esc(label)}</button>`;

  function catalogue(state) {
    const subjects = [...Library.root.folders.keys()];
    return `${head('Tous les documents', 'Toute la clé USB sur une seule page.', 'culture')}
      <section class="block">
        <div class="controls">
          ${filterBox('Filtrer la liste', state.text)}
          <label class="select"><span>Sujet</span><select id="listSubject"><option value="">Tous les sujets</option>
            ${subjects.map(name => `<option${state.pa[0] === name ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>
          <label class="select"><span>Ordre</span><select id="listSort"><option value="folder">Par sujet</option>
            <option value="name"${state.sort === 'name' ? ' selected' : ''}>De A à Z</option></select></label>
          <div class="choices" role="group" aria-label="État de lecture">
            ${[['', 'Tous'], ['new', 'À lire'], ['reading', 'En cours'], ['done', 'Terminés']].map(([v, l]) => choice('status', v, l, state.status)).join('')}</div>
        </div>
        <div id="list">${listing(state)}</div></section>`;
  }

  /* ---------- Mes lectures ---------- */
  function lectures() {
    const known = list => list.map(item => Library.find(item.pa, item.name)).filter(Boolean);
    const forget = doc => `<button class="round" data-act="forget" data-gp="${esc(doc.gp)}" aria-label="Retirer : ${esc(title(doc.name))}" title="Retirer de mes lectures">${icon('close')}</button>`;
    const rows = docs => `<ul class="docs">${docs.map(doc => docRow(doc, { action: forget(doc) })).join('')}</ul>`;
    const reading = Library.reading(), favorites = known(Store.favorites());
    const done = Library.all().filter(doc => Store.isDone(doc.gp));
    const notes = Library.all().map(doc => [doc, Store.notes(doc.gp)]).filter(([, list]) => list.length);
    const subjects = [...Library.root.folders.keys()].map(name => {
      const docs = Library.all([name]);
      return { name, total: docs.length, read: docs.filter(doc => Store.isDone(doc.gp)).length };
    });
    const section = (id, label, count, html, none) =>
      `<section class="block" id="${id}"><h2>${label}${count ? ` <small>${count}</small>` : ''}</h2>${count ? html : `<p class="none">${none}</p>`}</section>`;
    return `${head('Mes lectures', `${plural(done.length, 'document')} terminé${done.length > 1 ? 's' : ''} sur ${Library.docs.length}.`, 'livres')}
      ${section('en-cours', 'En cours', reading.length, rows(reading), 'Ouvre un document : il t\'attendra ici, à la bonne page.')}
      ${section('favoris', 'Favoris', favorites.length, docList(favorites), 'Touche l\'étoile d\'un document pour le garder ici.')}
      ${section('notes', 'Mes notes', notes.length && notes.reduce((n, [, l]) => n + l.length, 0),
        notes.map(([doc, list]) => `<div class="note-group"><h3><a href="${docLink(doc)}">${esc(title(doc.name))}${icon('right')}</a></h3>${noteList(doc, list, true)}</div>`).join(''),
        'Pendant ta lecture, ouvre « Notes » pour écrire une idée liée à la page.')}
      ${section('termines', 'Terminés', done.length, rows(done), 'Les documents lus jusqu\'au bout se rangent ici.')}
      <section class="block"><h2>Par sujet</h2><div class="bars">${subjects.map(({ name, total, read }) => `<a href="${folderLink([name])}">
        <span>${esc(name)}</span><b>${read} sur ${total}</b><i class="gauge"><em style="width:${read / total * 100}%"></em></i></a>`).join('')}</div>
        <div class="backup"><p>Tes favoris, notes et lectures sont gardés dans ce navigateur. Pour les retrouver sur un autre appareil, sauvegarde-les ici puis restaure le fichier là-bas.</p>
        <button class="button" data-act="export">${icon('download')}Sauvegarder</button><button class="button" data-act="import">${icon('upload')}Restaurer</button></div></section>`;
  }

  /* linked : la page renvoie vers le document (hors du lecteur). */
  function noteList(doc, notes = Store.notes(doc.gp), linked = false) {
    return `<ul class="notes">${notes.map(({ id, page, text }) => `<li>
      ${linked ? `<a class="page-link" href="${docLink(doc)}" data-page="${page}">Page ${page}</a>` : `<button class="page-link" data-act="goto" data-page="${page}">Page ${page}</button>`}
      <button class="round" data-act="delete-note" data-gp="${esc(doc.gp)}" data-id="${id}" aria-label="Supprimer cette note" title="Supprimer">${icon('close')}</button>
      <p>${esc(text)}</p></li>`).join('')}</ul>`;
  }

  const credits = () => `${head('Les œuvres', 'Les images du site viennent de Wikimedia Commons. Elles sont recadrées et compressées.', 'culture')}
    <section class="block"><ul class="gallery">${Object.entries(ART).map(([key, { title: name, author, licence, file }]) => `<li class="reveal">
      <a href="${COMMONS}${file}" target="_blank" rel="noopener"><span>${artImage(key, { small: true })}</span><strong>${esc(name)}</strong></a>
      <small>${esc(author)} · ${licence === BY_SA ? `<a href="https://creativecommons.org/licenses/by-sa/3.0/deed.fr" target="_blank" rel="noopener">${licence}</a>` : licence}</small></li>`).join('')}</ul></section>`;

  /* ---------- Recherche ---------- */
  function results(query, highlight) {
    const words = plain(query).split(/\s+/).filter(Boolean);
    const folders = Library.searchFolders(query);
    const docs = Library.search(query);
    const item = (href, pa, name, art) => `<a class="result" href="${href}"><b>${artImage(art, { small: true })}</b>
      <span><strong>${highlight(name, words)}</strong><small>${esc(pa.join(' / '))}</small></span></a>`;
    const html = [
      folders.length && `<h2>Dossiers</h2>${folders.map(pa => item(folderLink(pa), pa.slice(0, -1), pa.at(-1), artFor(pa))).join('')}`,
      docs.length && `<h2>Documents</h2>${docs.map(doc => item(docLink(doc), doc.pa, title(doc.name), artFor(doc.pa))).join('')}`,
    ].filter(Boolean).join('');
    return html || `<p class="none">Aucun résultat pour « ${esc(query)} ». Essaie un seul mot, ou le nom du sujet.</p>`;
  }

  /* ---------- Lecteur ---------- */
  function reader(doc) {
    const back = doc.pa.at(-1) || 'Accueil';
    const siblings = Library.node(doc.pa).files;
    const next = siblings[siblings.indexOf(doc) + 1];
    const tool = (name, sign, label) => `<button class="tool" data-act="panel" data-panel="${name}" aria-pressed="false">${icon(sign)}<span>${label}</span></button>`;
    return `<article class="reader">
      ${artImage(artFor(doc.pa))}
      <header class="reader-bar">
        <a class="round" href="${folderLink(doc.pa)}" aria-label="Retour : ${esc(back)}" title="Retour : ${esc(back)}">${icon('left')}</a>
        <div class="reader-title"><h1>${esc(title(doc.name))}</h1><small>${esc(doc.pa.join(' / '))}</small></div>
        <div class="reader-tools">${tool('outline', 'list', 'Sommaire')}${tool('find', 'search', 'Chercher')}${tool('notes', 'note', 'Notes')}
          ${favoriteButton(doc)}
          <button class="round wide" data-act="focus" aria-label="Plein écran" title="Cacher les barres (F)">${icon('focus')}</button>
          <button class="round wide" data-act="download" aria-label="Télécharger" title="Télécharger">${icon('download')}</button></div>
        <i class="reader-progress" id="readerBar"></i>
      </header>
      <div class="reader-body">
        <div class="stage">
          <div class="scroller" id="scroller" tabindex="-1"><div class="loading" id="readerLoading"><span class="pages-anim"><i></i><i></i><i></i></span><p id="readerText">Chargement…</p></div><div class="pages" id="pages"></div>
            <footer class="end" id="readerEnd" hidden>
              <button class="button" id="doneButton" data-act="done" data-gp="${esc(doc.gp)}" aria-pressed="${Store.isDone(doc.gp)}">${icon('check')}<span></span></button>
              ${next ? `<a class="button main" href="${docLink(next)}">Suivant : ${esc(title(next.name))}${icon('right')}</a>`
                : `<a class="button main" href="${folderLink(doc.pa)}">Retour au dossier</a>`}</footer></div>
          <div class="dock">
            <button class="round" data-act="page" data-step="-1" aria-label="Page précédente">${icon('left')}</button>
            <label><input id="pageInput" inputmode="numeric" value="1" aria-label="Numéro de page"> / <span id="pageTotal">…</span></label>
            <button class="round" data-act="page" data-step="1" aria-label="Page suivante">${icon('right')}</button>
            <span class="sep"></span>
            <button class="round" data-act="zoom" data-step="-0.15" aria-label="Réduire">${icon('minus')}</button>
            <button class="percent" id="zoomPercent" data-act="fit" title="Ajuster à la largeur">…</button>
            <button class="round" data-act="zoom" data-step="0.15" aria-label="Agrandir">${icon('plus')}</button>
          </div>
        </div>
        <aside class="panel" id="panel" hidden aria-label="Outils de lecture">
          <header><div class="choices">${choice('panel-tab', 'outline', 'Sommaire')}${choice('panel-tab', 'find', 'Chercher')}${choice('panel-tab', 'notes', 'Notes')}</div>
            <button class="round" data-act="close-panel" aria-label="Fermer">${icon('close')}</button></header>
          <div id="panelBody"></div>
        </aside>
      </div></article>`;
  }

  const missing = text => `${head('Introuvable', text, 'psychologie')}<section class="block"><a class="button main" href="#/">Retour à l'accueil</a></section>`;
  const loading = () => '<div class="loading full"><span class="pages-anim"><i></i><i></i><i></i></span><p>Ouverture de la bibliothèque…</p></div>';
  const failure = message => `${head('La bibliothèque ne répond pas', message, 'psychologie')}<section class="block"><button class="button main" data-act="reload">Réessayer</button></section>`;

  return { home, folder, catalogue, listing, lectures, noteList, credits, results, reader, missing, loading, failure };
})();