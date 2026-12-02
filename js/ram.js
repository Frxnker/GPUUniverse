// ===== MEMORIA RAM (pages/ram*.html) =====
// Catálogos de kits DDR5 y DDR4 (con la DDR3), ficha de cada kit (en el modal común), comparador, historia,
// herramientas (cuánta RAM, qué velocidad para tu procesador y tu placa, latencia real) y recomendador.
// Los datos salen de js/data-ram.js y, para enlazar con procesadores y placas, de js/data-cpu.js y
// js/data-mb.js (las páginas cargan los tres). Los filtros, la paginación y el modal son los de app.js, y
// el selector con autocompletado, los avisos y el copiado, los de features.js. Como mb.js, se ejecuta al
// final del <body>, antes de DOMContentLoaded: el estado de la URL ya está aplicado en el primer renderAll().
// Cada página lo dice en <body data-ram-page="…">: hub, ddr5, ddr4, compare, history o tools (la de
// aprender, «learn», solo carga js/learn-3d.js). features.js también lo mira para no mostrar en ellas la
// bandeja de comparación de GPU.
(function () {
  if (typeof RAM_KITS === 'undefined') return;

  const T = (key, vars) => window.tr(key, undefined, vars);
  const esc = s => window.escapeHtml(s);
  const ICONS = window.GPUIcons || {};
  const Progress = window.GPUProgress;
  const PAGE = document.body.dataset.ramPage || '';
  const lang = () => window.currentLang || 'es';
  const num = (v, digits = 1) => Number(v).toLocaleString(lang(), { maximumFractionDigits: digits });
  const track = (type, payload) => { if (Progress) Progress.track(type, payload); };
  window.gridLimits.ram = window.gridLimits.ram || 12;

  // ---------- Datos ----------
  const ALL = RAM_KITS;
  const findKit = part => ALL.find(k => k.part === part) || null;
  const BRAND = { corsair: 'Corsair', gskill: 'G.Skill', crucial: 'Crucial', amd: 'AMD', intel: 'Intel' };
  // Marca y nombre, sin repetir la marca cuando ya va en el nombre («Crucial Pro…»)
  const fullName = k => (BRAND[k.brand] && k.name.startsWith(BRAND[k.brand]) ? k.name : `${BRAND[k.brand] || ''} ${k.name}`.trim());
  const PLATFORMS = typeof CPU_PLATFORMS !== 'undefined' ? CPU_PLATFORMS : {};
  // Procesadores de sobremesa del catálogo de CPU (las plataformas workstation usan memoria registrada,
  // que no está en este catálogo)
  const CPUS = typeof DESKTOP_CPUS === 'undefined' ? [] : DESKTOP_CPUS.map(c => ({ ...c, segment: 'desktop' }));
  const findCpu = name => CPUS.find(c => c.name === name) || null;
  const CHIPSETS = typeof MB_CHIPSETS === 'undefined' ? [] : MB_CHIPSETS.filter(c => c.segment === 'desktop');
  const findChipset = name => CHIPSETS.find(c => c.name === name) || null;
  const chipsetDimms = c => c.dimms || (c.boards.length ? Math.max(...c.boards.map(b => b.dimms || 0)) : 0) || null;
  const capacity = ramCapacity;
  const latency = k => ramLatencyNs(k.cl, k.speed);
  const bandwidth = k => ramBandwidth(k.speed, 2);
  const typeOf = id => RAM_TYPES.find(t => t.name === id) || null;
  const pinsOf = k => {
    const t = typeOf(k.type);
    if (!t) return null;
    return k.form === 'sodimm' ? t.pins.sodimm : t.pins.dimm;
  };

  const normalize = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Búsqueda tolerante: "6000 cl30", "trident z5", "cmk32gx5", "ddr4 3200" o "corsair 64"
  function searchKits(query, pool = ALL, limit = 8) {
    const q = normalize(query).trim();
    if (!q) return [];
    const compactQ = q.replace(/[\s-]+/g, '');
    const tokens = q.split(/\s+/);
    const results = [];
    pool.forEach(k => {
      const name = normalize(fullName(k));
      const compactName = name.replace(/[\s-]+/g, '');
      const part = normalize(k.part).replace(/[\s-]+/g, '');
      const haystack = `${name} ${normalize(k.part)} ${k.brand} ${normalize(k.series)} ${k.type.toLowerCase()} ${k.speed} cl${k.cl} ${capacity(k)}gb ${capacity(k)} gb ${RAM_FORM_NAMES[k.form].toLowerCase()}`;
      let score;
      if (part === compactQ || compactName === compactQ) score = 100;
      else if (part.startsWith(compactQ) || compactName.startsWith(compactQ)) score = 80;
      else if (compactName.includes(compactQ) || part.includes(compactQ)) score = 60;
      else if (tokens.every(t => haystack.includes(t))) score = 40;
      else return;
      score -= (latency(k) || 20) / 1000 + name.length / 100000;
      results.push([score, k]);
    });
    return results.sort((a, b) => b[0] - a[0]).slice(0, limit).map(r => r[1]);
  }

  // ---------- Formato ----------
  const pending = () => `<span class="spec-pending" title="${esc(window.PENDING_TITLE())}">—</span>`;
  const specValue = text => (text === '—' || text === null || text === undefined ? pending() : esc(text));
  // Unidades traducidas (en francés, Go; en ruso, ГБ y нс)
  const GB = () => T('ram.unit_gb');
  const ns = v => (v ? `${num(v, 2)} ${T('ram.unit_ns')}` : '—');
  const gbs = v => (v ? `${num(v, 1)} ${T('ram.unit_gbs')}` : '—');
  const volts = v => (v ? `${num(v, 2)} V` : '—');
  const speedText = k => `${k.type}-${k.speed}`;
  const timingsText = k => k.timings || `CL${k.cl}`;
  const kitSize = k => `${capacity(k)} ${GB()} (${k.modules} × ${k.moduleGb} ${GB()})`;
  function profilesText(k) {
    const list = [];
    if (k.xmp) list.push(k.xmp === true ? 'Intel XMP' : `Intel XMP ${k.xmp}`);
    if (k.expo) list.push('AMD EXPO');
    return list.length ? list.join(' · ') : T('ram.profile_none');
  }
  const spdText = k => (k.spd ? [`${k.spd.speed} MT/s`, k.spd.cl ? `CL${k.spd.cl}` : '', volts(k.spd.voltage)].filter(Boolean).join(' · ') : '—');
  const formText = k => RAM_FORM_NAMES[k.form];
  const yesNo = v => (v === true ? T('mb.yes') : v === false ? T('mb.no') : '—');
  // Arranca a su velocidad sin activar perfiles (JEDEC)
  const isJedec = k => !!k.spd && k.spd.speed === k.speed;

  // Líneas resumen de los selectores con autocompletado (procesador, kit y chipset)
  const cpuMeta = c => [`${c.cores}C / ${c.threads}T`, c.socket, (c.mem || []).join(' / ')].join(' · ');
  const kitMeta = k => [formText(k), `${capacity(k)} ${GB()}`, `${k.speed} MT/s CL${k.cl}`].join(' · ');
  const chipsetMeta = c => [c.socket, (PLATFORMS[c.socket] || { memory: [] }).memory.join(' / ')].join(' · ');

  window.RAMData = { all: ALL, find: findKit, search: searchKits, fullName, latency, bandwidth };

  // ---------- Tarjeta del catálogo ----------
  function buildRamCard(k) {
    const spec = (label, text) => `<div class="spec-item"><label>${esc(label)}</label><span>${specValue(text)}</span></div>`;
    return `
      <article class="gpu-card ram-card reveal" data-open-ram="${esc(k.part)}">
        <div class="gpu-card-header">
          <div class="gpu-card-badges">
            ${window.brandBadge(k)}
            <span class="cpu-socket-tag">${esc(formText(k))}</span>
          </div>
        </div>
        <h3 class="gpu-name">${esc(k.name)}</h3>
        <div class="gpu-arch">${esc(k.part)}</div>
        <div class="gpu-specs">
          ${spec(T('ram.spec_speed'), `${k.speed} MT/s`)}
          ${spec(T('ram.spec_cl'), `CL${k.cl}`)}
          ${spec(T('ram.spec_latency'), ns(latency(k)))}
          ${spec(T('ram.spec_capacity'), `${k.modules} × ${k.moduleGb} ${GB()}`)}
        </div>
        <p class="cpu-card-platform">${esc(k.type)} · ${esc(volts(k.voltage))} · ${esc(profilesText(k))}</p>
        <div class="gpu-card-footer">
          <div class="mb-card-oc">${esc(isJedec(k) ? T('ram.jedec_short') : T('ram.oc_short'))}</div>
          <button type="button" class="gpu-card-more" aria-label="${esc(T('catalog.view_details'))}: ${esc(fullName(k))}">${esc(T('catalog.view_details'))} <span aria-hidden="true">→</span></button>
        </div>
      </article>`;
  }

  // ---------- Ficha (modal) ----------
  function sourcesHtml(k) {
    const own = { name: `${BRAND[k.brand]} — ${k.part}`, url: k.url };
    const items = [own, ...(k.src || []).map(key => RAM_SOURCES[key]), RAM_SOURCES.wikiCas].filter(s => s && /^https:\/\//.test(s.url))
      .map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.name)}</a></li>`);
    return `
      <details class="modal-sources">
        <summary>${esc(T('catalog.sources'))}</summary>
        <ul>${items.join('')}</ul>
        <p>${esc(T('catalog.reviewed', { date: window.formatDate(RAM_DATA_META.reviewed) }))}</p>
      </details>`;
  }

  // Plataformas de sobremesa que admiten el tipo de memoria del kit
  const platformsFor = k => Object.entries(PLATFORMS).filter(([, p]) => p.segment === 'desktop' && p.memory.includes(k.type)).map(([socket]) => socket);
  // Kits parecidos: mismo tipo y formato, la capacidad más cercana y después la latencia más cercana
  function similarKits(k) {
    return ALL.filter(x => x !== k && x.type === k.type && x.form === k.form)
      .map(x => ({ x, d: Math.abs(capacity(x) - capacity(k)) * 10 + Math.abs((latency(x) || 0) - (latency(k) || 0)) }))
      .sort((a, b) => a.d - b.d).slice(0, 4).map(o => o.x);
  }

  function openRamModal(part, trigger) {
    const k = findKit(part);
    const body = document.getElementById('modal-body');
    if (!k || !body) return;
    const item = (label, text, sub) => `<div class="modal-item"><label>${esc(label)}</label><span>${specValue(text)}${sub ? `<small class="modal-item-sub">${esc(sub)}</small>` : ''}</span></div>`;
    const platforms = platformsFor(k);
    const usage = k.form === 'sodimm' ? T('ram.form_use_sodimm') : platforms.join(' · ');
    const similar = similarKits(k);
    body.innerHTML = `
      <div class="modal-header">
        <div class="modal-badges">
          ${window.brandBadge(k)}
          <span class="cpu-socket-tag">${esc(k.type)} · ${esc(formText(k))}</span>
        </div>
        <h2 class="modal-title" id="modal-title">${esc(fullName(k))}</h2>
        <div class="modal-subtitle">${esc(k.part)} · ${esc(kitSize(k))}</div>
      </div>
      <div class="modal-grid">
        ${item(T('ram.capacity'), kitSize(k))}
        ${item(T('ram.speed'), `${k.speed} MT/s`, speedText(k))}
        ${item(T('ram.timings'), timingsText(k), k.timings ? T('ram.timings_sub') : T('ram.timings_cl_only'))}
        ${item(T('ram.latency'), ns(latency(k)), T('ram.latency_sub', { cl: k.cl, speed: k.speed }))}
        ${item(T('ram.bandwidth'), gbs(bandwidth(k)), T('ram.bandwidth_sub'))}
        ${item(T('ram.voltage'), volts(k.voltage))}
        ${item(T('ram.profiles'), profilesText(k))}
        ${item(T('ram.default'), spdText(k), k.spd ? T(isJedec(k) ? 'ram.default_same' : 'ram.default_sub') : T('ram.default_unclear'))}
        ${item(T('ram.form'), formText(k), pinsOf(k) ? T('ram.pins', { n: pinsOf(k) }) : '')}
        ${item(T('ram.rgb'), yesNo(k.rgb))}
        ${k.die ? item(T('ram.die'), `${k.die.join(' / ')} ${T('ram.unit_gbit')}`) : ''}
        ${item(T('ram.platforms'), usage || '—')}
      </div>
      <p class="tool-note">${esc(T(isJedec(k) ? 'ram.note_jedec' : 'ram.note_oc'))}</p>
      ${similar.length ? `
        <div class="modal-similar">
          <h3>${esc(T('ram.similar'))}</h3>
          <div class="similar-list">
            ${similar.map(x => `
              <button type="button" class="similar-item" data-open-ram="${esc(x.part)}">
                ${window.brandBadge(x)}
                <span class="similar-name">${esc(x.name)}</span>
                <span class="similar-meta">${esc(`${x.speed} MT/s · CL${x.cl} · ${ns(latency(x))}`)}</span>
              </button>`).join('')}
          </div>
        </div>` : ''}
      ${sourcesHtml(k)}
      <div class="modal-actions">
        <a class="btn-modal-compare" href="${window.pageHref('ram-compare')}?add=${encodeURIComponent(k.part)}">${ICONS.compare || ''}<span>${esc(T('catalog.compare'))}</span></a>
        <a class="btn-modal-secondary" href="${window.pageHref('ram-tools')}?kit=${encodeURIComponent(k.part)}#speed">${ICONS.chip || ''}<span>${esc(T('ram.check_cpu'))}</span></a>
      </div>`;
    window.showModal(trigger);
    track('ramView', k.part);
  }
  window.openRamModal = openRamModal;

  // Cualquier elemento con data-open-ram (tarjetas, listas, comparador) abre la ficha
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-ram]');
    if (!trigger || e.target.closest('.has-tooltip')) return;
    openRamModal(trigger.dataset.openRam, trigger);
  });
  // Enlace directo a un kit (?kit=CMK32GX5M2B6000C30). Se lee ya: el catálogo reescribe la URL. En las
  // herramientas el parámetro elige el kit (no abre la ficha)
  const deepLink = new URLSearchParams(window.location.search).get('kit');
  document.addEventListener('DOMContentLoaded', () => {
    if (deepLink && findKit(deepLink) && PAGE !== 'tools') openRamModal(deepLink);
  });

  // Grupo de botones tipo radio (role="radio" + data-value), como en las herramientas de placas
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
  window.pageRenderers.push(() => {
    document.querySelectorAll('[data-ram-data-note]').forEach(el => {
      el.textContent = T('ram.data_note', { date: window.formatDate(RAM_DATA_META.reviewed) });
    });
  });

  // =====================================================================
  // CATÁLOGOS (DDR5 y DDR4, que incluye la DDR3)
  // =====================================================================
  const grid = document.getElementById('ram-grid');
  if (grid && ['ddr5', 'ddr4'].includes(PAGE)) initCatalog(PAGE);

  function initCatalog(page) {
    const pool = ALL.filter(k => (page === 'ddr5' ? k.type === 'DDR5' : k.type !== 'DDR5'));
    const DEFAULTS = { brand: 'all', type: 'all', form: 'all', capacity: 'all', profile: 'all', rgb: 'all', sort: 'latency', sortDir: 'desc', search: '' };
    const FILTER_KEYS = ['brand', 'type', 'form', 'capacity', 'profile', 'rgb', 'sort'];
    const COUNTED = ['brand', 'type', 'form', 'capacity', 'profile', 'rgb'];
    Object.assign(window.activeFilters, DEFAULTS);

    const searchInput = document.getElementById('ram-search');
    const searchField = document.getElementById('search-field');
    const filtersPanel = document.getElementById('catalog-filters');
    const filtersToggle = document.getElementById('filters-toggle');
    const filtersBadge = document.getElementById('filters-badge');
    const resetBtn = document.getElementById('btn-reset');
    const resultsCount = document.getElementById('results-count');

    function applyFilters(list) {
      const f = window.activeFilters;
      const found = f.search ? new Set(searchKits(f.search, list, list.length)) : null;
      return list.filter(k => {
        if (found && !found.has(k)) return false;
        if (f.brand !== 'all' && k.brand !== f.brand) return false;
        if (f.type !== 'all' && k.type !== f.type) return false;
        if (f.form !== 'all' && k.form !== f.form) return false;
        if (f.capacity !== 'all' && capacity(k) !== Number(f.capacity)) return false;
        if (f.profile === 'xmp' && !k.xmp) return false;
        if (f.profile === 'expo' && !k.expo) return false;
        if (f.profile === 'none' && (k.xmp || k.expo)) return false;
        if (f.rgb !== 'all' && k.rgb !== (f.rgb === 'yes')) return false;
        return true;
      });
    }
    // Como en app.js, «desc» es «lo mejor primero»: en la latencia, la más baja (por eso va en negativo)
    const SORT = { latency: k => -latency(k), speed: k => k.speed, capacity, bandwidth };
    function sortKits(list, by, dir) {
      const key = SORT[by] || SORT.latency;
      const sign = dir === 'asc' ? 1 : -1;
      return [...list].sort((a, b) => sign * (key(a) - key(b)) || a.name.localeCompare(b.name));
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

    // URL compartible (?q=6000&brand=gskill&capacity=32…)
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
      const list = sortKits(applyFilters(pool), f.sort, f.sortDir);
      renderWithPagination(grid, list, 'ram', buildRamCard, { loadMore: T('ram.load_more'), noResults: T('ram.no_results') });
      const shown = Math.min(list.length, window.gridLimits.ram);
      resultsCount.innerHTML = list.length ? T('ram.showing', { shown, total: list.length }) : '';
      const active = countActive();
      filtersBadge.hidden = active === 0;
      filtersBadge.textContent = active;
      resetBtn.hidden = isDefault();
      writeStateToUrl();
    });

    // Cabecera: cifras calculadas a partir de los datos
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('ram-stat-count', pool.length);
    setText('ram-stat-brands', new Set(pool.map(k => k.brand)).size);
    setText('ram-stat-fastest', `${Math.max(...pool.map(k => k.speed))} MT/s`);
    window.pageRenderers.push(() => setText('ram-stat-latency', ns(Math.min(...pool.map(latency)))));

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
  // RESUMEN (ram.html): cifras, generaciones, formatos, perfiles y recomendador
  // =====================================================================
  if (PAGE === 'hub') {
    const setText = (selector, text) => document.querySelectorAll(selector).forEach(el => { el.textContent = text; });
    setText('[data-ram-stat="kits"]', ALL.length);
    setText('[data-ram-stat="brands"]', new Set(ALL.map(k => k.brand)).size);
    setText('[data-ram-stat="types"]', new Set(ALL.map(k => k.type)).size);
    window.pageRenderers.push(() => setText('[data-ram-stat="reviewed"]', window.formatLaunch({ launch: RAM_DATA_META.reviewed.slice(0, 7) })));

    // Generaciones: tabla con lo que fija cada estándar
    const gens = document.getElementById('ram-generations');
    if (gens) {
      window.pageRenderers.push(() => {
        // Una latencia estándar por línea (la tabla no parte las cifras: en móvil se desplaza)
        // (sin el nombre de la generación, que ya está en la cabecera: «3200AA CL22 (13,75 ns)»)
        const jedec = t => (t.jedec.length ? t.jedec.map(j => `${j.bin ? j.bin.replace(`${t.name}-`, '') : j.speed} CL${j.cl} (${ns(ramLatencyNs(j.cl, j.speed))})`) : '—');
        const cell = v => (Array.isArray(v) ? v.map(line => `<span class="ram-gen-line">${esc(line)}</span>`).join('') : specValue(v));
        const rows = [
          [T('ram.gen_year'), t => String(t.year)],
          [T('ram.gen_speeds'), t => `${t.mts[0]}–${t.mts[1]} MT/s`],
          [T('ram.voltage'), t => t.voltage.map(v => `${num(v, 2)} V`).join(' / ')],
          [T('ram.gen_pins'), t => `${t.pins.dimm} · ${t.pins.sodimm}`],
          [T('ram.gen_prefetch'), t => t.prefetch || '—'],
          [T('ram.gen_bandwidth'), t => (t.bandwidth ? `${num(t.bandwidth[0], 1)}–${num(t.bandwidth[1], 1)} ${T('ram.unit_gbs')}` : '—')],
          [T('ram.gen_jedec'), jedec]
        ];
        gens.innerHTML = `
          <caption class="visually-hidden">${esc(T('ram.gen_title'))} ${esc(T('ram.gen_title_hl'))}</caption>
          <thead><tr><th scope="col"><span class="visually-hidden">${esc(T('ram.gen_col'))}</span></th>${RAM_TYPES.map(t => `<th scope="col">${esc(t.name)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(([label, fn]) => `<tr><th scope="row">${esc(label)}</th>${RAM_TYPES.map(t => `<td>${cell(fn(t))}</td>`).join('')}</tr>`).join('')}</tbody>`;
      });
    }

    // Formatos de módulo
    const formats = document.getElementById('ram-formats');
    if (formats) {
      window.pageRenderers.push(() => {
        formats.innerHTML = RAM_FORMATS.map(f => `
          <article class="mb-format ram-format">
            <div class="ram-format-art ram-format-${f.id}" aria-hidden="true"><span></span></div>
            <h3>${esc(f.name)}</h3>
            <p class="mb-format-note">${esc(T(`ram.format_${f.id}_desc`))}</p>
            <dl class="mb-format-facts">
              ${f.facts.map(([key, value, unit, note]) => `<div><dt>${esc(T(`ram.fact_${key}`))}${note ? ` (${esc(note)})` : ''}</dt><dd>${esc(`${typeof value === 'number' && key !== 'since' ? num(value, 2) : value}${unit ? ` ${unit}` : ''}`)}</dd></div>`).join('')}
            </dl>
          </article>`).join('');
      });
    }
  }

  // ----- Recomendador «¿Qué RAM elegir?» -----
  // cpu: nombre del procesador · use: gaming | basic | dev | create | ai · rgb: yes | no | any
  // Solo kits que pasan la comprobación con el procesador (tipo, formato y memoria máxima), con al menos la
  // capacidad que recomiendan los programas de ese uso. Orden: la capacidad justa primero; en uso básico,
  // los que arrancan a su velocidad sin perfiles (JEDEC); después el perfil de la plataforma (EXPO en AMD,
  // XMP en Intel) y la menor latencia real.
  function recommend({ cpu: cpuName, use, rgb = 'any' }) {
    const cpu = findCpu(cpuName);
    if (!cpu) return [];
    const types = ramCpuMemory(cpu);
    const need = ramNeed([use], types.includes('DDR5') ? 'DDR5' : types[0]);
    const target = need ? need.target : 0;
    const official = type => ramOfficialSpeed(cpu, { type }).speed;
    return ALL
      .filter(k => k.form !== 'sodimm' && types.includes(k.type) && capacity(k) >= target && (rgb === 'any' || k.rgb === (rgb === 'yes')))
      .map(k => ({ k, check: ramCheckCompat(k, cpu, PLATFORMS) }))
      .filter(({ check }) => check.status === 'ok')
      .map(({ k, check }) => {
        const profileMatch = cpu.brand === 'amd' ? !!k.expo : !!k.xmp;
        const size = need && need.kit ? need.kit : target;
        // La capacidad justa suma; pasarse, resta poco a poco. En uso básico, mejor sin perfiles (JEDEC)
        const total = (capacity(k) === size ? 30 : -(capacity(k) - size) / 8) +
          (use === 'basic' && isJedec(k) ? 40 : 0) +
          (profileMatch ? 15 : 0) +
          (types[0] === k.type ? 10 : 0) -
          (latency(k) || 20);
        const reasons = [];
        reasons.push({ key: 'ram_quiz.why_capacity', vars: { gb: capacity(k), by: need ? need.by[0] : '' } });
        if (use === 'basic' && isJedec(k)) reasons.push({ key: 'ram_quiz.why_jedec' });
        else if (k.speed > (official(k.type) || 0)) {
          // El perfil que lleva el kit: EXPO en AMD si lo tiene; si no, XMP (las placas AMD también lo leen)
          const viaExpo = k.expo && (cpu.brand === 'amd' || !k.xmp);
          reasons.push({ key: viaExpo ? 'ram_quiz.why_expo' : 'ram_quiz.why_xmp', vars: { official: official(k.type) } });
        }
        reasons.push({ key: 'ram_quiz.why_latency', vars: { ns: num(latency(k), 2) } });
        return { kit: k, check, reasons: reasons.slice(0, 3), total };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);
  }
  window.RAMQuiz = { recommend };

  const quizBox = document.getElementById('ram-quiz-box');
  if (quizBox) {
    const STEP_AFTER = { cpu: 'ram-step-2', use: 'ram-step-3', rgb: 'ram-quiz-results' };
    let answers = { cpu: '', use: '', rgb: '' };
    const quizInput = document.getElementById('ram-quiz-cpu');
    const showStep = id => {
      quizBox.querySelectorAll('.quiz-step').forEach(step => step.classList.toggle('active', step.id === id));
      // En la primera pregunta el foco va al campo; en las demás, al título
      if (id === 'ram-step-1') { quizInput.focus({ preventScroll: true }); return; }
      const heading = document.getElementById(id).querySelector('h3');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    };
    const renderQuizResults = () => {
      const container = document.getElementById('ram-quiz-recommendations');
      const results = recommend(answers);
      const cpu = findCpu(answers.cpu);
      const need = cpu ? ramNeed([answers.use]) : null;
      container.innerHTML = results.length
        ? `<p class="mb-quiz-summary">${esc(cpu ? `${cpu.name} · ${ramCpuMemory(cpu).join(' / ')}` : '')}${need ? ` · ${esc(T('ram_quiz.summary_need', { gb: need.target }))}` : ''}${cpu && ramCpuMemory(cpu).length > 1 ? ` · ${esc(T('ram_quiz.summary_two_types'))}` : ''}</p>` +
          results.map(({ kit: k, reasons }) => `
          <button type="button" class="rec-card" data-open-ram="${esc(k.part)}">
            <span class="rec-tag">${esc(BRAND[k.brand])}</span>
            <span class="rec-name">${esc(k.name)}</span>
            <span class="rec-arch">${esc(`${k.part} · ${formText(k)}`)}</span>
            ${reasons.map(r => `<span class="rec-arch">${esc(T(r.key, r.vars))}</span>`).join('')}
          </button>`).join('')
        : window.stateHtml({ icon: ICONS.target || '', hint: T(answers.rgb === 'any' ? 'ram_quiz.no_results' : 'ram_quiz.no_results_rgb') });
      track('quiz', 'ram');
    };
    // Paso 1: el procesador, con el mismo selector con autocompletado del resto de la web
    window.createGpuPicker({
      input: quizInput,
      list: document.getElementById('ram-quiz-cpu-list'),
      keepValue: true,
      pool: () => CPUS,
      search: searchCpuNames,
      meta: cpuMeta,
      onSelect: cpu => {
        answers.cpu = cpu.name;
        showStep(STEP_AFTER.cpu);
      }
    });
    quizBox.addEventListener('click', e => {
      if (e.target.closest('[data-quiz-start]')) { showStep('ram-step-1'); return; }
      const option = e.target.closest('[data-quiz-key]');
      if (option && option.dataset.quizKey in STEP_AFTER) {
        answers[option.dataset.quizKey] = option.dataset.quizValue;
        const next = STEP_AFTER[option.dataset.quizKey];
        if (next === 'ram-quiz-results') renderQuizResults();
        showStep(next);
        return;
      }
      if (e.target.closest('[data-quiz-reset]')) {
        answers = { cpu: '', use: '', rgb: '' };
        quizInput.value = '';
        showStep('ram-quiz-intro');
      }
    });
  }

  // Búsqueda de procesadores (las páginas de RAM no cargan js/cpu.js): la misma puntuación que la de CPU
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
  // Chipsets de sobremesa (para las herramientas): por nombre, zócalo o placa de ejemplo
  function searchChipsets(query, pool = CHIPSETS, limit = 8) {
    const q = normalize(query).trim().replace(/[\s-]+/g, '');
    if (!q) return [];
    // Primero el nombre exacto («b650» es el B650, no el B650E), después los que empiezan igual y el más corto
    const rank = c => { const n = normalize(c.name).replace(/[\s-]+/g, ''); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
    return pool.filter(c => normalize(`${c.name} ${c.socket} ${c.boards.map(b => b.name).join(' ')}`).replace(/[\s-]+/g, '').includes(q))
      .sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length || (b.year || 0) - (a.year || 0))
      .slice(0, limit);
  }

  // =====================================================================
  // COMPARADOR (hasta 4 kits)
  // =====================================================================
  // La lista se guarda en siliconhub-ram-compare (aparte de las de GPU, CPU y placas). ?kits=a,b comparte
  // la comparación; ?add=a la añade a la lista guardada (botón «Comparar» de la ficha).
  const cmpTable = document.getElementById('ram-compare-table');
  if (cmpTable) initCompare();

  function initCompare() {
    const STORE_KEY = 'siliconhub-ram-compare';
    const MAX = 4;
    const els = {
      input: document.getElementById('ram-compare-input'),
      list: document.getElementById('ram-compare-list'),
      slots: document.getElementById('ram-compare-slots'),
      chips: document.getElementById('ram-compare-chips'),
      presets: document.getElementById('ram-compare-presets'),
      empty: document.getElementById('ram-compare-empty'),
      results: document.getElementById('ram-compare-results'),
      verdict: document.getElementById('ram-compare-verdict'),
      metrics: document.getElementById('ram-compare-metrics'),
      canvas: document.getElementById('ram-chart'),
      share: document.getElementById('ram-compare-share'),
      clear: document.getElementById('ram-compare-clear')
    };
    // Duelos: la misma velocidad en dos marcas, JEDEC frente a overclocking, DDR4 frente a DDR5, dos
    // CUDIMM y tres generaciones
    const PRESETS = [
      ['CMK32GX5M2B6000C30', 'F5-6000J3038F16GX2-TZ5NR'],
      ['CT2K16G56C46U5', 'CP2K16G60C36U5B'],
      ['CMK32GX4M2E3200C16', 'CMK32GX5M2B6000C30'],
      ['CMKC48GX5M2X8200C40', 'F5-8200C4052G24GX2-TZ5CRK'],
      ['F3-1600C9D-16GXM', 'F4-3200C16D-32GVK', 'F5-6000J3038F16GX2-TZ5NR']
    ];

    // Lista guardada: solo kits que existen, sin repetir y como mucho 4
    const clean = parts => [...new Set((Array.isArray(parts) ? parts : []).filter(p => typeof p === 'string' && findKit(p)))].slice(0, MAX);
    function load() {
      try { return clean(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch (e) { return []; }
    }
    let list = load();
    function save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* sin persistencia */ }
    }
    const resolve = part => findKit(part) || findKit(String(part).toUpperCase()) || searchKits(part, ALL, 1)[0] || null;

    // Lista inicial: ?kits= > lista guardada (+ ?add=) > duelo por defecto
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('kits') || '').split(',').map(n => resolve(n.trim())).filter(Boolean).map(k => k.part);
    if (fromUrl.length) list = clean(fromUrl);
    const added = params.get('add') && resolve(params.get('add'));
    if (added && !list.includes(added.part)) list = clean([...list.slice(0, MAX - 1), added.part]);
    if (!list.length) list = [...PRESETS[0]];
    save();

    const selected = () => list.map(findKit).filter(Boolean);
    const setList = parts => { list = clean(parts); save(); window.renderAll(); };

    const value = v => (Number.isFinite(v) && v > 0 ? v : 0);
    const METRICS = [
      { id: 'latency', key: 'ram_cmp.m_latency', value: k => value(latency(k)), fmt: v => num(v, 2), unitKey: 'ram.unit_ns', higher: false },
      { id: 'speed', key: 'ram_cmp.m_speed', value: k => value(k.speed), fmt: v => num(v, 0), unit: 'MT/s', higher: true },
      { id: 'bandwidth', key: 'ram_cmp.m_bandwidth', value: k => value(bandwidth(k)), fmt: v => num(v, 1), unitKey: 'ram.unit_gbs', higher: true },
      { id: 'capacity', key: 'ram_cmp.m_capacity', value: k => value(capacity(k)), fmt: v => num(v, 0), unitKey: 'ram.unit_gb', higher: true },
      { id: 'cl', key: 'ram_cmp.m_cl', value: k => value(k.cl), fmt: v => num(v, 0), higher: false },
      { id: 'voltage', key: 'ram_cmp.m_voltage', value: k => value(k.voltage), fmt: v => num(v, 2), unit: 'V', higher: false }
    ];
    const metricById = id => METRICS.find(m => m.id === id);
    const unitOf = m => (m.unitKey ? T(m.unitKey) : m.unit || '');
    let metric = 'latency';

    window.createGpuPicker({
      input: els.input,
      list: els.list,
      pool: () => ALL,
      search: searchKits,
      meta: kitMeta,
      exclude: k => list.includes(k.part),
      onSelect: k => {
        if (list.length >= MAX) {
          window.showToast({ icon: ICONS.compare, tone: 'warning', text: T('ram_cmp.full') });
        } else {
          setList([...list, k.part]);
        }
        els.input.focus();
      }
    });

    function renderChips(kits) {
      els.slots.textContent = T('compare2.slots', { n: kits.length, max: MAX });
      const chips = kits.map(k => `
        <li class="compare-chip brand-line-${k.brand}">
          <button type="button" class="compare-chip-main" data-open-ram="${esc(k.part)}">
            ${window.brandBadge(k)}
            <span class="compare-chip-name">${esc(k.name)}</span>
            <span class="compare-chip-meta">${esc(k.part)}</span>
          </button>
          <button type="button" class="icon-btn" data-ram-remove="${esc(k.part)}" aria-label="${esc(T('fx.remove'))}: ${esc(k.name)}" title="${esc(T('fx.remove'))}">${ICONS.close}</button>
        </li>`);
      for (let i = kits.length; i < MAX; i++) {
        chips.push(`<li class="compare-chip compare-chip-empty"><button type="button" data-ram-focus>${ICONS.search}<span>${esc(T('ram_cmp.add_slot'))}</span></button></li>`);
      }
      els.chips.innerHTML = chips.join('');
      els.input.disabled = kits.length >= MAX;
      els.input.placeholder = kits.length >= MAX ? T('compare2.full_placeholder', { max: MAX }) : T('ram_cmp.add_placeholder');
    }

    function renderPresets() {
      const current = [...list].sort().join('|');
      els.presets.innerHTML = PRESETS.map((group, i) => {
        const active = [...group].sort().join('|') === current;
        const label = group.map(p => { const k = findKit(p); return `${BRAND[k.brand]} ${k.type}-${k.speed} CL${k.cl}`; });
        return `<button type="button" class="preset-btn" data-ram-preset="${i}" aria-pressed="${active}">${label.map(n => esc(n)).join(' <span>vs</span> ')}</button>`;
      }).join('');
    }

    // Tarjeta del veredicto: ganador y diferencia con el segundo (más o menos, según la métrica)
    function verdictCard(labelKey, icon, kits, m) {
      const scored = kits.map(k => ({ k, v: m.value(k) })).filter(x => x.v > 0)
        .sort((a, b) => (m.higher ? b.v - a.v : a.v - b.v));
      if (scored.length < 2) return '';
      const [first, second] = scored;
      const pct = Math.round(m.higher ? (first.v / second.v - 1) * 100 : (1 - first.v / second.v) * 100);
      const detail = pct <= 0
        ? T('compare2.d_tie', { name: esc(second.k.name) })
        : T(m.higher ? 'compare2.d_more' : 'cpu_cmp.d_less', { pct, name: esc(second.k.name) });
      return `
        <article class="verdict-card">
          <span class="verdict-icon">${ICONS[icon] || ''}</span>
          <span class="verdict-label">${esc(T(labelKey))}</span>
          <strong class="verdict-winner">${esc(fullName(first.k))}</strong>
          <span class="verdict-detail">${esc(`${m.fmt(first.v)}${unitOf(m) ? ` ${unitOf(m)}` : ''}`)} · ${detail}</span>
        </article>`;
    }
    function renderVerdict(kits) {
      els.verdict.innerHTML = [
        verdictCard('ram_cmp.lowest_latency', 'bolt', kits, metricById('latency')),
        verdictCard('ram_cmp.most_bandwidth', 'grid', kits, metricById('bandwidth')),
        verdictCard('ram_cmp.most_capacity', 'chip', kits, metricById('capacity')),
        verdictCard('ram_cmp.lowest_voltage', 'sparkle', kits, metricById('voltage'))
      ].join('');
    }

    function renderMetricButtons(kits) {
      const available = METRICS.filter(m => kits.filter(k => m.value(k) > 0).length >= 2);
      if (!available.some(m => m.id === metric)) metric = available.length ? available[0].id : 'latency';
      els.metrics.innerHTML = METRICS.map(m => {
        const ok = available.includes(m);
        return `<button type="button" role="radio" class="segmented-btn" data-ram-metric="${m.id}" aria-checked="${m.id === metric}" ${ok ? '' : 'disabled'}>${esc(T(m.key))}</button>`;
      }).join('');
    }

    // Especificaciones en filas y kits en columnas; se marca el mejor valor de cada fila con métrica
    function renderTable(kits) {
      const bestIndex = (values, higher) => {
        const valid = values.map((v, i) => [v, i]).filter(([v]) => v > 0);
        if (valid.length < 2) return -1;
        const target = higher ? Math.max(...valid.map(x => x[0])) : Math.min(...valid.map(x => x[0]));
        const winners = valid.filter(([v]) => v === target);
        return winners.length === valid.length ? -1 : winners[0][1];
      };
      const metricRow = (id, label, cellFn) => {
        const m = metricById(id);
        return { label: esc(label), cells: kits.map(cellFn), best: bestIndex(kits.map(m.value), m.higher), lower: !m.higher };
      };
      const textRow = (label, cellFn) => ({ label: esc(label), cells: kits.map(k => specValue(cellFn(k))), best: -1 });
      const rows = [
        textRow(T('ram.part'), k => k.part),
        textRow(T('ram.type'), k => k.type),
        textRow(T('ram.form'), formText),
        metricRow('capacity', T('ram.capacity'), k => specValue(kitSize(k))),
        metricRow('speed', T('ram.speed'), k => specValue(`${k.speed} MT/s`)),
        metricRow('cl', T('ram.spec_cl'), k => specValue(`CL${k.cl}`)),
        textRow(T('ram.timings'), k => k.timings || '—'),
        metricRow('latency', T('ram.latency'), k => specValue(ns(latency(k)))),
        metricRow('bandwidth', T('ram.bandwidth'), k => specValue(gbs(bandwidth(k)))),
        metricRow('voltage', T('ram.voltage'), k => specValue(volts(k.voltage))),
        textRow(T('ram.profiles'), profilesText),
        textRow(T('ram.default'), spdText),
        textRow(T('ram.rgb'), k => yesNo(k.rgb))
      ];
      cmpTable.innerHTML = `
        <caption class="visually-hidden">${esc(T('ram_cmp.title'))} ${esc(T('ram_cmp.title_hl'))}</caption>
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">${esc(T('comp.ram_short'))}</span></th>
            ${kits.map(k => `<th scope="col" class="brand-top-${k.brand}">${window.brandBadge(k)}<button type="button" class="spec-gpu-name" data-open-ram="${esc(k.part)}">${esc(k.name)}</button></th>`).join('')}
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

    // Gráfica de barras de la métrica elegida (mismo dibujo que los comparadores de CPU y placas)
    const BRAND_COLORS = { corsair: '232,190,0', gskill: '238,90,50', crucial: '40,170,220' };
    function renderChart() {
      const kits = selected();
      if (!els.canvas || kits.length < 2 || els.results.hidden) return;
      const m = metricById(metric);
      const values = kits.map(m.value);
      const { ctx, width, height } = fitCanvas(els.canvas, 300);
      const compact = width < 440;
      const padding = compact ? { top: 30, right: 12, bottom: 64, left: 48 } : { top: 30, right: 40, bottom: 70, left: 80 };
      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;
      const maxVal = Math.max(...values, 1) * 1.08;
      const gap = chartW / kits.length;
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
      ctx.fillText(`${T(m.key)}${unitOf(m) ? ` (${unitOf(m)})` : ''}`, 0, 0);
      ctx.restore();
      values.forEach((val, i) => {
        const x = padding.left + gap * i + (gap - barW) / 2;
        const barH = (val / maxVal) * chartH;
        const y = padding.top + chartH - barH;
        const rgb = BRAND_COLORS[kits[i].brand] || '120,120,120';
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
        ctx.fillText(val ? `${m.fmt(val)}${unitOf(m) ? ` ${unitOf(m)}` : ''}` : '—', x + barW / 2, y - 8);
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.72)';
        ctx.font = `${compact ? 10 : 11}px 'IBM Plex Sans', sans-serif`;
        const labelY = padding.top + chartH + 20;
        ctx.fillText(BRAND[kits[i].brand], x + barW / 2, labelY);
        ctx.fillText(`${kits[i].type}-${kits[i].speed}`, x + barW / 2, labelY + 14);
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
      const kits = selected();
      renderChips(kits);
      renderPresets();
      const enough = kits.length >= 2;
      els.empty.hidden = enough;
      els.results.hidden = !enough;
      if (enough) {
        renderVerdict(kits);
        renderMetricButtons(kits);
        renderTable(kits);
        renderChart();
        clearTimeout(trackTimer);
        trackTimer = setTimeout(() => track('ramCompare', kits.map(k => k.part)), 600);
      }
      // La URL refleja la comparación para poder compartirla
      const url = new URL(window.location.href);
      url.searchParams.delete('add');
      if (kits.length) url.searchParams.set('kits', kits.map(k => k.part).join(','));
      else url.searchParams.delete('kits');
      history.replaceState(null, '', url.pathname + url.search.replace(/%2C/g, ',') + url.hash);
    });

    document.addEventListener('click', e => {
      const rm = e.target.closest('[data-ram-remove]');
      if (rm) { setList(list.filter(n => n !== rm.dataset.ramRemove)); els.input.focus(); return; }
      if (e.target.closest('[data-ram-focus]')) { els.input.focus(); return; }
      const preset = e.target.closest('[data-ram-preset]');
      if (preset) { setList(PRESETS[Number(preset.dataset.ramPreset)]); return; }
      const metricBtn = e.target.closest('[data-ram-metric]');
      if (metricBtn && !metricBtn.disabled) {
        metric = metricBtn.dataset.ramMetric;
        els.metrics.querySelectorAll('[data-ram-metric]').forEach(b => b.setAttribute('aria-checked', b === metricBtn));
        renderChart();
      }
    });
    // Flechas izquierda/derecha entre métricas (patrón de grupo de radio)
    els.metrics.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const buttons = [...els.metrics.querySelectorAll('[data-ram-metric]:not([disabled])')];
      const idx = buttons.findIndex(b => b.dataset.ramMetric === metric);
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
  const timeline = document.getElementById('ram-timeline');
  const hof = document.getElementById('ram-hof-grid');
  if (timeline || hof) {
    window.pageRenderers.push(() => {
      if (timeline) {
        timeline.innerHTML = RAM_TIMELINE.map(item => `
          <div class="timeline-item reveal">
            <div class="timeline-dot"></div>
            <div class="timeline-year">${esc(item.year)}</div>
            <h2>${esc(item.title)}</h2>
            <p>${esc(window.localText(item.desc))}</p>
          </div>`).join('');
        timeline.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
      }
      if (hof) {
        // Sin fotos: un módulo dibujado con CSS con el nombre en su etiqueta
        hof.innerHTML = RAM_HALL_OF_FAME.map(item => `
          <article class="hof-card">
            <div class="hof-img-wrapper hof-chip-wrap">
              <div class="ram-art" aria-hidden="true"><span class="ram-art-chips"></span><span class="ram-art-label">${esc(item.label)}</span><span class="ram-art-pins"></span></div>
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
  // HERRAMIENTAS: cuánta RAM, qué velocidad para tu procesador y tu placa, latencia real
  // =====================================================================
  // Comprobaciones con nombres (las usan las pruebas y las usará «Monta tu PC»)
  window.RAMCompat = {
    check(part, cpuName, options = {}) {
      const kit = findKit(part);
      const cpu = findCpu(cpuName);
      if (!kit || !cpu) return null;
      const chipset = options.chipset ? findChipset(options.chipset) : null;
      return ramCheckCompat(kit, cpu, PLATFORMS, { ...options, slots: chipset ? chipsetDimms(chipset) : options.slots, ocMem: chipset ? chipset.ocMem : options.ocMem });
    },
    official: (cpuName, options) => (findCpu(cpuName) ? ramOfficialSpeed(findCpu(cpuName), options) : null),
    need: ramNeed
  };

  const toolsRoot = document.getElementById('ram-tools');
  if (toolsRoot) initTools();

  function initTools() {
    const TOOLS = ['need', 'speed', 'latency'];
    let activeTool = TOOLS.includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'need';
    const params = new URLSearchParams(window.location.search);
    const picked = {
      cpu: findCpu(params.get('cpu')) || null,
      chipset: findChipset(params.get('chipset')) || null,
      kit: findKit(params.get('kit')) || null
    };

    function setTool(id, focus = false) {
      activeTool = id;
      TOOLS.forEach(t => {
        const tab = document.getElementById(`tab-ram-${t}`);
        tab.setAttribute('aria-selected', t === id);
        tab.tabIndex = t === id ? 0 : -1;
        document.getElementById(`panel-ram-${t}`).hidden = t !== id;
      });
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
      if (focus) document.getElementById(`tab-ram-${id}`).focus();
    }
    document.querySelectorAll('[data-ram-tool-tab]').forEach(tab => {
      tab.addEventListener('click', () => setTool(tab.dataset.ramToolTab));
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
    const sourceLinks = keys => keys.map(key => RAM_SOURCES[key]).filter(Boolean)
      .map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.name)}</a>`).join(' · ');

    // ----- 1. ¿Cuánta RAM necesitas? -----
    const needEls = {
      uses: document.getElementById('ram-need-uses'),
      type: document.getElementById('ram-need-type'),
      result: document.getElementById('ram-need-result')
    };
    const selectedUses = () => [...needEls.uses.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.use);
    const gbOrDash = v => (v ? `${v} ${GB()}` : '—');
    needEls.uses.addEventListener('click', e => {
      const btn = e.target.closest('[data-use]');
      if (!btn) return;
      btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true');
      renderNeed(true);
    });
    bindSegmented(needEls.type, () => renderNeed(true));
    function renderNeed(userAction) {
      const uses = selectedUses();
      const type = checkedValue(needEls.type) || 'DDR5';
      const need = uses.length ? ramNeed(uses, type) : null;
      if (!need) { needEls.result.innerHTML = emptyState(ICONS.search, T('ram_tools.need_empty')); return; }
      const kits = need.kit ? ALL.filter(k => k.type === type && k.form !== 'sodimm' && capacity(k) === need.kit).sort((a, b) => latency(a) - latency(b)).slice(0, 4) : [];
      needEls.result.innerHTML = `
        <div class="mb-verdict is-ok" role="status">
          <span class="mb-verdict-icon" aria-hidden="true">${ICONS.chip || ''}</span>
          <div>
            <strong>${esc(need.kit ? T('ram_tools.need_kit', { gb: need.kit, type }) : T('ram_tools.need_kit_none', { gb: need.target }))}</strong>
            <span>${esc(T('ram_tools.need_line', { min: gbOrDash(need.min), rec: gbOrDash(need.rec) }))}</span>
          </div>
        </div>
        <ul class="tool-list tool-list-compact ram-rows ram-apps">
          ${need.apps.map(a => `
            <li class="tool-item">
              <span class="tool-item-name">${esc(a.name)}</span>
              <span class="tool-item-vram">${esc(T('ram_tools.need_min', { gb: gbOrDash(a.min) }))}</span>
              <span class="tool-item-vram">${esc(T('ram_tools.need_rec', { gb: gbOrDash(a.rec) }))}</span>
            </li>`).join('')}
        </ul>
        <p class="tool-note">${esc(T('ram_tools.need_note'))} ${sourceLinks([...new Set(need.apps.flatMap(a => a.src))])}</p>
        ${kits.length ? `
          <h3 class="tool-subtitle">${esc(T('ram_tools.need_kits', { gb: need.kit }))}</h3>
          <div class="similar-list">${kits.map(k => `
            <button type="button" class="similar-item" data-open-ram="${esc(k.part)}">
              ${window.brandBadge(k)}
              <span class="similar-name">${esc(k.name)}</span>
              <span class="similar-meta">${esc(`${k.speed} MT/s · CL${k.cl} · ${ns(latency(k))}`)}</span>
            </button>`).join('')}</div>` : ''}`;
      if (userAction) track('tool', 'ram-need');
    }

    // ----- 2. Velocidad para tu procesador y tu placa (y comprobación de un kit) -----
    const sp = {
      result: document.getElementById('ram-sp-result'),
      modules: document.getElementById('ram-sp-modules'),
      memField: document.getElementById('ram-sp-mem-field'),
      mem: document.getElementById('ram-sp-mem')
    };
    const cpuPicker = picker('ram-sp-cpu', () => CPUS, searchCpuNames, cpuMeta, cpu => {
      picked.cpu = cpu;
      // Un chipset de otro zócalo deja de valer
      if (picked.chipset && picked.chipset.socket !== cpu.socket) { picked.chipset = null; chipsetPicker.setValue(''); }
      renderSpeed(true);
    });
    const chipsetPicker = picker('ram-sp-chipset', () => CHIPSETS.filter(c => !picked.cpu || c.socket === picked.cpu.socket), searchChipsets, chipsetMeta, c => { picked.chipset = c; renderSpeed(true); });
    const kitPicker = picker('ram-sp-kit', () => ALL, searchKits, kitMeta, k => { picked.kit = k; renderSpeed(true); });
    if (picked.cpu) cpuPicker.setValue(picked.cpu.name);
    if (picked.chipset) chipsetPicker.setValue(picked.chipset.name);
    if (picked.kit) kitPicker.setValue(picked.kit.name);
    bindSegmented(sp.modules, () => renderSpeed(true));
    bindSegmented(sp.mem, () => renderSpeed(true));

    const CHECK_ICON = { ok: 'check', warn: 'alert', fail: 'close', info: 'alert' };
    // Cómo encaja cada kit de la lista: con avisos, a la velocidad oficial, con su perfil (overclocking) o
    // sin velocidad oficial conocida (4 módulos en Intel)
    function fitLabel(r) {
      if (r.status === 'warn') return 'ram_tools.fit_warn';
      const speed = r.checks.find(c => c.id === 'speed');
      if (!speed || speed.status === 'ok') return 'ram_tools.fit_ok';
      return speed.official === null ? 'ram_tools.fit_unknown' : 'ram_tools.fit_oc';
    }
    function checkText(check, kit, cpu) {
      switch (check.id) {
        case 'type':
          return check.status === 'ok' ? T('ram_tools.check_type_ok', { type: kit.type }) : T('ram_tools.check_type_fail', { kit: kit.type, cpu: check.cpu.join(' / '), board: check.board.join(' / ') });
        case 'form':
          if (check.form === 'sodimm') return T('ram_tools.check_form_sodimm');
          if (check.form === 'cudimm') return T(check.status === 'ok' ? 'ram_tools.check_form_cudimm_ok' : cpu.brand === 'amd' ? 'ram_tools.check_form_cudimm_amd' : 'ram_tools.check_form_cudimm_intel');
          return T('ram_tools.check_form_ok');
        case 'speed':
          if (check.official === null) return T('ram_tools.check_speed_unknown', { n: check.modules });
          if (check.status === 'ok') return T('ram_tools.check_speed_ok', { speed: check.kit, official: check.official });
          if (check.status === 'warn') return T('ram_tools.check_speed_no_oc', { speed: check.kit, official: check.official });
          return T('ram_tools.check_speed_oc', { speed: check.kit, official: check.official });
        case 'profile':
          return T(`ram_tools.check_profile_${check.profile}`);
        case 'slots':
          return T(check.status === 'ok' ? 'ram_tools.check_slots_ok' : 'ram_tools.check_slots_fail', { modules: check.modules, slots: check.slots });
        case 'capacity':
          return T(check.status === 'ok' ? (check.biosGb && check.total > check.biosGb ? 'ram_tools.check_capacity_bios' : 'ram_tools.check_capacity_ok') : 'ram_tools.check_capacity_fail', { total: check.total, max: check.max, bios: check.biosGb });
        default:
          return '';
      }
    }
    function renderSpeed(userAction) {
      const cpu = picked.cpu;
      const c = picked.chipset && cpu && picked.chipset.socket === cpu.socket ? picked.chipset : null;
      const memories = cpu ? (PLATFORMS[cpu.socket] || { memory: [] }).memory.filter(m => ramCpuMemory(cpu).includes(m)) : [];
      // Elegir la memoria de la placa solo tiene sentido si la plataforma admite dos tipos (LGA 1700)
      sp.memField.hidden = memories.length < 2;
      if (!cpu) { sp.result.innerHTML = emptyState(ICONS.search, T('ram_tools.sp_empty')); return; }
      const modules = Number(checkedValue(sp.modules) || 2);
      const memChoice = memories.length > 1 ? checkedValue(sp.mem) : undefined;
      const boardMemory = memChoice && memChoice !== 'any' ? memChoice : undefined;
      const types = boardMemory ? [boardMemory] : memories;
      const slots = c ? chipsetDimms(c) : null;
      const max = ramMaxMemory(cpu);
      const speedRow = type => {
        const two = ramOfficialSpeed(cpu, { type, modules: 2 }).speed;
        const four1 = ramOfficialSpeed(cpu, { type, modules: 4, ranks: 1 }).speed;
        const four2 = ramOfficialSpeed(cpu, { type, modules: 4, ranks: 2 }).speed;
        const four = four1 ? (four1 === four2 || !four2 ? `${type}-${four1}` : `${type}-${four1} (1R) · ${type}-${four2} (2R)`) : '—';
        return `<li class="tool-item"><span class="tool-item-name">${esc(type)}</span><span class="tool-item-vram">${esc(T('ram_tools.sp_two', { speed: two ? `${type}-${two}` : '—' }))}</span><span class="tool-item-vram">${esc(T('ram_tools.sp_four', { speed: four }))}</span></li>`;
      };
      const cuSrc = (RAM_CPU_SPEEDS[cpu.name] || RAM_ARCH_SPEEDS[cpu.arch] || { src: [] }).src;
      const kitCheck = picked.kit ? ramCheckCompat(picked.kit, cpu, PLATFORMS, { modules, boardMemory, slots, ocMem: c ? c.ocMem : undefined }) : null;
      // Kits del catálogo que encajan: sin fallos, primero los que no piden overclocking y, después, la latencia
      const fits = ALL.map(k => ({ k, r: ramCheckCompat(k, cpu, PLATFORMS, { modules, boardMemory, slots, ocMem: c ? c.ocMem : undefined }) }))
        .filter(x => x.r.status !== 'fail' && types.includes(x.k.type))
        .sort((a, b) => (a.r.status === 'ok' ? 0 : 1) - (b.r.status === 'ok' ? 0 : 1) || latency(a.k) - latency(b.k)).slice(0, 6);
      sp.result.innerHTML = `
        <div class="tool-summary">
          ${window.brandBadge(cpu)}
          <div>
            <strong>${esc(cpu.name)}${c ? ` + ${esc(c.name)}` : ''}</strong>
            <span>${esc(T('ram_tools.sp_line', { socket: cpu.socket, ch: cpu.memCh || 2, mem: memories.join(' / ') }))}</span>
          </div>
        </div>
        <h3 class="tool-subtitle">${esc(T('ram_tools.sp_official'))}</h3>
        <ul class="tool-list tool-list-compact ram-rows">${types.map(speedRow).join('')}</ul>
        <ul class="mb-checks">
          <li class="mb-check is-info"><span class="mb-check-icon" aria-hidden="true">${ICONS.alert || ''}</span><span>${esc(T(modules > (cpu.memCh || 2) ? 'ram_tools.sp_tip_four' : 'ram_tools.sp_tip_two', { ch: cpu.memCh || 2 }))}</span></li>
          ${max ? `<li class="mb-check is-ok"><span class="mb-check-icon" aria-hidden="true">${ICONS.check || ''}</span><span>${esc(T(max.biosGb ? 'ram_tools.sp_max_bios' : 'ram_tools.sp_max', { gb: max.gb, bios: max.biosGb }))}</span></li>` : ''}
          ${c ? `<li class="mb-check ${c.ocMem === false ? 'is-warn' : 'is-ok'}"><span class="mb-check-icon" aria-hidden="true">${ICONS[c.ocMem === false ? 'alert' : 'check'] || ''}</span><span>${esc(T(c.ocMem === true ? 'ram_tools.sp_oc_yes' : c.ocMem === false ? 'ram_tools.sp_oc_no' : 'ram_tools.sp_oc_unknown', { chipset: c.name, slots: slots || '—' }))}</span></li>` : ''}
          <li class="mb-check is-ok"><span class="mb-check-icon" aria-hidden="true">${ICONS.check || ''}</span><span>${esc(T(cpu.brand === 'amd' ? 'ram_tools.sp_profile_amd' : 'ram_tools.sp_profile_intel'))}</span></li>
        </ul>
        ${kitCheck ? `
          <div class="mb-verdict is-${kitCheck.status}" role="status">
            <span class="mb-verdict-icon" aria-hidden="true">${ICONS[CHECK_ICON[kitCheck.status]] || ''}</span>
            <div>
              <strong>${esc(T(`ram_tools.verdict_${kitCheck.status}`))}</strong>
              <span>${esc(fullName(picked.kit))} + ${esc(cpu.name)}</span>
            </div>
          </div>
          <ul class="mb-checks">
            ${kitCheck.checks.map(check => `
              <li class="mb-check is-${check.status}">
                <span class="mb-check-icon" aria-hidden="true">${ICONS[CHECK_ICON[check.status]] || ''}</span>
                <span><strong>${esc(T(`ram_tools.check_${check.id}`))}</strong> ${esc(checkText(check, picked.kit, cpu))}</span>
              </li>`).join('')}
          </ul>` : ''}
        ${fits.length ? `
          <h3 class="tool-subtitle">${esc(T('ram_tools.sp_kits'))} <span class="tab-count">${fits.length}</span></h3>
          <div class="similar-list">${fits.map(({ k, r }) => `
            <button type="button" class="similar-item" data-open-ram="${esc(k.part)}">
              ${window.brandBadge(k)}
              <span class="similar-name">${esc(k.name)}</span>
              <span class="similar-meta">${esc(`${ns(latency(k))} · ${T(fitLabel(r))}`)}</span>
            </button>`).join('')}</div>` : emptyState(ICONS.chip, T('ram_tools.sp_no_kits'))}
        <p class="tool-note">${esc(T('ram_tools.sp_note'))} ${sourceLinks(cuSrc)}</p>`;
      if (userAction) track('tool', 'ram-speed');
    }

    // ----- 3. Latencia real -----
    const lat = { rows: [...document.querySelectorAll('[data-lat-row]')], result: document.getElementById('ram-lat-result'), presets: document.getElementById('ram-lat-presets') };
    // Atajos: las latencias estándar de JEDEC (y el arranque por defecto en DDR5) de las tres generaciones
    const LAT_PRESETS = RAM_TYPES.filter(t => ['ddr3', 'ddr4', 'ddr5'].includes(t.id)).flatMap(t => t.jedec.slice(-1).map(j => ({ label: `${t.name}-${j.speed} CL${j.cl}`, speed: j.speed, cl: j.cl })));
    lat.presets.innerHTML = LAT_PRESETS.map((p, i) => `<button type="button" class="preset-btn" data-lat-preset="${i}">${esc(p.label)} <span>JEDEC</span></button>`).join('');
    lat.presets.addEventListener('click', e => {
      const btn = e.target.closest('[data-lat-preset]');
      if (!btn) return;
      const p = LAT_PRESETS[Number(btn.dataset.latPreset)];
      // Va a la última fila (la de «comparar con»)
      const row = lat.rows[lat.rows.length - 1];
      row.querySelector('[data-lat="speed"]').value = p.speed;
      row.querySelector('[data-lat="cl"]').value = p.cl;
      renderLatency(true);
    });
    lat.rows.forEach(row => row.addEventListener('input', () => renderLatency(true)));
    function renderLatency(userAction) {
      const values = lat.rows.map(row => {
        const speed = Number(row.querySelector('[data-lat="speed"]').value);
        const cl = Number(row.querySelector('[data-lat="cl"]').value);
        const valid = speed >= 100 && speed <= 20000 && cl >= 1 && cl <= 200;
        return { speed, cl, ns: valid ? ramLatencyNs(cl, speed) : null, bw: valid ? ramBandwidth(speed, 2) : null };
      });
      const valid = values.filter(v => v.ns);
      if (!valid.length) { lat.result.innerHTML = emptyState(ICONS.search, T('ram_tools.lat_empty')); return; }
      const best = Math.min(...valid.map(v => v.ns));
      const worst = Math.max(...valid.map(v => v.ns));
      lat.result.innerHTML = `
        <ul class="ram-lat-bars">
          ${values.map((v, i) => `
            <li class="ram-lat-bar${v.ns === best && valid.length > 1 ? ' is-best' : ''}">
              <span class="ram-lat-label">${esc(lat.rows[i].querySelector('legend').textContent)}: ${v.ns ? esc(`${v.speed} MT/s CL${v.cl}`) : '—'}</span>
              <span class="ram-lat-track"><span style="width: ${v.ns ? Math.round((v.ns / worst) * 100) : 0}%"></span></span>
              <span class="ram-lat-value">${v.ns ? esc(`${ns(v.ns)} · ${gbs(v.bw)}`) : esc(T('ram_tools.lat_invalid'))}</span>
            </li>`).join('')}
        </ul>
        <p class="tool-note">${esc(T('ram_tools.lat_note'))}</p>`;
      if (userAction) track('tool', 'ram-latency');
    }

    // Los textos se vuelven a pintar al cambiar de idioma (renderAll)
    window.pageRenderers.push(() => { renderNeed(false); renderSpeed(false); renderLatency(false); });
  }
})();
