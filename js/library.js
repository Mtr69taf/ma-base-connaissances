/* La bibliothèque : lit le dossier « Clé USB » du dépôt GitHub (ou un dossier local)
   et le transforme en arborescence { folders: Map, files: [] }. */

const Library = (() => {
  const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
  const isPdf = name => /\.pdf$/i.test(name);
  const encodePath = path => path.split('/').map(encodeURIComponent).join('/');
  const api = () => `https://api.github.com/repos/${CONFIG.user}/${access?.repo || CONFIG.repo}`;

  let root = emptyNode();
  let docs = [];
  let localName = null;
  let access = null; // { repo, token } quand les documents sont dans un dépôt privé
  const localUrls = new Map();

  function emptyNode() { return { folders: new Map(), files: [] }; }

  /* files : [{ gp: chemin complet, rel: chemin dans la clé USB, size, sha }] */
  function build(files) {
    root = emptyNode();
    docs = files.map(({ gp, rel, size, sha }) => {
      const pa = rel.split('/');
      const name = pa.pop();
      let node = root;
      for (const part of pa) {
        if (!node.folders.has(part)) node.folders.set(part, emptyNode());
        node = node.folders.get(part);
      }
      const doc = { gp, name, pa, size: size || 0, sha };
      node.files.push(doc);
      return doc;
    });
    sortNode(root);
  }

  function sortNode(node) {
    node.folders = new Map([...node.folders].sort(([a], [b]) => collator.compare(a, b)));
    node.files.sort((a, b) => collator.compare(a.name, b.name));
    node.folders.forEach(sortNode);
  }

  const headers = extra => (access ? { Authorization: `Bearer ${access.token}`, ...extra } : {});

  async function getJson(url) {
    const response = await fetch(url, { headers: headers() });
    if (response.status === 401) {
      throw new Error('La clé d\'accès au dépôt privé a expiré. Crées-en une nouvelle avec outils/coffre.html.');
    }
    if (response.status === 403 || response.status === 429) {
      throw new Error('GitHub limite le nombre de visites par heure. Réessaie un peu plus tard.');
    }
    if (!response.ok) throw new Error(`GitHub a répondu avec l'erreur ${response.status}.`);
    return response.json();
  }

  async function fetchTree() {
    const prefix = `${CONFIG.root}/`;
    const data = await getJson(`${api()}/git/trees/${CONFIG.branch}?recursive=1`);
    const files = data.tree
      .filter(item => item.type === 'blob' && item.path.startsWith(prefix) && isPdf(item.path))
      .map(item => ({ gp: item.path, rel: item.path.slice(prefix.length), size: item.size, sha: item.sha }));
    return files.length && !data.truncated ? files : fetchFolder(CONFIG.root);
  }

  /* Secours si l'arbre complet est vide ou tronqué : parcours dossier par dossier. */
  async function fetchFolder(path) {
    const items = await getJson(`${api()}/contents/${encodePath(path)}?ref=${CONFIG.branch}`);
    const found = await Promise.all(items.map(item => {
      if (item.type === 'dir') return fetchFolder(item.path);
      if (item.type !== 'file' || !isPdf(item.name)) return [];
      return [{ gp: item.path, rel: item.path.slice(CONFIG.root.length + 1), size: item.size, sha: item.sha }];
    }));
    return found.flat();
  }

  function releaseLocal() {
    localUrls.forEach(url => URL.revokeObjectURL(url));
    localUrls.clear();
    localName = null;
  }

  function url(gp) {
    return localUrls.get(gp)
      || `https://raw.githubusercontent.com/${CONFIG.user}/${CONFIG.repo}/${CONFIG.branch}/${encodePath(gp)}`;
  }

  return {
    set access(value) { access = value; },

    /* Renvoie false si GitHub est injoignable et que la dernière liste connue est utilisée. */
    async loadGitHub() {
      let files, fresh = true;
      try {
        files = await fetchTree();
        Store.cacheFiles(files);
      } catch (error) {
        files = Store.cachedFiles();
        fresh = false;
        if (!files || access) throw error;
      }
      releaseLocal();
      build(files);
      return fresh;
    },

    /* Ouvre un dossier de l'ordinateur ; les fichiers ne quittent pas le navigateur. */
    loadLocal(fileList) {
      const pdfs = [...fileList].filter(file => isPdf(file.name));
      if (!pdfs.length) return 0;
      releaseLocal();
      localName = pdfs[0].webkitRelativePath.split('/')[0] || 'Dossier local';
      build(pdfs.map(file => {
        const rel = file.webkitRelativePath.split('/').slice(1).join('/') || file.name;
        const gp = `local:${rel}`;
        localUrls.set(gp, URL.createObjectURL(file));
        return { gp, rel, size: file.size };
      }));
      return pdfs.length;
    },

    get root() { return root; },
    get docs() { return docs; },
    get localName() { return localName; },

    node(pa) {
      let node = root;
      for (const part of pa) { node = node?.folders.get(part); }
      return node || null;
    },
    find(pa, name) { return this.node(pa)?.files.find(f => f.name === name) || null; },
    count(node) {
      let total = node.files.length;
      node.folders.forEach(child => { total += this.count(child); });
      return total;
    },
    countFolders(node) {
      let total = node.folders.size;
      node.folders.forEach(child => { total += this.countFolders(child); });
      return total;
    },
    /* Télécharge un document : dépôt privé, dépôt public ou dossier local. */
    async download(doc, onProgress = () => {}) {
      const isPrivate = access && !localUrls.has(doc.gp);
      const response = isPrivate
        ? await fetch(`${api()}/git/blobs/${doc.sha}`, { headers: headers({ Accept: 'application/vnd.github.raw+json' }) })
        : await fetch(url(doc.gp));
      if (!response.ok) throw new Error(`Téléchargement impossible (erreur ${response.status}).`);
      const chunks = [];
      let loaded = 0;
      for (const reader = response.body.getReader(); ;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        onProgress(loaded += value.length);
      }
      return new Blob(chunks, { type: 'application/pdf' });
    },

    /* Cherche la catégorie du plus précis (le fichier) au plus général (le rayon). */
    category(pa, name = '') {
      for (const part of [...pa, name].reverse()) {
        const words = plain(part).split(/[^a-z]+/);
        const key = Object.keys(CATEGORY_WORDS).find(k =>
          words.some(w => w === k || (k.length > 3 && w.startsWith(k))));
        if (key) return CATEGORY_WORDS[key];
      }
      return 'default';
    },

    /* Tous les mots de la requête doivent apparaître, sans tenir compte des accents. */
    search(query, limit = 20) {
      const words = plain(query).split(/\s+/).filter(Boolean);
      return docs
        .map(doc => {
          const name = plain(doc.name), path = plain(doc.pa.join(' '));
          if (!words.every(w => name.includes(w) || path.includes(w))) return null;
          return { doc, score: words.filter(w => name.includes(w)).length };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score || collator.compare(a.doc.name, b.doc.name))
        .slice(0, limit)
        .map(result => result.doc);
    },
  };
})();

/* Minuscules, sans accents. */
function plain(text) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
