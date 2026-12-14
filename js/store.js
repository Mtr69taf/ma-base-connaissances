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
    clearFavorites: () => write('bk_favs', []),

    history,
    addHistory(doc) {
      const list = history().filter(h => h.gp !== doc.gp);
      write('bk_hist', [entry(doc), ...list].slice(0, CONFIG.historySize));
    },
    clearHistory: () => write('bk_hist', []),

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
