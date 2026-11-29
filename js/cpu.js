// ===== PROCESADORES (pages/cpu*.html) =====
// Catálogos de escritorio, workstation y servidor, ficha de cada CPU (en el modal común), comparador,
// historia, herramientas y recomendador. Los datos salen de js/data-cpu.js; los filtros, la paginación
// y el modal son los de app.js, y el selector con autocompletado, los avisos y el copiado, los de
// features.js. Como gaming.js, se ejecuta al final del <body>, antes de DOMContentLoaded: el estado de
// la URL ya está aplicado cuando app.js hace el primer renderAll().
// Cada página lo dice en <body data-cpu-page="…">: hub, desktop, workstation, server, compare,
// history o tools (la de aprender, «learn», solo carga js/learn-3d.js). features.js también lo mira
// para no mostrar en ellas la bandeja de comparación de GPU.
(function () {
  if (typeof DESKTOP_CPUS === 'undefined') return;

  const T = (key, vars) => window.tr(key, undefined, vars);
  const esc = s => window.escapeHtml(s);
  const ICONS = window.GPUIcons || {};
  const Progress = window.GPUProgress;
  const PAGE = document.body.dataset.cpuPage || '';
  const lang = () => window.currentLang || 'es';
  const num = (v, digits = 1) => Number(v).toLocaleString(lang(), { maximumFractionDigits: digits });
  const track = (type, payload) => { if (Progress) Progress.track(type, payload); };

  // ---------- Datos ----------
  const SEGMENTS = { desktop: DESKTOP_CPUS, workstation: WORKSTATION_CPUS, server: SERVER_CPUS };
  const ALL = Object.entries(SEGMENTS).flatMap(([segment, list]) => list.map(cpu => ({ ...cpu, segment })));
  const findCpu = name => ALL.find(c => c.name === name) || null;
  const cpuPrice = cpu => (cpu && Number(cpu.msrp) > 0 ? Number(cpu.msrp) : 0);

  const normalize = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Búsqueda tolerante, como la de GPU: "9800x3d", "i9 14900k", "285k", "epyc 96" o "am5"
  function searchCpus(query, pool = ALL, limit = 8) {
    const q = normalize(query).trim();
    if (!q) return [];
    const compactQ = q.replace(/[\s-]+/g, '');
    const tokens = q.split(/\s+/);
    const results = [];
    pool.forEach(cpu => {
      const name = normalize(cpu.name);
      const compactName = name.replace(/[\s-]+/g, '');
      const haystack = `${name} ${normalize(cpu.arch)} ${cpu.brand} ${normalize(cpu.socket)} ${cpu.cores} ${cpu.year || ''}`;
      let score;
      if (compactName === compactQ) score = 100;
      else if (compactName.startsWith(compactQ)) score = 80;
      else if (compactName.includes(compactQ)) score = 60;
      else if (tokens.every(t => haystack.includes(t))) score = 40;
      else return;
      // Desempates: más reciente y nombre más corto primero
      score += (cpu.year || 2000) / 100000 - name.length / 1000;
      results.push([score, cpu]);
    });
    return results.sort((a, b) => b[0] - a[0]).slice(0, limit).map(r => r[1]);
  }

  // ---------- Formato ----------
  const ghz = v => (v ? `${num(v, 2)} GHz` : '—');
  const mb = v => (v ? `${num(v, 1)} MB` : '—');
  const watts = v => (v ? `${num(v, 0)} W` : '—');
  const memText = cpu => cpu.mem.join(' / ');
  const igpuText = cpu => (cpu.igpu === 'none' ? T('cpu.igpu_none') : cpu.igpu || '—');
  const segmentText = cpu => T(`cpu.seg_${cpu.segment}`);
  // Línea resumen para listas y el selector: segmento · núcleos/hilos · zócalo
  const cpuMetaLine = cpu => [segmentText(cpu), `${cpu.cores}C / ${cpu.threads}T`, cpu.socket].join(' · ');
  const pending = () => `<span class="spec-pending" title="${esc(window.PENDING_TITLE())}">—</span>`;
  const specValue = text => (text === '—' ? pending() : esc(text));

  window.CPUData = { all: ALL, find: findCpu, search: searchCpus, metaLine: cpuMetaLine };

  // ---------- Tarjeta del catálogo ----------
  function buildCpuCard(cpu) {
    const price = window.priceInfo(cpu);
    const spec = (label, text) => `<div class="spec-item"><label>${esc(label)}</label><span>${specValue(text)}</span></div>`;
    return `
      <article class="gpu-card cpu-card reveal" data-open-cpu="${esc(cpu.name)}">
        <div class="gpu-card-header">
          <div class="gpu-card-badges">
            ${window.brandBadge(cpu)}
            <span class="cpu-socket-tag">${esc(cpu.socket)}</span>
          </div>
        </div>
        <h3 class="gpu-name">${esc(cpu.name)}</h3>
        <div class="gpu-arch">${esc(cpu.arch)}${cpu.year ? ` · ${cpu.year}` : ''}</div>
        <div class="gpu-specs">
          ${spec(T('cpu.cores_threads'), `${cpu.cores} / ${cpu.threads}`)}
          ${spec(T('cpu.boost'), ghz(cpu.boost))}
          ${spec(T('cpu.l3'), mb(cpu.l3))}
          ${spec(T('cpu.tdp'), watts(cpu.tdp))}
        </div>
        <p class="cpu-card-platform">${esc(memText(cpu))}${cpu.memCh ? ` · ${esc(T('cpu.channels', { n: cpu.memCh }))}` : ''}</p>
        <div class="gpu-card-footer">
          <div class="gpu-price${price.missing ? ' is-missing' : ''}">${esc(price.value)}${price.date ? ` <small>${esc(T('ui.msrp_date', { date: price.date }))}</small>` : ''}</div>
          <button type="button" class="gpu-card-more" aria-label="${esc(T('catalog.view_details'))}: ${esc(cpu.name)}">${esc(T('catalog.view_details'))} <span aria-hidden="true">→</span></button>
        </div>
      </article>`;
  }

  // ---------- Ficha (modal) ----------
  function sourcesHtml(cpu) {
    const items = (cpu.src || []).map(key => CPU_SOURCES[key]).filter(s => s && /^https:\/\//.test(s.url))
      .map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`);
    if (!items.length) return `<p class="modal-sources-note">${esc(T('catalog.no_sources'))}</p>`;
    return `
      <details class="modal-sources">
        <summary>${esc(T('catalog.sources'))}</summary>
        <ul>${items.join('')}</ul>
        <p>${esc(T('catalog.reviewed', { date: window.formatDate(CPU_DATA_META.reviewed) }))}</p>
      </details>`;
  }

  function openCpuModal(name, trigger) {
    const cpu = findCpu(name);
    const body = document.getElementById('modal-body');
    if (!cpu || !body) return;
    const price = window.priceInfo(cpu);
    const item = (label, text, sub) => `<div class="modal-item"><label>${esc(label)}</label><span>${specValue(text)}${sub ? `<small class="modal-item-sub">${esc(sub)}</small>` : ''}</span></div>`;
    const platform = CPU_PLATFORMS[cpu.socket];
    // Otros procesadores del catálogo con el mismo zócalo, los más parecidos en núcleos primero
    const sameSocket = ALL.filter(c => c.socket === cpu.socket && c.name !== cpu.name)
      .sort((a, b) => Math.abs(a.cores - cpu.cores) - Math.abs(b.cores - cpu.cores) || (b.year || 0) - (a.year || 0))
      .slice(0, 4);
    body.innerHTML = `
      <div class="modal-header">
        <div class="modal-badges">
          ${window.brandBadge(cpu)}
          <span class="cpu-socket-tag">${esc(segmentText(cpu))}</span>
        </div>
        <h2 class="modal-title" id="modal-title">${esc(cpu.name)}</h2>
        <div class="modal-subtitle">${esc(cpu.arch)}${window.formatLaunch(cpu) ? ` · ${esc(window.formatLaunch(cpu))}` : ''}</div>
      </div>
      <div class="modal-grid">
        ${item(T('cpu.cores_threads'), `${cpu.cores} / ${cpu.threads}`, cpu.p && cpu.e ? T('cpu.hybrid', { p: cpu.p, e: cpu.e }) : '')}
        ${item(T('cpu.base'), ghz(cpu.base))}
        ${item(T('cpu.boost'), ghz(cpu.boost))}
        ${cpu.l2 ? item(T('cpu.l2'), mb(cpu.l2)) : ''}
        ${item(T('cpu.l3'), mb(cpu.l3))}
        ${item(T('cpu.tdp'), watts(cpu.tdp))}
        ${cpu.maxPower ? item(T('cpu.max_power'), watts(cpu.maxPower)) : ''}
        ${item(T('cpu.socket'), cpu.socket)}
        ${item(T('cpu.memory'), memText(cpu), cpu.memCh ? T('cpu.channels', { n: cpu.memCh }) : '')}
        ${'igpu' in cpu ? item(T('cpu.igpu'), igpuText(cpu)) : ''}
        ${cpu.pcie ? item(T('cpu.pcie'), cpu.pcie) : ''}
        ${item(T('ui.msrp'), price.value, price.date)}
        ${cpu.later ? item(T('cpu.later_price'), window.formatPrice(cpu.later.usd), T('cpu.later_date', { date: window.formatDate(cpu.later.date) })) : ''}
      </div>
      ${platform ? `<p class="modal-desc">${esc(T('cpu.platform_line', { socket: cpu.socket, mem: platform.memory.join(' / ') }))}</p>` : ''}
      ${sameSocket.length ? `
        <div class="modal-similar">
          <h3>${esc(T('cpu.same_socket', { socket: cpu.socket }))}</h3>
          <div class="similar-list">
            ${sameSocket.map(c => `
              <button type="button" class="similar-item" data-open-cpu="${esc(c.name)}">
                ${window.brandBadge(c)}
                <span class="similar-name">${esc(c.name)}</span>
                <span class="similar-meta">${c.cores}C / ${c.threads}T · ${esc(window.priceInfo(c).value)}</span>
              </button>`).join('')}
          </div>
        </div>` : ''}
      ${sourcesHtml(cpu)}
      <div class="modal-actions">
        <a class="btn-modal-compare" href="${window.pageHref('cpu-compare')}?add=${encodeURIComponent(cpu.name)}"><span aria-hidden="true">⚖️</span> ${esc(T('catalog.compare'))}</a>
      </div>`;
    window.showModal(trigger);
    track('cpuView', cpu.name);
  }
  window.openCpuModal = openCpuModal;

  // Cualquier elemento con data-open-cpu (tarjetas, listas, comparador) abre la ficha
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-cpu]');
    if (!trigger || e.target.closest('.has-tooltip')) return;
    openCpuModal(trigger.dataset.openCpu, trigger);
  });
  // Enlace directo a una CPU (?cpu=Ryzen%207%209800X3D). Se lee ya: el catálogo reescribe la URL
  const deepLinkCpu = new URLSearchParams(window.location.search).get('cpu');
  document.addEventListener('DOMContentLoaded', () => {
    if (deepLinkCpu && findCpu(deepLinkCpu)) openCpuModal(deepLinkCpu);
  });

  // Grupo de botones tipo radio (role="radio" + data-value), como en las herramientas de GPU
  function bindSegmented(container, onChange) {
    if (!container) return;
    const buttons = () => [...container.querySelectorAll('[role="radio"]:not([disabled])')];
    container.addEventListener('click', e => {
      const btn = e.target.closest('[role="radio"]');
      if (!btn || btn.disabled) return;
      container.querySelectorAll('[role="radio"]').forEach(b => {
        b.setAttribute('aria-checked', b === btn);
        b.tabIndex = b === btn ? 0 : -1;
      });
      onChange(btn.dataset.value);
    });
    container.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const list = buttons();
      const idx = list.findIndex(b => b.getAttribute('aria-checked') === 'true');
      const next = list[(idx + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + list.length) % list.length];
      next.click();
      next.focus();
    });
    container.querySelectorAll('[role="radio"]').forEach(b => { b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1; });
  }
  const checkedValue = container => container.querySelector('[aria-checked="true"]')?.dataset.value;

  // Notas de datos: precios orientativos y fecha de revisión
  function renderDataNotes() {
    document.querySelectorAll('[data-cpu-data-note]').forEach(el => {
      el.textContent = T('cpu.data_note', { date: window.formatDate(CPU_DATA_META.reviewed) });
    });
  }
  window.pageRenderers.push(renderDataNotes);

  // =====================================================================
  // CATÁLOGOS (escritorio, workstation y servidor)
  // =====================================================================
  const grid = document.getElementById('cpu-grid');
  if (grid && SEGMENTS[PAGE]) initCatalog(PAGE);

  function initCatalog(segment) {
    const pool = ALL.filter(c => c.segment === segment);
    const DEFAULTS = { brand: 'all', cores: 'all', socket: 'all', era: 'all', igpu: 'all', sort: 'cores', sortDir: 'desc', search: '' };
    const FILTER_KEYS = ['brand', 'cores', 'socket', 'era', 'igpu', 'sort'];
    Object.assign(window.activeFilters, DEFAULTS);

    const searchInput = document.getElementById('cpu-search');
    const searchField = document.getElementById('search-field');
    const filtersPanel = document.getElementById('catalog-filters');
    const filtersToggle = document.getElementById('filters-toggle');
    const filtersBadge = document.getElementById('filters-badge');
    const resetBtn = document.getElementById('btn-reset');
    const resultsCount = document.getElementById('results-count');

    const inRange = (value, range) => {
      const [min, max] = range.split('-').map(Number);
      return value >= min && value <= max;
    };
    function applyFilters(list) {
      const f = window.activeFilters;
      const found = f.search ? new Set(searchCpus(f.search, list, list.length)) : null;
      return list.filter(c => {
        if (found && !found.has(c)) return false;
        if (f.brand !== 'all' && c.brand !== f.brand) return false;
        if (f.cores !== 'all' && !inRange(c.cores, f.cores)) return false;
        if (f.socket !== 'all' && c.socket !== f.socket) return false;
        // Sin año o sin gráficos verificados, no entra en esos filtros
        if (f.era !== 'all' && !(c.year && inRange(c.year, f.era))) return false;
        if (f.igpu !== 'all' && (!c.igpu || (c.igpu !== 'none') !== (f.igpu === 'yes'))) return false;
        return true;
      });
    }
    const SORT = {
      cores: c => c.cores * 1000 + c.threads,
      boost: c => c.boost || 0,
      l3: c => c.l3 || 0,
      price: c => cpuPrice(c),
      year: c => (c.launch ? Number(c.launch.replace('-', '')) : (c.year || 0) * 100)
    };
    // Los que no tienen el dato (precio o año pendientes) van siempre al final
    function sortCpus(list, by, dir) {
      const key = SORT[by] || SORT.cores;
      const sign = dir === 'asc' ? 1 : -1;
      return [...list].sort((a, b) => {
        const va = key(a), vb = key(b);
        if (!va !== !vb) return va ? -1 : 1;
        return sign * (va - vb) || a.name.localeCompare(b.name);
      });
    }

    const countActive = () => ['brand', 'cores', 'socket', 'era', 'igpu'].filter(k => window.activeFilters[k] !== 'all').length + (window.activeFilters.search ? 1 : 0);
    const isDefault = () => countActive() === 0 && window.activeFilters.sort === DEFAULTS.sort && window.activeFilters.sortDir === DEFAULTS.sortDir;

    window.resetFilters = function () {
      Object.assign(window.activeFilters, DEFAULTS);
      searchInput.value = '';
      searchField.classList.remove('has-value');
      resetGridLimits();
      window.syncFilterButtons();
      window.renderAll();
    };

    // URL compartible (?q=x3d&brand=amd&socket=AM5…)
    function readStateFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const f = window.activeFilters;
      FILTER_KEYS.forEach(key => {
        const value = params.get(key);
        if (value && document.querySelector(`.filter-btn[data-type="${key}"][data-value="${CSS.escape(value)}"]`)) f[key] = value;
      });
      if (params.get('dir') === 'asc') f.sortDir = 'asc';
      const query = params.get('q');
      if (query) {
        searchInput.value = query;
        f.search = query.toLowerCase().trim();
      }
    }
    function writeStateToUrl() {
      const f = window.activeFilters;
      const params = new URLSearchParams();
      if (f.search) params.set('q', f.search);
      FILTER_KEYS.forEach(key => { if (f[key] !== DEFAULTS[key]) params.set(key, f[key]); });
      if (f.sortDir !== DEFAULTS.sortDir) params.set('dir', f.sortDir);
      const query = params.toString();
      history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash);
    }

    window.pageRenderers.push(() => {
      const f = window.activeFilters;
      const list = sortCpus(applyFilters(pool), f.sort, f.sortDir);
      renderWithPagination(grid, list, 'cpu', buildCpuCard, { loadMore: T('cpu.load_more'), noResults: T('cpu.no_results') });
      const shown = Math.min(list.length, window.gridLimits.cpu);
      resultsCount.innerHTML = list.length ? T('cpu.showing', { shown, total: list.length }) : '';
      const active = countActive();
      filtersBadge.hidden = active === 0;
      filtersBadge.textContent = active;
      resetBtn.hidden = isDefault();
      writeStateToUrl();
    });

    // Cabecera: cifras calculadas a partir de los datos
    const years = pool.map(c => c.year).filter(Boolean);
    const top = pool.reduce((best, c) => (c.cores > best.cores ? c : best), pool[0]);
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('cpu-stat-count', pool.length);
    setText('cpu-stat-years', `${Math.min(...years)}–${Math.max(...years)}`);
    // El nombre del procesador es largo: con is-long la cifra usa una letra más pequeña (ver .page-stat)
    const topText = `${top.name} (${top.cores})`;
    setText('cpu-stat-top', topText);
    document.getElementById('cpu-stat-top')?.classList.toggle('is-long', topText.length > 14);
    setText('cpu-stat-sockets', new Set(pool.map(c => c.socket)).size);

    // Controles
    const updateSearchField = () => searchField.classList.toggle('has-value', searchInput.value.length > 0);
    searchInput.addEventListener('input', updateSearchField);
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape' && searchInput.value) {
        e.preventDefault();
        document.getElementById('search-clear').click();
      }
    });
    document.getElementById('search-clear').addEventListener('click', () => {
      searchInput.value = '';
      updateSearchField();
      // Dispara el manejador de búsqueda de app.js (con su debounce)
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.focus();
    });
    filtersToggle.addEventListener('click', () => {
      const open = filtersPanel.classList.toggle('is-open');
      filtersToggle.setAttribute('aria-expanded', open);
    });
    resetBtn.addEventListener('click', window.resetFilters);

    readStateFromUrl();
    updateSearchField();
  }

  // =====================================================================
  // RESUMEN (cpu.html): cifras de la cabecera y recomendador
  // =====================================================================
  if (PAGE === 'hub') {
    const setText = (selector, text) => document.querySelectorAll(selector).forEach(el => { el.textContent = text; });
    setText('[data-cpu-stat="models"]', ALL.length);
    setText('[data-cpu-stat="cores"]', Math.max(...ALL.map(c => c.cores)));
    setText('[data-cpu-stat="sockets"]', Object.keys(CPU_PLATFORMS).length);
    // Mes y año de la revisión («nov 2026»): la fecha entera no cabe en la cifra
    window.pageRenderers.push(() => setText('[data-cpu-stat="reviewed"]', window.formatLaunch({ launch: CPU_DATA_META.reviewed.slice(0, 7) })));
  }

  // ----- Recomendador «¿Qué CPU elegir?» -----
  // Solo procesadores de escritorio con precio de lanzamiento verificado.
  // use: gaming | create | office · budget: low (≤ 250 $) | mid (250–450 $) | high (> 450 $)
  // board: new (plataformas actuales) | am4 | lga1700 (aprovechar la placa)
  const BUDGETS = { low: [0, 250], mid: [250, 450], high: [450, Infinity] };
  const BOARDS = { new: ['AM5', 'LGA 1851', 'LGA 1700'], am4: ['AM4'], lga1700: ['LGA 1700'] };
  const SCORES = {
    // Para jugar cuentan sobre todo la caché L3 (los X3D) y la frecuencia
    gaming: c => (c.l3 || 0) + (c.boost || 0) * 20,
    // Para crear, los núcleos y los hilos
    create: c => c.cores * 10 + c.threads * 2,
    // Para ofimática, gráficos integrados (filtro) y lo más barato y frugal
    office: c => -cpuPrice(c) - (c.tdp || 0)
  };
  function recommend({ use, budget, board }) {
    const [min, max] = BUDGETS[budget] || BUDGETS.mid;
    const sockets = BOARDS[board] || BOARDS.new;
    const score = SCORES[use] || SCORES.gaming;
    return DESKTOP_CPUS
      .map(c => ({ ...c, segment: 'desktop' }))
      .filter(c => {
        const price = cpuPrice(c);
        if (!price || price < min || price > max) return false;
        if (!sockets.includes(c.socket)) return false;
        return use !== 'office' || (c.igpu && c.igpu !== 'none');
      })
      .sort((a, b) => score(b) - score(a) || cpuPrice(a) - cpuPrice(b))
      .slice(0, 3);
  }
  window.CPUQuiz = { recommend };

  const quizBox = document.getElementById('cpu-quiz-box');
  if (quizBox) {
    const STEP_AFTER = { use: 'cpu-step-2', budget: 'cpu-step-3', board: 'cpu-quiz-results' };
    let answers = { use: '', budget: '', board: '' };
    const showStep = id => {
      quizBox.querySelectorAll('.quiz-step').forEach(step => step.classList.toggle('active', step.id === id));
      const heading = document.getElementById(id).querySelector('h3');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    };
    const renderQuizResults = () => {
      const container = document.getElementById('cpu-quiz-recommendations');
      const results = recommend(answers);
      container.innerHTML = results.length
        ? results.map(c => `
          <button type="button" class="rec-card" data-open-cpu="${esc(c.name)}">
            <span class="rec-tag">${esc(c.brand.toUpperCase())}</span>
            <span class="rec-name">${esc(c.name)}</span>
            <span class="rec-arch">${c.cores}C / ${c.threads}T · ${esc(c.socket)}</span>
            <span class="rec-arch">${esc(T(`cpu_quiz.why_${answers.use}`))}</span>
            <span class="rec-price">${esc(window.formatPrice(cpuPrice(c)))}</span>
          </button>`).join('')
        : window.stateHtml({ icon: ICONS.target || '', hint: T('cpu_quiz.no_results') });
      track('quiz', 'cpu');
    };
    quizBox.addEventListener('click', e => {
      if (e.target.closest('[data-quiz-start]')) { showStep('cpu-step-1'); return; }
      const option = e.target.closest('[data-quiz-key]');
      if (option && option.dataset.quizKey in STEP_AFTER) {
        answers[option.dataset.quizKey] = option.dataset.quizValue;
        const next = STEP_AFTER[option.dataset.quizKey];
        if (next === 'cpu-quiz-results') renderQuizResults();
        showStep(next);
        return;
      }
      if (e.target.closest('[data-quiz-reset]')) {
        answers = { use: '', budget: '', board: '' };
        showStep('cpu-quiz-intro');
      }
    });
  }

  // =====================================================================
  // COMPARADOR (hasta 4 CPUs)
  // =====================================================================
  // La lista se guarda en siliconhub-cpu-compare (aparte de la de GPU). ?cpus=a,b comparte la
  // comparación; ?add=a la añade a la lista guardada (botón «Comparar» de la ficha).
  const cmpTable = document.getElementById('cpu-compare-table');
  if (cmpTable) initCompare();

  function initCompare() {
    const STORE_KEY = 'siliconhub-cpu-compare';
    const MAX = 4;
    const els = {
      input: document.getElementById('cpu-compare-input'),
      list: document.getElementById('cpu-compare-list'),
      slots: document.getElementById('cpu-compare-slots'),
      chips: document.getElementById('cpu-compare-chips'),
      presets: document.getElementById('cpu-compare-presets'),
      empty: document.getElementById('cpu-compare-empty'),
      results: document.getElementById('cpu-compare-results'),
      verdict: document.getElementById('cpu-compare-verdict'),
      metrics: document.getElementById('cpu-compare-metrics'),
      canvas: document.getElementById('cpu-chart'),
      share: document.getElementById('cpu-compare-share'),
      clear: document.getElementById('cpu-compare-clear')
    };
    const PRESETS = [
      ['Ryzen 7 9800X3D', 'Core Ultra 9 285K'],
      ['Ryzen 9 9950X', 'Core i9-14900K'],
      ['Ryzen 5 7600', 'Core i5-14400'],
      ['Ryzen 7 5800X3D', 'Ryzen 7 7800X3D'],
      ['EPYC 9965', 'Xeon 6980P']
    ];

    // Lista guardada: solo nombres que existen en el catálogo, sin repetir y como mucho 4
    const clean = names => [...new Set((Array.isArray(names) ? names : []).filter(n => typeof n === 'string' && findCpu(n)))].slice(0, MAX);
    function load() {
      try { return clean(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch (e) { return []; }
    }
    let list = load();
    function save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* sin persistencia */ }
    }
    const resolve = name => findCpu(name) || searchCpus(name, ALL, 1)[0] || null;

    // Lista inicial: ?cpus= > lista guardada (+ ?add=) > duelo por defecto
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('cpus') || '').split(',').map(n => resolve(n.trim())).filter(Boolean).map(c => c.name);
    if (fromUrl.length) list = clean(fromUrl);
    const added = params.get('add') && resolve(params.get('add'));
    if (added && !list.includes(added.name)) list = clean([...list.slice(0, MAX - 1), added.name]);
    if (!list.length) list = [...PRESETS[0]];
    save();

    const selected = () => list.map(findCpu).filter(Boolean);
    const setList = names => { list = clean(names); save(); window.renderAll(); };

    const value = v => (Number.isFinite(v) && v > 0 ? v : 0);
    const METRICS = [
      { id: 'cores', key: 'cpu_cmp.m_cores', value: c => value(c.cores), fmt: v => num(v, 0), higher: true },
      { id: 'threads', key: 'cpu_cmp.m_threads', value: c => value(c.threads), fmt: v => num(v, 0), higher: true },
      { id: 'boost', key: 'cpu_cmp.m_boost', value: c => value(c.boost), fmt: v => num(v, 2), unit: 'GHz', higher: true },
      { id: 'base', key: 'cpu_cmp.m_base', value: c => value(c.base), fmt: v => num(v, 2), unit: 'GHz', higher: true },
      { id: 'l3', key: 'cpu_cmp.m_l3', value: c => value(c.l3), fmt: v => num(v, 1), unit: 'MB', higher: true },
      { id: 'tdp', key: 'cpu_cmp.m_tdp', value: c => value(c.tdp), fmt: v => num(v, 0), unit: 'W', higher: false },
      { id: 'price', key: 'compare2.m_price', value: c => cpuPrice(c), fmt: v => window.formatPrice(v), higher: false }
    ];
    const metricById = id => METRICS.find(m => m.id === id);
    let metric = 'cores';

    window.createGpuPicker({
      input: els.input,
      list: els.list,
      pool: () => ALL,
      search: searchCpus,
      meta: cpuMetaLine,
      exclude: c => list.includes(c.name),
      onSelect: cpu => {
        if (list.length >= MAX) {
          window.showToast({ icon: ICONS.compare, tone: 'warning', text: T('cpu_cmp.full') });
        } else {
          setList([...list, cpu.name]);
        }
        els.input.focus();
      }
    });

    function renderChips(cpus) {
      els.slots.textContent = T('compare2.slots', { n: cpus.length, max: MAX });
      const chips = cpus.map(c => `
        <li class="compare-chip brand-line-${c.brand}">
          <button type="button" class="compare-chip-main" data-open-cpu="${esc(c.name)}">
            ${window.brandBadge(c)}
            <span class="compare-chip-name">${esc(c.name)}</span>
            <span class="compare-chip-meta">${esc(cpuMetaLine(c))}</span>
          </button>
          <button type="button" class="icon-btn" data-cpu-remove="${esc(c.name)}" aria-label="${esc(T('fx.remove'))}: ${esc(c.name)}" title="${esc(T('fx.remove'))}">${ICONS.close}</button>
        </li>`);
      for (let i = cpus.length; i < MAX; i++) {
        chips.push(`<li class="compare-chip compare-chip-empty"><button type="button" data-cpu-focus>${ICONS.search}<span>${esc(T('cpu_cmp.add_slot'))}</span></button></li>`);
      }
      els.chips.innerHTML = chips.join('');
      els.input.disabled = cpus.length >= MAX;
      els.input.placeholder = cpus.length >= MAX ? T('compare2.full_placeholder', { max: MAX }) : T('cpu_cmp.add_placeholder');
    }

    function renderPresets() {
      const current = [...list].sort().join('|');
      els.presets.innerHTML = PRESETS.map((pair, i) => {
        const active = [...pair].sort().join('|') === current;
        return `<button type="button" class="preset-btn" data-cpu-preset="${i}" aria-pressed="${active}">${pair.map(n => esc(n.replace(/^Core (Ultra )?/, ''))).join(' <span>vs</span> ')}</button>`;
      }).join('');
    }

    // Tarjeta del veredicto: ganador y diferencia con el segundo (más o menos, según la métrica)
    function verdictCard(labelKey, icon, cpus, m, unitFmt) {
      const scored = cpus.map(c => ({ c, v: m.value(c) })).filter(x => x.v > 0)
        .sort((a, b) => (m.higher ? b.v - a.v : a.v - b.v));
      if (scored.length < 2) return '';
      const [first, second] = scored;
      const pct = Math.round(m.higher ? (first.v / second.v - 1) * 100 : (1 - first.v / second.v) * 100);
      const detail = pct <= 0
        ? T('compare2.d_tie', { name: esc(second.c.name) })
        : T(m.higher ? 'compare2.d_more' : 'cpu_cmp.d_less', { pct, name: esc(second.c.name) });
      return `
        <article class="verdict-card">
          <span class="verdict-icon">${ICONS[icon] || ''}</span>
          <span class="verdict-label">${esc(T(labelKey))}</span>
          <strong class="verdict-winner">${esc(first.c.name)}</strong>
          <span class="verdict-detail">${unitFmt ? `${unitFmt(first.v)} · ` : ''}${detail}</span>
        </article>`;
    }
    function renderVerdict(cpus) {
      els.verdict.innerHTML = [
        verdictCard('cpu_cmp.most_cores', 'chip', cpus, metricById('cores'), v => `${num(v, 0)}`),
        verdictCard('cpu_cmp.fastest', 'bolt', cpus, metricById('boost'), v => `${num(v, 2)} GHz`),
        verdictCard('cpu_cmp.most_cache', 'grid', cpus, metricById('l3'), v => `${num(v, 1)} MB`),
        verdictCard('cpu_cmp.frugal', 'sparkle', cpus, metricById('tdp'), v => `${num(v, 0)} W`),
        verdictCard('cpu_cmp.cheapest', 'star', cpus, metricById('price'), v => window.formatPrice(v))
      ].join('');
    }

    function renderMetricButtons(cpus) {
      const available = METRICS.filter(m => cpus.filter(c => m.value(c) > 0).length >= 2);
      if (!available.some(m => m.id === metric)) metric = available.length ? available[0].id : 'cores';
      els.metrics.innerHTML = METRICS.map(m => {
        const ok = available.includes(m);
        return `<button type="button" role="radio" class="segmented-btn" data-cpu-metric="${m.id}" aria-checked="${m.id === metric}" ${ok ? '' : 'disabled'}>${esc(T(m.key))}</button>`;
      }).join('');
    }

    // Especificaciones en filas y CPUs en columnas; se marca el mejor valor de cada fila con métrica
    function renderTable(cpus) {
      const bestIndex = (values, higher) => {
        const valid = values.map((v, i) => [v, i]).filter(([v]) => v > 0);
        if (valid.length < 2) return -1;
        const target = higher ? Math.max(...valid.map(x => x[0])) : Math.min(...valid.map(x => x[0]));
        const winners = valid.filter(([v]) => v === target);
        return winners.length === valid.length ? -1 : winners[0][1];
      };
      const metricRow = (id, label, cellFn) => {
        const m = metricById(id);
        return { label: esc(label), cells: cpus.map(cellFn), best: bestIndex(cpus.map(m.value), m.higher), lower: !m.higher };
      };
      const textRow = (label, cellFn) => ({ label: esc(label), cells: cpus.map(c => specValue(cellFn(c))), best: -1 });
      const rows = [
        textRow(T('cpu_cmp.row_segment'), segmentText),
        textRow(T('compare2.row_arch'), c => c.arch || '—'),
        textRow(T('ui.year'), c => window.formatLaunch(c) || '—'),
        metricRow('cores', T('cpu_cmp.m_cores'), c => `${c.cores}${c.p && c.e ? `<small class="cell-sub">${esc(T('cpu.hybrid', { p: c.p, e: c.e }))}</small>` : ''}`),
        metricRow('threads', T('cpu_cmp.m_threads'), c => `${c.threads}`),
        metricRow('base', T('cpu.base'), c => specValue(ghz(c.base))),
        metricRow('boost', T('cpu.boost'), c => specValue(ghz(c.boost))),
        textRow(T('cpu.l2'), c => mb(c.l2)),
        metricRow('l3', T('cpu.l3'), c => specValue(mb(c.l3))),
        metricRow('tdp', T('cpu.tdp'), c => specValue(watts(c.tdp))),
        textRow(T('cpu.max_power'), c => watts(c.maxPower)),
        textRow(T('cpu.socket'), c => c.socket),
        textRow(T('cpu.memory'), c => `${memText(c)}${c.memCh ? ` · ${T('cpu.channels', { n: c.memCh })}` : ''}`),
        ...(cpus.some(c => 'igpu' in c) ? [textRow(T('cpu.igpu'), c => ('igpu' in c ? igpuText(c) : '—'))] : []),
        ...(cpus.some(c => c.pcie) ? [textRow(T('cpu.pcie'), c => c.pcie || '—')] : []),
        metricRow('price', T('ui.msrp'), c => {
          const p = window.priceInfo(c);
          return p.missing ? `<span class="muted">${esc(p.value)}</span>` : `${esc(p.value)}<small class="cell-sub">${esc(p.date)}</small>`;
        })
      ];
      cmpTable.innerHTML = `
        <caption class="visually-hidden">${esc(T('cpu_cmp.title'))} ${esc(T('cpu_cmp.title_hl'))}</caption>
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">${esc(T('comp.cpu_short'))}</span></th>
            ${cpus.map(c => `<th scope="col" class="brand-top-${c.brand}">${window.brandBadge(c)}<button type="button" class="spec-gpu-name" data-open-cpu="${esc(c.name)}">${esc(c.name)}</button></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <th scope="row">${r.label}${r.lower ? `<small class="lower-better">${esc(T('compare2.lower_better'))}</small>` : ''}</th>
              ${r.cells.map((cell, i) => `<td class="${i === r.best ? 'is-best' : ''}">${cell}${i === r.best ? `<span class="best-mark" title="${esc(T('compare2.best'))}">${ICONS.star}<span class="visually-hidden">${esc(T('compare2.best'))}</span></span>` : ''}</td>`).join('')}
            </tr>`).join('')}
        </tbody>`;
    }

    // Gráfica de barras de la métrica elegida (mismo dibujo que el comparador de GPU)
    const BRAND_COLORS = { amd: '237,28,36', intel: '0,150,230' };
    function renderChart() {
      const cpus = selected();
      if (!els.canvas || cpus.length < 2 || els.results.hidden) return;
      const m = metricById(metric);
      const values = cpus.map(m.value);
      const { ctx, width, height } = fitCanvas(els.canvas, 300);
      const compact = width < 440;
      const padding = compact ? { top: 30, right: 12, bottom: 64, left: 58 } : { top: 30, right: 40, bottom: 70, left: 90 };
      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;
      const maxVal = Math.max(...values, 1) * 1.08;
      const gap = chartW / cpus.length;
      const barW = Math.max(compact ? 24 : 30, Math.min(120, gap * 0.45));
      const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
      const textColor = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.5)';
      const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i <= 4; i++) {
        const y = padding.top + (chartH / 4) * i;
        const val = maxVal * (1 - i / 4);
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(padding.left + chartW, y); ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.font = `${compact ? 10 : 11}px 'JetBrains Mono', monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(m.id === 'price' ? m.fmt(val) : num(val, val >= 10 ? 0 : 1), padding.left - (compact ? 6 : 10), y + 4);
      }
      ctx.save();
      ctx.translate(compact ? 10 : 16, padding.top + chartH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = textColor;
      ctx.font = "10px 'IBM Plex Sans', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(`${T(m.key)}${m.unit ? ` (${m.unit})` : ''}`, 0, 0);
      ctx.restore();
      values.forEach((val, i) => {
        const x = padding.left + gap * i + (gap - barW) / 2;
        const barH = (val / maxVal) * chartH;
        const y = padding.top + chartH - barH;
        const rgb = BRAND_COLORS[cpus[i].brand] || '120,120,120';
        const grad = ctx.createLinearGradient(0, y, 0, y + barH);
        grad.addColorStop(0, `rgba(${rgb},0.9)`);
        grad.addColorStop(1, `rgba(${rgb},0.25)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]);
        else ctx.rect(x, y, barW, barH);
        ctx.fill();
        ctx.fillStyle = isDark ? '#fff' : '#111';
        ctx.font = "bold 12px 'IBM Plex Sans', sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText(val ? `${m.fmt(val)}${m.unit ? ` ${m.unit}` : ''}` : '—', x + barW / 2, y - 8);
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.72)';
        ctx.font = `${compact ? 10 : 11}px 'IBM Plex Sans', sans-serif`;
        const words = cpus[i].name.split(' ');
        const mid = Math.ceil(words.length / 2);
        const labelY = padding.top + chartH + 22;
        ctx.fillText(words.slice(0, mid).join(' '), x + barW / 2, labelY);
        if (words.length > 1) ctx.fillText(words.slice(mid).join(' '), x + barW / 2, labelY + 14);
      });
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.moveTo(padding.left, padding.top);
      ctx.lineTo(padding.left, padding.top + chartH);
      ctx.lineTo(padding.left + chartW, padding.top + chartH);
      ctx.stroke();
    }

    let trackTimer;
    window.pageRenderers.push(() => {
      const cpus = selected();
      renderChips(cpus);
      renderPresets();
      const enough = cpus.length >= 2;
      els.empty.hidden = enough;
      els.results.hidden = !enough;
      if (enough) {
        renderVerdict(cpus);
        renderMetricButtons(cpus);
        renderTable(cpus);
        renderChart();
        clearTimeout(trackTimer);
        trackTimer = setTimeout(() => track('cpuCompare', cpus.map(c => c.name)), 600);
      }
      // La URL refleja la comparación para poder compartirla
      const url = new URL(window.location.href);
      url.searchParams.delete('add');
      if (cpus.length) url.searchParams.set('cpus', cpus.map(c => c.name).join(','));
      else url.searchParams.delete('cpus');
      history.replaceState(null, '', url.pathname + url.search.replace(/%2C/g, ',') + url.hash);
    });

    document.addEventListener('click', e => {
      const rm = e.target.closest('[data-cpu-remove]');
      if (rm) { setList(list.filter(n => n !== rm.dataset.cpuRemove)); els.input.focus(); return; }
      if (e.target.closest('[data-cpu-focus]')) { els.input.focus(); return; }
      const preset = e.target.closest('[data-cpu-preset]');
      if (preset) { setList(PRESETS[Number(preset.dataset.cpuPreset)]); return; }
      const metricBtn = e.target.closest('[data-cpu-metric]');
      if (metricBtn && !metricBtn.disabled) {
        metric = metricBtn.dataset.cpuMetric;
        els.metrics.querySelectorAll('[data-cpu-metric]').forEach(b => b.setAttribute('aria-checked', b === metricBtn));
        renderChart();
      }
    });
    // Flechas izquierda/derecha entre métricas (patrón de grupo de radio)
    els.metrics.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const buttons = [...els.metrics.querySelectorAll('[data-cpu-metric]:not([disabled])')];
      const idx = buttons.findIndex(b => b.dataset.cpuMetric === metric);
      const next = buttons[(idx + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
      next.click();
      next.focus();
    });
    els.share.addEventListener('click', async () => {
      const copied = await window.copyText(window.location.href);
      window.showToast({ icon: ICONS.share, tone: copied ? 'success' : 'warning', text: copied ? T('fx.share_copied') : window.location.href });
    });
    els.clear.addEventListener('click', () => { setList([]); els.input.focus(); });
    // Redibuja la gráfica al cambiar el ancho de la ventana o el tema
    let resizeTimer;
    let lastWidth = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderChart, 150);
    });
    new MutationObserver(renderChart).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // =====================================================================
  // HISTORIA: cronología y Salón de la Fama
  // =====================================================================
  const timeline = document.getElementById('cpu-timeline');
  const hof = document.getElementById('cpu-hof-grid');
  if (timeline || hof) {
    window.pageRenderers.push(() => {
      if (timeline) {
        timeline.innerHTML = CPU_TIMELINE.map(item => `
          <div class="timeline-item reveal">
            <div class="timeline-dot"></div>
            <div class="timeline-year">${esc(item.year)}</div>
            <h2>${esc(item.title)}</h2>
            <p>${esc(window.localText(item.desc))}</p>
          </div>`).join('');
        timeline.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
      }
      if (hof) {
        // Sin fotos: un chip dibujado con CSS con el nombre corto del procesador
        hof.innerHTML = CPU_HALL_OF_FAME.map(item => `
          <article class="hof-card">
            <div class="hof-img-wrapper hof-chip-wrap">
              <div class="cpu-chip" aria-hidden="true"><span class="cpu-chip-die">${esc(item.name.replace(/^(Intel|AMD) /, ''))}</span></div>
              <div class="hof-year">${esc(item.year)}</div>
            </div>
            <div class="hof-content">
              <h3>${esc(item.name)}</h3>
              <p class="hof-desc">${esc(window.localText(item.desc))}</p>
              <div class="hof-impact"><strong>${esc(T('hof.impact'))}</strong> ${esc(window.localText(item.impact))}</div>
            </div>
          </article>`).join('');
      }
    });
  }

  // =====================================================================
  // HERRAMIENTAS: mejora, plataforma y memoria, consumo y refrigeración
  // =====================================================================
  const toolsRoot = document.getElementById('cpu-tools');
  if (toolsRoot) initTools();

  function initTools() {
    const TOOLS = ['upgrade', 'platform', 'power'];
    let activeTool = TOOLS.includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'upgrade';
    const picked = { upgrade: null, platform: null, power: null };

    function setTool(id, focus = false) {
      activeTool = id;
      TOOLS.forEach(t => {
        const tab = document.getElementById(`tab-cpu-${t}`);
        tab.setAttribute('aria-selected', t === id);
        tab.tabIndex = t === id ? 0 : -1;
        document.getElementById(`panel-cpu-${t}`).hidden = t !== id;
      });
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
      if (focus) document.getElementById(`tab-cpu-${id}`).focus();
    }
    document.querySelectorAll('[data-cpu-tool-tab]').forEach(tab => {
      tab.addEventListener('click', () => setTool(tab.dataset.cpuToolTab));
      tab.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        const idx = TOOLS.indexOf(activeTool);
        setTool(TOOLS[(idx + (e.key === 'ArrowRight' ? 1 : TOOLS.length - 1)) % TOOLS.length], true);
      });
    });
    setTool(activeTool);

    const emptyState = (icon, text) => window.stateHtml({ icon, hint: text });
    const picker = (id, pool, onSelect) => window.createGpuPicker({
      input: document.getElementById(id),
      list: document.getElementById(`${id}-list`),
      keepValue: true,
      pool,
      search: searchCpus,
      meta: cpuMetaLine,
      onSelect
    });
    const listItem = c => `
      <li class="tool-item">
        ${window.brandBadge(c)}
        <button type="button" class="tool-item-name" data-open-cpu="${esc(c.name)}">${esc(c.name)}</button>
        <span class="tool-item-vram">${c.cores}C / ${c.threads}T</span>
        <span class="tool-price">${esc(window.priceInfo(c).value)}</span>
      </li>`;
    const summary = (c, line) => `
      <div class="tool-summary">
        ${window.brandBadge(c)}
        <div>
          <strong>${esc(c.name)}</strong>
          <span>${esc(line)}</span>
        </div>
      </div>`;

    // ----- 1. Mejorar mi CPU -----
    const up = {
      board: document.getElementById('cpu-up-board'),
      prio: document.getElementById('cpu-up-prio'),
      budget: document.getElementById('cpu-up-budget'),
      budgetOut: document.getElementById('cpu-up-budget-out'),
      result: document.getElementById('cpu-up-result')
    };
    picker('cpu-up-cpu', () => DESKTOP_CPUS.map(c => findCpu(c.name)), cpu => { picked.upgrade = cpu; renderUpgrade(true); });
    bindSegmented(up.board, () => renderUpgrade(true));
    bindSegmented(up.prio, () => renderUpgrade(true));
    up.budget.addEventListener('input', () => renderUpgrade(true));

    function renderUpgrade(userAction) {
      const budget = Number(up.budget.value);
      up.budgetOut.textContent = window.formatPrice(budget);
      const cpu = picked.upgrade;
      if (!cpu) { up.result.innerHTML = emptyState(ICONS.search, T('cpu_tools.up_empty')); return; }
      const sameBoard = checkedValue(up.board) === 'same';
      const prio = checkedValue(up.prio);
      const better = c => (prio === 'clock' ? (c.boost || 0) > (cpu.boost || 0) : c.cores > cpu.cores);
      const options = ALL
        .filter(c => c.segment === 'desktop' && c.name !== cpu.name && cpuPrice(c) > 0 && cpuPrice(c) <= budget)
        .filter(c => (!sameBoard || c.socket === cpu.socket) && better(c))
        .sort((a, b) => (prio === 'clock' ? (b.boost - a.boost) : (b.cores - a.cores || b.threads - a.threads)) || cpuPrice(a) - cpuPrice(b))
        .slice(0, 6);
      const head = summary(cpu, `${cpu.cores}C / ${cpu.threads}T · ${ghz(cpu.boost)} · ${cpu.socket}`);
      if (!options.length) {
        up.result.innerHTML = head + emptyState(ICONS.bolt, T('cpu_tools.up_none'));
      } else {
        up.result.innerHTML = head + `
          <ol class="tool-list">
            ${options.map((c, i) => {
              const gains = [
                c.cores > cpu.cores ? T('cpu_tools.up_gain_cores', { n: c.cores - cpu.cores }) : '',
                (c.boost || 0) > (cpu.boost || 0) ? T('cpu_tools.up_gain_clock', { ghz: num(c.boost - cpu.boost, 2) }) : ''
              ].filter(Boolean).join(' · ');
              return `
              <li class="tool-item">
                <span class="tool-rank">${i + 1}</span>
                <div class="tool-item-main">
                  <div class="tool-item-head">
                    ${window.brandBadge(c)}
                    <button type="button" class="tool-item-name" data-open-cpu="${esc(c.name)}">${esc(c.name)}</button>
                  </div>
                  <div class="tool-item-meta">
                    <strong class="tool-gain">${esc(gains)}</strong>
                    <span>${c.cores}C / ${c.threads}T · ${esc(ghz(c.boost))} · ${esc(c.socket)}</span>
                  </div>
                </div>
                <div class="tool-item-side">
                  <span class="tool-price">${esc(window.formatPrice(cpuPrice(c)))}</span>
                  <a class="btn-text" href="${window.pageHref('cpu-compare')}?cpus=${encodeURIComponent(cpu.name)},${encodeURIComponent(c.name)}">${ICONS.compare}<span>${esc(T('tools.compare_both'))}</span></a>
                </div>
              </li>`;
            }).join('')}
          </ol>`;
      }
      up.result.innerHTML += `<p class="tool-note">${esc(T('cpu_tools.up_note'))}</p>`;
      if (userAction) track('tool', 'cpu-upgrade');
    }

    // ----- 2. Plataforma y memoria -----
    const plResult = document.getElementById('cpu-pl-result');
    picker('cpu-pl-cpu', () => ALL, cpu => { picked.platform = cpu; renderPlatform(true); });
    function renderPlatform(userAction) {
      const cpu = picked.platform;
      if (!cpu) { plResult.innerHTML = emptyState(ICONS.search, T('cpu_tools.pl_empty')); return; }
      const platform = CPU_PLATFORMS[cpu.socket] || { memory: [] };
      const others = ALL.filter(c => c.socket === cpu.socket && c.name !== cpu.name)
        .sort((a, b) => (b.year || 0) - (a.year || 0) || b.cores - a.cores);
      plResult.innerHTML = summary(cpu, `${T('cpu.socket')}: ${cpu.socket}`) + `
        <dl class="cpu-facts">
          <div><dt>${esc(T('cpu_tools.pl_memory'))}</dt><dd>${esc(platform.memory.length > 1 ? T('cpu_tools.pl_ddr_both') : platform.memory.join(''))}</dd></div>
          <div><dt>${esc(T('cpu_tools.pl_speed'))}</dt><dd>${esc(memText(cpu))}</dd></div>
          <div><dt>${esc(T('cpu_tools.pl_channels'))}</dt><dd>${cpu.memCh ? esc(String(cpu.memCh)) : pending()}</dd></div>
        </dl>
        ${others.length ? `
          <h3 class="tool-subtitle">${esc(T('cpu_tools.pl_others'))}</h3>
          <ul class="tool-list tool-list-compact">${others.slice(0, 8).map(listItem).join('')}</ul>` : ''}`;
      if (userAction) track('tool', 'cpu-platform');
    }

    // ----- 3. Consumo y refrigeración -----
    const pwResult = document.getElementById('cpu-pw-result');
    picker('cpu-pw-cpu', () => ALL, cpu => { picked.power = cpu; renderPower(true); });
    // Orientativo: según la potencia turbo máxima (Intel) o el TDP (AMD) de la ficha
    function coolerKey(cpu) {
      const w = cpu.maxPower || cpu.tdp || 0;
      if (cpu.segment !== 'desktop') return 'cpu_tools.cool_pro';
      if (w <= 95) return 'cpu_tools.cool_low';
      if (w <= 150) return 'cpu_tools.cool_mid';
      return 'cpu_tools.cool_high';
    }
    function renderPower(userAction) {
      const cpu = picked.power;
      if (!cpu) { pwResult.innerHTML = emptyState(ICONS.search, T('cpu_tools.pw_empty')); return; }
      const w = cpu.maxPower || cpu.tdp || 0;
      const scale = cpu.segment === 'desktop' ? 300 : 600;
      pwResult.innerHTML = summary(cpu, `${cpu.cores}C / ${cpu.threads}T · ${cpu.socket}`) + `
        <dl class="cpu-facts">
          <div><dt>${esc(T('cpu.tdp'))}</dt><dd>${specValue(watts(cpu.tdp))}</dd></div>
          ${cpu.maxPower ? `<div><dt>${esc(T('cpu.max_power'))}</dt><dd>${esc(watts(cpu.maxPower))}</dd></div>` : ''}
        </dl>
        <div class="vram-gauge" aria-hidden="true"><span style="width:${Math.min(100, (w / scale) * 100)}%"></span></div>
        <div class="vram-gauge-scale" aria-hidden="true"><span>0</span><span>${scale} W</span></div>
        <h3 class="tool-subtitle">${esc(T('cpu_tools.pw_cooler'))}</h3>
        <p class="cpu-cooler">${esc(T(coolerKey(cpu)))}</p>
        <p class="tool-note">${esc(T('cpu_tools.pw_note'))}</p>`;
      if (userAction) track('tool', 'cpu-power');
    }

    // Los textos se vuelven a pintar al cambiar de idioma (renderAll)
    window.pageRenderers.push(() => { renderUpgrade(false); renderPlatform(false); renderPower(false); });
  }
})();
