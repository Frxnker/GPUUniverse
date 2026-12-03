// ===== ALMACENAMIENTO (pages/storage*.html) =====
// Catálogos de SSD NVMe, SSD SATA y discos duros, ficha de cada modelo (en el modal común), comparador,
// historia, herramientas (cuánto espacio, qué admite tu placa, tiempo de copia) y recomendador.
// Los datos salen de js/data-storage.js y, para enlazar con las placas, de js/data-mb.js (las páginas
// cargan los dos). Los filtros, la paginación y el modal son los de app.js, y el selector con
// autocompletado, los avisos y el copiado, los de features.js. Como ram.js, se ejecuta al final del <body>,
// antes de DOMContentLoaded: el estado de la URL ya está aplicado en el primer renderAll().
// Cada página lo dice en <body data-storage-page="…">: hub, nvme, sata, hdd, compare, history o tools (la
// de aprender, «learn», solo carga js/learn-3d.js). features.js también lo mira para no mostrar en ellas la
// bandeja de comparación de GPU.
(function () {
  if (typeof STORAGE_DRIVES === 'undefined') return;

  const T = (key, vars) => window.tr(key, undefined, vars);
  const esc = s => window.escapeHtml(s);
  const ICONS = window.GPUIcons || {};
  const Progress = window.GPUProgress;
  const PAGE = document.body.dataset.storagePage || '';
  const lang = () => window.currentLang || 'es';
  const num = (v, digits = 1) => Number(v).toLocaleString(lang(), { maximumFractionDigits: digits });
  const track = (type, payload) => { if (Progress) Progress.track(type, payload); };
  window.gridLimits.storage = window.gridLimits.storage || 12;

  // ---------- Datos ----------
  const ALL = STORAGE_DRIVES;
  const findDrive = id => ALL.find(d => d.id === id) || null;
  const BRAND = { samsung: 'Samsung', wd: 'WD', seagate: 'Seagate', toshiba: 'Toshiba', corsair: 'Corsair', transcend: 'Transcend', kioxia: 'KIOXIA', amd: 'AMD', intel: 'Intel' };
  // Marca y nombre, sin repetir la marca cuando ya va en el nombre («WD Red Pro»)
  const fullName = d => (BRAND[d.brand] && d.name.startsWith(BRAND[d.brand]) ? d.name : `${BRAND[d.brand] || ''} ${d.name}`.trim());
  const CHIPSETS = typeof MB_CHIPSETS === 'undefined' ? [] : MB_CHIPSETS;
  const findChipset = name => CHIPSETS.find(c => c.name === name) || null;
  const formatOf = id => STORAGE_FORMATS.find(f => f.id === id) || { name: '—' };
  const figure = storageFigure;
  const isSsd = d => d.kind !== 'hdd';
  // Valores distintos de una cifra en las capacidades de un modelo, de menor a mayor
  const valuesOf = (d, key) => [...new Set(d.variants.map(v => v[key]).filter(v => v !== null && v !== undefined))].sort((a, b) => (a > b ? 1 : -1));

  const normalize = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Búsqueda tolerante: "990 pro", "nvme 2tb", "wd red 8tb", "st8000", "hdd 7200" o "samsung sata"
  function searchDrives(query, pool = ALL, limit = 8) {
    const q = normalize(query).trim();
    if (!q) return [];
    const compactQ = q.replace(/[\s_-]+/g, '');
    const tokens = q.split(/\s+/);
    const results = [];
    pool.forEach(d => {
      const name = normalize(fullName(d));
      const compactName = name.replace(/[\s_-]+/g, '');
      const parts = d.variants.map(v => normalize(v.part).replace(/[\s_-]+/g, ''));
      const sizes = d.variants.map(v => (v.gb >= 1000 ? `${v.gb / 1000}tb ${v.gb / 1000} tb` : `${v.gb}gb ${v.gb} gb`)).join(' ');
      const haystack = `${name} ${compactName} ${BRAND[d.brand].toLowerCase()} ${d.kind} ${isSsd(d) ? 'ssd' : 'hdd cmr smr'} ${d.kind === 'nvme' ? `pcie ${d.pcie}.0 m.2` : 'sata'} ${formatOf(d.form).name.toLowerCase()} ${d.nand || ''} ${valuesOf(d, 'rpm').join(' ')} ${sizes} ${parts.join(' ')}`;
      let score;
      if (compactName === compactQ || parts.includes(compactQ)) score = 100;
      else if (compactName.startsWith(compactQ) || normalize(d.name).replace(/[\s_-]+/g, '').startsWith(compactQ)) score = 80;
      else if (compactName.includes(compactQ) || parts.some(p => p.includes(compactQ))) score = 60;
      else if (tokens.every(t => haystack.includes(t))) score = 40;
      else return;
      score += (figure(d, 'read') || 0) / 1e6 - name.length / 1000;
      results.push([score, d]);
    });
    return results.sort((a, b) => b[0] - a[0]).slice(0, limit).map(r => r[1]);
  }

  // ---------- Formato ----------
  const pending = () => `<span class="spec-pending" title="${esc(window.PENDING_TITLE())}">—</span>`;
  const specValue = text => (text === '—' || text === null || text === undefined ? pending() : esc(text));
  // Unidades traducidas (en francés, To y Mo/s; en ruso, ТБ y МБ/с)
  const GB = () => T('ram.unit_gb');
  const TB = () => T('storage.unit_tb');
  const size = gb => (gb ? (gb >= 1000 ? `${num(gb / 1000, 2)} ${TB()}` : `${num(gb, 1)} ${GB()}`) : '—');
  const sizeRange = d => (d.variants.length > 1 ? `${size(d.variants[0].gb)} – ${size(storageMaxGb(d))}` : size(d.variants[0].gb));
  const mbs = v => (v ? `${num(v, 0)} ${T('storage.unit_mbs')}` : '—');
  // Las IOPS van en miles en los datos
  const iops = v => (v ? `${num(v * 1000, 0)} IOPS` : '—');
  const iopsNum = v => (v ? num(v * 1000, 0) : '—');
  const tbw = v => (v ? `${num(v, 0)} TBW` : '—');
  const cacheText = mb => (mb ? (mb >= 1024 && mb % 1024 === 0 ? `${num(mb / 1024, 0)} ${GB()}` : `${num(mb, 0)} ${T('storage.unit_mb')}`) : '—');
  const years = v => (v ? T('storage.years', { n: v }) : '—');
  const kindText = d => T(`storage.kind_${d.kind}`);
  const pcieText = (gen, lanes) => `PCIe ${gen}.0 ×${lanes}`;
  function ifaceText(d) {
    if (d.kind !== 'nvme') return 'SATA 6 Gbit/s';
    const main = pcieText(d.pcie, d.lanes);
    return d.alt ? `${main} / ${pcieText(d.alt.pcie, d.alt.lanes)}` : main;
  }
  const formText = d => formatOf(d.form).name.replace('.', lang() === 'en' || d.form.length === 4 ? '.' : ',');
  const nandOf = (d, gb) => { const n = storageNand(d, gb); return n ? n.toUpperCase() : '—'; };
  const nandText = d => (d.nandBig ? `${nandOf(d)} (${size(d.nandBig.gb)}: ${d.nandBig.nand.toUpperCase()})` : nandOf(d));
  const dramText = d => (d.dram === true ? T('storage.dram_yes') : d.dram === false ? T('storage.dram_no') : '—');
  const rpmText = d => { const list = valuesOf(d, 'rpm'); return list.length ? `${list.map(v => num(v, 0)).join(' / ')} ${T('storage.unit_rpm')}` : '—'; };
  const recText = d => { const list = valuesOf(d, 'rec'); return list.length ? list.join(' / ') : '—'; };
  const cacheRange = d => { const list = valuesOf(d, 'cache'); return list.length ? (list.length > 1 ? `${cacheText(list[0])} – ${cacheText(list[list.length - 1])}` : cacheText(list[0])) : '—'; };
  const lineText = d => (d.line ? T(`storage.line_${d.line}`) : '—');

  // Líneas resumen de los selectores con autocompletado (unidad y chipset)
  const driveMeta = d => [d.kind === 'nvme' ? `NVMe ${pcieText(d.pcie, d.lanes)}` : kindText(d), formText(d), sizeRange(d)].join(' · ');
  const chipsetMeta = c => [c.socket, T('storage_tools.bd_sata_short', { n: c.sata || '—' })].join(' · ');

  window.StorageData = { all: ALL, find: findDrive, search: searchDrives, fullName };

  // ---------- Tarjeta del catálogo ----------
  function buildStorageCard(d) {
    const spec = (label, text) => `<div class="spec-item"><label>${esc(label)}</label><span>${specValue(text)}</span></div>`;
    const tag = d.kind === 'nvme' ? `PCIe ${d.pcie}.0` : formText(d);
    const specs = isSsd(d)
      ? [spec(T('storage.read'), mbs(figure(d, 'read'))), spec(T('storage.write'), mbs(figure(d, 'write'))), spec(T('storage.endurance'), tbw(figure(d, 'tbw'))), spec(T('storage.capacity'), sizeRange(d))]
      : [spec(T('storage.rate'), mbs(figure(d, 'read'))), spec(T('storage.rpm'), rpmText(d)), spec(T('storage.cache'), cacheRange(d)), spec(T('storage.capacity'), sizeRange(d))];
    const line = isSsd(d)
      ? [d.kind === 'nvme' ? formText(d) : 'SATA', nandOf(d) === '—' ? '' : d.nandBig ? 'TLC / QLC' : nandOf(d), d.dram === null ? '' : dramText(d)]
      : ['SATA', lineText(d), recText(d) === '—' ? '' : recText(d)];
    return `
      <article class="gpu-card storage-card reveal" data-open-storage="${esc(d.id)}">
        <div class="gpu-card-header">
          <div class="gpu-card-badges">
            ${window.brandBadge(d)}
            <span class="cpu-socket-tag">${esc(tag)}</span>
          </div>
        </div>
        <h3 class="gpu-name">${esc(d.name)}</h3>
        <div class="gpu-arch">${esc(kindText(d))}</div>
        <div class="gpu-specs">${specs.join('')}</div>
        <p class="cpu-card-platform">${esc(line.filter(Boolean).join(' · '))}</p>
        <div class="gpu-card-footer">
          <div class="mb-card-oc">${esc(d.years ? T('storage.warranty_years', { n: d.years }) : T('storage.warranty_unknown'))}</div>
          <button type="button" class="gpu-card-more" aria-label="${esc(T('catalog.view_details'))}: ${esc(fullName(d))}">${esc(T('catalog.view_details'))} <span aria-hidden="true">→</span></button>
        </div>
      </article>`;
  }

  // ---------- Ficha (modal) ----------
  function sourcesHtml(d) {
    const own = { name: `${BRAND[d.brand]} — ${d.name}`, url: d.url };
    const base = d.kind === 'nvme' ? ['wikiPcie', 'wikiNvme'] : d.kind === 'sata' ? ['wikiSata'] : ['wikiHdd', 'wikiSmr'];
    const items = [own, ...[...d.src, ...base].map(key => STORAGE_SOURCES[key])].filter(s => s && /^https:\/\//.test(s.url))
      .map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.name)}</a></li>`);
    return `
      <details class="modal-sources">
        <summary>${esc(T('catalog.sources'))}</summary>
        <ul>${items.join('')}</ul>
        <p>${esc(T('catalog.reviewed', { date: window.formatDate(STORAGE_DATA_META.reviewed) }))}</p>
      </details>`;
  }

  // Tabla de capacidades de la ficha: solo las columnas que el fabricante publica por capacidad
  function variantsHtml(d) {
    const has = key => d.variants.some(v => v[key] !== null && v[key] !== undefined);
    const cols = isSsd(d)
      ? [
        [T('storage.read'), 'read', v => mbs(v.read)], [T('storage.write'), 'write', v => mbs(v.write)],
        [T('storage.iops_read'), 'iopsR', v => iopsNum(v.iopsR)], [T('storage.iops_write'), 'iopsW', v => iopsNum(v.iopsW)],
        [T('storage.endurance'), 'tbw', v => tbw(v.tbw)], ['NAND', d.nandBig ? 'gb' : '', v => nandOf(d, v.gb)], ['DRAM', 'cache', v => cacheText(v.cache)]
      ]
      : [
        [T('storage.rate'), 'rate', v => mbs(v.rate)], [T('storage.rpm'), 'rpm', v => (v.rpm ? num(v.rpm, 0) : '—')],
        [T('storage.cache'), 'cache', v => cacheText(v.cache)], [T('storage.recording'), 'rec', v => v.rec || '—'],
        [T('storage.thickness'), 'mm', v => (v.mm ? `${num(v.mm)} mm` : '—')]
      ];
    const shown = cols.filter(([, key]) => key && has(key));
    if (has('part')) shown.push([T('ram.part'), 'part', v => v.part || '—']);
    if (!shown.length) return '';
    return `
      <div class="modal-similar">
        <h3>${esc(T('storage.by_capacity'))}</h3>
        <div class="spec-table-wrap" tabindex="0" role="region" aria-label="${esc(T('storage.by_capacity'))}">
          <table class="spec-table storage-variants">
            <caption class="visually-hidden">${esc(`${fullName(d)}: ${T('storage.by_capacity')}`)}</caption>
            <thead><tr><th scope="col">${esc(T('storage.capacity'))}</th>${shown.map(([label]) => `<th scope="col">${esc(label)}</th>`).join('')}</tr></thead>
            <tbody>${d.variants.map(v => `<tr><th scope="row">${esc(size(v.gb))}</th>${shown.map(([, , fn]) => `<td>${specValue(fn(v))}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  // Unidades parecidas: mismo tipo y formato, la velocidad más cercana
  function similarDrives(d) {
    return ALL.filter(x => x !== d && x.kind === d.kind && x.form === d.form)
      .map(x => ({ x, d: Math.abs((figure(x, 'read') || 0) - (figure(d, 'read') || 0)) + (x.line !== d.line ? 100 : 0) + (x.pcie !== d.pcie ? 500 : 0) }))
      .sort((a, b) => a.d - b.d).slice(0, 4).map(o => o.x);
  }

  function openStorageModal(id, trigger) {
    const d = findDrive(id);
    const body = document.getElementById('modal-body');
    if (!d || !body) return;
    const item = (label, text, sub) => `<div class="modal-item"><label>${esc(label)}</label><span>${specValue(text)}${sub ? `<small class="modal-item-sub">${esc(sub)}</small>` : ''}</span></div>`;
    const similar = similarDrives(d);
    const upTo = T('storage.up_to');
    const ssdItems = () => `
        ${item(T('storage.interface'), ifaceText(d), d.kind === 'nvme' ? (d.nvme ? `NVMe ${d.nvme}` : 'NVMe') : T('storage.link_max', { mbs: mbs(storageLinkMbs(d)) }))}
        ${item(T('storage.form'), formText(d), formatOf(d.form).size ? T('storage.form_size', { w: formatOf(d.form).size[0], l: formatOf(d.form).size[1] }) : '')}
        ${item(T('storage.capacity'), sizeRange(d))}
        ${item(T('storage.read'), mbs(figure(d, 'read')), upTo)}
        ${item(T('storage.write'), mbs(figure(d, 'write')), upTo)}
        ${item(T('storage.iops_read'), iops(figure(d, 'iopsR')), upTo)}
        ${item(T('storage.iops_write'), iops(figure(d, 'iopsW')), upTo)}
        ${item(T('storage.endurance'), tbw(figure(d, 'tbw')), T('storage.endurance_sub'))}
        ${item(T('storage.warranty'), years(d.years), d.years ? T('storage.warranty_sub') : '')}
        ${item(T('storage.nand'), nandText(d), d.nand ? T(`storage.nand_${d.nand}`) : '')}
        ${item('DRAM', dramText(d), d.dram === false && d.kind === 'nvme' ? T('storage.dram_hmb') : '')}`;
    const hddItems = () => `
        ${item(T('storage.interface'), ifaceText(d))}
        ${item(T('storage.form'), formText(d))}
        ${item(T('storage.capacity'), sizeRange(d))}
        ${item(T('storage.rate'), mbs(figure(d, 'read')), T('storage.rate_sub'))}
        ${item(T('storage.rpm'), rpmText(d))}
        ${item(T('storage.cache'), cacheRange(d))}
        ${item(T('storage.recording'), recText(d), valuesOf(d, 'rec').length === 1 ? T(`storage.rec_${valuesOf(d, 'rec')[0].toLowerCase()}`) : '')}
        ${item(T('storage.line'), lineText(d))}
        ${item(T('storage.workload'), d.load ? T('storage.workload_value', { n: num(d.load, 0) }) : '—')}
        ${item(T('storage.warranty'), years(d.years))}`;
    body.innerHTML = `
      <div class="modal-header">
        <div class="modal-badges">
          ${window.brandBadge(d)}
          <span class="cpu-socket-tag">${esc(d.kind === 'nvme' ? `NVMe · PCIe ${d.pcie}.0` : kindText(d))}</span>
        </div>
        <h2 class="modal-title" id="modal-title">${esc(fullName(d))}</h2>
        <div class="modal-subtitle">${esc(kindText(d))} · ${esc(formText(d))} · ${esc(sizeRange(d))}</div>
      </div>
      <div class="modal-grid">${isSsd(d) ? ssdItems() : hddItems()}
      </div>
      <p class="tool-note">${esc(T(`storage.note_${d.kind}`))}</p>
      ${variantsHtml(d)}
      ${similar.length ? `
        <div class="modal-similar">
          <h3>${esc(T('storage.similar'))}</h3>
          <div class="similar-list">
            ${similar.map(x => `
              <button type="button" class="similar-item" data-open-storage="${esc(x.id)}">
                ${window.brandBadge(x)}
                <span class="similar-name">${esc(x.name)}</span>
                <span class="similar-meta">${esc([figure(x, 'read') ? mbs(figure(x, 'read')) : '', sizeRange(x)].filter(Boolean).join(' · '))}</span>
              </button>`).join('')}
          </div>
        </div>` : ''}
      ${sourcesHtml(d)}
      <div class="modal-actions">
        <a class="btn-modal-compare" href="${window.pageHref('storage-compare')}?add=${encodeURIComponent(d.id)}">${ICONS.compare || ''}<span>${esc(T('catalog.compare'))}</span></a>
        <a class="btn-modal-secondary" href="${window.pageHref('storage-tools')}?drive=${encodeURIComponent(d.id)}#board">${ICONS.chip || ''}<span>${esc(T('storage.check_board'))}</span></a>
      </div>`;
    window.showModal(trigger);
    track('storageView', d.id);
  }
  window.openStorageModal = openStorageModal;

  // Cualquier elemento con data-open-storage (tarjetas, listas, comparador) abre la ficha
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-storage]');
    if (!trigger || e.target.closest('.has-tooltip')) return;
    openStorageModal(trigger.dataset.openStorage, trigger);
  });
  // Enlace directo a un modelo (?drive=samsung-990-pro). Se lee ya: el catálogo reescribe la URL. En las
  // herramientas el parámetro elige la unidad (no abre la ficha)
  const deepLink = new URLSearchParams(window.location.search).get('drive');
  document.addEventListener('DOMContentLoaded', () => {
    if (deepLink && findDrive(deepLink) && PAGE !== 'tools') openStorageModal(deepLink);
  });

  // Grupo de botones tipo radio (role="radio" + data-value), como en las herramientas de placas y de RAM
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
    document.querySelectorAll('[data-storage-data-note]').forEach(el => {
      el.textContent = T('storage.data_note', { date: window.formatDate(STORAGE_DATA_META.reviewed) });
    });
  });

  // =====================================================================
  // CATÁLOGOS (NVMe, SATA y discos duros)
  // =====================================================================
  const grid = document.getElementById('storage-grid');
  if (grid && ['nvme', 'sata', 'hdd'].includes(PAGE)) initCatalog(PAGE);

  function initCatalog(page) {
    const pool = ALL.filter(d => d.kind === page);
    const DEFAULTS = { brand: 'all', pcie: 'all', form: 'all', capacity: 'all', nand: 'all', dram: 'all', line: 'all', rec: 'all', sort: 'read', sortDir: 'desc', search: '' };
    const FILTER_KEYS = ['brand', 'pcie', 'form', 'capacity', 'nand', 'dram', 'line', 'rec', 'sort'];
    const COUNTED = ['brand', 'pcie', 'form', 'capacity', 'nand', 'dram', 'line', 'rec'];
    Object.assign(window.activeFilters, DEFAULTS);

    const searchInput = document.getElementById('storage-search');
    const searchField = document.getElementById('search-field');
    const filtersPanel = document.getElementById('catalog-filters');
    const filtersToggle = document.getElementById('filters-toggle');
    const filtersBadge = document.getElementById('filters-badge');
    const resetBtn = document.getElementById('btn-reset');
    const resultsCount = document.getElementById('results-count');

    function applyFilters(list) {
      const f = window.activeFilters;
      const found = f.search ? new Set(searchDrives(f.search, list, list.length)) : null;
      return list.filter(d => {
        if (found && !found.has(d)) return false;
        if (f.brand !== 'all' && d.brand !== f.brand) return false;
        if (f.pcie !== 'all' && d.pcie !== Number(f.pcie)) return false;
        if (f.form !== 'all' && d.form !== f.form) return false;
        if (f.capacity !== 'all' && !storageSizes(d).includes(Number(f.capacity))) return false;
        if (f.nand !== 'all' && d.nand !== f.nand && !(d.nandBig && d.nandBig.nand === f.nand)) return false;
        if (f.dram !== 'all' && d.dram !== (f.dram === 'yes')) return false;
        if (f.line !== 'all' && d.line !== f.line) return false;
        if (f.rec !== 'all' && !valuesOf(d, 'rec').includes(f.rec)) return false;
        return true;
      });
    }
    // Como en app.js, «desc» es «lo mejor primero»; las cifras sin dato van al final
    const SORT = { read: d => figure(d, 'read'), write: d => figure(d, 'write'), iops: d => figure(d, 'iopsR'), tbw: d => figure(d, 'tbw'), capacity: storageMaxGb, years: d => d.years };
    function sortDrives(list, by, dir) {
      const key = SORT[by] || SORT.read;
      const sign = dir === 'asc' ? 1 : -1;
      return [...list].sort((a, b) => {
        const va = key(a); const vb = key(b);
        if (!va !== !vb) return va ? -1 : 1;
        return sign * ((va || 0) - (vb || 0)) || fullName(a).localeCompare(fullName(b));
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

    // URL compartible (?q=990&brand=samsung&capacity=2000…)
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
      const list = sortDrives(applyFilters(pool), f.sort, f.sortDir);
      renderWithPagination(grid, list, 'storage', buildStorageCard, { loadMore: T('storage.load_more'), noResults: T('storage.no_results') });
      const shown = Math.min(list.length, window.gridLimits.storage);
      resultsCount.innerHTML = list.length ? T('storage.showing', { shown, total: list.length }) : '';
      const active = countActive();
      filtersBadge.hidden = active === 0;
      filtersBadge.textContent = active;
      resetBtn.hidden = isDefault();
      writeStateToUrl();
    });

    // Cabecera: cifras calculadas a partir de los datos
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('storage-stat-count', pool.length);
    setText('storage-stat-brands', new Set(pool.map(d => d.brand)).size);
    window.pageRenderers.push(() => {
      setText('storage-stat-fastest', mbs(Math.max(...pool.map(d => figure(d, 'read') || 0))));
      setText('storage-stat-largest', size(Math.max(...pool.map(storageMaxGb))));
      // Las capacidades de los filtros, en la unidad del idioma
      document.querySelectorAll('.filter-btn[data-type="capacity"][data-gb]').forEach(btn => { btn.textContent = size(Number(btn.dataset.gb)); });
      document.querySelectorAll('.filter-btn[data-type="form"][data-form]').forEach(btn => { btn.textContent = formText({ form: btn.dataset.form }); });
    });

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
  // RESUMEN (storage.html): cifras, interfaces, formatos y recomendador
  // =====================================================================
  if (PAGE === 'hub') {
    const setText = (selector, text) => document.querySelectorAll(selector).forEach(el => { el.textContent = text; });
    setText('[data-storage-stat="models"]', ALL.length);
    setText('[data-storage-stat="brands"]', new Set(ALL.map(d => d.brand)).size);
    window.pageRenderers.push(() => {
      setText('[data-storage-stat="largest"]', size(Math.max(...ALL.map(storageMaxGb))));
      setText('[data-storage-stat="reviewed"]', window.formatLaunch({ launch: STORAGE_DATA_META.reviewed.slice(0, 7) }));
    });

    // Interfaces: lo que da cada una y la unidad más rápida del catálogo
    const ifaces = document.getElementById('storage-ifaces');
    if (ifaces) {
      window.pageRenderers.push(() => {
        const linkOf = i => (i.pcie ? storagePcieMbs(i.pcie, i.lanes) : STORAGE_SATA_MBS);
        const fastest = i => ALL.filter(d => isSsd(d) && (i.pcie ? d.pcie === i.pcie : d.kind === 'sata')).sort((a, b) => figure(b, 'read') - figure(a, 'read'))[0];
        const rows = [
          [T('storage.if_year'), i => String(i.year)],
          [T('storage.if_rate'), i => (i.pcie ? T('storage.if_rate_pcie', { gts: i.gts, n: i.lanes }) : `${i.gts} Gbit/s`)],
          [T('storage.if_max'), i => mbs(linkOf(i))],
          [T('storage.if_proto'), i => i.proto],
          [T('storage.if_fastest'), i => { const d = fastest(i); return d ? `${fullName(d)} (${mbs(figure(d, 'read'))})` : '—'; }]
        ];
        ifaces.innerHTML = `
          <caption class="visually-hidden">${esc(T('storage.if_title'))} ${esc(T('storage.if_title_hl'))}</caption>
          <thead><tr><th scope="col"><span class="visually-hidden">${esc(T('storage.interface'))}</span></th>${STORAGE_IFACES.map(i => `<th scope="col">${esc(i.name)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(([label, fn]) => `<tr><th scope="row">${esc(label)}</th>${STORAGE_IFACES.map(i => `<td>${specValue(fn(i))}</td>`).join('')}</tr>`).join('')}</tbody>`;
      });
    }

    // Formatos
    const formats = document.getElementById('storage-formats');
    if (formats) {
      window.pageRenderers.push(() => {
        formats.innerHTML = STORAGE_FORMATS.map(f => {
          const models = ALL.filter(d => d.form === f.id);
          return `
          <article class="mb-format storage-format">
            <div class="storage-format-art storage-format-${f.id}" aria-hidden="true"><span></span></div>
            <h3>${esc(formText({ form: f.id }))}</h3>
            <p class="mb-format-note">${esc(T(`storage.format_${f.id}_desc`))}</p>
            <dl class="mb-format-facts">
              ${f.size ? `<div><dt>${esc(T('storage.fact_size'))}</dt><dd>${esc(`${f.size[0]} × ${f.size[1]} mm`)}</dd></div>` : ''}
              <div><dt>${esc(T('storage.fact_kinds'))}</dt><dd>${esc(f.kinds.map(k => T(`storage.kind_${k}`)).join(' · '))}</dd></div>
              <div><dt>${esc(T('storage.fact_models'))}</dt><dd>${models.length}</dd></div>
            </dl>
          </article>`;
        }).join('');
      });
    }
  }

  // ----- Recomendador «¿Qué almacenamiento elegir?» -----
  // use: games | system | video | archive | nas · slot: m5 | m4 | m3 | sata | any · gb: capacidad mínima
  // Solo modelos con una capacidad que llegue (la más pequeña que llega). En archivo y NAS, discos duros; en
  // lo demás, SSD: NVMe si hay ranura M.2 y SATA de 2,5" si no. Las velocidades se limitan a lo que da la
  // ranura, así que un SSD de una versión superior no suma (y cuenta menos que uno de la suya).
  const SLOT_GEN = { m5: 5, m4: 4, m3: 3, any: 4 };
  function recommend({ use, slot = 'any', gb = 1000 }) {
    const wanted = Number(gb);
    const variantFor = d => d.variants.find(v => v.gb >= wanted) || null;
    const hard = use === 'archive' || use === 'nas';
    const gen = SLOT_GEN[slot] || 0;
    const pool = ALL.filter(d => variantFor(d) && (hard
      ? d.kind === 'hdd' && d.form === '35' && (use === 'nas' ? d.line === 'nas' : d.line !== 'video' && d.line !== 'server')
      : gen ? d.kind === 'nvme' && d.form === '2280' : d.kind === 'sata' && d.form === '25'));
    return pool.map(d => {
      const v = variantFor(d);
      const link = d.kind === 'nvme' ? storageNegotiate(d, { gen: gen || 4, lanes: 4 }) : { mbs: STORAGE_SATA_MBS };
      const read = Math.min(figure(d, 'read', v.gb) || figure(d, 'read') || 0, link.mbs);
      const write = Math.min(figure(d, 'write', v.gb) || figure(d, 'write') || 0, link.mbs);
      // Las IOPS también: son bloques de 4 KiB
      const sheetRandom = figure(d, 'iopsR', v.gb) || figure(d, 'iopsR') || 0;
      const random = Math.min(sheetRandom, link.mbs / 4.096);
      const endurance = figure(d, 'tbw', v.gb) || 0;
      // Lo que sobra de capacidad resta poco a poco, igual para todos los usos
      let total = -((v.gb - wanted) / Math.max(wanted, 500));
      const reasons = [];
      reasons.push({ key: 'storage_quiz.why_capacity', vars: { size: size(v.gb) } });
      if (hard) {
        total += (figure(d, 'read', v.gb) || 0) / 60 + (d.years || 0) / 2 + (use === 'nas' ? (d.load || 0) / 100 : 0) + (v.rec === 'CMR' ? 1 : 0);
        if (v.rate) reasons.push({ key: 'storage_quiz.why_rate', vars: { mbs: mbs(v.rate), rpm: v.rpm ? num(v.rpm, 0) : '' } });
        if (use === 'nas' && d.load) reasons.push({ key: 'storage_quiz.why_load', vars: { n: num(d.load, 0) } });
        else if (d.years) reasons.push({ key: 'storage_quiz.why_years', vars: { n: d.years } });
      } else {
        if (use === 'video') total += write / 1000 + endurance / v.gb * 2;
        else if (use === 'system') total += read / 3000 + random / 300;
        else total += read / 1000 + random / 500;
        if (d.kind === 'nvme' && d.pcie > gen) total -= 3 * (d.pcie - gen);
        if (d.dram) total += 0.5;
        reasons.push({ key: use === 'video' ? 'storage_quiz.why_write' : 'storage_quiz.why_read', vars: { mbs: mbs(use === 'video' ? write : read) } });
        if (use === 'system' && random && random === sheetRandom) reasons.push({ key: 'storage_quiz.why_random', vars: { iops: iops(random) } });
        else if (endurance) reasons.push({ key: 'storage_quiz.why_tbw', vars: { tbw: tbw(endurance) } });
        else if (d.dram) reasons.push({ key: 'storage_quiz.why_dram' });
      }
      return { drive: d, variant: v, reasons: reasons.slice(0, 3), total };
    }).sort((a, b) => b.total - a.total || a.drive.name.localeCompare(b.drive.name)).slice(0, 3);
  }
  window.StorageQuiz = { recommend };

  const quizBox = document.getElementById('storage-quiz-box');
  if (quizBox) {
    // En archivo y NAS no hace falta preguntar por la ranura: van por SATA
    const nextStep = key => {
      if (key === 'use') return answers.use === 'archive' || answers.use === 'nas' ? 'storage-step-3' : 'storage-step-2';
      return key === 'slot' ? 'storage-step-3' : 'storage-quiz-results';
    };
    const EMPTY = { use: '', slot: 'any', gb: '' };
    let answers = { ...EMPTY };
    const showStep = id => {
      quizBox.querySelectorAll('.quiz-step').forEach(step => step.classList.toggle('active', step.id === id));
      const heading = document.getElementById(id).querySelector('h3');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    };
    const renderQuizResults = () => {
      const container = document.getElementById('storage-quiz-recommendations');
      const results = recommend(answers);
      const hard = answers.use === 'archive' || answers.use === 'nas';
      container.innerHTML = results.length
        ? results.map(({ drive: d, reasons }) => `
          <button type="button" class="rec-card" data-open-storage="${esc(d.id)}">
            <span class="rec-tag">${esc(BRAND[d.brand])}</span>
            <span class="rec-name">${esc(d.name)}</span>
            <span class="rec-arch">${esc([d.kind === 'nvme' ? `NVMe ${pcieText(d.pcie, d.lanes)}` : kindText(d), formText(d)].join(' · '))}</span>
            ${reasons.map(r => `<span class="rec-arch">${esc(T(r.key, r.vars))}</span>`).join('')}
          </button>`).join('') + (hard ? '' : `<p class="mb-quiz-summary">${esc(T(answers.slot === 'any' ? 'storage_quiz.summary_any' : answers.slot === 'sata' ? 'storage_quiz.summary_sata' : 'storage_quiz.summary_m2', { gen: SLOT_GEN[answers.slot] }))}</p>`)
        : window.stateHtml({ icon: ICONS.target || '', hint: T('storage_quiz.no_results') });
      track('quiz', 'storage');
    };
    // Las capacidades de la última pregunta, en la unidad del idioma
    window.pageRenderers.push(() => quizBox.querySelectorAll('[data-quiz-gb]').forEach(el => { el.textContent = size(Number(el.dataset.quizGb)); }));
    quizBox.addEventListener('click', e => {
      if (e.target.closest('[data-quiz-start]')) { showStep('storage-step-1'); return; }
      const option = e.target.closest('[data-quiz-key]');
      if (option && option.dataset.quizKey in EMPTY) {
        answers[option.dataset.quizKey] = option.dataset.quizValue;
        const next = nextStep(option.dataset.quizKey);
        if (next === 'storage-quiz-results') renderQuizResults();
        showStep(next);
        return;
      }
      if (e.target.closest('[data-quiz-reset]')) {
        answers = { ...EMPTY };
        showStep('storage-quiz-intro');
      }
    });
  }

  // Chipsets (para las herramientas): por nombre, zócalo o placa de ejemplo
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
  // COMPARADOR (hasta 4 modelos)
  // =====================================================================
  // La lista se guarda en siliconhub-storage-compare (aparte de las de los demás componentes). ?drives=a,b
  // comparte la comparación (y ?gb=, la capacidad elegida); ?add=a la añade a la lista guardada (botón
  // «Comparar» de la ficha).
  const cmpTable = document.getElementById('storage-compare-table');
  if (cmpTable) initCompare();

  function initCompare() {
    const STORE_KEY = 'siliconhub-storage-compare';
    const MAX = 4;
    const els = {
      input: document.getElementById('storage-compare-input'),
      list: document.getElementById('storage-compare-list'),
      slots: document.getElementById('storage-compare-slots'),
      chips: document.getElementById('storage-compare-chips'),
      presets: document.getElementById('storage-compare-presets'),
      empty: document.getElementById('storage-compare-empty'),
      results: document.getElementById('storage-compare-results'),
      verdict: document.getElementById('storage-compare-verdict'),
      capacity: document.getElementById('storage-compare-capacity'),
      metrics: document.getElementById('storage-compare-metrics'),
      canvas: document.getElementById('storage-chart'),
      share: document.getElementById('storage-compare-share'),
      clear: document.getElementById('storage-compare-clear')
    };
    // Duelos: dos PCIe 5.0, dos PCIe 4.0, tres generaciones de PCIe y SATA, TLC y QLC, y discos para NAS
    const PRESETS = [
      ['wd-black-sn8100', 'samsung-9100-pro'],
      ['samsung-990-pro', 'wd-black-sn7100'],
      ['samsung-9100-pro', 'samsung-990-pro', 'samsung-970-evo-plus', 'samsung-870-evo'],
      ['samsung-870-evo', 'samsung-870-qvo'],
      ['wd-red-pro', 'seagate-ironwolf-pro', 'toshiba-n300']
    ];

    // Lista guardada: solo modelos que existen, sin repetir y como mucho 4
    const clean = ids => [...new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string' && findDrive(id)))].slice(0, MAX);
    function load() {
      try { return clean(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); } catch (e) { return []; }
    }
    let list = load();
    function save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* sin persistencia */ }
    }
    const resolve = id => findDrive(id) || findDrive(String(id).toLowerCase()) || searchDrives(id, ALL, 1)[0] || null;

    // Lista inicial: ?drives= > lista guardada (+ ?add=) > duelo por defecto
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('drives') || '').split(',').map(n => resolve(n.trim())).filter(Boolean).map(d => d.id);
    if (fromUrl.length) list = clean(fromUrl);
    const added = params.get('add') && resolve(params.get('add'));
    if (added && !list.includes(added.id)) list = clean([...list.slice(0, MAX - 1), added.id]);
    if (!list.length) list = [...PRESETS[0]];
    save();

    const selected = () => list.map(findDrive).filter(Boolean);
    const setList = ids => { list = clean(ids); save(); window.renderAll(); };
    // Capacidad a la que se compara (GB); 0: la mejor cifra de cada modelo
    let gb = Number(params.get('gb')) || 0;
    const at = (d, key) => figure(d, key, gb || undefined);

    const value = v => (Number.isFinite(v) && v > 0 ? v : 0);
    const METRICS = [
      { id: 'read', key: 'storage_cmp.m_read', value: d => value(at(d, 'read')), fmt: v => num(v, 0), unitKey: 'storage.unit_mbs', higher: true },
      { id: 'write', key: 'storage_cmp.m_write', value: d => value(at(d, 'write')), fmt: v => num(v, 0), unitKey: 'storage.unit_mbs', higher: true },
      { id: 'iopsR', key: 'storage.iops_read', value: d => value(at(d, 'iopsR') * 1000), fmt: v => num(v, 0), unit: 'IOPS', higher: true },
      { id: 'iopsW', key: 'storage.iops_write', value: d => value(at(d, 'iopsW') * 1000), fmt: v => num(v, 0), unit: 'IOPS', higher: true },
      { id: 'tbw', key: 'storage.endurance', value: d => value(at(d, 'tbw')), fmt: v => num(v, 0), unit: 'TBW', higher: true },
      { id: 'capacity', key: 'storage_cmp.m_capacity', value: d => value(storageMaxGb(d) / 1000), fmt: v => num(v, 1), unitKey: 'storage.unit_tb', higher: true },
      { id: 'years', key: 'storage.warranty', value: d => value(d.years), fmt: v => num(v, 0), unitKey: 'storage.unit_years', higher: true }
    ];
    const metricById = id => METRICS.find(m => m.id === id);
    const unitOf = m => (m.unitKey ? T(m.unitKey) : m.unit || '');
    let metric = 'read';

    window.createGpuPicker({
      input: els.input,
      list: els.list,
      pool: () => ALL,
      search: searchDrives,
      meta: driveMeta,
      exclude: d => list.includes(d.id),
      onSelect: d => {
        if (list.length >= MAX) {
          window.showToast({ icon: ICONS.compare, tone: 'warning', text: T('storage_cmp.full') });
        } else {
          setList([...list, d.id]);
        }
        els.input.focus();
      }
    });

    function renderChips(drives) {
      els.slots.textContent = T('compare2.slots', { n: drives.length, max: MAX });
      const chips = drives.map(d => `
        <li class="compare-chip brand-line-${d.brand}">
          <button type="button" class="compare-chip-main" data-open-storage="${esc(d.id)}">
            ${window.brandBadge(d)}
            <span class="compare-chip-name">${esc(d.name)}</span>
            <span class="compare-chip-meta">${esc(`${kindText(d)} · ${sizeRange(d)}`)}</span>
          </button>
          <button type="button" class="icon-btn" data-storage-remove="${esc(d.id)}" aria-label="${esc(T('fx.remove'))}: ${esc(d.name)}" title="${esc(T('fx.remove'))}">${ICONS.close}</button>
        </li>`);
      for (let i = drives.length; i < MAX; i++) {
        chips.push(`<li class="compare-chip compare-chip-empty"><button type="button" data-storage-focus>${ICONS.search}<span>${esc(T('storage_cmp.add_slot'))}</span></button></li>`);
      }
      els.chips.innerHTML = chips.join('');
      els.input.disabled = drives.length >= MAX;
      els.input.placeholder = drives.length >= MAX ? T('compare2.full_placeholder', { max: MAX }) : T('storage_cmp.add_placeholder');
    }

    function renderPresets() {
      const current = [...list].sort().join('|');
      els.presets.innerHTML = PRESETS.map((group, i) => {
        const active = [...group].sort().join('|') === current;
        const label = group.map(id => fullName(findDrive(id)));
        return `<button type="button" class="preset-btn" data-storage-preset="${i}" aria-pressed="${active}">${label.map(n => esc(n)).join(' <span>vs</span> ')}</button>`;
      }).join('');
    }

    // Tarjeta del veredicto: ganador y diferencia con el segundo (más o menos, según la métrica)
    function verdictCard(labelKey, icon, drives, m) {
      const scored = drives.map(d => ({ d, v: m.value(d) })).filter(x => x.v > 0)
        .sort((a, b) => (m.higher ? b.v - a.v : a.v - b.v));
      if (scored.length < 2) return '';
      const [first, second] = scored;
      const pct = Math.round(m.higher ? (first.v / second.v - 1) * 100 : (1 - first.v / second.v) * 100);
      const detail = pct <= 0
        ? T('compare2.d_tie', { name: esc(second.d.name) })
        : T(m.higher ? 'compare2.d_more' : 'cpu_cmp.d_less', { pct, name: esc(second.d.name) });
      return `
        <article class="verdict-card">
          <span class="verdict-icon">${ICONS[icon] || ''}</span>
          <span class="verdict-label">${esc(T(labelKey))}</span>
          <strong class="verdict-winner">${esc(fullName(first.d))}</strong>
          <span class="verdict-detail">${esc(`${m.fmt(first.v)}${unitOf(m) ? ` ${unitOf(m)}` : ''}`)} · ${detail}</span>
        </article>`;
    }
    function renderVerdict(drives) {
      els.verdict.innerHTML = [
        verdictCard('storage_cmp.fastest_read', 'bolt', drives, metricById('read')),
        verdictCard('storage_cmp.fastest_write', 'sparkle', drives, metricById('write')),
        verdictCard('storage_cmp.most_endurance', 'target', drives, metricById('tbw')),
        verdictCard('storage_cmp.most_capacity', 'grid', drives, metricById('capacity'))
      ].join('');
    }

    // Capacidades que tienen al menos dos de los modelos; la primera opción es la mejor cifra de cada uno
    function renderCapacity(drives) {
      const common = [...new Set(drives.flatMap(storageSizes))].sort((x, y) => x - y).filter(v => drives.filter(d => storageSizes(d).includes(v)).length > 1);
      if (gb && !common.includes(gb)) gb = 0;
      els.capacity.innerHTML = [0, ...common].map(v => `<button type="button" role="radio" class="segmented-btn" data-storage-gb="${v}" aria-checked="${v === gb}" tabindex="${v === gb ? 0 : -1}">${esc(v ? size(v) : T('storage_cmp.best_figure'))}</button>`).join('');
    }

    function renderMetricButtons(drives) {
      const available = METRICS.filter(m => drives.filter(d => m.value(d) > 0).length >= 2);
      if (!available.some(m => m.id === metric)) metric = available.length ? available[0].id : 'read';
      els.metrics.innerHTML = METRICS.map(m => {
        const ok = available.includes(m);
        return `<button type="button" role="radio" class="segmented-btn" data-storage-metric="${m.id}" aria-checked="${m.id === metric}" ${ok ? '' : 'disabled'}>${esc(T(m.key))}</button>`;
      }).join('');
    }

    // Especificaciones en filas y modelos en columnas; se marca el mejor valor de cada fila con métrica
    function renderTable(drives) {
      const bestIndex = (values, higher) => {
        const valid = values.map((v, i) => [v, i]).filter(([v]) => v > 0);
        if (valid.length < 2) return -1;
        const target = higher ? Math.max(...valid.map(x => x[0])) : Math.min(...valid.map(x => x[0]));
        const winners = valid.filter(([v]) => v === target);
        return winners.length === valid.length ? -1 : winners[0][1];
      };
      const metricRow = (id, label, cellFn) => {
        const m = metricById(id);
        return { label: esc(label), cells: drives.map(cellFn), best: bestIndex(drives.map(m.value), m.higher), lower: !m.higher };
      };
      const textRow = (label, cellFn) => ({ label: esc(label), cells: drives.map(d => specValue(cellFn(d))), best: -1 });
      const rows = [
        textRow(T('storage.kind'), kindText),
        textRow(T('storage.interface'), ifaceText),
        textRow(T('storage.form'), formText),
        metricRow('capacity', T('storage.capacity'), d => specValue(sizeRange(d))),
        metricRow('read', T('storage_cmp.m_read'), d => specValue(mbs(at(d, 'read')))),
        metricRow('write', T('storage_cmp.m_write'), d => specValue(mbs(at(d, 'write')))),
        metricRow('iopsR', T('storage.iops_read'), d => specValue(iops(at(d, 'iopsR')))),
        metricRow('iopsW', T('storage.iops_write'), d => specValue(iops(at(d, 'iopsW')))),
        metricRow('tbw', T('storage.endurance'), d => specValue(tbw(at(d, 'tbw')))),
        metricRow('years', T('storage.warranty'), d => specValue(years(d.years))),
        textRow(T('storage.nand'), d => (gb ? nandOf(d, gb) : nandText(d))),
        textRow(T('storage.cache'), d => { const own = gb ? cacheText(figure(d, 'cache', gb)) : cacheRange(d); return own === '—' && isSsd(d) ? dramText(d) : own; }),
        textRow(T('storage.rpm'), rpmText),
        textRow(T('storage.recording'), recText),
        textRow(T('storage.workload'), d => (d.load ? T('storage.workload_value', { n: num(d.load, 0) }) : '—'))
      ]
        // Fuera las filas que no tiene ninguno de los elegidos (p. ej. las revoluciones entre SSD)
        .filter(r => r.cells.some(cell => !cell.includes('spec-pending')));
      cmpTable.innerHTML = `
        <caption class="visually-hidden">${esc(T('storage_cmp.title'))} ${esc(T('storage_cmp.title_hl'))}</caption>
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">${esc(T('comp.storage_short'))}</span></th>
            ${drives.map(d => `<th scope="col" class="brand-top-${d.brand}">${window.brandBadge(d)}<button type="button" class="spec-gpu-name" data-open-storage="${esc(d.id)}">${esc(d.name)}</button></th>`).join('')}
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
    const BRAND_COLORS = { samsung: '70,130,235', wd: '150,110,230', seagate: '110,190,60', toshiba: '235,70,70', corsair: '232,190,0', transcend: '40,170,190', kioxia: '240,140,60' };
    function renderChart() {
      const drives = selected();
      if (!els.canvas || drives.length < 2 || els.results.hidden) return;
      const m = metricById(metric);
      const values = drives.map(m.value);
      const { ctx, width, height } = fitCanvas(els.canvas, 300);
      const compact = width < 440;
      const maxVal = Math.max(...values, 1) * 1.08;
      // Hueco del eje: el de la cifra más larga (las IOPS pasan del millón) y el nombre de la métrica
      ctx.font = `${compact ? 10 : 11}px 'JetBrains Mono', monospace`;
      const axisW = Math.ceil(ctx.measureText(num(maxVal, maxVal >= 10 ? 0 : 1)).width);
      const padding = compact ? { top: 30, right: 12, bottom: 64, left: axisW + 26 } : { top: 30, right: 40, bottom: 70, left: Math.max(80, axisW + 40) };
      const chartW = width - padding.left - padding.right;
      const chartH = height - padding.top - padding.bottom;
      const gap = chartW / drives.length;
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
      ctx.fillText(`${T(m.key)}${unitOf(m) && !T(m.key).includes(unitOf(m)) ? ` (${unitOf(m)})` : ''}`, 0, 0);
      ctx.restore();
      values.forEach((val, i) => {
        const x = padding.left + gap * i + (gap - barW) / 2;
        const barH = (val / maxVal) * chartH;
        const y = padding.top + chartH - barH;
        const rgb = BRAND_COLORS[drives[i].brand] || '120,120,120';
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
        // Si el valor con su unidad no cabe en el hueco de la barra, va solo (la unidad está en el eje)
        const valueText = val ? `${m.fmt(val)}${unitOf(m) ? ` ${unitOf(m)}` : ''}` : '—';
        ctx.fillText(val && ctx.measureText(valueText).width > gap - 6 ? m.fmt(val) : valueText, x + barW / 2, y - 8);
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.72)';
        ctx.font = `${compact ? 10 : 11}px 'IBM Plex Sans', sans-serif`;
        const words = (compact && drives.length > 2 ? drives[i].name : fullName(drives[i])).split(' ');
        const mid = Math.ceil(words.length / 2);
        const labelY = padding.top + chartH + 20;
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
      const drives = selected();
      renderChips(drives);
      renderPresets();
      const enough = drives.length >= 2;
      els.empty.hidden = enough;
      els.results.hidden = !enough;
      if (enough) {
        renderCapacity(drives);
        renderVerdict(drives);
        renderMetricButtons(drives);
        renderTable(drives);
        renderChart();
        clearTimeout(trackTimer);
        trackTimer = setTimeout(() => track('storageCompare', drives.map(d => d.id)), 600);
      }
      // La URL refleja la comparación para poder compartirla
      const url = new URL(window.location.href);
      url.searchParams.delete('add');
      if (drives.length) url.searchParams.set('drives', drives.map(d => d.id).join(','));
      else url.searchParams.delete('drives');
      if (gb) url.searchParams.set('gb', gb);
      else url.searchParams.delete('gb');
      history.replaceState(null, '', url.pathname + url.search.replace(/%2C/g, ',') + url.hash);
    });

    document.addEventListener('click', e => {
      const rm = e.target.closest('[data-storage-remove]');
      if (rm) { setList(list.filter(n => n !== rm.dataset.storageRemove)); els.input.focus(); return; }
      if (e.target.closest('[data-storage-focus]')) { els.input.focus(); return; }
      const gbBtn = e.target.closest('[data-storage-gb]');
      if (gbBtn) {
        gb = Number(gbBtn.dataset.storageGb);
        window.renderAll();
        els.capacity.querySelector(`[data-storage-gb="${gb}"]`)?.focus();
        return;
      }
      const preset = e.target.closest('[data-storage-preset]');
      if (preset) { setList(PRESETS[Number(preset.dataset.storagePreset)]); return; }
      const metricBtn = e.target.closest('[data-storage-metric]');
      if (metricBtn && !metricBtn.disabled) {
        metric = metricBtn.dataset.storageMetric;
        els.metrics.querySelectorAll('[data-storage-metric]').forEach(b => b.setAttribute('aria-checked', b === metricBtn));
        renderChart();
      }
    });
    // Flechas izquierda/derecha entre métricas (patrón de grupo de radio)
    els.metrics.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const buttons = [...els.metrics.querySelectorAll('[data-storage-metric]:not([disabled])')];
      const idx = buttons.findIndex(b => b.dataset.storageMetric === metric);
      const next = buttons[(idx + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
      next.click();
      next.focus();
    });
    els.capacity.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const buttons = [...els.capacity.querySelectorAll('[data-storage-gb]')];
      const idx = buttons.findIndex(btn => btn.getAttribute('aria-checked') === 'true');
      buttons[(idx + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length].click();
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
  const timeline = document.getElementById('storage-timeline');
  const hof = document.getElementById('storage-hof-grid');
  if (timeline || hof) {
    // Dibujos con CSS (sin fotos): disco con platos, SSD de 2,5" y tarjeta
    const ART = {
      disk: '<span class="storage-art-platter"></span><span class="storage-art-arm"></span>',
      ssd: '<span class="storage-art-screws"></span>',
      m2: '<span class="storage-art-chips"></span><span class="storage-art-edge"></span>'
    };
    window.pageRenderers.push(() => {
      if (timeline) {
        timeline.innerHTML = STORAGE_TIMELINE.map(item => `
          <div class="timeline-item reveal">
            <div class="timeline-dot"></div>
            <div class="timeline-year">${esc(item.year)}</div>
            <h2>${esc((item.titles && item.titles[lang()]) || item.title)}</h2>
            <p>${esc(window.localText(item.desc))}</p>
          </div>`).join('');
        timeline.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));
      }
      if (hof) {
        hof.innerHTML = STORAGE_HALL_OF_FAME.map(item => `
          <article class="hof-card">
            <div class="hof-img-wrapper hof-chip-wrap">
              <div class="storage-art storage-art-${item.art}" aria-hidden="true">${ART[item.art]}<span class="storage-art-label">${esc(item.label)}</span></div>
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
  // HERRAMIENTAS: cuánto espacio, qué admite tu placa y tiempo de copia
  // =====================================================================
  // Comprobaciones con nombres (las usan las pruebas y las usará «Monta tu PC»)
  window.StorageCompat = {
    check(id, chipsetName) {
      const d = findDrive(id);
      const c = findChipset(chipsetName);
      return d && c ? storageCheckCompat(d, c) : null;
    },
    board: chipsetName => (findChipset(chipsetName) ? storageBoardSupport(findChipset(chipsetName)) : null),
    need: storageNeed
  };

  const toolsRoot = document.getElementById('storage-tools');
  if (toolsRoot) initTools();

  function initTools() {
    const TOOLS = ['space', 'board', 'copy'];
    let activeTool = TOOLS.includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'space';
    const params = new URLSearchParams(window.location.search);
    const picked = { chipset: findChipset(params.get('chipset')) || null, drive: findDrive(params.get('drive')) || null };

    function setTool(id, focus = false) {
      activeTool = id;
      TOOLS.forEach(t => {
        const tab = document.getElementById(`tab-storage-${t}`);
        tab.setAttribute('aria-selected', t === id);
        tab.tabIndex = t === id ? 0 : -1;
        document.getElementById(`panel-storage-${t}`).hidden = t !== id;
      });
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
      if (focus) document.getElementById(`tab-storage-${id}`).focus();
    }
    document.querySelectorAll('[data-storage-tool-tab]').forEach(tab => {
      tab.addEventListener('click', () => setTool(tab.dataset.storageToolTab));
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
    const sourceLinks = keys => [...new Set(keys)].map(key => STORAGE_SOURCES[key]).filter(Boolean)
      .map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.name)}</a>`).join(' · ');
    const driveList = drives => `<div class="similar-list">${drives.map(([d, meta]) => `
            <button type="button" class="similar-item" data-open-storage="${esc(d.id)}">
              ${window.brandBadge(d)}
              <span class="similar-name">${esc(d.name)}</span>
              <span class="similar-meta">${esc(meta)}</span>
            </button>`).join('')}</div>`;

    // ----- 1. ¿Cuánto espacio necesitas? -----
    const sp = {
      uses: document.getElementById('storage-sp-uses'),
      hours: document.getElementById('storage-sp-hours'),
      video: document.getElementById('storage-sp-video'),
      other: document.getElementById('storage-sp-other'),
      margin: document.getElementById('storage-sp-margin'),
      result: document.getElementById('storage-sp-result')
    };
    // Los programas de cada uso, como botones que se marcan (Windows viene marcado)
    const DEFAULT_APPS = ['win11'];
    sp.uses.innerHTML = STORAGE_USES.map(u => `
      <div class="tool-field">
        <span class="tool-label" id="storage-use-${u.id}" data-use-label="${u.id}"></span>
        <div class="ram-uses" role="group" aria-labelledby="storage-use-${u.id}">
          ${u.apps.map(a => `<button type="button" class="preset-btn" data-app="${a.id}" aria-pressed="${DEFAULT_APPS.includes(a.id)}">${esc(a.name)} <span data-app-gb="${a.gb}"></span></button>`).join('')}
        </div>
      </div>`).join('');
    const selectedApps = () => [...sp.uses.querySelectorAll('[data-app][aria-pressed="true"]')].map(b => b.dataset.app);
    sp.uses.addEventListener('click', e => {
      const btn = e.target.closest('[data-app]');
      if (!btn) return;
      btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true');
      renderSpace(true);
    });
    const inputValue = (input, max) => Math.min(Math.max(Number(input.value) || 0, 0), max);
    [sp.hours, sp.other].forEach(input => input.addEventListener('input', () => renderSpace(true)));
    bindSegmented(sp.video, () => renderSpace(true));
    bindSegmented(sp.margin, () => renderSpace(true));
    function renderSpace(userAction) {
      sp.uses.querySelectorAll('[data-use-label]').forEach(el => { el.textContent = T(`storage_tools.use_${el.dataset.useLabel}`); });
      sp.uses.querySelectorAll('[data-app-gb]').forEach(el => { el.textContent = size(Number(el.dataset.appGb)); });
      const need = storageNeed({
        apps: selectedApps(),
        videoHours: inputValue(sp.hours, 100000),
        videoId: checkedValue(sp.video),
        otherGb: inputValue(sp.other, 1000000),
        margin: Number(checkedValue(sp.margin) || 0)
      });
      if (!need) { sp.result.innerHTML = emptyState(ICONS.search, T('storage_tools.sp_empty')); return; }
      const gb = v => `${num(v, v < 10 ? 1 : 0)} ${GB()}`;
      const big = v => (v >= 1000 ? `${num(v / 1000, 2)} ${TB()}` : gb(v));
      // Unidades del catálogo de esa capacidad: SSD (NVMe PCIe 4.0 y SATA) o, si ninguno llega, discos duros
      const sizeGb = need.ssd || need.hdd;
      const fits = sizeGb ? ALL.filter(d => storageSizes(d).includes(sizeGb) && (need.ssd ? isSsd(d) && d.form !== '2230' && d.form !== '2242' : d.kind === 'hdd' && d.form === '35')) : [];
      const pickOf = kind => fits.filter(kind).sort((a, b) => (figure(b, 'read') || 0) - (figure(a, 'read') || 0)).slice(0, 2);
      const list = need.ssd ? [...pickOf(d => d.kind === 'nvme' && d.pcie === 4), ...pickOf(d => d.kind === 'sata' && d.form === '25')] : pickOf(() => true);
      const rows = [
        ...need.apps.map(a => [a.name, a.gb]),
        ...(need.videoGb ? [[T('storage_tools.sp_row_video', { h: num(inputValue(sp.hours, 100000)), q: (STORAGE_VIDEO.find(v => v.id === checkedValue(sp.video)) || STORAGE_VIDEO[0]).name }), need.videoGb]] : []),
        ...(need.otherGb ? [[T('storage_tools.sp_row_other'), need.otherGb]] : [])
      ];
      const src = [...need.apps.flatMap(a => a.src), ...(need.videoGb ? ['youtube'] : [])];
      sp.result.innerHTML = `
        <div class="mb-verdict is-ok" role="status">
          <span class="mb-verdict-icon" aria-hidden="true">${ICONS.grid || ''}</span>
          <div>
            <strong>${esc(need.ssd ? T('storage_tools.sp_ssd', { size: size(need.ssd) }) : need.hdd ? T('storage_tools.sp_hdd', { size: size(need.hdd) }) : T('storage_tools.sp_several'))}</strong>
            <span>${esc(T('storage_tools.sp_line', { used: big(need.used), total: big(need.total) }))}</span>
          </div>
        </div>
        <ul class="tool-list tool-list-compact ram-rows ram-apps">
          ${rows.map(([name, v]) => `
            <li class="tool-item">
              <span class="tool-item-name">${esc(name)}</span>
              <span class="tool-item-vram">${esc(big(v))}</span>
            </li>`).join('')}
        </ul>
        <p class="tool-note">${esc(T('storage_tools.sp_note'))}${src.length ? ` ${esc(T('storage_tools.sources'))} ${sourceLinks(src)}` : ''}</p>
        ${list.length ? `
          <h3 class="tool-subtitle">${esc(T('storage_tools.sp_drives', { size: size(sizeGb) }))}</h3>
          ${driveList(list.map(d => [d, [d.kind === 'nvme' ? `NVMe PCIe ${d.pcie}.0` : kindText(d), figure(d, 'read') ? mbs(figure(d, 'read')) : ''].filter(Boolean).join(' · ')]))}` : ''}`;
      if (userAction) track('tool', 'storage-space');
    }

    // ----- 2. ¿Qué admite tu placa? (y comprobación de una unidad) -----
    const bdResult = document.getElementById('storage-bd-result');
    const chipsetPicker = picker('storage-bd-chipset', () => CHIPSETS, searchChipsets, chipsetMeta, c => { picked.chipset = c; renderBoard(true); });
    const drivePicker = picker('storage-bd-drive', () => ALL, searchDrives, driveMeta, d => { picked.drive = d; renderBoard(true); });
    if (picked.chipset) chipsetPicker.setValue(picked.chipset.name);
    if (picked.drive) drivePicker.setValue(fullName(picked.drive));

    const CHECK_ICON = { ok: 'check', warn: 'alert', fail: 'close', info: 'alert' };
    const boardsText = boards => (boards ? (boards[0] === boards[1] ? String(boards[0]) : `${boards[0]}–${boards[1]}`) : '—');
    function checkText(check) {
      switch (check.id) {
        case 'slot': return check.reason === 'board' ? T('storage_tools.check_slot_board') : T(check.viaCpu ? 'storage_tools.check_slot_cpu' : 'storage_tools.check_slot_chipset', { gen: check.best });
        case 'link': return T(check.limited ? 'storage_tools.check_link_limited' : check.optional ? 'storage_tools.check_link_optional' : 'storage_tools.check_link_ok', { link: pcieText(check.gen, check.lanes), mbs: mbs(check.mbs), read: mbs(check.read) });
        case 'form': return T(check.form === '2280' ? 'storage_tools.check_form_2280' : 'storage_tools.check_form_short', { form: formText({ form: check.form }) });
        case 'm2sata': return T('storage_tools.check_m2sata');
        case 'sata': return check.ports ? T('storage_tools.check_sata', { n: check.ports }) : T('storage_tools.check_sata_unknown');
        case 'bay': return T('storage_tools.check_bay', { form: formText({ form: check.form }) });
        default: return '';
      }
    }
    function renderBoard(userAction) {
      const c = picked.chipset;
      if (!c) { bdResult.innerHTML = emptyState(ICONS.search, T('storage_tools.bd_empty')); return; }
      const support = storageBoardSupport(c);
      const cpuText = support.cpu === null ? T('storage_tools.bd_by_board')
        : support.cpu.length ? support.cpu.map(m => `${pcieText(m.gen, m.lanes)}${m.optional ? ` ${T('storage_tools.bd_optional')}` : ''}`).join(' + ')
          : T('mb.none');
      const rows = [
        [T('storage_tools.bd_cpu'), cpuText],
        [T('storage_tools.bd_chipset'), support.chipsetGen ? T('storage_tools.bd_up_to', { gen: support.chipsetGen }) : '—'],
        [T('storage_tools.bd_boards'), boardsText(support.boards)],
        [T('storage_tools.bd_sata'), support.sata ? T('storage_tools.bd_sata_up', { n: support.sata }) : '—']
      ];
      // NVMe del catálogo que aprovecha la ranura más rápida: los de su misma versión de PCIe
      const fits = support.best === null ? [] : ALL.filter(d => d.kind === 'nvme' && d.form === '2280' && (d.pcie === support.best || (d.alt && d.alt.pcie === support.best)))
        .sort((a, b) => figure(b, 'read') - figure(a, 'read')).slice(0, 4);
      const check = picked.drive ? storageCheckCompat(picked.drive, c) : null;
      bdResult.innerHTML = `
        <div class="tool-summary">
          ${window.brandBadge(c)}
          <div>
            <strong>${esc(c.name)}</strong>
            <span>${esc(c.socket)}${support.best ? ` · ${esc(T('storage_tools.bd_best', { link: pcieText(support.best, 4), mbs: mbs(storagePcieMbs(support.best, 4)) }))}` : ''}</span>
          </div>
        </div>
        <ul class="tool-list tool-list-compact ram-rows">
          ${rows.map(([name, value]) => `<li class="tool-item"><span class="tool-item-name">${esc(name)}</span><span class="tool-item-vram">${value === '—' ? pending() : esc(value)}</span></li>`).join('')}
        </ul>
        ${check ? `
          <div class="mb-verdict is-${check.status}" role="status">
            <span class="mb-verdict-icon" aria-hidden="true">${ICONS[CHECK_ICON[check.status]] || ''}</span>
            <div>
              <strong>${esc(T(`storage_tools.verdict_${check.status}`))}</strong>
              <span>${esc(fullName(picked.drive))} + ${esc(c.name)}</span>
            </div>
          </div>
          <ul class="mb-checks">
            ${check.checks.map(ch => `
              <li class="mb-check is-${ch.status}">
                <span class="mb-check-icon" aria-hidden="true">${ICONS[CHECK_ICON[ch.status]] || ''}</span>
                <span><strong>${esc(T(`storage_tools.check_${ch.id}_label`))}</strong> ${esc(checkText(ch))}</span>
              </li>`).join('')}
          </ul>` : ''}
        ${fits.length ? `
          <h3 class="tool-subtitle">${esc(T('storage_tools.bd_fits', { gen: support.best }))}</h3>
          ${driveList(fits.map(d => [d, `${mbs(figure(d, 'read'))} · ${sizeRange(d)}`]))}` : ''}
        <p class="tool-note">${esc(T('storage_tools.bd_note'))} ${sourceLinks(['wikiPcie', 'wikiM2', 'wikiSata'])} · <a href="${window.pageHref(c.segment === 'workstation' ? 'mb-workstation' : 'mb-desktop')}?chipset=${encodeURIComponent(c.name)}">${esc(T('storage_tools.bd_chipset_link', { name: c.name }))}</a></p>`;
      if (userAction) track('tool', 'storage-board');
    }

    // ----- 3. Tiempo de copia -----
    const cp = {
      size: document.getElementById('storage-cp-size'),
      presets: document.getElementById('storage-cp-presets'),
      read: document.getElementById('storage-cp-read'),
      write: document.getElementById('storage-cp-write'),
      result: document.getElementById('storage-cp-result')
    };
    // Elegir una unidad rellena su velocidad; escribirla a mano borra el nombre elegido
    const source = { from: findDrive('seagate-barracuda-35'), to: findDrive('samsung-990-pro') };
    const fromPicker = picker('storage-cp-from', () => ALL.filter(d => figure(d, 'read')), searchDrives, driveMeta, d => { source.from = d; cp.read.value = figure(d, 'read'); renderCopy(true); });
    const toPicker = picker('storage-cp-to', () => ALL.filter(d => figure(d, 'write')), searchDrives, driveMeta, d => { source.to = d; cp.write.value = figure(d, 'write'); renderCopy(true); });
    fromPicker.setValue(fullName(source.from));
    toPicker.setValue(fullName(source.to));
    cp.read.value = figure(source.from, 'read');
    cp.write.value = figure(source.to, 'write');
    cp.read.addEventListener('input', () => { source.from = null; fromPicker.setValue(''); renderCopy(true); });
    cp.write.addEventListener('input', () => { source.to = null; toPicker.setValue(''); renderCopy(true); });
    cp.size.addEventListener('input', () => renderCopy(true));
    const CP_PRESETS = [['cod', 115], ['bg3', 150], ['win11', 64], [null, 1000]];
    const appName = id => (STORAGE_USES.flatMap(u => u.apps).find(a => a.id === id) || { name: '' }).name;
    cp.presets.addEventListener('click', e => {
      const btn = e.target.closest('[data-cp-preset]');
      if (!btn) return;
      cp.size.value = btn.dataset.cpPreset;
      renderCopy(true);
    });
    function duration(s) {
      if (s < 1) return `< 1 ${T('storage.unit_s')}`;
      const total = Math.round(s);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const sec = total % 60;
      if (h) return `${num(h, 0)} ${T('storage.unit_h')} ${m} ${T('storage.unit_min')}`;
      return m ? `${m} ${T('storage.unit_min')} ${sec} ${T('storage.unit_s')}` : `${sec} ${T('storage.unit_s')}`;
    }
    // Referencias: la misma copia entre dos unidades iguales, la más rápida del catálogo de cada tipo
    const REFERENCES = [['hdd', d => d.kind === 'hdd' && d.form === '35'], ['sata', d => d.kind === 'sata'], ['pcie3', d => d.pcie === 3], ['pcie4', d => d.pcie === 4], ['pcie5', d => d.pcie === 5]]
      .map(([id, test]) => {
        const best = ALL.filter(d => test(d) && figure(d, 'read') && figure(d, 'write'))
          .sort((a, b) => Math.min(figure(b, 'read'), figure(b, 'write')) - Math.min(figure(a, 'read'), figure(a, 'write')))[0];
        return { id, drive: best };
      }).filter(r => r.drive);
    function renderCopy(userAction) {
      cp.presets.innerHTML = CP_PRESETS.map(([id, gb]) => `<button type="button" class="preset-btn" data-cp-preset="${gb}" aria-pressed="${Number(cp.size.value) === gb}">${id ? `${esc(appName(id))} <span>${esc(size(gb))}</span>` : esc(size(gb))}</button>`).join('');
      const gb = inputValue(cp.size, 1000000);
      const read = inputValue(cp.read, 100000);
      const write = inputValue(cp.write, 100000);
      const seconds = storageCopySeconds(gb, read, write);
      if (!seconds) { cp.result.innerHTML = emptyState(ICONS.search, T('storage_tools.cp_empty')); return; }
      const bars = [
        { label: T('storage_tools.cp_yours'), seconds, speed: Math.min(read, write), own: true },
        ...REFERENCES.map(r => ({ label: T(`storage_tools.cp_ref_${r.id}`, { name: fullName(r.drive) }), seconds: storageCopySeconds(gb, figure(r.drive, 'read'), figure(r.drive, 'write')), speed: Math.min(figure(r.drive, 'read'), figure(r.drive, 'write')) }))
      ];
      const worst = Math.max(...bars.map(x => x.seconds));
      const limit = read === write ? 'both' : read < write ? 'read' : 'write';
      cp.result.innerHTML = `
        <div class="mb-verdict is-ok" role="status">
          <span class="mb-verdict-icon" aria-hidden="true">${ICONS.bolt || ''}</span>
          <div>
            <strong>${esc(T('storage_tools.cp_time', { time: duration(seconds) }))}</strong>
            <span>${esc(T(`storage_tools.cp_limit_${limit}`, { mbs: mbs(Math.min(read, write)) }))}</span>
          </div>
        </div>
        <ul class="ram-lat-bars">
          ${bars.map(x => `
            <li class="ram-lat-bar${x.own ? ' is-best' : ''}">
              <span class="ram-lat-label">${esc(x.label)}</span>
              <span class="ram-lat-track"><span style="width: ${Math.max(1, Math.round((x.seconds / worst) * 100))}%"></span></span>
              <span class="ram-lat-value">${esc(`${duration(x.seconds)} · ${mbs(x.speed)}`)}</span>
            </li>`).join('')}
        </ul>
        <p class="tool-note">${esc(T('storage_tools.cp_note'))}</p>`;
      if (userAction) track('tool', 'storage-copy');
    }

    // Los textos se vuelven a pintar al cambiar de idioma (renderAll)
    window.pageRenderers.push(() => { renderSpace(false); renderBoard(false); renderCopy(false); });
  }
})();
