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

  function docRow(doc, showPath = false) {
    const progress = Math.round(Store.progress(doc.gp) * 100);
    const details = [showPath && doc.pa.at(-1), fileSize(doc.size), progress && `lu à ${progress} %`];
    return `<li class="doc reveal" style="${style(Library.category(doc.pa, doc.name))}">
      <a href="${docLink(doc)}">
        <span class="cover" aria-hidden="true">${artImage(artFor(doc.pa), { small: true })}</span>
        <span class="doc-text"><strong>${esc(title(doc.name))}</strong>
        <small>${details.filter(Boolean).map(esc).join(' · ')}</small></span>
      </a>${favoriteButton(doc)}
      ${progress ? `<i class="read" style="width:${progress}%"></i>` : ''}
    </li>`;
  }
  const docList = (docs, showPath) => `<ul class="docs">${docs.map(d => docRow(d, showPath)).join('')}</ul>`;

  function folderCard(pa) {
    const node = Library.node(pa);
    const inside = [
      node.folders.size && plural(node.folders.size, 'dossier'),
      plural(Library.count(node), 'document'),
    ].filter(Boolean).join(' · ');
    return `<a class="card reveal" data-morph href="${folderLink(pa)}">
      ${artImage(artFor(pa), { small: true })}
      <strong>${esc(pa.at(-1))}</strong><small>${inside}</small></a>`;
  }
  const folderGrid = (names, pa = []) =>
    `<div class="cards">${names.map(name => folderCard([...pa, name])).join('')}</div>`;

  const quote = category => {
    const { q, a } = pick(QUOTES[category] || QUOTES.default);
    return `<blockquote><p>« ${esc(q)} »</p><cite>${esc(a)}</cite></blockquote>`;
  };

  const empty = (text, action = '') => `<div class="empty"><p>${esc(text)}</p>${action}</div>`;

  const caption = key => `<a class="caption" href="#/credits">${esc(ART[key].title)}, ${esc(ART[key].author)}</a>`;

  function head(label, text, art, action = '') {
    return `<header class="band">${artImage(art)}<h1>${esc(label)}</h1><p>${esc(text)}</p>${action}${caption(art)}</header>`;
  }

  /* Un livre par document : l'épaisseur du dos suit le poids du fichier. */
  function spine(doc, index) {
    const category = Library.category(doc.pa, doc.name);
    const seed = [...doc.name].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7);
    const width = Math.round(30 + Math.min(34, Math.log2(1 + doc.size / 60000) * 5));
    return `<a class="spine s${seed % 4}" href="${docLink(doc)}" title="${esc(title(doc.name))}"
      style="${style(category)};--w:${width}px;--h:${68 + seed % 33}%;--i:${Math.min(index, 40)}"><span>${esc(title(doc.name))}</span></a>`;
  }

  function shelf() {
    let index = 0;
    const collect = node => [...node.files, ...[...node.folders.values()].flatMap(collect)];
    const groups = [...Library.root.folders].map(([name, node]) => `<section class="group">
      <div class="spines">${collect(node).map(doc => spine(doc, index++)).join('')}</div>
      <a class="label" href="${folderLink([name])}">${esc(name)}</a></section>`);
    if (Library.root.files.length) {
      groups.push(`<section class="group"><div class="spines">${Library.root.files.map(doc => spine(doc, index++)).join('')}</div><span class="label">Documents</span></section>`);
    }
    return `<div class="shelf-wrap">
      <div class="shelf" id="shelf" tabindex="0" aria-label="Étagère des documents">${groups.join('')}</div>
      <div class="shelf-nav"><button class="round" data-act="shelf" data-dir="-1" aria-label="Étagère : reculer">${icon('left')}</button>
      <button class="round" data-act="shelf" data-dir="1" aria-label="Étagère : avancer">${icon('right')}</button></div></div>`;
  }

  function home() {
    const recent = Library.localName ? [] : Store.history().map(h => Library.find(h.pa, h.name)).filter(Boolean).slice(0, 4);
    const { root, docs, localName } = Library;
    return `<section class="hero">
        ${artImage('bibliotheque')}
        <div class="hero-text">
          <h1>${localName ? esc(localName) : 'Le savoir de Matis'}</h1>
          <p>${localName
            ? `${plural(docs.length, 'document')} de ton ordinateur, lus directement dans ce navigateur.`
            : `${plural(docs.length, 'document')} et ${plural(Library.countFolders(root), 'dossier')} de lectures, d'études et de réflexions.`}</p>
          <button class="search-big" data-act="search">${icon('search')}<span>Chercher un document</span><kbd>Ctrl K</kbd></button>
        </div>
        ${shelf()}
      </section>
      ${recent.length ? `<section class="block"><h2>Reprendre la lecture</h2>${docList(recent, true)}</section>` : ''}
      ${root.folders.size ? `<section class="block"><h2>Les rayons</h2>${folderGrid([...root.folders.keys()])}</section>` : ''}
      ${root.files.length ? `<section class="block"><h2>Documents</h2>${docList(root.files)}</section>` : ''}
      <section class="quote-band">${artImage('athos', { lazy: true })}${quote('default')}${caption('athos')}</section>`;
  }

  function folder(pa) {
    const node = Library.node(pa);
    if (!node) return missing('Ce dossier n\'existe pas ou a été déplacé.');
    const art = artFor(pa);
    const crumbs = [`<a href="#/">Accueil</a>`, ...pa.slice(0, -1).map((name, i) =>
      `<a href="${folderLink(pa.slice(0, i + 1))}">${esc(name)}</a>`)];
    return `<header class="band">
        ${artImage(art)}
        <nav class="crumbs" aria-label="Chemin">${crumbs.join('<i>/</i>')}</nav>
        <h1>${esc(pa.at(-1))}</h1>
        <p>${plural(Library.count(node), 'document')}${node.folders.size ? ` · ${plural(node.folders.size, 'dossier')}` : ''}</p>
        ${quote(Library.category(pa))}
        ${caption(art)}
      </header>
      ${node.folders.size ? `<section class="block"><h2>Dossiers</h2>${folderGrid([...node.folders.keys()], pa)}</section>` : ''}
      ${node.files.length ? `<section class="block"><h2>Documents</h2>${docList(node.files)}</section>` : ''}
      ${!node.folders.size && !node.files.length ? empty('Ce dossier est vide.') : ''}`;
  }

  function branch(node, pa) {
    const folders = [...node.folders].map(([name, child]) => {
      const path = [...pa, name];
      return `<details${pa.length ? '' : ' class="reveal"'} style="${style(Library.category(path))}">
        <summary>${icon('right')}<b>${pa.length ? '' : artImage(artFor(path), { small: true })}</b><span>${esc(name)}</span><small>${Library.count(child)}</small></summary>
        <div class="branch">${branch(child, path)}
        <a class="open-folder" href="${folderLink(path)}">${icon('folder')}Ouvrir ce dossier</a></div></details>`;
    });
    const files = node.files.map(doc => `<a class="leaf" href="${docLink(doc)}">${icon('file')}<span>${esc(title(doc.name))}</span></a>`);
    return folders.join('') + files.join('');
  }
  const tree = () => `${head('Rayons', 'Toute l\'arborescence de la clé USB. Déplie un rayon pour voir ce qu\'il contient.', 'culture')}
    <section class="block tree">${branch(Library.root, [])}</section>`;

  function saved(list, { label, text, none, act, art }) {
    const docs = list.map(item => Library.find(item.pa, item.name) || { ...item, size: 0 });
    const clear = docs.length ? `<button class="button" data-act="${act}">${icon('close')}Tout effacer</button>` : '';
    return `${head(label, docs.length ? text : none, art, clear)}
      <section class="block">${docs.length ? docList(docs, true) : empty('Rien ici pour le moment.', '<a class="button main" href="#/rayons">Parcourir les rayons</a>')}</section>`;
  }
  const favorites = () => saved(Store.favorites(), {
    label: 'Favoris', act: 'clear-favorites', art: 'theologie', text: 'Les documents que tu as marqués d\'une étoile.',
    none: 'Touche l\'étoile d\'un document pour le retrouver ici.',
  });
  const recents = () => saved(Store.history(), {
    label: 'Récents', act: 'clear-history', art: 'livres', text: 'Tes dernières lectures, avec ta progression.',
    none: 'Les documents que tu ouvres apparaîtront ici.',
  });

  function stats() {
    const { root, docs } = Library;
    const rows = [...root.folders].map(([name, node]) => ({ name, count: Library.count(node) }))
      .sort((a, b) => b.count - a.count);
    const max = rows[0]?.count || 1;
    const size = docs.reduce((sum, doc) => sum + doc.size, 0);
    const figures = [
      [docs.length, 'documents'], [Library.countFolders(root), 'dossiers'],
      [fileSize(size) || '—', 'au total'], [docs.filter(d => Store.progress(d.gp)).length, 'commencés'],
      [Store.favorites().length, 'favoris'],
    ];
    return `${head('Statistiques', rows.length ? `Le rayon le plus fourni est « ${rows[0].name} ».` : '', 'geopolitique')}
      <section class="block"><dl class="figures">${figures.map(([n, label]) => `<div><dd>${n}</dd><dt>${label}</dt></div>`).join('')}</dl>
      <h2>Documents par rayon</h2>
      <div class="bars">${rows.map(({ name, count }) => `<a href="${folderLink([name])}">
        <span>${esc(name)}</span><b>${count}</b><i><em style="width:${count / max * 100}%">${artImage(artFor([name]), { small: true })}</em></i></a>`).join('')}</div></section>`;
  }

  const credits = () => `${head('Les œuvres', 'Les images du site viennent de Wikimedia Commons. Elles sont recadrées et compressées.', 'culture')}
    <section class="block"><ul class="gallery">${Object.entries(ART).map(([key, { title: name, author, licence, file }]) => `<li class="reveal">
      <a href="${COMMONS}${file}" target="_blank" rel="noopener"><span>${artImage(key, { small: true })}</span><strong>${esc(name)}</strong></a>
      <small>${esc(author)} · ${licence === BY_SA ? `<a href="https://creativecommons.org/licenses/by-sa/3.0/deed.fr" target="_blank" rel="noopener">${licence}</a>` : licence}</small></li>`).join('')}</ul></section>`;

  function reader(doc) {
    const back = doc.pa.at(-1) || 'Accueil';
    return `<article class="reader">
      ${artImage(artFor(doc.pa))}
      <header class="reader-bar">
        <a class="round" href="${folderLink(doc.pa)}" aria-label="Retour : ${esc(back)}" title="Retour : ${esc(back)}">${icon('left')}</a>
        <div class="reader-title"><h1>${esc(title(doc.name))}</h1><small>${esc(doc.pa.join(' / '))}</small></div>
        <div class="reader-tools">${favoriteButton(doc)}
          <button class="round" data-act="focus" aria-label="Mode focus" title="Mode focus (F)">${icon('focus')}</button>
          <button class="round" data-act="download" aria-label="Télécharger" title="Télécharger">${icon('download')}</button></div>
        <i class="reader-progress" id="readerBar"></i>
      </header>
      <div class="scroller" id="scroller" tabindex="-1"><div class="loading" id="readerLoading"><span class="pages-anim"><i></i><i></i><i></i></span><p id="readerText">Chargement…</p></div><div class="pages" id="pages"></div></div>
      <div class="dock">
        <button class="round" data-act="page" data-step="-1" aria-label="Page précédente">${icon('left')}</button>
        <label><input id="pageInput" inputmode="numeric" value="1" aria-label="Numéro de page"> / <span id="pageTotal">…</span></label>
        <button class="round" data-act="page" data-step="1" aria-label="Page suivante">${icon('right')}</button>
        <span class="sep"></span>
        <button class="round" data-act="zoom" data-step="-0.15" aria-label="Réduire">${icon('minus')}</button>
        <button class="percent" id="zoomPercent" data-act="fit" title="Ajuster à la largeur">…</button>
        <button class="round" data-act="zoom" data-step="0.15" aria-label="Agrandir">${icon('plus')}</button>
      </div></article>`;
  }

  const missing = text => `${head('Introuvable', text, 'psychologie')}<section class="block"><a class="button main" href="#/">Retour à l'accueil</a></section>`;
  const loading = () => '<div class="loading full"><span class="pages-anim"><i></i><i></i><i></i></span><p>Ouverture de la bibliothèque…</p></div>';
  const failure = message => `${head('La bibliothèque ne répond pas', message, 'psychologie')}<section class="block"><button class="button main" data-act="reload">Réessayer</button></section>`;

  return { home, folder, tree, favorites, recents, stats, credits, reader, missing, loading, failure };
})();
