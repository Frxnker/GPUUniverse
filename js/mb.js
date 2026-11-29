// ===== PLACAS BASE (pages/mb*.html) =====
// Catálogos de chipsets de escritorio y workstation, ficha de cada chipset (en el modal común),
// comparador, historia, herramientas (compatibilidad procesador ↔ placa) y recomendador. Los datos
// salen de js/data-mb.js y, para enlazar con los procesadores, de js/data-cpu.js (las páginas cargan
// los dos). Los filtros, la paginación y el modal son los de app.js, y el selector con autocompletado,
// los avisos y el copiado, los de features.js. Como cpu.js, se ejecuta al final del <body>, antes de
// DOMContentLoaded: el estado de la URL ya está aplicado cuando app.js hace el primer renderAll().
// Cada página lo dice en <body data-mb-page="…">: hub, desktop, workstation, compare, history o tools
// (la de aprender, «learn», solo carga js/learn-3d.js). features.js también lo mira para no mostrar
// en ellas la bandeja de comparación de GPU.
(function () {
  if (typeof MB_CHIPSETS === 'undefined') return;

  const T = (key, vars) => window.tr(key, undefined, vars);
  const esc = s => window.escapeHtml(s);
  const ICONS = window.GPUIcons || {};
  const Progress = window.GPUProgress;
  const PAGE = document.body.dataset.mbPage || '';
  const lang = () => window.currentLang || 'es';
  const num = (v, digits = 1) => Number(v).toLocaleString(lang(), { maximumFractionDigits: digits });
  const track = (type, payload) => { if (Progress) Progress.track(type, payload); };
  window.gridLimits.mb = window.gridLimits.mb || 12;

  // ---------- Datos ----------
  const ALL = MB_CHIPSETS;
  const findMb = name => ALL.find(c => c.name === name) || null;
  const BRAND = { amd: 'AMD', intel: 'Intel' };
  const fullName = c => `${BRAND[c.brand] || ''} ${c.name}`.trim();
  const PLATFORMS = typeof CPU_PLATFORMS !== 'undefined' ? CPU_PLATFORMS : {};
  const memTypes = c => (PLATFORMS[c.socket] || { memory: [] }).memory;
  // Procesadores del catálogo de CPU, con su segmento (si la página no carga js/data-cpu.js, ninguno)
  const CPUS = typeof DESKTOP_CPUS === 'undefined' ? [] : [
    ...DESKTOP_CPUS.map(c => ({ ...c, segment: 'desktop' })),
    ...WORKSTATION_CPUS.map(c => ({ ...c, segment: 'workstation' })),
    ...SERVER_CPUS.map(c => ({ ...c, segment: 'server' }))
  ];
  const findCpu = name => CPUS.find(c => c.name === name) || null;
  const cpuHref = cpu => `${window.pageHref(`cpu-${cpu.segment}`)}?cpu=${encodeURIComponent(cpu.name)}`;
  // Procesadores del catálogo que admite un chipset, con su estado ('yes', 'bios' o 'beta')
  const cpusFor = c => CPUS.map(cpu => ({ cpu, status: mbSupportStatus(cpu, c) })).filter(x => x.status && x.status !== 'no');

  const normalize = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Búsqueda tolerante: "b650", "x870e", "z790 d4", "am5" o el nombre de una placa de ejemplo
  function searchMbs(query, pool = ALL, limit = 8) {
    const q = normalize(query).trim();
    if (!q) return [];
    const compactQ = q.replace(/[\s-]+/g, '');
    const tokens = q.split(/\s+/);
    const results = [];
    pool.forEach(c => {
      const name = normalize(fullName(c));
      const compactName = normalize(c.name).replace(/[\s-]+/g, '');
      const haystack = `${name} ${normalize(c.socket)} ${c.brand} ${c.year || ''} ${normalize(c.boards.map(b => b.name).join(' '))}`;
      let score;
      if (compactName === compactQ) score = 100;
      else if (compactName.startsWith(compactQ)) score = 80;
      else if (name.replace(/[\s-]+/g, '').includes(compactQ)) score = 60;
      else if (tokens.every(t => haystack.includes(t))) score = 40;
      else return;
      score += (c.year || 2000) / 100000 - compactName.length / 1000;
      results.push([score, c]);
    });
    return results.sort((a, b) => b[0] - a[0]).slice(0, limit).map(r => r[1]);
  }

  // ---------- Formato ----------
  const pending = () => `<span class="spec-pending" title="${esc(window.PENDING_TITLE())}">—</span>`;
  const specValue = text => (text === '—' || text === null || text === undefined ? pending() : esc(text));
  const segmentText = c => T(`mb.seg_${c.segment}`);
  // Fecha: mes y año; si la fuente solo da el trimestre, «T4 2024»; si no, el año
  function launchText(c) {
    if (c.launch) return window.formatLaunch(c);
    if (c.quarter) return T('mb.quarter', { q: c.quarter, year: c.year });
    return c.year ? String(c.year) : '';
  }
  const launchKey = c => (c.launch ? Number(c.launch.replace('-', '')) : (c.year || 0) * 100 + (c.quarter ? c.quarter * 3 : 0));
  const pcie = (lanes, gen) => `${lanes} PCIe ${gen}.0`;
  const gpuText = c => (c.gpu ? pcie(c.gpu.lanes, c.gpu.gen) : c.segment === 'workstation' ? T('mb.by_cpu') : '—');
  function m2Text(c) {
    if (c.m2 === false) return T('mb.none');
    if (!c.m2) return c.segment === 'workstation' ? T('mb.by_cpu') : '—';
    const main = pcie(c.m2.lanes, c.m2.gen);
    return c.m2.extra ? `${main} + ${pcie(c.m2.extra.lanes, c.m2.extra.gen)}` : main;
  }
  function m2Sub(c) {
    if (!c.m2) return '';
    if (c.m2.optional) return T('mb.m2_optional');
    if (c.m2.gpp) return T('mb.gpp', { n: c.m2.gpp });
    return '';
  }
  const lanesSum = c => (c.lanes || []).reduce((n, l) => n + l.n, 0);
  const lanesText = c => ((c.lanes || []).length ? c.lanes.map(l => `${l.n} × PCIe ${l.gen}.0`).join(' + ') : '—');
  const fastUsb = c => (c.usb ? ['g20', 'g10', 'g5'].reduce((n, k) => n + (c.usb[k] || 0), 0) : 0);
  function usbText(c) {
    if (!c.usb) return '—';
    const parts = [['g20', '20 Gbit/s'], ['g10', '10 Gbit/s'], ['g5', '5 Gbit/s']]
      .filter(([k]) => c.usb[k] > 0).map(([k, label]) => `${c.usb[k]} × ${label}`);
    if (c.usb.u2 > 0) parts.push(`${c.usb.u2} × USB 2.0`);
    return parts.length ? parts.join(' · ') : '—';
  }
  const usb4Text = c => (c.usb && c.usb.usb4 ? T(c.usb.usb4 === 'std' ? 'mb.usb4_std' : 'mb.usb4_opt') : '—');
  function ocText(c) {
    if (c.ocCpu === true) return T(c.ocMem === true ? 'mb.oc_both' : 'mb.oc_cpu');
    if (c.ocCpu === false) return T(c.ocMem === true ? 'mb.oc_mem' : c.ocMem === false ? 'mb.oc_none' : 'mb.oc_cpu_no');
    return '—';
  }
  const yesNo = v => (v === true ? T('mb.yes') : v === false ? T('mb.no') : '—');
  // Ranuras de memoria: las del chipset y, si la fuente no las da, las de sus placas de ejemplo
  const boardsDimms = c => (c.boards.length ? Math.max(...c.boards.map(b => b.dimms || 0)) : 0);
  const dimmsOf = c => c.dimms || boardsDimms(c) || null;
  const FORM_ORDER = ['atx', 'matx', 'itx', 'eatx', 'ceb', 'eeb'];
  const formsOf = c => FORM_ORDER.filter(f => c.boards.some(b => b.form === f));
  const formsText = c => (formsOf(c).length ? formsOf(c).map(f => MB_FORM_NAMES[f]).join(' · ') : T('mb.formats_none'));
  // Velocidad oficial máxima de cada tipo de memoria entre los procesadores del catálogo que admite
  function speedText(c) {
    const best = {};
    cpusFor(c).forEach(({ cpu }) => (cpu.mem || []).forEach(m => {
      const [type, speed] = m.split('-');
      best[type] = Math.max(best[type] || 0, Number(speed));
    }));
    const types = Object.keys(best).sort().reverse();
    return types.length ? types.map(t => `${t}-${best[t]}`).join(' / ') : '—';
  }
  const supportShort = c => c.support.filter(([, s]) => s !== 'no').map(([series]) => series).join(' · ');
  const STATUS_ICON = { yes: 'check', bios: 'alert', beta: 'alert', no: 'close' };

  window.MBData = { all: ALL, find: findMb, search: searchMbs, fullName };

  // ---------- Tarjeta del catálogo ----------
  function buildMbCard(c) {
    const spec = (label, text) => `<div class="spec-item"><label>${esc(label)}</label><span>${specValue(text)}</span></div>`;
    const gen = x => (x ? `PCIe ${x.gen}.0` : x === false ? T('mb.none') : c.segment === 'workstation' ? T('mb.by_cpu') : '—');
    return `
      <article class="gpu-card mb-card reveal" data-open-mb="${esc(c.name)}">
        <div class="gpu-card-header">
          <div class="gpu-card-badges">
            ${window.brandBadge(c)}
            <span class="cpu-socket-tag">${esc(c.socket)}</span>
          </div>
        </div>
        <h3 class="gpu-name">${esc(fullName(c))}</h3>
        <div class="gpu-arch">${esc(segmentText(c))}${launchText(c) ? ` · ${esc(launchText(c))}` : ''}</div>
        <div class="gpu-specs">
          ${spec(T('mb.spec_gpu'), gen(c.gpu))}
          ${spec(T('mb.spec_m2'), gen(c.m2))}
          ${spec(T('mb.spec_lanes'), lanesSum(c) ? String(lanesSum(c)) : '—')}
          ${spec(T('mb.spec_usb'), c.usb ? String(fastUsb(c)) : '—')}
        </div>
        <p class="cpu-card-platform">${esc(memTypes(c).join(' / '))} · ${esc(supportShort(c))}</p>
        <div class="gpu-card-footer">
          <div class="mb-card-oc">${esc(ocText(c))}</div>
          <button type="button" class="gpu-card-more" aria-label="${esc(T('catalog.view_details'))}: ${esc(fullName(c))}">${esc(T('catalog.view_details'))} <span aria-hidden="true">→</span></button>
        </div>
      </article>`;
  }

  // ---------- Ficha (modal) ----------
  function sourcesHtml(c) {
    const items = (c.src || []).map(key => MB_SOURCES[key]).filter(s => s && /^https:\/\//.test(s.url))
      .map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`);
    if (!items.length) return `<p class="modal-sources-note">${esc(T('catalog.no_sources'))}</p>`;
    return `
      <details class="modal-sources">
        <summary>${esc(T('catalog.sources'))}</summary>
        <ul>${items.join('')}</ul>
        <p>${esc(T('catalog.reviewed', { date: window.formatDate(MB_DATA_META.reviewed) }))}</p>
      </details>`;
  }

  function boardsHtml(c) {
    if (!c.boards.length) return `<p class="tool-note">${esc(T('mb.boards_none'))}</p>`;
    return `
      <ul class="mb-boards">
        ${c.boards.map(b => `
          <li class="mb-board">
            <a class="mb-board-name" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${esc(b.name)}</a>
            <span class="mb-board-meta">${esc([
              `${MB_FORM_NAMES[b.form]} (${b.size[0]} × ${b.size[1]} mm)`,
              b.dimms ? T('mb.board_dimms', { n: b.dimms }) + (b.mem ? ` ${b.mem}` : '') : '',
              b.m2 ? T('mb.board_m2', { n: b.m2 }) : ''
            ].filter(Boolean).join(' · '))}</span>
          </li>`).join('')}
      </ul>
      <p class="tool-note">${esc(T('mb.boards_note'))}</p>`;
  }

  function supportHtml(c) {
    return `
      <ul class="mb-support">
        ${c.support.map(([series, status]) => `
          <li class="mb-support-item is-${status}">
            <span class="mb-support-icon" aria-hidden="true">${ICONS[STATUS_ICON[status]] || ''}</span>
            <span class="mb-support-name">${esc(series)}</span>
            <span class="mb-support-status">${esc(T(`mb.status_${status}`))}</span>
          </li>`).join('')}
      </ul>`;
  }

  function openMbModal(name, trigger) {
    const c = findMb(name);
    const body = document.getElementById('modal-body');
    if (!c || !body) return;
    const item = (label, text, sub) => `<div class="modal-item"><label>${esc(label)}</label><span>${specValue(text)}${sub ? `<small class="modal-item-sub">${esc(sub)}</small>` : ''}</span></div>`;
    const dimms = dimmsOf(c);
    const cpus = cpusFor(c).sort((a, b) => (a.status === 'yes' ? 0 : 1) - (b.status === 'yes' ? 0 : 1) || b.cpu.cores - a.cpu.cores);
    const ocSub = c.ocNote ? T(`mb.oc_${c.ocNote}`) : '';
    body.innerHTML = `
      <div class="modal-header">
        <div class="modal-badges">
          ${window.brandBadge(c)}
          <span class="cpu-socket-tag">${esc(segmentText(c))}</span>
        </div>
        <h2 class="modal-title" id="modal-title">${esc(fullName(c))}</h2>
        <div class="modal-subtitle">${esc(T('mb.platform_line', { socket: c.socket, mem: memTypes(c).join(' / ') }))}${launchText(c) ? ` · ${esc(launchText(c))}` : ''}</div>
      </div>
      <div class="modal-grid">
        ${item(T('cpu.socket'), c.socket)}
        ${item(T('cpu.memory'), memTypes(c).join(' / ') || '—', c.memCh ? T('cpu.channels', { n: c.memCh }) : '')}
        ${item(T('mb.dimms'), dimms ? String(dimms) : '—', !c.dimms && dimms ? T('mb.dimms_boards') : '')}
        ${item(T('mb.speed'), speedText(c), T('mb.speed_sub'))}
        ${c.cpuLanes !== undefined ? item(T('mb.cpu_lanes'), c.cpuLanes || T('mb.by_cpu')) : item(T('mb.gpu'), gpuText(c))}
        ${c.cpuLanes === undefined ? item(T('mb.m2'), m2Text(c), m2Sub(c)) : ''}
        ${item(T('mb.lanes'), lanesText(c))}
        ${item(T('mb.link'), c.link || '—')}
        ${c.usable ? item(T('mb.usable'), String(c.usable), c.gen5 ? T('mb.usable_sub', { n: c.gen5 }) : T('mb.usable_sub0')) : ''}
        ${item(T('mb.usb'), usbText(c))}
        ${item(T('mb.usb4'), usb4Text(c))}
        ${item(T('mb.sata'), c.sata ? String(c.sata) : '—')}
        ${item(T('mb.oc'), ocText(c), ocSub)}
        ${item(T('mb.tdp'), c.tdp ? `~${num(c.tdp, 1)} W` : '—')}
      </div>
      ${(c.notes || []).length ? `<ul class="mb-notes">${c.notes.map(n => `<li>${esc(T(`mb.note_${n}`))}</li>`).join('')}</ul>` : ''}
      <div class="modal-similar">
        <h3>${esc(T('mb.support_title'))}</h3>
        ${supportHtml(c)}
      </div>
      ${cpus.length ? `
        <div class="modal-similar">
          <h3>${esc(T('mb.catalog_cpus', { n: cpus.length }))}</h3>
          <div class="similar-list">
            ${cpus.slice(0, 6).map(({ cpu, status }) => `
              <a class="similar-item" href="${esc(cpuHref(cpu))}">
                ${window.brandBadge(cpu)}
                <span class="similar-name">${esc(cpu.name)}</span>
                <span class="similar-meta">${cpu.cores}C / ${cpu.threads}T · ${esc(T(`mb.status_${status}`))}</span>
              </a>`).join('')}
          </div>
        </div>` : ''}
      <div class="modal-similar">
        <h3>${esc(T('mb.boards_title'))}</h3>
        ${boardsHtml(c)}
      </div>
      ${sourcesHtml(c)}
      <div class="modal-actions">
        <a class="btn-modal-compare" href="${window.pageHref('mb-compare')}?add=${encodeURIComponent(c.name)}">${ICONS.compare || ''}<span>${esc(T('catalog.compare'))}</span></a>
        <a class="btn-modal-secondary" href="${window.pageHref('mb-tools')}?chipset=${encodeURIComponent(c.name)}#upgrade">${ICONS.chip || ''}<span>${esc(T('mb.check_cpus'))}</span></a>
      </div>`;
    window.showModal(trigger);
    track('mbView', c.name);
  }
  window.openMbModal = openMbModal;

  // Cualquier elemento con data-open-mb (tarjetas, listas, comparador) abre la ficha
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-mb]');
    if (!trigger || e.target.closest('.has-tooltip')) return;
    openMbModal(trigger.dataset.openMb, trigger);
  });
  // Enlace directo a un chipset (?chipset=B650). Se lee ya: el catálogo reescribe la URL. En las
  // herramientas el parámetro elige el chipset (no abre la ficha)
  const deepLink = new URLSearchParams(window.location.search).get('chipset');
  document.addEventListener('DOMContentLoaded', () => {
    if (deepLink && findMb(deepLink) && PAGE !== 'tools') openMbModal(deepLink);
  });

  // Grupo de botones tipo radio (role="radio" + data-value), como en las herramientas de CPU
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

  // Notas de datos: fuentes y fecha de revisión
  function renderDataNotes() {
    document.querySelectorAll('[data-mb-data-note]').forEach(el => {
      el.textContent = T('mb.data_note', { date: window.formatDate(MB_DATA_META.reviewed) });
    });
  }
  window.pageRenderers.push(renderDataNotes);

  // =====================================================================
  // CATÁLOGOS (escritorio y workstation)
  // =====================================================================
  const grid = document.getElementById('mb-grid');
  if (grid && ['desktop', 'workstation'].includes(PAGE)) initCatalog(PAGE);

  function initCatalog(segment) {
    const pool = ALL.filter(c => c.segment === segment);
    const DEFAULTS = { brand: 'all', socket: 'all', memory: 'all', oc: 'all', pcie: 'all', sort: 'year', sortDir: 'desc', search: '' };
    const FILTER_KEYS = ['brand', 'socket', 'memory', 'oc', 'pcie', 'sort'];
    const COUNTED = ['brand', 'socket', 'memory', 'oc', 'pcie'];
    Object.assign(window.activeFilters, DEFAULTS);

    const searchInput = document.getElementById('mb-search');
    const searchField = document.getElementById('search-field');
    const filtersPanel = document.getElementById('catalog-filters');
    const filtersToggle = document.getElementById('filters-toggle');
    const filtersBadge = document.getElementById('filters-badge');
    const resetBtn = document.getElementById('btn-reset');
    const resultsCount = document.getElementById('results-count');

    function applyFilters(list) {
      const f = window.activeFilters;
      const found = f.search ? new Set(searchMbs(f.search, list, list.length)) : null;
      return list.filter(c => {
        if (found && !found.has(c)) return false;
        if (f.brand !== 'all' && c.brand !== f.brand) return false;
        if (f.socket !== 'all' && c.socket !== f.socket) return false;
        if (f.memory !== 'all' && !memTypes(c).includes(f.memory)) return false;
        // Sin el dato de overclocking, no entra en ese filtro
        if (f.oc !== 'all' && c.ocCpu !== (f.oc === 'yes')) return false;
        if (f.pcie === 'gpu5' && !(c.gpu && c.gpu.gen === 5)) return false;
        if (f.pcie === 'm25' && !(c.m2 && c.m2.gen === 5)) return false;
        return true;
      });
    }
    const SORT = {
      year: launchKey,
      lanes: lanesSum,
      usb: fastUsb,
      sata: c => c.sata || 0
    };
    // Los que no tienen el dato van siempre al final
    function sortMbs(list, by, dir) {
      const key = SORT[by] || SORT.year;
      const sign = dir === 'asc' ? 1 : -1;
      return [...list].sort((a, b) => {
        const va = key(a), vb = key(b);
        if (!va !== !vb) return va ? -1 : 1;
        return sign * (va - vb) || a.name.localeCompare(b.name);
      });
    }

    const countActive = () => COUNTED.filter(k => window.activeFilters[k] !== 'all').length + (window.activeFilters.search ? 1 : 0);
    const isDefault = () => countActive() === 0 && window.activeFilters.sort === DEFAULTS.sort && window.activeFilters.sortDir === DEFAULTS.sortDir;

    window.resetFilters = function () {
      Object.assign(window.activeFilters, DEFAULTS);
      searchInput.value = '';
      searchField.classList.remove('has-value');
      resetGridLimits();
      window.syncFilterButtons();
      window.renderAll();
    };

    // URL compartible (?q=b650&brand=amd&socket=AM5…)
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
      const list = sortMbs(applyFilters(pool), f.sort, f.sortDir);
      renderWithPagination(grid, list, 'mb', buildMbCard, { loadMore: T('mb.load_more'), noResults: T('mb.no_results') });
      const shown = Math.min(list.length, window.gridLimits.mb);
      resultsCount.innerHTML = list.length ? T('mb.showing', { shown, total: list.length }) : '';
      const active = countActive();
      filtersBadge.hidden = active === 0;
      filtersBadge.textContent = active;
      resetBtn.hidden = isDefault();
      writeStateToUrl();
    });

    // Cabecera: cifras calculadas a partir de los datos
    const years = pool.map(c => c.year).filter(Boolean);
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('mb-stat-count', pool.length);
    setText('mb-stat-years', `${Math.min(...years)}–${Math.max(...years)}`);
    setText('mb-stat-sockets', new Set(pool.map(c => c.socket)).size);
    setText('mb-stat-boards', pool.reduce((n, c) => n + c.boards.length, 0));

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
  // RESUMEN (mb.html): cifras, formatos y recomendador
  // =====================================================================
  if (PAGE === 'hub') {
    const setText = (selector, text) => document.querySelectorAll(selector).forEach(el => { el.textContent = text; });
    setText('[data-mb-stat="chipsets"]', ALL.length);
    setText('[data-mb-stat="sockets"]', new Set(ALL.map(c => c.socket)).size);
    setText('[data-mb-stat="boards"]', ALL.reduce((n, c) => n + c.boards.length, 0));
    window.pageRenderers.push(() => setText('[data-mb-stat="reviewed"]', window.formatLaunch({ launch: MB_DATA_META.reviewed.slice(0, 7) })));

    // Tabla de formatos (medidas y ranuras que fija cada estándar)
    const formats = document.getElementById('mb-formats');
    if (formats) {
      window.pageRenderers.push(() => {
        formats.innerHTML = MB_FORMATS.map(f => `
          <article class="mb-format">
            <div class="mb-format-art mb-format-${f.id}" aria-hidden="true"><span></span></div>
            <h3>${esc(f.name)}</h3>
            <dl class="mb-format-facts">
              <div><dt>${esc(T('mb.form_size'))}</dt><dd>${f.size[0]} × ${f.size[1]} mm</dd></div>
              <div><dt>${esc(T('mb.form_slots'))}</dt><dd>${f.slots}</dd></div>
              <div><dt>${esc(T('mb.form_dimms'))}</dt><dd>${f.dimms ? esc(T(f.dimmsUsual ? 'mb.form_dimms_usual' : 'mb.form_dimms_max', { n: f.dimms })) : pending()}</dd></div>
              <div><dt>${esc(T('mb.form_by'))}</dt><dd>${f.by ? esc(`${f.by} · ${f.year}`) : esc(T('mb.form_no_standard'))}</dd></div>
            </dl>
            ${f.id === 'atx' ? `<p class="mb-format-note">${esc(T('mb.form_atx_note'))}</p>` : ''}
            ${f.id === 'eatx' ? `<p class="mb-format-note">${esc(T('mb.form_eatx_note'))}</p>` : ''}
          </article>`).join('');
      });
    }
  }

  // ----- Recomendador «¿Qué placa elegir?» -----
  // cpu: nombre del procesador · use: gaming | oc | create | basic · format: atx | matx | itx
  // Solo chipsets compatibles con el procesador (zócalo, serie y memoria). La gama sale del nombre que
  // les dan AMD e Intel: A y H, entrada; B, media; X, Z, W, TRX y WRX, alta.
  const tierOf = c => (/^[AH]\d/.test(c.name) ? 0 : /^B\d/.test(c.name) ? 1 : 2);
  function reasonsFor(c, status, use, format) {
    const reasons = [];
    const add = (key, vars) => reasons.push({ key, vars });
    if (use === 'oc') add(c.ocMem ? 'mb_quiz.why_oc' : 'mb_quiz.why_oc_cpu');
    if (use === 'create') {
      if (lanesSum(c)) add('mb_quiz.why_lanes', { n: lanesSum(c) });
      if (c.usb && c.usb.usb4 === 'std') add('mb_quiz.why_usb4');
      if (c.sata) add('mb_quiz.why_sata', { n: c.sata });
    }
    if (use === 'gaming' && c.gpu && c.gpu.gen === 5) add('mb_quiz.why_gpu5');
    if (c.m2 && c.m2.gen === 5 && !c.m2.optional) add('mb_quiz.why_m25');
    if (use === 'basic' && !c.ocCpu && c.ocMem) add('mb_quiz.why_oc_mem');
    add(status === 'yes' ? 'mb_quiz.why_no_bios' : 'mb_quiz.why_bios');
    if (format && c.boards.some(b => b.form === format)) add('mb_quiz.why_format', { format: MB_FORM_NAMES[format] });
    return reasons.slice(0, 3);
  }
  function recommend({ cpu: cpuName, use, format }) {
    const cpu = findCpu(cpuName);
    if (!cpu) return [];
    const scoreOf = {
      gaming: c => (c.gpu && c.gpu.gen === 5 ? 3 : 0) + [1, 4, 2][tierOf(c)],
      oc: c => [0, 2, 4][tierOf(c)] + (c.ocMem ? 2 : 0),
      create: c => lanesSum(c) / 4 + fastUsb(c) / 4 + (c.sata || 0) / 4 + (c.m2 && c.m2.gen === 5 ? 2 : 0),
      basic: c => [6, 3, 0][tierOf(c)]
    };
    const score = scoreOf[use] || scoreOf.gaming;
    return ALL
      .map(c => ({ c, check: mbCheckCompat(cpu, c, PLATFORMS) }))
      .filter(({ c, check }) => check.status !== 'fail' && (use !== 'oc' || c.ocCpu === true))
      .map(({ c, check }) => {
        const status = check.checks.find(x => x.id === 'chipset').support;
        const boards = format ? c.boards.filter(b => b.form === format) : [];
        // Sin actualizar la BIOS y con placa de ejemplo en el formato pedido, primero
        const total = score(c) + (status === 'yes' ? 10 : 0) + (boards.length ? 3 : 0) + launchKey(c) / 1e7;
        return { chipset: c, status, boards, reasons: reasonsFor(c, status, use, format), total };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);
  }
  window.MBQuiz = { recommend };

  const quizBox = document.getElementById('mb-quiz-box');
  if (quizBox) {
    const STEP_AFTER = { cpu: 'mb-step-2', use: 'mb-step-3', format: 'mb-quiz-results' };
    let answers = { cpu: '', use: '', format: '' };
    const quizInput = document.getElementById('mb-quiz-cpu');
    const showStep = id => {
      quizBox.querySelectorAll('.quiz-step').forEach(step => step.classList.toggle('active', step.id === id));
      // En la primera pregunta el foco va al campo; en las demás, al título
      if (id === 'mb-step-1') { quizInput.focus({ preventScroll: true }); return; }
      const heading = document.getElementById(id).querySelector('h3');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    };
    const formatNote = f => {
      const data = MB_FORMATS.find(x => x.id === f);
      return data ? T(`mb_quiz.format_${f}`, { w: data.size[0], h: data.size[1], slots: data.slots, dimms: data.dimms }) : '';
    };
    const renderQuizResults = () => {
      const container = document.getElementById('mb-quiz-recommendations');
      const results = recommend(answers);
      const cpu = findCpu(answers.cpu);
      const formatName = MB_FORM_NAMES[answers.format];
      container.innerHTML = results.length
        ? `<p class="mb-quiz-summary">${esc(cpu ? `${cpu.name} · ${cpu.socket}` : '')} · ${esc(formatName)}: ${esc(formatNote(answers.format))}</p>` +
          results.map(({ chipset: c, boards, reasons }) => `
          <button type="button" class="rec-card" data-open-mb="${esc(c.name)}">
            <span class="rec-tag">${esc(BRAND[c.brand])}</span>
            <span class="rec-name">${esc(c.name)}</span>
            <span class="rec-arch">${esc(c.socket)} · ${esc(memTypes(c).join(' / '))}</span>
            ${reasons.map(r => `<span class="rec-arch">${esc(T(r.key, r.vars))}</span>`).join('')}
            <span class="rec-boards">${boards.length ? esc(`${T('mb_quiz.board_example', { format: formatName })} ${boards[0].name}`) : esc(T('mb_quiz.no_board_format', { format: formatName }))}</span>
          </button>`).join('')
        : window.stateHtml({ icon: ICONS.target || '', hint: T(answers.use === 'oc' ? 'mb_quiz.no_results_oc' : 'mb_quiz.no_results') });
      track('quiz', 'mb');
    };
    // Paso 1: el procesador, con el mismo selector con autocompletado del resto de la web
    window.createGpuPicker({
      input: quizInput,
      list: document.getElementById('mb-quiz-cpu-list'),
      keepValue: true,
      pool: () => CPUS.filter(c => c.segment !== 'server'),
      search: searchCpuNames,
      meta: c => [T(`cpu.seg_${c.segment}`), `${c.cores}C / ${c.threads}T`, c.socket].join(' · '),
      onSelect: cpu => {
        answers.cpu = cpu.name;
        showStep(STEP_AFTER.cpu);
      }
    });
    quizBox.addEventListener('click', e => {
      if (e.target.closest('[data-quiz-start]')) { showStep('mb-step-1'); return; }
      const option = e.target.closest('[data-quiz-key]');
      if (option && option.dataset.quizKey in STEP_AFTER) {
        answers[option.dataset.quizKey] = option.dataset.quizValue;
        const next = STEP_AFTER[option.dataset.quizKey];
        if (next === 'mb-quiz-results') renderQuizResults();
        showStep(next);
        return;
      }
      if (e.target.closest('[data-quiz-reset]')) {
        answers = { cpu: '', use: '', format: '' };
        quizInput.value = '';
        showStep('mb-quiz-intro');
      }
    });
  }

  // Búsqueda de procesadores (las páginas de placas no cargan js/cpu.js): la misma puntuación que la de
  // CPU, para que «9800x3d», «i5 14400» o «am5» encuentren lo mismo
  function searchCpuNames(query, pool = CPUS, limit = 8) {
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
      score += (cpu.year || 2000) / 100000 - name.length / 1000;
      results.push([score, cpu]);
    });
    return results.sort((a, b) => b[0] - a[0]).slice(0, limit).map(r => r[1]);
  }
  const cpuPickerSearch = (q, pool, limit) => searchCpuNames(q, pool, limit);
  const cpuMeta = c => [T(`cpu.seg_${c.segment}`), `${c.cores}C / ${c.threads}T`, c.socket].join(' · ');
  const mbMeta = c => [segmentText(c), c.socket, launchText(c)].filter(Boolean).join(' · ');

  // =====================================================================
  // COMPARADOR (hasta 4 chipsets)
  // =====================================================================
  // La lista se guarda en siliconhub-mb-compare (aparte de la de GPU y la de CPU). ?chipsets=a,b
  // comparte la comparación; ?add=a la añade a la lista guardada (botón «Comparar» de la ficha).
  const cmpTable = document.getElementById('mb-compare-table');
  if (cmpTable) initCompare();

  function initCompare() {
    const STORE_KEY = 'siliconhub-mb-compare';
    const MAX = 4;
    const els = {
      input: document.getElementById('mb-compare-input'),
      list: document.getElementById('mb-compare-list'),
      slots: document.getElementById('mb-compare-slots'),
      chips: document.getElementById('mb-compare-chips'),
      presets: document.getElementById('mb-compare-presets'),
      empty: document.getElementById('mb-compare-empty'),
      results: document.getElementById('mb-compare-results'),
      verdict: document.getElementById('mb-compare-verdict'),
      metrics: document.getElementById('mb-compare-metrics'),
      canvas: document.getElementById('mb-chart'),
      share: document.getElementById('mb-compare-share'),
      clear: document.getElementById('mb-compare-clear')
    };
    const PRESETS = [
      ['X870E', 'Z890'],
      ['B850', 'B860'],
      ['B650', 'B760'],
      ['X570', 'B550'],
      ['TRX50', 'W790']
    ];

    // Lista guardada: solo chipsets que existen, sin repetir y como mucho 4
    const clean = names => [...new Set((Array.isArray(names) ? names : []).filter(n => typeof n === 'string' && findMb(n)))].slice(0, MAX);
    function load() {
      try { return clean(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch (e) { return []; }
    }
    let list = load();
    function save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* sin persistencia */ }
    }
    const resolve = name => findMb(name) || searchMbs(name, ALL, 1)[0] || null;

    // Lista inicial: ?chipsets= > lista guardada (+ ?add=) > duelo por defecto
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('chipsets') || '').split(',').map(n => resolve(n.trim())).filter(Boolean).map(c => c.name);
    if (fromUrl.length) list = clean(fromUrl);
    const added = params.get('add') && resolve(params.get('add'));
    if (added && !list.includes(added.name)) list = clean([...list.slice(0, MAX - 1), added.name]);
    if (!list.length) list = [...PRESETS[0]];
    save();

    const selected = () => list.map(findMb).filter(Boolean);
    const setList = names => { list = clean(names); save(); window.renderAll(); };

    const value = v => (Number.isFinite(v) && v > 0 ? v : 0);
    const METRICS = [
      { id: 'lanes', key: 'mb_cmp.m_lanes', value: c => value(lanesSum(c)), fmt: v => num(v, 0), higher: true },
      { id: 'usable', key: 'mb_cmp.m_usable', value: c => value(c.usable), fmt: v => num(v, 0), higher: true },
      { id: 'usb', key: 'mb_cmp.m_usb', value: c => value(fastUsb(c)), fmt: v => num(v, 0), higher: true },
      { id: 'sata', key: 'mb_cmp.m_sata', value: c => value(c.sata), fmt: v => num(v, 0), higher: true },
      { id: 'dimms', key: 'mb_cmp.m_dimms', value: c => value(dimmsOf(c)), fmt: v => num(v, 0), higher: true },
      { id: 'tdp', key: 'mb_cmp.m_tdp', value: c => value(c.tdp), fmt: v => num(v, 1), unit: 'W', higher: false }
    ];
    const metricById = id => METRICS.find(m => m.id === id);
    let metric = 'lanes';

    window.createGpuPicker({
      input: els.input,
      list: els.list,
      pool: () => ALL,
      search: searchMbs,
      meta: mbMeta,
      exclude: c => list.includes(c.name),
      onSelect: c => {
        if (list.length >= MAX) {
          window.showToast({ icon: ICONS.compare, tone: 'warning', text: T('mb_cmp.full') });
        } else {
          setList([...list, c.name]);
        }
        els.input.focus();
      }
    });

    function renderChips(chipsets) {
      els.slots.textContent = T('compare2.slots', { n: chipsets.length, max: MAX });
      const chips = chipsets.map(c => `
        <li class="compare-chip brand-line-${c.brand}">
          <button type="button" class="compare-chip-main" data-open-mb="${esc(c.name)}">
            ${window.brandBadge(c)}
            <span class="compare-chip-name">${esc(c.name)}</span>
            <span class="compare-chip-meta">${esc(mbMeta(c))}</span>
          </button>
          <button type="button" class="icon-btn" data-mb-remove="${esc(c.name)}" aria-label="${esc(T('fx.remove'))}: ${esc(c.name)}" title="${esc(T('fx.remove'))}">${ICONS.close}</button>
        </li>`);
      for (let i = chipsets.length; i < MAX; i++) {
        chips.push(`<li class="compare-chip compare-chip-empty"><button type="button" data-mb-focus>${ICONS.search}<span>${esc(T('mb_cmp.add_slot'))}</span></button></li>`);
      }
      els.chips.innerHTML = chips.join('');
      els.input.disabled = chipsets.length >= MAX;
      els.input.placeholder = chipsets.length >= MAX ? T('compare2.full_placeholder', { max: MAX }) : T('mb_cmp.add_placeholder');
    }

    function renderPresets() {
      const current = [...list].sort().join('|');
      els.presets.innerHTML = PRESETS.map((pair, i) => {
        const active = [...pair].sort().join('|') === current;
        return `<button type="button" class="preset-btn" data-mb-preset="${i}" aria-pressed="${active}">${pair.map(n => esc(n)).join(' <span>vs</span> ')}</button>`;
      }).join('');
    }

    // Tarjeta del veredicto: ganador y diferencia con el segundo (más o menos, según la métrica)
    function verdictCard(labelKey, icon, chipsets, m, unitFmt) {
      const scored = chipsets.map(c => ({ c, v: m.value(c) })).filter(x => x.v > 0)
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
          <strong class="verdict-winner">${esc(fullName(first.c))}</strong>
          <span class="verdict-detail">${unitFmt ? `${unitFmt(first.v)} · ` : ''}${detail}</span>
        </article>`;
    }
    function renderVerdict(chipsets) {
      els.verdict.innerHTML = [
        verdictCard('mb_cmp.most_lanes', 'grid', chipsets, metricById('lanes'), v => num(v, 0)),
        verdictCard('mb_cmp.most_usb', 'bolt', chipsets, metricById('usb'), v => num(v, 0)),
        verdictCard('mb_cmp.most_sata', 'chip', chipsets, metricById('sata'), v => num(v, 0)),
        verdictCard('mb_cmp.frugal', 'sparkle', chipsets, metricById('tdp'), v => `${num(v, 1)} W`)
      ].join('');
    }

    function renderMetricButtons(chipsets) {
      const available = METRICS.filter(m => chipsets.filter(c => m.value(c) > 0).length >= 2);
      if (!available.some(m => m.id === metric)) metric = available.length ? available[0].id : 'lanes';
      els.metrics.innerHTML = METRICS.map(m => {
        const ok = available.includes(m);
        return `<button type="button" role="radio" class="segmented-btn" data-mb-metric="${m.id}" aria-checked="${m.id === metric}" ${ok ? '' : 'disabled'}>${esc(T(m.key))}</button>`;
      }).join('');
    }

    // Especificaciones en filas y chipsets en columnas; se marca el mejor valor de cada fila con métrica
    function renderTable(chipsets) {
      const bestIndex = (values, higher) => {
        const valid = values.map((v, i) => [v, i]).filter(([v]) => v > 0);
        if (valid.length < 2) return -1;
        const target = higher ? Math.max(...valid.map(x => x[0])) : Math.min(...valid.map(x => x[0]));
        const winners = valid.filter(([v]) => v === target);
        return winners.length === valid.length ? -1 : winners[0][1];
      };
      const metricRow = (id, label, cellFn) => {
        const m = metricById(id);
        return { label: esc(label), cells: chipsets.map(cellFn), best: bestIndex(chipsets.map(m.value), m.higher), lower: !m.higher };
      };
      const textRow = (label, cellFn) => ({ label: esc(label), cells: chipsets.map(c => specValue(cellFn(c))), best: -1 });
      const usbCell = k => c => (c.usb && c.usb[k] !== null && c.usb[k] !== undefined ? String(c.usb[k]) : '—');
      const rows = [
        textRow(T('cpu_cmp.row_segment'), segmentText),
        textRow(T('cpu.socket'), c => c.socket),
        textRow(T('ui.year'), c => launchText(c) || '—'),
        textRow(T('mb_cmp.row_support'), supportShort),
        textRow(T('cpu.memory'), c => memTypes(c).join(' / ') || '—'),
        textRow(T('mb.speed'), speedText),
        metricRow('dimms', T('mb.dimms'), c => specValue(dimmsOf(c) ? String(dimmsOf(c)) : '—')),
        textRow(T('mb.gpu'), gpuText),
        textRow(T('mb.m2'), m2Text),
        metricRow('lanes', T('mb.lanes'), c => specValue(lanesText(c))),
        textRow(T('mb.link'), c => c.link || '—'),
        ...(chipsets.some(c => c.usable) ? [metricRow('usable', T('mb.usable'), c => specValue(c.usable ? String(c.usable) : '—'))] : []),
        metricRow('usb', T('mb_cmp.m_usb'), c => specValue(c.usb ? String(fastUsb(c)) : '—')),
        textRow(`USB 20 Gbit/s`, usbCell('g20')),
        textRow(`USB 10 Gbit/s`, usbCell('g10')),
        textRow(`USB 5 Gbit/s`, usbCell('g5')),
        textRow('USB 2.0', usbCell('u2')),
        textRow(T('mb.usb4'), usb4Text),
        metricRow('sata', T('mb.sata'), c => specValue(c.sata ? String(c.sata) : '—')),
        textRow(T('mb.oc_cpu_row'), c => yesNo(c.ocCpu)),
        textRow(T('mb.oc_mem_row'), c => yesNo(c.ocMem)),
        metricRow('tdp', T('mb.tdp'), c => specValue(c.tdp ? `~${num(c.tdp, 1)} W` : '—')),
        textRow(T('mb_cmp.row_formats'), formsText)
      ];
      cmpTable.innerHTML = `
        <caption class="visually-hidden">${esc(T('mb_cmp.title'))} ${esc(T('mb_cmp.title_hl'))}</caption>
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">${esc(T('comp.motherboard_short'))}</span></th>
            ${chipsets.map(c => `<th scope="col" class="brand-top-${c.brand}">${window.brandBadge(c)}<button type="button" class="spec-gpu-name" data-open-mb="${esc(c.name)}">${esc(c.name)}</button></th>`).join('')}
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

    // Gráfica de barras de la métrica elegida (mismo dibujo que los comparadores de GPU y CPU)
    const BRAND_COLORS = { amd: '237,28,36', intel: '0,150,230' };
    function renderChart() {
      const chipsets = selected();
      if (!els.canvas || chipsets.length < 2 || els.results.hidden) return;
      const m = metricById(metric);
      const values = chipsets.map(m.value);
      const { ctx, width, height } = fitCanvas(els.canvas, 300);
      const compact = width < 440;
      const padding = compact ? { top: 30, right: 12, bottom: 50, left: 48 } : { top: 30, right: 40, bottom: 56, left: 80 };
      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;
      const maxVal = Math.max(...values, 1) * 1.08;
      const gap = chartW / chipsets.length;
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
        ctx.fillText(num(val, val >= 10 ? 0 : 1), padding.left - (compact ? 6 : 10), y + 4);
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
        const rgb = BRAND_COLORS[chipsets[i].brand] || '120,120,120';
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
        ctx.fillText(fullName(chipsets[i]), x + barW / 2, padding.top + chartH + 22);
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
      const chipsets = selected();
      renderChips(chipsets);
      renderPresets();
      const enough = chipsets.length >= 2;
      els.empty.hidden = enough;
      els.results.hidden = !enough;
      if (enough) {
        renderVerdict(chipsets);
        renderMetricButtons(chipsets);
        renderTable(chipsets);
        renderChart();
        clearTimeout(trackTimer);
        trackTimer = setTimeout(() => track('mbCompare', chipsets.map(c => c.name)), 600);
      }
      // La URL refleja la comparación para poder compartirla
      const url = new URL(window.location.href);
      url.searchParams.delete('add');
      if (chipsets.length) url.searchParams.set('chipsets', chipsets.map(c => c.name).join(','));
      else url.searchParams.delete('chipsets');
      history.replaceState(null, '', url.pathname + url.search.replace(/%2C/g, ',') + url.hash);
    });

    document.addEventListener('click', e => {
      const rm = e.target.closest('[data-mb-remove]');
      if (rm) { setList(list.filter(n => n !== rm.dataset.mbRemove)); els.input.focus(); return; }
      if (e.target.closest('[data-mb-focus]')) { els.input.focus(); return; }
      const preset = e.target.closest('[data-mb-preset]');
      if (preset) { setList(PRESETS[Number(preset.dataset.mbPreset)]); return; }
      const metricBtn = e.target.closest('[data-mb-metric]');
      if (metricBtn && !metricBtn.disabled) {
        metric = metricBtn.dataset.mbMetric;
        els.metrics.querySelectorAll('[data-mb-metric]').forEach(b => b.setAttribute('aria-checked', b === metricBtn));
        renderChart();
      }
    });
    // Flechas izquierda/derecha entre métricas (patrón de grupo de radio)
    els.metrics.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const buttons = [...els.metrics.querySelectorAll('[data-mb-metric]:not([disabled])')];
      const idx = buttons.findIndex(b => b.dataset.mbMetric === metric);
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
  const timeline = document.getElementById('mb-timeline');
  const hof = document.getElementById('mb-hof-grid');
  if (timeline || hof) {
    window.pageRenderers.push(() => {
      if (timeline) {
        timeline.innerHTML = MB_TIMELINE.map(item => `
          <div class="timeline-item reveal">
            <div class="timeline-dot"></div>
            <div class="timeline-year">${esc(item.year)}</div>
            <h2>${esc(item.title)}</h2>
            <p>${esc(window.localText(item.desc))}</p>
          </div>`).join('');
        timeline.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
      }
      if (hof) {
        // Sin fotos: una placa dibujada con CSS con el nombre debajo
        hof.innerHTML = MB_HALL_OF_FAME.map(item => `
          <article class="hof-card">
            <div class="hof-img-wrapper hof-chip-wrap">
              <div class="mb-art" aria-hidden="true"><span class="mb-art-socket"></span><span class="mb-art-dimm"></span><span class="mb-art-slot"></span><span class="mb-art-chip">${esc(item.name.replace(/^(Intel|AMD|ABIT) /, ''))}</span></div>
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
  // HERRAMIENTAS: compatibilidad procesador ↔ placa y procesadores que admite una placa
  // =====================================================================
  // Comprobación con nombres (la usan las pruebas y la usará «Monta tu PC»)
  window.MBCompat = {
    check(cpuName, chipsetName, options) {
      const cpu = findCpu(cpuName);
      const chipset = findMb(chipsetName);
      return cpu && chipset ? mbCheckCompat(cpu, chipset, PLATFORMS, options) : null;
    },
    cpusFor: chipsetName => (findMb(chipsetName) ? cpusFor(findMb(chipsetName)).map(x => ({ name: x.cpu.name, status: x.status })) : [])
  };

  const toolsRoot = document.getElementById('mb-tools');
  if (toolsRoot) initTools();

  function initTools() {
    const TOOLS = ['compat', 'upgrade'];
    let activeTool = TOOLS.includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'compat';
    const params = new URLSearchParams(window.location.search);
    const picked = {
      compatCpu: findCpu(params.get('cpu')) || null,
      compatChipset: findMb(params.get('chipset')) || null,
      upgrade: findMb(params.get('chipset')) || null
    };

    function setTool(id, focus = false) {
      activeTool = id;
      TOOLS.forEach(t => {
        const tab = document.getElementById(`tab-mb-${t}`);
        tab.setAttribute('aria-selected', t === id);
        tab.tabIndex = t === id ? 0 : -1;
        document.getElementById(`panel-mb-${t}`).hidden = t !== id;
      });
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
      if (focus) document.getElementById(`tab-mb-${id}`).focus();
    }
    document.querySelectorAll('[data-mb-tool-tab]').forEach(tab => {
      tab.addEventListener('click', () => setTool(tab.dataset.mbToolTab));
      tab.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        const idx = TOOLS.indexOf(activeTool);
        setTool(TOOLS[(idx + (e.key === 'ArrowRight' ? 1 : TOOLS.length - 1)) % TOOLS.length], true);
      });
    });
    setTool(activeTool);

    const emptyState = (icon, text) => window.stateHtml({ icon, hint: text });
    const picker = (id, pool, search, meta, onSelect) => window.createGpuPicker({
      input: document.getElementById(id),
      list: document.getElementById(`${id}-list`),
      keepValue: true,
      pool,
      search,
      meta,
      onSelect
    });
    const cpuPool = () => CPUS;

    // ----- 1. Compatibilidad procesador ↔ placa -----
    const cp = {
      result: document.getElementById('mb-cp-result'),
      memField: document.getElementById('mb-cp-mem-field'),
      mem: document.getElementById('mb-cp-mem')
    };
    const cpuPicker = picker('mb-cp-cpu', cpuPool, cpuPickerSearch, cpuMeta, cpu => { picked.compatCpu = cpu; renderCompat(true); });
    const chipsetPicker = picker('mb-cp-chipset', () => ALL, searchMbs, mbMeta, c => { picked.compatChipset = c; renderCompat(true); });
    if (picked.compatCpu) cpuPicker.setValue(picked.compatCpu.name);
    if (picked.compatChipset) chipsetPicker.setValue(picked.compatChipset.name);
    bindSegmented(cp.mem, () => renderCompat(true));

    const CHECK_ICON = { ok: 'check', warn: 'alert', fail: 'close', info: 'alert' };
    function checkText(check, cpu, c) {
      const series = mbSeriesOf(cpu)[0] || cpu.arch;
      switch (check.id) {
        case 'socket':
          return check.status === 'ok' ? T('mb_tools.check_socket_ok', { socket: c.socket }) : T('mb_tools.check_socket_fail', { cpu: cpu.socket, board: c.socket });
        case 'chipset':
          if (!mbSeriesOf(cpu).length) return T('mb_tools.check_chipset_unknown', { chipset: c.name });
          return T(`mb_tools.check_chipset_${check.support}`, { chipset: c.name, series });
        case 'memory':
          if (check.status === 'fail') return T('mb_tools.check_mem_fail', { board: check.board.join(' / '), cpu: check.cpu.join(' / ') });
          return check.board.length > 1 ? T('mb_tools.check_mem_choose', { board: check.board.join(' / '), cpu: check.shared.join(' / ') }) : T('mb_tools.check_mem_ok', { mem: check.shared.join(' / ') });
        case 'oc':
          if (check.ocCpu === false) return T(check.ocMem ? 'mb_tools.check_oc_no_mem' : 'mb_tools.check_oc_no');
          return check.ocCpu ? T('mb_tools.check_oc_yes') : T('mb_tools.check_oc_unknown');
        default:
          return '';
      }
    }
    function renderCompat(userAction) {
      const cpu = picked.compatCpu;
      const c = picked.compatChipset;
      // Elegir la memoria de la placa solo tiene sentido si la plataforma admite dos tipos (LGA 1700)
      const memories = c ? memTypes(c) : [];
      cp.memField.hidden = memories.length < 2;
      if (!cpu || !c) { cp.result.innerHTML = emptyState(ICONS.search, T('mb_tools.compat_empty')); return; }
      const memory = memories.length > 1 ? checkedValue(cp.mem) : undefined;
      const result = mbCheckCompat(cpu, c, PLATFORMS, { memory: memory === 'any' ? undefined : memory });
      cp.result.innerHTML = `
        <div class="mb-verdict is-${result.status}" role="status">
          <span class="mb-verdict-icon" aria-hidden="true">${ICONS[CHECK_ICON[result.status]] || ''}</span>
          <div>
            <strong>${esc(T(`mb_tools.verdict_${result.status}`))}</strong>
            <span>${esc(cpu.name)} + ${esc(fullName(c))}</span>
          </div>
        </div>
        <ul class="mb-checks">
          ${result.checks.map(check => `
            <li class="mb-check is-${check.status}">
              <span class="mb-check-icon" aria-hidden="true">${ICONS[CHECK_ICON[check.status]] || ''}</span>
              <span><strong>${esc(T(`mb_tools.check_${check.id}`))}</strong> ${esc(checkText(check, cpu, c))}</span>
            </li>`).join('')}
        </ul>
        <p class="tool-note">${esc(T('mb_tools.compat_note'))}</p>`;
      if (userAction) track('tool', 'mb-compat');
    }

    // ----- 2. Procesadores que admite una placa -----
    const upResult = document.getElementById('mb-up-result');
    const upPicker = picker('mb-up-chipset', () => ALL, searchMbs, mbMeta, c => { picked.upgrade = c; renderUpgrade(true); });
    if (picked.upgrade) upPicker.setValue(picked.upgrade.name);
    function renderUpgrade(userAction) {
      const c = picked.upgrade;
      if (!c) { upResult.innerHTML = emptyState(ICONS.search, T('mb_tools.up_empty')); return; }
      const cpus = cpusFor(c);
      const group = status => cpus.filter(x => x.status === status).map(x => x.cpu).sort((a, b) => b.cores - a.cores || (b.boost || 0) - (a.boost || 0));
      const item = cpu => `
        <li class="tool-item">
          ${window.brandBadge(cpu)}
          <a class="tool-item-name" href="${esc(cpuHref(cpu))}">${esc(cpu.name)}</a>
          <span class="tool-item-vram">${cpu.cores}C / ${cpu.threads}T</span>
          <span class="tool-price">${esc((cpu.mem || []).join(' / '))}</span>
        </li>`;
      const section = (status, key) => {
        const list = group(status);
        return list.length ? `
          <h3 class="tool-subtitle">${esc(T(key))} <span class="tab-count">${list.length}</span></h3>
          <ul class="tool-list tool-list-compact">${list.map(item).join('')}</ul>` : '';
      };
      upResult.innerHTML = `
        <div class="tool-summary">
          ${window.brandBadge(c)}
          <div>
            <strong>${esc(fullName(c))}</strong>
            <span>${esc(T('mb.platform_line', { socket: c.socket, mem: memTypes(c).join(' / ') }))}</span>
          </div>
        </div>
        <h3 class="tool-subtitle">${esc(T('mb_tools.up_series'))}</h3>
        ${supportHtml(c)}
        ${cpus.length ? section('yes', 'mb_tools.up_native') + section('bios', 'mb_tools.up_bios') + section('beta', 'mb_tools.up_beta') : emptyState(ICONS.chip, T('mb_tools.up_none'))}
        <p class="tool-note">${esc(T('mb_tools.compat_note'))}</p>`;
      if (userAction) track('tool', 'mb-upgrade');
    }

    // Los textos se vuelven a pintar al cambiar de idioma (renderAll)
    window.pageRenderers.push(() => { renderCompat(false); renderUpgrade(false); });
  }
})();
