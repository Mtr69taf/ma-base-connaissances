/* Lecteur PDF : pages dessinées à l'approche, zoom, reprise à la dernière page lue. */

const Reader = (() => {
  const MIN = 0.4, MAX = 3;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let current = null;
  let libraryPromise = null;

  function loadPdfjs() {
    libraryPromise ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `${CONFIG.pdfjs}pdf.min.js`;
      script.onload = () => {
        pdfjsLib.GlobalWorkerOptions.workerSrc = `${CONFIG.pdfjs}pdf.worker.min.js`;
        resolve(pdfjsLib);
      };
      script.onerror = () => {
        libraryPromise = null;
        reject(new Error('Le lecteur PDF n\'a pas pu être chargé. Vérifie ta connexion.'));
      };
      document.head.append(script);
    });
    return libraryPromise;
  }

  /* ui : { scroller, pages, loading, loadingText, input, total, percent, bar, onSave } */
  async function open(doc, ui, onResume, startPage = 0) {
    close();
    const state = current = { doc, ui, pdf: null, blob: null, task: null, scale: 1, fit: true, page: 1, holders: [], near: new Set(), texts: new Map(), query: '' };
    const alive = () => current === state;

    const lib = await loadPdfjs();
    if (!alive()) return;
    state.blob = await Library.download(doc, loaded => {
      if (alive() && doc.size) ui.loadingText.textContent = `Chargement… ${Math.min(99, Math.round(loaded / doc.size * 100))} %`;
    });
    if (!alive()) return;
    const data = await state.blob.arrayBuffer();
    if (!alive()) return;
    state.task = lib.getDocument({ data, isEvalSupported: false });
    const pdf = await state.task.promise;
    if (!alive()) return;
    const viewport = (await pdf.getPage(1)).getViewport({ scale: 1 });
    if (!alive()) return;

    state.pdf = pdf;
    ui.loading.remove();
    ui.total.textContent = pdf.numPages;
    for (let number = 1; number <= pdf.numPages; number++) {
      const element = document.createElement('div');
      element.className = 'page';
      element.setAttribute('aria-label', `Page ${number}`);
      state.holders.push({ element, number, width: viewport.width, height: viewport.height, scale: 0, task: null });
    }
    ui.pages.append(...state.holders.map(h => h.element));
    state.scale = fitScale(state);
    layout(state);

    const resume = startPage || Store.page(doc.gp);
    if (resume > 1 && resume <= pdf.numPages) {
      ui.scroller.scrollTop = state.holders[resume - 1].element.offsetTop - 16;
      if (!startPage) onResume(resume);
    }

    const byElement = new Map(state.holders.map(h => [h.element, h]));
    state.observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        const holder = byElement.get(target);
        if (isIntersecting) { state.near.add(holder); draw(state, holder); }
        else { state.near.delete(holder); erase(holder); }
      }
    }, { root: ui.scroller, rootMargin: '900px 0px' });
    state.holders.forEach(h => state.observer.observe(h.element));

    let queued = false;
    state.onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; if (alive()) track(state); });
    };
    ui.scroller.addEventListener('scroll', state.onScroll, { passive: true });

    state.resize = new ResizeObserver(() => {
      clearTimeout(state.resizeTimer);
      state.resizeTimer = setTimeout(() => {
        if (alive() && state.fit && Math.abs(fitScale(state) - state.scale) > 0.01) setScale(fitScale(state), true);
      }, 120);
    });
    state.resize.observe(ui.scroller);
    track(state);
  }

  function close() {
    const state = current;
    if (!state) return;
    current = null;
    if (state.pdf) Store.savePage(state.doc.gp, state.page, state.pdf.numPages);
    clearTimeout(state.saveTimer);
    clearTimeout(state.resizeTimer);
    state.observer?.disconnect();
    state.resize?.disconnect();
    state.ui.scroller.removeEventListener('scroll', state.onScroll);
    state.holders.forEach(erase);
    state.task?.destroy();
  }

  function fitScale({ ui, holders }) {
    const gutter = ui.scroller.clientWidth < 700 ? 24 : 64;
    return clamp((ui.scroller.clientWidth - gutter) / holders[0].width, MIN, 1.8);
  }

  function layout({ ui, holders, scale }) {
    for (const { element, width, height } of holders) {
      element.style.width = `${Math.round(width * scale)}px`;
      element.style.height = `${Math.round(height * scale)}px`;
    }
    ui.percent.textContent = `${Math.round(scale * 100)} %`;
  }

  async function draw(state, holder) {
    if (holder.scale === state.scale) return;
    const scale = holder.scale = state.scale;
    holder.task?.cancel();
    try {
      const page = await state.pdf.getPage(holder.number);
      if (current !== state || holder.scale !== scale) return;
      const natural = page.getViewport({ scale: 1 });
      if (natural.width !== holder.width || natural.height !== holder.height) {
        holder.width = natural.width;
        holder.height = natural.height;
        layout(state);
      }
      const viewport = page.getViewport({ scale: scale * Math.min(devicePixelRatio || 1, 2) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const task = holder.task = page.render({ canvasContext: canvas.getContext('2d'), viewport });
      await task.promise;
      if (current === state && holder.scale === scale) { holder.element.replaceChildren(canvas); mark(state, holder); }
    } catch (error) {
      if (error?.name !== 'RenderingCancelledException') console.warn(`Page ${holder.number} :`, error);
    }
  }

  function erase(holder) {
    holder.task?.cancel();
    holder.task = null;
    holder.scale = 0;
    holder.element.replaceChildren();
  }

  function track(state) {
    const { ui, holders } = state;
    const line = ui.scroller.scrollTop + ui.scroller.clientHeight * 0.4;
    let page = 1;
    for (const { element, number } of holders) {
      if (element.offsetTop > line) break;
      page = number;
    }
    const last = holders.at(-1).element;
    if (last.offsetTop + last.offsetHeight <= ui.scroller.scrollTop + ui.scroller.clientHeight + 4) page = holders.length;
    state.page = page;
    if (document.activeElement !== ui.input) ui.input.value = page;
    ui.bar.style.transform = `scaleX(${page / holders.length})`;
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => { Store.savePage(state.doc.gp, page, holders.length); ui.onSave(); }, 250);
  }

  /* Change l'échelle en gardant le même endroit du texte sous les yeux. */
  function setScale(scale, fit = false) {
    const state = current;
    if (!state?.pdf) return;
    const { scroller } = state.ui;
    const { element } = state.holders[state.page - 1];
    const ratio = (scroller.scrollTop - element.offsetTop) / element.offsetHeight;
    state.fit = fit;
    state.scale = clamp(scale, MIN, MAX);
    layout(state);
    scroller.scrollTop = element.offsetTop + ratio * element.offsetHeight;
    state.near.forEach(holder => draw(state, holder));
  }

  function goTo(number) {
    const state = current;
    if (!state?.pdf) return;
    const page = clamp(parseInt(number, 10) || state.page, 1, state.holders.length);
    state.ui.input.value = page;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches && Math.abs(page - state.page) < 4;
    state.ui.scroller.scrollTo({
      top: state.holders[page - 1].element.offsetTop - 16,
      behavior: smooth ? 'smooth' : 'instant',
    });
  }

  /* ---------- Sommaire et recherche dans le texte ---------- */
  async function outline() {
    const state = current;
    if (!state?.pdf) return null;
    const entries = [];
    const walk = async (items, depth) => {
      for (const item of items || []) {
        let page = 0;
        try {
          const dest = typeof item.dest === 'string' ? await state.pdf.getDestination(item.dest) : item.dest;
          if (dest) page = typeof dest[0] === 'number' ? dest[0] + 1 : await state.pdf.getPageIndex(dest[0]) + 1;
        } catch { /* repère cassé dans le PDF */ }
        if (page) entries.push({ title: item.title, page, depth });
        if (depth < 2) await walk(item.items, depth + 1);
      }
    };
    try { await walk(await state.pdf.getOutline(), 0); } catch { /* document fermé entre-temps */ }
    return current === state ? entries : null;
  }

  function pageText(state, number) {
    if (!state.texts.has(number)) {
      state.texts.set(number, state.pdf.getPage(number).then(page => page.getTextContent())
        .then(content => content.items.filter(item => item.str)));
    }
    return state.texts.get(number);
  }

  /* Cherche page par page. onPage(page, extrait) à chaque page trouvée ; renvoie null si la recherche est dépassée. */
  async function find(query, onPage) {
    const state = current;
    if (!state?.pdf) return null;
    const wanted = state.query = plain(query).replace(/\s+/g, ' ').trim();
    state.near.forEach(holder => mark(state, holder));
    if (!wanted) return { pages: 0, hasText: true };
    let pages = 0, hasText = false;
    for (let number = 1; number <= state.holders.length; number++) {
      const items = await pageText(state, number).catch(() => null); // document fermé pendant la recherche
      if (!items || current !== state || state.query !== wanted) return null;
      const text = items.map(item => item.str).join(' ').replace(/\s+/g, ' ');
      if (text.trim()) hasText = true;
      const at = plain(text).indexOf(wanted);
      if (at < 0) continue;
      pages++;
      onPage(number, `${at > 50 ? '…' : ''}${text.slice(Math.max(0, at - 50), at + wanted.length + 70)}…`);
    }
    return { pages, hasText };
  }

  /* Surligne les mots trouvés par-dessus la page dessinée. */
  async function mark(state, holder) {
    holder.element.querySelectorAll('.hit').forEach(hit => hit.remove());
    const { query } = state;
    if (!query || !holder.element.firstChild) return;
    const items = await pageText(state, holder.number).catch(() => []);
    if (current !== state) return;
    const view = (await state.pdf.getPage(holder.number)).getViewport({ scale: 1 });
    if (current !== state || state.query !== query || !holder.element.firstChild) return;
    holder.element.querySelectorAll('.hit').forEach(hit => hit.remove());
    for (const { str, transform, width } of items) {
      const flat = plain(str);
      const size = Math.hypot(transform[2], transform[3]);
      for (let at = flat.indexOf(query); at >= 0; at = flat.indexOf(query, at + query.length)) {
        const x = transform[4] + width * at / flat.length;
        const [x1, y1, x2, y2] = view.convertToViewportRectangle([x, transform[5] - size * 0.2, x + width * query.length / flat.length, transform[5] + size * 0.9]);
        const hit = document.createElement('i');
        hit.className = 'hit';
        hit.style.cssText = `left:${Math.min(x1, x2) / view.width * 100}%;top:${Math.min(y1, y2) / view.height * 100}%;width:${Math.abs(x2 - x1) / view.width * 100}%;height:${Math.abs(y2 - y1) / view.height * 100}%`;
        holder.element.append(hit);
      }
    }
  }

  addEventListener('pagehide', () => {
    if (current?.pdf) Store.savePage(current.doc.gp, current.page, current.pdf.numPages);
  });

  return {
    open, close, goTo, outline, find,
    get page() { return current?.page || 1; },
    step: delta => current && goTo(current.page + delta),
    zoom: delta => current && setScale(current.scale + delta),
    fit: () => current?.pdf && setScale(fitScale(current), true),
    /* Enregistre le document ouvert sur l'ordinateur. Renvoie false s'il n'est pas encore chargé. */
    save() {
      if (!current?.blob) return false;
      const anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(current.blob);
      anchor.download = current.doc.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
      return true;
    },
    get active() { return Boolean(current?.pdf); },
  };
})();
