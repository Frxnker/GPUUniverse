// ===== TARJETAS GRÁFICAS (pages/gpu.html, gaming.html, workstation.html y server.html) =====
// Resumen (cifras, tipos de memoria y recomendador) y los tres catálogos de GPU, con el mismo patrón
// que js/cpu.js, js/mb.js y js/ram.js. Los datos salen de js/data.js y los grupos (escritorio,
// portátil, workstation y servidor), de window.getGpuPools (features.js). La ficha es la común de
// app.js (openGpuModal), con el índice y las alternativas que añade features.js; los filtros, la
// paginación y el modal son los de app.js.
// Cada página de GPU lo dice en <body data-gpu-page="…">: hub, gaming, workstation, server, compare,
// history, learn o tools. Este script solo actúa en las cuatro primeras: el comparador, la historia,
// el visor 3D y las herramientas tienen el suyo (compare.js, app.js, learn-3d.js y tools.js).
// Como cpu.js, se ejecuta al final del <body>, antes de DOMContentLoaded: el estado de la URL ya está
// aplicado cuando app.js hace el primer renderAll().
(function () {
  if (typeof DESKTOP_GPUS === 'undefined') return;

  const T = (key, vars) => window.tr(key, undefined, vars);
  const esc = s => window.escapeHtml(s);
  const ICONS = window.GPUIcons || {};
  const PAGE = document.body.dataset.gpuPage || '';
  const lang = () => window.currentLang || 'es';
  const num = (v, digits = 0) => Number(v).toLocaleString(lang(), { maximumFractionDigits: digits });
  const track = (type, payload) => { if (window.GPUProgress) window.GPUProgress.track(type, payload); };
  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  const pending = () => `<span class="spec-pending" title="${esc(window.PENDING_TITLE())}">—</span>`;

  // Memoria dedicada en GB ("24 GB GDDR6X" → 24). La memoria unificada de Apple (UMA) no es VRAM
  const dedicatedVram = g => (/UMA/.test(g.vram || '') ? 0 : window.parseVram(g.vram));
  // Ancho de banda en GB/s ("1792 GB/s" → 1792)
  const bandwidth = g => parseFloat(String(g.bandwidth || '').replace(',', '.')) || 0;

  // =====================================================================
  // TARJETA DEL CATÁLOGO (gaming, workstation y servidor)
  // =====================================================================
  // Misma tarjeta que la de CPU (marca y etiqueta, nombre, arquitectura, cuatro datos y precio; las
  // explicaciones de cada dato están en la ficha), con lo que solo tiene la GPU: favorito y comparar, la barra del índice (gaming) o del rendimiento relativo
  // (workstation) y, en los aceleradores, la cifra de IA y la interconexión.
  const TIER_FILL = { entry: 'fill-green', mid: 'fill-blue', high: 'fill-purple', ultra: 'fill-gold' };

  function buildGpuCard(gpu) {
    const price = window.priceInfo(gpu);
    const spec = (label, html) => `<div class="spec-item"><label>${esc(label)}</label><span>${html}</span></div>`;
    const hasPerf = typeof gpu.perf === 'number';
    const perf = Math.min(Number(gpu.perf) || 0, 100);
    const perfLabel = gpu.perfLabel || T('ui.relative_perf');
    const perfLabelHtml = gpu.perfHint
      ? `<span class="has-tooltip">${esc(perfLabel)}<span class="info-icon">i</span><span class="tooltip-box">${gpu.perfHint}</span></span>`
      : esc(perfLabel);
    const perfSuffix = gpu.perfSuffix !== undefined ? gpu.perfSuffix : '%';
    const tags = [
      gpu.tier ? `<span class="cpu-socket-tag">${esc(T('ui.tier_' + gpu.tier))}</span>` : '',
      gpu.preliminary ? `<span class="cpu-socket-tag">${esc(T('ui.preliminary'))}</span>` : ''
    ].join('');
    const platform = gpu.workloads
      ? [gpu.interconnect, window.workloadText(gpu)].filter(Boolean).join(' · ')
      : '';
    return `
      <article class="gpu-card reveal" data-open-gpu="${esc(gpu.name)}">
        <div class="gpu-card-header">
          <div class="gpu-card-badges">
            ${window.brandBadge(gpu)}
            ${tags}
          </div>
          ${typeof window.cardActionsHtml === 'function' ? window.cardActionsHtml(gpu.name) : ''}
        </div>
        <h3 class="gpu-name">${esc(gpu.name)}</h3>
        <div class="gpu-arch">${esc(gpu.arch)}${gpu.year ? ` · ${gpu.year}` : ''}</div>
        <div class="gpu-specs">
          ${spec(T('table.vram'), window.gpuSpecHtml(gpu, 'vram'))}
          ${gpu.ai ? spec(T('ui.ai_bf16'), window.formatAi(gpu.ai)) : spec('TFLOPS FP32', window.gpuSpecHtml(gpu, 'tflops'))}
          ${spec(T('ui.bw'), window.gpuSpecHtml(gpu, 'bandwidth'))}
          ${spec(T('ui.tdp'), window.gpuSpecHtml(gpu, 'tdp'))}
        </div>
        ${platform ? `<p class="cpu-card-platform">${esc(platform)}</p>` : ''}
        ${hasPerf ? `
        <div class="gpu-perf-bar">
          <div class="gpu-perf-fill ${gpu.fillColor || TIER_FILL[gpu.tier] || 'fill-purple'}" data-width="${perf}"></div>
        </div>
        <div class="perf-label">
          <span>${perfLabelHtml}</span><span class="perf-value"${perf ? '' : ` title="${esc(T('catalog.perf_pending'))}"`}>${perf ? window.formatPerf(perf) + perfSuffix : '—'}</span>
        </div>` : ''}
        <div class="gpu-card-footer">
          <div class="gpu-price${price.missing ? ' is-missing' : ''}">${esc(price.value)}${price.date ? ` <small>${esc(T('ui.msrp_date', { date: price.date }))}</small>` : ''}</div>
          <button type="button" class="gpu-card-more" aria-label="${esc(T('catalog.view_details'))}: ${esc(gpu.name)}">${esc(T('catalog.view_details'))} <span aria-hidden="true">→</span></button>
        </div>
      </article>`;
  }

  // =====================================================================
  // FILTROS Y ORDEN
  // =====================================================================
  const inRange = (value, range) => {
    const [min, max] = range.split('-').map(Number);
    return value >= min && value <= max;
  };

  function applyGpuFilters(list) {
    const f = window.activeFilters;
    const term = (f.search || '').toLowerCase().trim();
    return list.filter(gpu => {
      // Búsqueda que ignora espacios: "4070ti" encuentra "RTX 4070 Ti"
      if (term) {
        const haystack = `${gpu.name} ${gpu.arch || ''} ${gpu.brand}`.toLowerCase();
        if (!haystack.includes(term) && !haystack.replace(/\s+/g, '').includes(term.replace(/\s+/g, ''))) return false;
      }
      if (f.brand !== 'all' && gpu.brand !== f.brand) return false;
      if (f.vram !== 'all' && !inRange(window.parseVram(gpu.vram), f.vram)) return false;
      // Sin año verificado, no entra en los filtros de año (como en los catálogos de CPU)
      if (f.era !== 'all' && !(gpu.year && inRange(parseInt(gpu.year, 10), f.era))) return false;
      if (f.use !== 'all' && !matchesUse(gpu, f.use)) return false;
      return true;
    });
  }

  function matchesUse(gpu, use) {
    const vram = window.parseVram(gpu.vram);
    // Aceleradores de servidor: sus cargas de trabajo declaradas
    if (gpu.workloads) {
      const tag = { ia: 'training', inference: 'inference', hpc: 'hpc' }[use];
      return !tag || gpu.workloads.includes(tag);
    }
    if (use === 'rt') {
      const name = gpu.name.toUpperCase();
      const arch = (gpu.arch || '').toLowerCase();
      if (gpu.brand === 'nvidia') return name.includes('RTX');
      if (gpu.brand === 'amd') return /rdna [234]/.test(arch) || /RX [6-9]/.test(name);
      if (gpu.brand === 'intel') return name.includes('ARC') || name.includes('B580');
      // Apple tiene ray tracing por hardware desde la familia M3
      if (gpu.brand === 'apple') return /\bM([3-9]|\d{2})\b/.test(name);
      return false;
    }
    if (use === 'video') return vram >= 12;
    if (use === 'ia') return vram >= 8 && (gpu.brand === 'nvidia' || vram >= 16);
    return true;
  }

  const SORT_KEYS = {
    perf: g => parseFloat(g.perf) || 0,
    price: g => window.gpuPrice(g),
    vram: g => window.parseVram(g.vram),
    year: g => (g.launch ? Number(g.launch.replace('-', '')) : (parseInt(g.year, 10) || 0) * 100),
    ai: g => Number(g.ai) || 0,
    bw: g => bandwidth(g),
    // Rendimiento por dólar: solo tiene sentido si la GPU tiene índice y precio
    value: g => {
      const price = window.gpuPrice(g);
      return price > 0 ? (parseFloat(g.perf) || 0) / price : 0;
    }
  };

  // Los modelos sin el dato (sin precio, sin año…) van siempre al final
  function sortGpus(list, by, dir) {
    const key = SORT_KEYS[by] || SORT_KEYS.perf;
    const sign = dir === 'asc' ? -1 : 1;
    return [...list].sort((a, b) => {
      const va = key(a), vb = key(b);
      if ((va > 0) !== (vb > 0)) return va > 0 ? -1 : 1;
      return sign * (vb - va);
    });
  }

  // Utilidades para las pruebas
  window.GPUCatalog = { applyFilters: applyGpuFilters, sort: sortGpus, buildCard: buildGpuCard };

  // =====================================================================
  // CATÁLOGOS (gaming con pestañas de escritorio y portátil, workstation y servidor)
  // =====================================================================
  // Cada catálogo: pestañas con su lista y su cuadrícula, filtros por defecto y textos de la tarjeta
  const CATALOGS = {
    gaming: {
      defaults: { brand: 'all', vram: 'all', era: 'all', use: 'all', sort: 'perf', sortDir: 'desc', search: '' },
      tabs: {
        desktop: { grid: 'gaming-grid', limitKey: 'gaming', list: () => window.getGpuPools().desktop, hintKey: 'catalog.perf_index_def' },
        laptop: { grid: 'mobile-grid', limitKey: 'mobile', list: () => window.getGpuPools().laptop, hintKey: 'catalog.perf_index_laptop_def' }
      },
      // Índice gaming (de 0 a 100) con su explicación, distinta en escritorio y en portátil
      card: (gpu, tab) => ({ ...gpu, perfLabel: T('catalog.perf_index'), perfHint: T(CATALOGS.gaming.tabs[tab].hintKey), perfSuffix: '' })
    },
    workstation: {
      defaults: { brand: 'all', vram: 'all', era: 'all', use: 'all', sort: 'perf', sortDir: 'desc', search: '' },
      tabs: { main: { grid: 'workstation-grid', limitKey: 'workstation', list: () => workstationPool() } },
      card: gpu => gpu
    },
    server: {
      defaults: { brand: 'all', vram: 'all', era: 'all', use: 'all', sort: 'ai', sortDir: 'desc', search: '' },
      tabs: { main: { grid: 'server-grid', limitKey: 'server', list: () => window.getGpuPools().server } },
      card: gpu => gpu
    }
  };

  // Workstation: rendimiento relativo a la que más TFLOPS FP32 tiene (= 100)
  let workstationCache = null;
  function workstationPool() {
    if (workstationCache) return workstationCache;
    const list = window.getGpuPools().workstation;
    const max = Math.max(...list.map(g => parseFloat(g.tflops) || 0), 1);
    workstationCache = list.map(g => ({ ...g, perf: Math.round(((parseFloat(g.tflops) || 0) / max) * 100), fillColor: 'fill-blue' }));
    return workstationCache;
  }

  const FILTER_KEYS = ['brand', 'vram', 'era', 'use', 'sort'];
  if (CATALOGS[PAGE] && document.getElementById(Object.values(CATALOGS[PAGE].tabs)[0].grid)) initCatalog(PAGE);

  function initCatalog(segment) {
    const config = CATALOGS[segment];
    const DEFAULTS = config.defaults;
    const tabNames = Object.keys(config.tabs);
    let activeTab = tabNames[0];
    Object.assign(window.activeFilters, DEFAULTS);

    const searchInput = document.getElementById('gpu-search');
    const searchField = document.getElementById('search-field');
    const filtersPanel = document.getElementById('catalog-filters');
    const filtersToggle = document.getElementById('filters-toggle');
    const filtersBadge = document.getElementById('filters-badge');
    const resetBtn = document.getElementById('btn-reset');
    const resultsCount = document.getElementById('results-count');
    const tabButtons = document.querySelectorAll('.catalog-tab[data-tab]');

    const countActive = () => ['brand', 'vram', 'era', 'use'].filter(k => window.activeFilters[k] !== 'all').length + (window.activeFilters.search ? 1 : 0);
    const isDefault = () => countActive() === 0 && window.activeFilters.sort === DEFAULTS.sort && window.activeFilters.sortDir === DEFAULTS.sortDir;

    window.resetFilters = function () {
      Object.assign(window.activeFilters, DEFAULTS);
      searchInput.value = '';
      searchField.classList.remove('has-value');
      resetGridLimits();
      window.syncFilterButtons();
      window.renderAll();
    };

    // URL compartible (?q=4070&brand=nvidia&tab=laptop…)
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
      // Gaming: pestaña de portátiles (también con el antiguo ancla #mobile)
      if (config.tabs.laptop) {
        const wantsLaptop = params.get('tab') === 'laptop' || /^#(mobile|laptop)$/.test(window.location.hash);
        setTab(wantsLaptop ? 'laptop' : 'desktop', false);
      }
    }

    function writeStateToUrl() {
      const f = window.activeFilters;
      const params = new URLSearchParams();
      if (activeTab !== tabNames[0]) params.set('tab', activeTab);
      if (f.search) params.set('q', f.search);
      FILTER_KEYS.forEach(key => { if (f[key] !== DEFAULTS[key]) params.set(key, f[key]); });
      if (f.sortDir !== DEFAULTS.sortDir) params.set('dir', f.sortDir);
      const query = params.toString();
      const hash = /^#(mobile|laptop)$/.test(window.location.hash) ? '' : window.location.hash;
      history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : '') + hash);
    }

    // Pestañas (solo gaming): escritorio y portátiles
    function setTab(tab, shouldRender = true) {
      activeTab = tab;
      tabButtons.forEach(btn => {
        const selected = btn.dataset.tab === tab;
        btn.setAttribute('aria-selected', selected);
        btn.tabIndex = selected ? 0 : -1;
      });
      tabNames.forEach(key => {
        const panel = document.getElementById(`panel-${key}`);
        if (panel) panel.hidden = key !== tab;
      });
      // Apple solo tiene GPU de portátil en el catálogo de gaming
      document.querySelectorAll('[data-only-tab]').forEach(btn => {
        btn.hidden = btn.dataset.onlyTab !== tab;
        if (btn.hidden && window.activeFilters[btn.dataset.type] === btn.dataset.value) window.activeFilters[btn.dataset.type] = 'all';
      });
      window.syncFilterButtons();
      if (shouldRender) {
        resetGridLimits();
        window.renderAll();
      }
    }
    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
      // Flechas entre pestañas (patrón ARIA de pestañas)
      btn.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const next = tabNames[(tabNames.indexOf(activeTab) + 1) % tabNames.length];
        setTab(next);
        document.getElementById(`tab-${next}`).focus();
      });
    });

    // Pintado (lo llama window.renderAll de app.js)
    window.pageRenderers.push(() => {
      const f = window.activeFilters;
      const results = {};
      tabNames.forEach(tab => { results[tab] = sortGpus(applyGpuFilters(config.tabs[tab].list()), f.sort, f.sortDir); });
      tabNames.forEach(tab => setText(`count-${tab}`, results[tab].length));

      const { grid, limitKey } = config.tabs[activeTab];
      const list = results[activeTab].map(gpu => config.card(gpu, activeTab));
      renderWithPagination(document.getElementById(grid), list, limitKey, buildGpuCard);
      const shown = Math.min(list.length, window.gridLimits[limitKey]);
      resultsCount.innerHTML = list.length ? T('catalog.showing', { shown, total: list.length }) : '';

      const active = countActive();
      filtersBadge.hidden = active === 0;
      filtersBadge.textContent = active;
      resetBtn.hidden = isDefault();
      writeStateToUrl();
    });

    // Cabecera: cifras calculadas a partir de los datos
    const all = tabNames.flatMap(tab => config.tabs[tab].list());
    const years = all.map(g => parseInt(g.year, 10)).filter(Boolean);
    setText('gpu-stat-years', `${Math.min(...years)}–${Math.max(...years)}`);
    if (segment === 'gaming') {
      const desktop = config.tabs.desktop.list();
      const strongest = desktop.reduce((best, gpu) => (gpu.perf > best.perf ? gpu : best), desktop[0]);
      setText('gpu-stat-desktop', desktop.length);
      setText('gpu-stat-laptop', config.tabs.laptop.list().length);
      setText('gpu-stat-top', strongest ? strongest.name : '—');
    } else {
      // La de más memoria dedicada: el nombre es largo, con is-long la cifra usa una letra más pequeña
      const top = all.reduce((best, g) => (dedicatedVram(g) > dedicatedVram(best) ? g : best), all[0]);
      const topText = `${top.name} · ${num(dedicatedVram(top))} GB`;
      setText('gpu-stat-count', all.length);
      setText('gpu-stat-brands', new Set(all.map(g => g.brand)).size);
      setText('gpu-stat-top', topText);
      document.getElementById('gpu-stat-top')?.classList.toggle('is-long', topText.length > 14);
    }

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

    // Volver arriba (el catálogo de gaming es largo)
    const backToTop = document.getElementById('back-to-top');
    if (backToTop) {
      backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        document.querySelector('.nav-logo')?.focus({ preventScroll: true });
      });
      let ticking = false;
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          backToTop.classList.toggle('visible', window.scrollY > 900);
          ticking = false;
        });
      }, { passive: true });
    }

    readStateFromUrl();
    updateSearchField();
  }

  // =====================================================================
  // RESUMEN (gpu.html): cifras de la cabecera y tipos de memoria
  // =====================================================================
  // Tipo de memoria de una GPU ("24 GB GDDR6X" → "GDDR6X"); la unificada de Apple (UMA) no cuenta
  const MEMORY_ORDER = ['GDDR5', 'GDDR5X', 'GDDR6', 'GDDR6X', 'GDDR7', 'HBM', 'HBM2', 'HBM2e', 'HBM3', 'HBM3e', 'HBM4'];
  const memoryType = g => {
    const type = String(g.vram || '').replace(/^[\d.,]+\s*GB\s*/i, '').trim();
    return MEMORY_ORDER.includes(type) ? type : null;
  };

  // Por cada tipo: cuántos modelos del catálogo lo llevan, la primera del catálogo, la de más ancho
  // de banda y la de más capacidad. Todo calculado con los datos de js/data.js
  function memoryTypes() {
    const groups = new Map(MEMORY_ORDER.map(type => [type, []]));
    getAllGpus().forEach(g => { const type = memoryType(g); if (type) groups.get(type).push(g); });
    const launchKey = g => (g.launch ? Number(g.launch.replace('-', '')) : (parseInt(g.year, 10) || 9999) * 100 + 99);
    const best = (list, key) => list.filter(g => key(g) > 0).reduce((top, g) => (!top || key(g) > key(top) ? g : top), null);
    return [...groups].filter(([, list]) => list.length).map(([type, list]) => ({
      type,
      count: list.length,
      first: [...list].filter(g => g.year).sort((a, b) => launchKey(a) - launchKey(b))[0] || null,
      fastest: best(list, bandwidth),
      largest: best(list, dedicatedVram)
    }));
  }
  window.GPUMemory = { types: memoryTypes, typeOf: memoryType };

  if (PAGE === 'hub') {
    const all = getAllGpus();
    const families = new Set(all.map(g => String(g.arch || '').split('/')[0].trim()).filter(Boolean));
    const maxVram = Math.max(...all.map(dedicatedVram));
    const setStat = (name, text) => document.querySelectorAll(`[data-gpu-stat="${name}"]`).forEach(el => { el.textContent = text; });
    window.pageRenderers.push(() => {
      setStat('models', num(all.length));
      setStat('vram', `${num(maxVram)} GB`);
      setStat('archs', num(families.size));
      // Mes y año de la revisión («sept 2026»): la fecha entera no cabe en la cifra
      setStat('reviewed', window.formatLaunch({ launch: DATA_META.reviewed.slice(0, 7) }));
    });

    const table = document.getElementById('gpu-memory');
    if (table) {
      window.pageRenderers.push(() => {
        const gpuCell = (g, value) => (g
          ? `${esc(value)}<small class="cell-sub"><button type="button" class="spec-gpu-name" data-open-gpu="${esc(g.name)}">${esc(g.name)}</button></small>`
          : pending());
        const rows = memoryTypes();
        table.innerHTML = `
          <caption class="visually-hidden">${esc(T('gpu.mem_title'))} ${esc(T('gpu.mem_title_hl'))}</caption>
          <thead>
            <tr>
              <th scope="col">${esc(T('gpu.mem_col_type'))}</th>
              <th scope="col">${esc(T('gpu.mem_col_models'))}</th>
              <th scope="col">${esc(T('gpu.mem_col_first'))}</th>
              <th scope="col">${esc(T('gpu.mem_col_bw'))}</th>
              <th scope="col">${esc(T('gpu.mem_col_vram'))}</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <th scope="row">${esc(r.type)}</th>
                <td>${num(r.count)}</td>
                <td>${gpuCell(r.first, r.first ? window.formatLaunch(r.first) : '')}</td>
                <td>${gpuCell(r.fastest, r.fastest ? `${num(bandwidth(r.fastest))} GB/s` : '')}</td>
                <td>${gpuCell(r.largest, r.largest ? `${num(dedicatedVram(r.largest), 1)} GB` : '')}</td>
              </tr>`).join('')}
          </tbody>`;
      });
    }
  }

  // =====================================================================
  // RECOMENDADOR «¿QUÉ GPU ELEGIR?» (gpu.html)
  // =====================================================================
  // use: gaming | work | mobile · budget: low (≤ 400 $) | mid (400–900 $) | high (> 900 $)
  // perf: 1080 | 1440 | 4k. Hasta 3 GPU con precio de lanzamiento verificado (las de portátil no se
  // venden por separado: para ellas el presupuesto se traduce en gamas).
  function recommend({ use, budget, perf }) {
    let pool = [];
    if (use === 'gaming') pool = DESKTOP_GPUS.filter(g => g.year >= 2022);
    else if (use === 'work') pool = WORKSTATION_GPUS;
    else if (use === 'mobile') pool = MOBILE_GPUS.filter(g => g.year >= 2023);

    const maxBudget = { low: 400, mid: 900, high: 99999 }[budget];
    const minBudget = budget === 'mid' ? 400 : (budget === 'high' ? 900 : 0);
    const laptopTiers = { low: ['entry', 'mid'], mid: ['mid', 'high'], high: ['high', 'ultra'] }[budget] || [];

    // Sin precio oficial (0) no se puede decir que quepa en un presupuesto: no se recomienda
    const filtered = pool.filter(g => {
      if (use === 'mobile') return laptopTiers.includes(g.tier);
      const p = window.gpuPrice(g);
      return p > 0 && p >= minBudget && p <= maxBudget;
    });

    // Resolución: se ordena por índice o TFLOPS (las que no tienen ninguno de los dos, al final)
    const power = g => g.perf || parseFloat(g.tflops) || 0;
    filtered.sort((a, b) => power(b) - power(a));
    if (perf === '1080') return filtered.slice(-3).reverse(); // las más asequibles del rango
    if (perf === '1440') return filtered.slice(Math.floor(filtered.length / 3), Math.floor(filtered.length / 3) + 3);
    return filtered.slice(0, 3); // 4K: las más potentes
  }
  window.GPUQuiz = { recommend };

  const quizBox = document.getElementById('gpu-quiz-box');
  if (quizBox) {
    const STEP_AFTER = { use: 'gpu-step-2', budget: 'gpu-step-3', perf: 'gpu-quiz-results' };
    let answers = { use: '', budget: '', perf: '' };
    // Muestra un paso y lleva el foco a su título (teclado y lectores de pantalla siguen el cuestionario)
    const showStep = id => {
      quizBox.querySelectorAll('.quiz-step').forEach(step => step.classList.toggle('active', step.id === id));
      const heading = document.getElementById(id).querySelector('h3');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    };
    // Motivo: el sitio que ocupa en su presupuesto (según la resolución elegida) y la cifra por la que se
    // ordena: el índice gaming (en portátiles, el suyo) o, en workstation, los TFLOPS
    const whyText = gpu => {
      const laptop = answers.use === 'mobile' && window.getGpuPools().laptop.find(g => g.name === gpu.name);
      const perf = laptop ? laptop.perf : gpu.perf;
      const figure = perf
        ? `${T('catalog.perf_index')} ${window.formatPerf(perf)}`
        : (window.gpuSpec(gpu, 'tflops') && `${window.gpuSpec(gpu, 'tflops')} TFLOPS`);
      return [T(`quiz.why_${answers.perf}`), figure].filter(Boolean).join(' · ');
    };
    const renderQuizResults = () => {
      const container = document.getElementById('gpu-quiz-recommendations');
      const results = recommend(answers);
      container.innerHTML = results.length
        ? results.map(gpu => {
          const price = window.priceInfo(gpu);
          return `
          <button type="button" class="rec-card" data-open-gpu="${esc(gpu.name)}">
            <span class="rec-tag">${esc(gpu.brand.toUpperCase())}</span>
            <span class="rec-name">${esc(gpu.name)}</span>
            <span class="rec-arch">${esc(window.gpuSpec(gpu, 'vram') || '—')} · ${esc(gpu.arch)}</span>
            <span class="rec-arch">${esc(whyText(gpu))}</span>
            <span class="rec-price${price.missing ? ' is-missing' : ''}">${esc(price.value)}</span>
          </button>`;
        }).join('')
        : window.stateHtml({ icon: ICONS.target || '', hint: T('quiz.no_results') });
      track('quiz');
    };
    quizBox.addEventListener('click', e => {
      if (e.target.closest('[data-quiz-start]')) { showStep('gpu-step-1'); return; }
      const option = e.target.closest('[data-quiz-key]');
      if (option && option.dataset.quizKey in STEP_AFTER) {
        answers[option.dataset.quizKey] = option.dataset.quizValue;
        const next = STEP_AFTER[option.dataset.quizKey];
        if (next === 'gpu-quiz-results') renderQuizResults();
        showStep(next);
        return;
      }
      if (e.target.closest('[data-quiz-reset]')) {
        answers = { use: '', budget: '', perf: '' };
        showStep('gpu-quiz-intro');
      }
    });
  }
})();
