/* Données gardées dans ce navigateur : favoris, récents, progression, thème.
   Les clés bk_* sont celles de l'ancien site : rien n'est perdu à la mise à jour. */

const Store = (() => {
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage plein ou bloqué */ }
  };

  const favorites = () => read('bk_favs', []);
  const history = () => read('bk_hist', []);
  const entry = ({ gp, name, pa }) => ({ gp, name, pa: pa || [] });

  return {
    favorites,
    isFavorite: gp => favorites().some(f => f.gp === gp),
    /* Renvoie true si le document vient d'être ajouté. */
    toggleFavorite(doc) {
      const list = favorites();
      const index = list.findIndex(f => f.gp === doc.gp);
      if (index >= 0) list.splice(index, 1); else list.unshift(entry(doc));
      write('bk_favs', list);
      return index < 0;
    },

    history,
    addHistory(doc) {
      const list = history().filter(h => h.gp !== doc.gp);
      write('bk_hist', [entry(doc), ...list].slice(0, CONFIG.historySize));
    },

    page: gp => read('bk_progress', {})[gp] || 1,
    /* Fraction lue (0 à 1), ou 0 si le document n'a jamais été ouvert. */
    progress(gp) {
      const total = read('bk_totals', {})[gp];
      const page = read('bk_progress', {})[gp];
      return total && page ? Math.min(1, page / total) : 0;
    },
    savePage(gp, page, total) {
      write('bk_progress', { ...read('bk_progress', {}), [gp]: page });
      write('bk_totals', { ...read('bk_totals', {}), [gp]: total });
      // Lu jusqu'au bout : reste terminé même si on le rouvre plus tard.
      if (page === total && !(gp in read('bk_done', {}))) this.setDone(gp, true);
    },

    position: gp => ({ page: read('bk_progress', {})[gp] || 1, total: read('bk_totals', {})[gp] || 0 }),

    /* Terminé : choix de l'utilisateur, sinon dernière page atteinte. */
    isDone(gp) { return read('bk_done', {})[gp] ?? this.progress(gp) === 1; },
    setDone: (gp, done) => write('bk_done', { ...read('bk_done', {}), [gp]: done }),

    /* Oublie la lecture d'un document, sans toucher aux favoris ni aux notes. */
    forget(gp) {
      for (const key of ['bk_progress', 'bk_totals', 'bk_done']) {
        const { [gp]: _, ...rest } = read(key, {});
        write(key, rest);
      }
      write('bk_hist', history().filter(h => h.gp !== gp));
    },

    notes: gp => read('bk_notes', {})[gp] || [],
    addNote(gp, page, text) {
      const note = { id: Date.now().toString(36), page, text };
      const list = [...this.notes(gp), note].sort((a, b) => a.page - b.page);
      write('bk_notes', { ...read('bk_notes', {}), [gp]: list });
      return this.notes(gp).some(n => n.id === note.id);
    },
    deleteNote(gp, id) {
      write('bk_notes', { ...read('bk_notes', {}), [gp]: this.notes(gp).filter(n => n.id !== id) });
    },

    /* Sauvegarde : un fichier à restaurer sur un autre appareil. */
    exportAll: () => JSON.stringify({ app: 'bibliotheque', version: 1, ...Object.fromEntries(
      ['bk_favs', 'bk_hist', 'bk_progress', 'bk_totals', 'bk_done', 'bk_notes'].map(key => [key, read(key, null)])) }),
    /* Complète ce qui existe déjà. Renvoie false si le fichier n'est pas une sauvegarde. */
    importAll(text) {
      let data;
      try { data = JSON.parse(text); } catch { return false; }
      if (data?.app !== 'bibliotheque') return false;
      const isMap = value => value && typeof value === 'object' && !Array.isArray(value);
      const clean = list => (Array.isArray(list) ? list : []).filter(d => typeof d?.gp === 'string' && typeof d.name === 'string' && Array.isArray(d.pa)).map(entry);
      const join = (mine, theirs) => [...mine, ...theirs.filter(d => !mine.some(m => m.gp === d.gp))];
      write('bk_favs', join(favorites(), clean(data.bk_favs)));
      write('bk_hist', join(history(), clean(data.bk_hist)).slice(0, CONFIG.historySize));
      const numbers = value => Object.fromEntries(Object.entries(isMap(value) ? value : {}).filter(([, n]) => Number.isInteger(n) && n > 0));
      const pages = numbers(data.bk_progress), totals = numbers(data.bk_totals);
      const mine = read('bk_progress', {});
      for (const [gp, page] of Object.entries(pages)) {
        if (totals[gp] && page > (mine[gp] || 0)) this.savePage(gp, page, totals[gp]);
      }
      for (const [gp, done] of Object.entries(isMap(data.bk_done) ? data.bk_done : {})) {
        if (typeof done === 'boolean' && !(gp in read('bk_done', {}))) this.setDone(gp, done);
      }
      const notes = read('bk_notes', {});
      for (const [gp, list] of Object.entries(isMap(data.bk_notes) ? data.bk_notes : {})) {
        const valid = (Array.isArray(list) ? list : []).filter(n => /^[a-z0-9]+$/.test(n?.id) && Number.isInteger(n.page) && typeof n.text === 'string');
        const own = notes[gp] || [];
        notes[gp] = [...own, ...valid.filter(n => !own.some(o => o.id === n.id))].sort((a, b) => a.page - b.page);
      }
      write('bk_notes', notes);
      return true;
    },

    cachedFiles: () => read('bk_files', null),
    cacheFiles: files => write('bk_files', files),

    // Le thème est une chaîne brute, comme dans l'ancien site.
    theme() {
      const saved = localStorage.getItem('bk_theme');
      return saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    },
    setTheme: theme => localStorage.setItem('bk_theme', theme),
  };
})();
