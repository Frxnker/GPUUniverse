// ===== MI PC (pages/my-pc.html, Fase M) =====
// El PC de casa pieza a pieza: ficha resumen, compatibilidad, consumo, holguras, almacenamiento, mejoras y guía
// de montaje. Todo sale de los catálogos de la web (js/data-cpu.js, data-mb.js, data-ram.js, data-storage.js y
// data.js) y de js/data-mypc.js, con sus mismas funciones de compatibilidad. Lo que no se ha podido comprobar
// se muestra «—».
// También da los textos y las fichas de las piezas al visor 3D (window.MyPC, que lee js/mypc-3d.js) y maneja
// sus controles: montar y desmontar en orden, paso a paso, vista explosionada, laterales, transparencia,
// cables, flujo de aire, RGB y cámaras. Sin WebGL los controles del visor se desactivan y la lista de piezas
// sigue abriendo sus fichas. Con «reducir movimiento», todo cambia sin animación.
(function () {
  if (typeof MYPC_PARTS === 'undefined' || !document.body || !('mypcPage' in document.body.dataset)) return;

  const T = (key, vars) => window.tr(key, '', vars);
  const esc = window.escapeHtml;
  const DASH = '—';
  const has = v => v !== null && v !== undefined;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICONS = window.GPUIcons || {};

  // ----- Catálogos -----
  const cat = {
    cpus: typeof DESKTOP_CPUS !== 'undefined' ? DESKTOP_CPUS : [],
    chipsets: typeof MB_CHIPSETS !== 'undefined' ? MB_CHIPSETS : [],
    platforms: typeof CPU_PLATFORMS !== 'undefined' ? CPU_PLATFORMS : {},
    kits: typeof RAM_KITS !== 'undefined' ? RAM_KITS : [],
    drives: typeof STORAGE_DRIVES !== 'undefined' ? STORAGE_DRIVES : [],
    gpus: typeof DESKTOP_GPUS !== 'undefined' ? DESKTOP_GPUS : []
  };
  const entry = id => mypcCatalogEntry(mypcPart(id), cat);
  const CPU = entry('cpu');
  const CHIPSET = entry('mb');
  const KIT = entry('ram');
  const GPU = entry('gpu');
  const STORAGE = mypcStorage(cat);
  const driveOf = id => STORAGE.drives.find(d => d.part === id) || null;
  const nameOf = id => (mypcPart(id) || {}).name || DASH;

  // ----- Formato -----
  const num = (n, d = 1) => (has(n) ? Number(n).toLocaleString(window.currentLocale(), { maximumFractionDigits: d }) : DASH);
  const unit = (n, key, d) => (has(n) ? `${num(n, d)} ${T(key)}` : DASH);
  const W = (n, d = 0) => unit(n, 'mypc.unit_w', d);
  const MM = (n, d = 1) => unit(n, 'mypc.unit_mm', d);
  const GHZ = n => unit(n, 'mypc.unit_ghz', 1);
  const GB = n => unit(n, 'ram.unit_gb', 0);
  const MBS = n => unit(n, 'storage.unit_mbs', 0);
  const size = gb => (gb >= 1000 ? unit(gb / 1000, 'storage.unit_tb', 1) : GB(gb));
  const dims = list => (list.every(has) ? `${list.map(v => num(v, 2)).join(' × ')} ${T('mypc.unit_mm')}` : DASH);
  const years = n => (has(n) ? window.trPlural('mypc.years', n) : DASH);
  const pcie = (gen, lanes) => `PCIe ${gen}.0 ×${lanes}`;
  const range = (a, b, fmt) => (has(a) && has(b) ? `${num(a, 1)}–${fmt(b)}` : DASH);
  const sourceLinks = keys => keys.map(k => MYPC_SOURCES[k]).filter(Boolean)
    .map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.name)}</a>`).join(' · ');

  // Ficha de cada pieza en su catálogo (enlace directo que abre la ficha)
  function catalogHref(part) {
    const c = part && part.catalog;
    if (!c) return null;
    if (c.type === 'cpu') return `${window.pageHref('cpu-desktop')}?cpu=${encodeURIComponent(c.name)}`;
    if (c.type === 'mb') return `${window.pageHref('mb-desktop')}?chipset=${encodeURIComponent(c.chipset)}`;
    if (c.type === 'ram') return `${window.pageHref('ram-ddr4')}?kit=${encodeURIComponent(c.part)}`;
    if (c.type === 'storage') {
      const drive = mypcDrive(cat, c.id);
      return `${window.pageHref(drive && drive.kind === 'hdd' ? 'storage-hdd' : 'storage-nvme')}?drive=${encodeURIComponent(c.id)}`;
    }
    if (c.type === 'gpu') return `${window.pageHref('gaming')}?gpu=${encodeURIComponent(c.name)}`;
    return null;
  }
  // Web del fabricante de las piezas que aún no tienen catálogo (fuente, refrigeración, caja y ventiladores)
  const MAKER_URL = { psu: MYPC_PSU.url, aio: MYPC_COOLER.url, case: MYPC_CASE.url, sp120: MYPC_FANS.url, lnc: MYPC_LNC.url };
  const HEADERS = mypcHeaders();
  // Cabezales en los que va cada cosa («SYS_FAN1, SYS_FAN2 y SYS_FAN4»)
  const headersOf = device => HEADERS.fan.filter(f => f.devices.includes(device)).map(f => f.id);
  // Lista con «y» en el idioma de la página («SYS_FAN1, SYS_FAN2 y SYS_FAN4»)
  const list = items => {
    if (!items.length) return '';
    try { return new Intl.ListFormat(window.currentLocale(), { style: 'long', type: 'conjunction' }).format(items); } catch (e) { return items.join(', '); }
  };
  const AIR = mypcAirflow();
  const ROLE_KEY = { system: 'mypc.role_system', apps: 'mypc.role_apps', archive: 'mypc.role_archive' };
  const ROLE_DESC_KEY = { system: 'mypc.role_system_desc', apps: 'mypc.role_apps_desc', archive: 'mypc.role_archive_desc' };

  // ===== TEXTOS Y FICHAS DE LAS PIEZAS (visor 3D y lista de piezas) =====
  const ssdRows = id => {
    const s = driveOf(id);
    const d = s && s.drive;
    const v = d ? mypcVariant(d, s.gb) : null;
    const slot = MYPC_BOARD.m2.find(m => m.id === s.slot);
    const check = mypcChecks(cat).find(c => c.id === 'm2' && c.part === id);
    return [
      ['mypc.row_model', nameOf(id)],
      ['mypc.row_part', v && v.part ? v.part : DASH],
      ['mypc.row_slot', T(slot.from === 'cpu' ? 'mypc.v_slot_cpu' : 'mypc.v_slot_chipset', { slot: slot.id, link: pcie(slot.gen, slot.lanes) })],
      ['mypc.row_interface', d ? `${pcie(d.pcie, d.lanes)} · NVMe ${d.nvme || DASH}` : DASH],
      ['mypc.row_link', check && has(check.gen) ? pcie(check.gen, check.lanes) : DASH],
      ['mypc.row_speed', v ? `${MBS(v.read)} / ${MBS(v.write)}` : DASH],
      ['mypc.row_tbw', v && has(v.tbw) ? `${num(v.tbw, 0)} TB` : DASH],
      ['mypc.row_warranty', years(d && d.years)],
      ['mypc.row_role', T(ROLE_KEY[s.role])]
    ];
  };
  const ROWS = {
    case: () => [
      ['mypc.row_model', `${nameOf('case')} (${MYPC_CASE.part})`],
      ['mypc.row_size', dims(MYPC_CASE.size)],
      ['mypc.row_weight', unit(MYPC_CASE.kg, 'mypc.unit_kg', 1)],
      ['mypc.row_fans_included', T('mypc.v_case_fans', { size: MM(120, 0) })],
      ['mypc.row_fans_build', T('mypc.v_fans_build', { n: MYPC_COOLING.front.n })],
      ['mypc.row_max_gpu', MM(MYPC_CASE.maxGpu, 0)],
      ['mypc.row_max_cooler', MM(MYPC_CASE.maxCooler, 0)],
      ['mypc.row_max_psu', T('mypc.v_max_psu', { cage: MM(MYPC_CASE.maxPsuWithCage, 0), free: MM(MYPC_CASE.maxPsu, 0) })],
      ['mypc.row_bays', T('mypc.v_bays', { hdd: MYPC_CASE.bays.hdd, ssd: MYPC_CASE.bays.ssd })],
      ['mypc.row_slots', num(MYPC_CASE.slots, 0)]
    ],
    glass: () => [['mypc.row_part_of', nameOf('case')], ['mypc.row_step', T('mypc.steps.glass.title')]],
    front: () => [
      ['mypc.row_part_of', nameOf('case')],
      ['mypc.row_front_fans', T('mypc.v_front_fans', { n120: MYPC_CASE.fans.front.n120, n140: MYPC_CASE.fans.front.n140 })],
      ['mypc.row_installed', `${MYPC_COOLING.front.n} × ${nameOf('sp120')}`],
      ['mypc.row_front_rad', MYPC_CASE.radiators.front.map(r => MM(r, 0)).join(' / ')]
    ],
    fans: () => [
      ['mypc.row_part_of', nameOf('case')],
      ['mypc.row_model', T('mypc.v_stock_fan', { name: MYPC_CASE.fans.stock, size: MM(120, 0) })],
      ['mypc.row_position', T('mypc.v_rear_out')],
      ['mypc.row_header', list(headersOf('rearFan'))],
      ['mypc.row_fan_data', DASH]
    ],
    sp120: () => [
      ['mypc.row_model', `${nameOf('sp120')} (${MYPC_FANS.part})`],
      ['mypc.row_qty', T('mypc.v_qty', { n: MYPC_FANS.n, size: MM(MYPC_FANS.size, 0), thick: MM(MYPC_FANS.thick, 0) })],
      ['mypc.row_fan_speed', T('mypc.v_fan_rpm', { max: num(MYPC_FANS.rpm, 0), tol: MYPC_FANS.rpmTol, min: num(MYPC_FANS.rpmMin, 0) })],
      ['mypc.row_airflow', `${range(MYPC_FANS.cfm[0], MYPC_FANS.cfm[1], n => num(n, 2))} CFM`],
      ['mypc.row_pressure', `${range(MYPC_FANS.pressure[0], MYPC_FANS.pressure[1], n => num(n, 2))} mmH₂O`],
      ['mypc.row_noise', `${range(MYPC_FANS.dba[0], MYPC_FANS.dba[1], n => num(n, 1))} dBA`],
      ['mypc.row_current', T('mypc.v_fan_current', { a: unit(MYPC_FANS.amps, 'mypc.unit_a', 2), w: W(MYPC_FANS.amps * MYPC_BOARD.fanVolts, 1) })],
      ['mypc.row_voltage', has(MYPC_FANS.volts) ? `${num(MYPC_FANS.volts, 0)} V` : DASH],
      ['mypc.row_leds', T('mypc.v_leds_hub', { n: MYPC_FANS.leds })],
      ['mypc.row_bearing', T('mypc.v_bearing_hydraulic')],
      ['mypc.row_connectors', T('mypc.v_fan_connectors', { headers: list(headersOf('sp120')) })],
      ['mypc.row_position', T('mypc.v_front_in')],
      ['mypc.row_warranty', years(MYPC_FANS.years)]
    ],
    lnc: () => [
      ['mypc.row_model', `${nameOf('lnc')} (${MYPC_LNC.part})`],
      ['mypc.row_in_box', T('mypc.v_in_box', { part: MYPC_LNC.inBox })],
      ['mypc.row_lnc_fans', T('mypc.v_lnc_fans', { n: HEADERS.lnc.fans, max: MYPC_LNC.maxFans })],
      ['mypc.row_usb', T('mypc.v_lnc_usb', { header: HEADERS.lnc.usb || DASH })],
      ['mypc.row_power_in', T('mypc.v_lnc_power')],
      ['mypc.row_size', dims(MYPC_LNC.size)],
      ['mypc.row_mount', T('mypc.v_lnc_mount')],
      ['mypc.row_speed_control', T('mypc.v_lnc_speed')]
    ],
    psu: () => [
      ['mypc.row_model', `${nameOf('psu')} (${MYPC_PSU.part})`],
      ['mypc.row_power', W(MYPC_PSU.watts)],
      ['mypc.row_efficiency', MYPC_PSU.efficiency],
      ['mypc.row_modular', T('mypc.v_modular_full')],
      ['mypc.row_standard', MYPC_PSU.standard],
      ['mypc.row_rail12', unit(MYPC_PSU.rail12, 'mypc.unit_a', 1)],
      ['mypc.row_fan', T('mypc.v_psu_fan', { size: MM(MYPC_PSU.fan.size, 0) })],
      ['mypc.row_size', dims(MYPC_PSU.size)],
      ['mypc.row_warranty', years(MYPC_PSU.years)]
    ],
    mb: () => [
      ['mypc.row_model', nameOf('mb')],
      ['mypc.row_chipset', `Intel ${MYPC_BOARD.chipset}`],
      ['mypc.row_form', `ATX · ${dims(MYPC_BOARD.size)}`],
      ['mypc.row_socket', CPU ? CPU.socket : DASH],
      ['mypc.row_memory', T('mypc.v_mb_memory', { n: MYPC_BOARD.dimms, type: MYPC_BOARD.memory, max: GB(MYPC_BOARD.maxGb) })],
      ['mypc.row_mem_speeds', `${MYPC_BOARD.memSpeeds.join(' / ')} MT/s`],
      ['mypc.row_pcie', MYPC_BOARD.pcie.map(p => `${p.id} ${p.gen}.0 ×${p.lanes}`).join(' · ')],
      ['mypc.row_m2', MYPC_BOARD.m2.map(m => `${m.id} ${pcie(m.gen, m.lanes)}`).join(' · ')],
      ['mypc.row_sata', `${MYPC_BOARD.sata.length} (${MYPC_BOARD.sata[0]}–${MYPC_BOARD.sata[MYPC_BOARD.sata.length - 1]})`],
      ['mypc.row_network', `${MYPC_BOARD.lan} · ${MYPC_BOARD.wifi} · Bluetooth ${MYPC_BOARD.bt}`]
    ],
    cpu: () => [
      ['mypc.row_model', nameOf('cpu')],
      ['mypc.row_cores', CPU ? T('mypc.v_cores', { cores: CPU.cores, p: CPU.p, e: CPU.e, threads: CPU.threads }) : DASH],
      ['mypc.row_pclock', CPU ? range(CPU.base, CPU.boost, GHZ) : DASH],
      ['mypc.row_eclock', range(MYPC_CPU.eBase, MYPC_CPU.eBoost, GHZ)],
      ['mypc.row_cache', CPU ? `L3 ${num(CPU.l3, 0)} MB · L2 ${num(MYPC_CPU.l2, 0)} MB` : DASH],
      ['mypc.row_cpu_power', CPU ? T('mypc.v_cpu_power', { base: W(CPU.tdp), max: W(CPU.maxPower) }) : DASH],
      ['mypc.row_socket', CPU ? CPU.socket : DASH],
      ['mypc.row_memory', CPU ? CPU.mem.join(' / ') : DASH],
      ['mypc.row_igpu', T('mypc.v_no_igpu')],
      ['mypc.row_process', MYPC_CPU.process]
    ],
    aio: () => [
      ['mypc.row_model', nameOf('aio')],
      ['mypc.row_radiator', `${MM(240, 0)} · ${dims(MYPC_COOLER.radiator)}`],
      ['mypc.row_aio_fans', `2 × ${MM(MYPC_COOLER.fans.size, 0)} · ${num(MYPC_COOLER.fans.cfm, 1)} CFM · ${num(MYPC_COOLER.fans.pressure, 2)} mmH₂O`],
      ['mypc.row_fan_rpm', DASH],
      ['mypc.row_pump', `${num(MYPC_COOLER.pump.rpm, 0)} ${T('storage.unit_rpm')} · ${W(MYPC_COOLER.pump.watts, 2)}`],
      ['mypc.row_block', dims(MYPC_COOLER.block)],
      ['mypc.row_tubes', MM(MYPC_COOLER.tube, 0)],
      ['mypc.row_sockets', MYPC_COOLER.sockets.join(', ')],
      ['mypc.row_tdp', DASH],
      ['mypc.row_position', T('mypc.v_aio_position')],
      ['mypc.row_headers', T('mypc.v_aio_headers', { fans: list(headersOf('aioFan')), pump: list(headersOf('pump')), argb: list(HEADERS.rgb.filter(r => r.what === 'aio').map(r => r.id)) })]
    ],
    ram: () => [
      ['mypc.row_model', nameOf('ram')],
      ['mypc.row_part', `${KIT ? KIT.part : DASH} × ${MYPC_RAM.kits}`],
      ['mypc.row_total', KIT ? `${GB(MYPC_RAM.modules * KIT.moduleGb)} (${MYPC_RAM.modules} × ${GB(KIT.moduleGb)})` : DASH],
      ['mypc.row_ram_xmp', KIT ? `${KIT.type}-${KIT.speed} CL${KIT.cl} · ${num(KIT.voltage, 2)} V (XMP ${KIT.xmp})` : DASH],
      ['mypc.row_ram_spd', KIT && KIT.spd ? `${KIT.type}-${KIT.spd.speed} CL${KIT.spd.cl} · ${num(KIT.spd.voltage, 2)} V` : DASH],
      ['mypc.row_dimms', MYPC_RAM.slots.join(', ')],
      ['mypc.row_rgb', T(KIT && KIT.rgb ? 'mypc.v_yes' : 'mypc.v_no')]
    ],
    m2a: () => ssdRows('m2a'),
    m2b: () => ssdRows('m2b'),
    hdd: () => {
      const s = driveOf('hdd');
      const v = s && s.drive ? mypcVariant(s.drive, s.gb) : null;
      return [
        ['mypc.row_model', nameOf('hdd')],
        ['mypc.row_part', v ? v.part : DASH],
        ['mypc.row_port', T('mypc.v_sata_port', { port: s.port })],
        ['mypc.row_rpm', v && has(v.rpm) ? `${num(v.rpm, 0)} ${T('storage.unit_rpm')}` : DASH],
        ['mypc.row_rate', v ? MBS(v.rate) : DASH],
        ['mypc.row_cache_mb', v && has(v.cache) ? `${num(v.cache, 0)} ${T('storage.unit_mb')}` : DASH],
        ['mypc.row_warranty', years(s.drive && s.drive.years)],
        ['mypc.row_role', T(ROLE_KEY[s.role])]
      ];
    },
    gpu: () => [
      ['mypc.row_model', nameOf('gpu')],
      ['mypc.row_part', MYPC_GPU.part],
      ['mypc.row_chip', GPU ? `${GPU.name} · ${GPU.arch}` : DASH],
      ['mypc.row_vram', GPU ? GPU.vram : DASH],
      ['mypc.row_gpu_power', GPU ? `${W(parseInt(GPU.tdp, 10))} (NVIDIA)` : DASH],
      ['mypc.row_size', dims([MYPC_GPU.length, MYPC_GPU.height, MYPC_GPU.thickness])],
      ['mypc.row_boost', has(MYPC_GPU.boost) ? `${num(MYPC_GPU.boost, 0)} MHz` : DASH],
      ['mypc.row_connector', MYPC_GPU.connector || DASH],
      ['mypc.row_psu_rec', has(MYPC_GPU.psuRec) ? W(MYPC_GPU.psuRec) : DASH],
      ['mypc.row_slot', T('mypc.v_gpu_slot', { slot: MYPC_GPU_SLOT.slot, link: pcie(4, 16), card: pcie(MYPC_GPU.pcie, MYPC_GPU.lanes) })]
    ],
    cables: () => [
      ['mypc.row_part_of', nameOf('psu')],
      ['mypc.row_cables', T('mypc.v_cables', { atx: MM(MYPC_PSU.atxCable, 0), eps: MYPC_PSU.connectors.eps, pcie: MYPC_PSU.connectors.pcie, sata: MYPC_PSU.connectors.sata, molex: MYPC_PSU.connectors.molex })],
      ['mypc.row_12v2x6', T('mypc.v_no_12v2x6')],
      ['mypc.row_connected', T('mypc.v_connected')]
    ]
  };

  function partExtra(id) {
    const owner = MYPC_VIEW_OWNER[id] || id;
    const part = mypcPart(owner);
    if (!part) return '';
    const href = catalogHref(part);
    const link = href
      ? `<a class="mypc-part-link" href="${esc(href)}">${esc(T('mypc.open_catalog'))} <span aria-hidden="true">→</span></a>`
      : MAKER_URL[owner] ? `<a class="mypc-part-link" href="${esc(MAKER_URL[owner])}" target="_blank" rel="noopener noreferrer">${esc(T('mypc.open_maker'))} <span aria-hidden="true">↗</span></a>` : '';
    const note = !href && MAKER_URL[owner] ? `<p class="part-note">${esc(T('mypc.no_catalog_yet'))}</p>` : '';
    return `${note}<p class="part-note mypc-part-sources">${esc(T('mypc.sources'))}: ${sourceLinks(part.src)}</p>${link}`;
  }

  window.MyPC = {
    partTitle: id => T(`mypc.parts.${id}.title`),
    partDesc: id => T(`mypc.parts.${id}.desc`),
    partRows: id => (ROWS[id] ? ROWS[id]().map(([key, value]) => [T(key), value]) : []),
    partExtra
  };

  // ===== SECCIONES DE LA PÁGINA =====
  const $ = id => document.getElementById(id);
  const POWER = () => mypcPower(cat);

  function renderStats() {
    const values = {
      parts: num(MYPC_PARTS.length, 0),
      storage: size(STORAGE.totalGb),
      power: W(POWER().total),
      reviewed: window.formatDate ? window.formatDate(MYPC_META.reviewed) : MYPC_META.reviewed
    };
    document.querySelectorAll('[data-mypc-stat]').forEach(el => { el.textContent = values[el.dataset.mypcStat] || DASH; });
  }

  // ----- Ficha resumen -----
  const SUMMARY = {
    cpu: () => CPU ? `${T('mypc.v_cores', { cores: CPU.cores, p: CPU.p, e: CPU.e, threads: CPU.threads })} · ${GHZ(CPU.boost)} · ${W(CPU.tdp)}/${W(CPU.maxPower)}` : DASH,
    aio: () => `${MM(240, 0)} · 2 × ${MM(120, 0)} · ${T('mypc.v_aio_position')}`,
    sp120: () => `${MYPC_FANS.n} × ${MM(MYPC_FANS.size, 0)} · ${num(MYPC_FANS.rpm, 0)} ${T('storage.unit_rpm')} · ${num(MYPC_FANS.cfm[1], 2)} CFM · ${T('mypc.v_leds_hub', { n: MYPC_FANS.leds })}`,
    lnc: () => `${T('mypc.v_lnc_fans', { n: HEADERS.lnc.fans, max: MYPC_LNC.maxFans })} · ${T('mypc.v_lnc_usb', { header: HEADERS.lnc.usb || DASH })}`,
    mb: () => `B760 · ATX · ${MYPC_BOARD.dimms} × ${MYPC_BOARD.memory} · 2 × M.2 · ${MYPC_BOARD.wifi}`,
    ram: () => KIT ? `${GB(MYPC_RAM.modules * KIT.moduleGb)} (${MYPC_RAM.modules} × ${GB(KIT.moduleGb)}) · ${KIT.type}-${KIT.speed} CL${KIT.cl}` : DASH,
    gpu: () => GPU ? `${GPU.vram} · ${W(parseInt(GPU.tdp, 10))} · ${dims([MYPC_GPU.length, MYPC_GPU.height, MYPC_GPU.thickness])}` : DASH,
    m2a: () => storageSummary('m2a'),
    m2b: () => storageSummary('m2b'),
    hdd: () => storageSummary('hdd'),
    psu: () => `${W(MYPC_PSU.watts)} · ${MYPC_PSU.efficiency} · ${T('mypc.v_modular_full')}`,
    case: () => `${dims(MYPC_CASE.size)} · ${T('mypc.v_case_fans', { size: MM(120, 0) })}`
  };
  function storageSummary(id) {
    const s = driveOf(id);
    const where = s.slot || s.port;
    const iface = s.drive && s.drive.kind === 'hdd' ? 'SATA' : s.drive ? pcie(s.drive.pcie, s.drive.lanes) : DASH;
    return `${size(s.gb)} · ${iface} · ${where} · ${MBS(s.read)}`;
  }
  const KIND_KEY = { cpu: 'mypc.kind_cpu', cooler: 'mypc.kind_cooler', mb: 'mypc.kind_mb', ram: 'mypc.kind_ram', gpu: 'mypc.kind_gpu', storage: 'mypc.kind_storage', psu: 'mypc.kind_psu', case: 'mypc.kind_case', fans: 'mypc.kind_fans', rgb: 'mypc.kind_rgb' };
  function renderSheet() {
    const el = $('mypc-sheet');
    if (!el) return;
    el.innerHTML = `
      <thead><tr><th scope="col">${esc(T('mypc.col_part'))}</th><th scope="col">${esc(T('mypc.col_model'))}</th><th scope="col">${esc(T('mypc.col_key'))}</th><th scope="col">${esc(T('mypc.col_links'))}</th></tr></thead>
      <tbody>${MYPC_PARTS.map(p => {
        const href = catalogHref(p);
        const link = href
          ? `<a href="${esc(href)}">${esc(T('mypc.open_catalog'))}</a>`
          : `<a href="${esc(MAKER_URL[p.id])}" target="_blank" rel="noopener noreferrer">${esc(T('mypc.open_maker'))}</a>`;
        const extra = p.kits ? ` <small>× ${p.kits}</small>` : p.qty ? ` <small>× ${p.qty}</small>` : '';
        return `<tr>
          <th scope="row">${esc(T(KIND_KEY[p.kind]))}</th>
          <td><strong>${esc(p.name)}</strong>${extra}${p.ref ? `<small>${esc(p.ref)}</small>` : ''}</td>
          <td>${esc(SUMMARY[p.id]())}</td>
          <td class="mypc-sheet-links">${link}<button type="button" class="mypc-show" data-mypc-show="${p.id}">${esc(T('mypc.show_3d'))}</button></td>
        </tr>`;
      }).join('')}</tbody>`;
  }

  // ----- Compatibilidad -----
  const CHECK_ICON = { ok: 'check', warn: 'alert', fail: 'close', info: 'alert' };
  const worst = list => (list.includes('fail') ? 'fail' : list.includes('warn') ? 'warn' : list.includes('info') ? 'info' : 'ok');
  function compatRows() {
    const rows = [];
    const own = mypcChecks(cat);
    const ownCheck = id => own.find(c => c.id === id) || null;
    const power = POWER();
    const clearance = mypcClearance();
    const clear = id => clearance.find(c => c.id === id);
    if (CPU && CHIPSET) {
      const r = mbCheckCompat(CPU, CHIPSET, cat.platforms, { memory: MYPC_BOARD.memory });
      const shared = (r.checks.find(c => c.id === 'memory') || {}).shared || [];
      rows.push({ status: r.status, label: 'mypc.ck_cpu_board', text: T('mypc.ck_cpu_board_text', { socket: CPU.socket, chipset: CHIPSET.name, memory: shared.join(', ') || DASH }) });
      const oc = r.checks.find(c => c.id === 'oc');
      if (oc && oc.ocCpu === false) rows.push({ status: 'info', label: 'mypc.ck_oc', text: T('mypc.ck_oc_text', { cpu: CPU.name, chipset: CHIPSET.name }) });
    }
    rows.push({ status: 'warn', label: 'mypc.ck_vmin', text: T('mypc.ck_vmin_text', { code: MYPC_CPU.vmin.microcode, years: MYPC_CPU.vmin.extraYears }) });
    if (KIT && CPU) {
      const r = ramCheckCompat(KIT, CPU, cat.platforms, { modules: MYPC_RAM.modules, boardMemory: MYPC_BOARD.memory, slots: MYPC_BOARD.dimms, ocMem: CHIPSET ? CHIPSET.ocMem : undefined });
      const board = ownCheck('ramBoard');
      const status = worst([r.status, board ? board.status : 'ok'].filter(s => s !== 'info'));
      rows.push({ status, label: 'mypc.ck_ram', text: T('mypc.ck_ram_text', { type: KIT.type, modules: MYPC_RAM.modules, total: GB(board.total), max: GB(board.max), speed: board.speed, spd: KIT.spd ? KIT.spd.speed : DASH }) });
      rows.push({ status: 'info', label: 'mypc.ck_ram_kits', text: T('mypc.ck_ram_kits_text', { kits: MYPC_RAM.kits }) });
    }
    own.filter(c => c.id === 'm2').forEach(c => {
      const s = driveOf(c.part);
      const r = s.drive && CHIPSET ? storageCheckCompat(s.drive, CHIPSET) : null;
      const status = worst([c.status, r ? r.status : 'ok']);
      const key = c.drivePcie < MYPC_BOARD.m2.find(m => m.id === c.slot).gen ? 'mypc.ck_m2_slower' : 'mypc.ck_m2_full';
      rows.push({ status, label: c.part === 'm2a' ? 'mypc.ck_m2a' : 'mypc.ck_m2b', text: T(key, { drive: nameOf(c.part), slot: c.slot, from: T(c.from === 'cpu' ? 'mypc.from_cpu' : 'mypc.from_chipset'), link: pcie(c.gen, c.lanes), read: MBS(c.read) }) });
    });
    const sata = ownCheck('sata');
    const hdd = driveOf('hdd');
    const hddCheck = hdd.drive && CHIPSET ? storageCheckCompat(hdd.drive, CHIPSET) : null;
    rows.push({ status: worst([sata.status, hddCheck ? hddCheck.status : 'ok']), label: 'mypc.ck_hdd', text: T('mypc.ck_hdd_text', { port: hdd.port, free: sata.ports - sata.used, ports: sata.ports }) });
    const gpuSlot = ownCheck('gpuSlot');
    rows.push({ status: gpuSlot.status, label: 'mypc.ck_gpu_slot', text: T('mypc.ck_gpu_slot_text', { card: pcie(gpuSlot.cardGen, 16), slot: MYPC_GPU_SLOT.slot, link: pcie(gpuSlot.gen, gpuSlot.lanes), covered: MYPC_GPU_SLOT.covers.join(', ') }) });
    const cooler = ownCheck('cooler');
    if (cooler) rows.push({ status: cooler.status, label: 'mypc.ck_cooler', text: T('mypc.ck_cooler_text', { socket: cooler.socket, list: MYPC_COOLER.sockets.join(', ') }) });
    const psuBoard = ownCheck('psuBoard');
    rows.push({ status: psuBoard.status, label: 'mypc.ck_psu_board', text: T('mypc.ck_psu_board_text', { eps: psuBoard.eps }) });
    const psuGpu = ownCheck('psuGpu');
    rows.push({ status: psuGpu.status, label: 'mypc.ck_psu_gpu', text: T('mypc.ck_psu_gpu_text', { pcie: psuGpu.pcie }) });
    const headers = ownCheck('headers');
    const amps = n => unit(n, 'mypc.unit_a', 2);
    const aioHeader = HEADERS.fan.find(f => f.devices.includes('aioFan'));
    const spHeader = HEADERS.fan.find(f => f.devices.includes('sp120'));
    rows.push({
      status: headers.status, label: 'mypc.ck_headers',
      text: T('mypc.ck_headers_text', { used: headers.used, total: headers.total, fans: list(headersOf('sp120')), free: list(headers.free) || DASH, aio: amps(aioHeader.load), aio_max: amps(aioHeader.max), sp: amps(spHeader.load), sp_max: amps(spHeader.max) })
    });
    const lnc = ownCheck('lnc');
    rows.push({ status: lnc.status, label: 'mypc.ck_lnc', text: T('mypc.ck_lnc_text', { usb: lnc.usb || DASH, fans: lnc.fans, max: lnc.max, free: list(lnc.freeUsb) || DASH }) });
    rows.push({ status: power.spare > 0 && power.meetsNvidia ? 'ok' : 'warn', label: 'mypc.ck_power', text: T('mypc.ck_power_text', { total: W(power.total), psu: W(power.psu), spare: W(power.spare), nvidia: W(power.systemPower) }) });
    const fit = ['gpu', 'radiator', 'psu', 'cooler', 'board'].map(id => clear(id).status);
    rows.push({ status: worst(fit), label: 'mypc.ck_fit', text: T('mypc.ck_fit_text', { gpu: MM(MYPC_GPU.length, 0), max_gpu: MM(MYPC_CASE.maxGpu, 0), psu: MM(MYPC_PSU.size[0], 0), max_psu: MM(MYPC_CASE.maxPsuWithCage, 0) }) });
    rows.push({ status: 'info', label: 'mypc.ck_airflow', text: T('mypc.ck_airflow_text', { in: AIR.inFans, out: AIR.outFans, cfm_in: num(AIR.inCfm, 1), cfm_out: num(AIR.outCfm, 1) }) });
    return rows;
  }
  const VERDICT_KEY = { ok: 'mypc.verdict_ok', warn: 'mypc.verdict_warn', fail: 'mypc.verdict_fail' };
  function renderCompat() {
    const el = $('mypc-compat');
    if (!el) return;
    const rows = compatRows();
    const verdict = worst(rows.map(r => r.status).filter(s => s !== 'info'));
    el.innerHTML = `
      <div class="mb-verdict is-${verdict}" role="status">
        <span class="mb-verdict-icon" aria-hidden="true">${ICONS[CHECK_ICON[verdict]] || ''}</span>
        <div>
          <strong>${esc(T(VERDICT_KEY[verdict]))}</strong>
          <span>${esc(T('mypc.verdict_sub', { ok: rows.filter(r => r.status === 'ok').length, total: rows.length }))}</span>
        </div>
      </div>
      <ul class="mb-checks">
        ${rows.map(r => `
          <li class="mb-check is-${r.status}">
            <span class="mb-check-icon" aria-hidden="true">${ICONS[CHECK_ICON[r.status]] || ''}</span>
            <span><strong>${esc(T(r.label))}</strong> ${esc(r.text)}</span>
          </li>`).join('')}
      </ul>`;
  }

  // ----- Consumo y fuente -----
  const POWER_KEY = { cpu: 'mypc.pw_cpu', gpu: 'mypc.pw_gpu', m2a: 'mypc.pw_m2a', m2b: 'mypc.pw_m2b', hdd: 'mypc.pw_hdd', pump: 'mypc.pw_pump', aioFans: 'mypc.pw_aio_fans', frontFans: 'mypc.pw_front_fans', mb: 'mypc.pw_mb', ram: 'mypc.pw_ram', rearFan: 'mypc.pw_rear_fan', lnc: 'mypc.pw_lnc' };
  function renderPower() {
    const el = $('mypc-power');
    if (!el) return;
    const p = POWER();
    const pct = w => Math.max(0.5, Math.min(100, (w / p.psu) * 100)).toFixed(1);
    el.innerHTML = `
      <div class="tool-summary mypc-power-summary">
        <div><strong>${esc(W(p.total))}</strong><span>${esc(T('mypc.pw_total'))}</span></div>
        <div><strong>${esc(W(p.spare))}</strong><span>${esc(T('mypc.pw_spare', { psu: W(p.psu) }))}</span></div>
        <div class="tool-summary-meter mypc-meter" role="img" aria-label="${esc(T('mypc.pw_load', { pct: num(p.load * 100, 0) }))}"><span style="width:${pct(p.total)}%"></span></div>
      </div>
      <ul class="mypc-bars">
        ${p.rows.map(r => `
          <li class="mypc-bar${has(r.watts) ? '' : ' is-unknown'}">
            <span class="mypc-bar-label">${esc(T(POWER_KEY[r.id]))}</span>
            <span class="mypc-bar-track" aria-hidden="true">${has(r.watts) ? `<span style="width:${pct(r.watts)}%"></span>` : ''}</span>
            <span class="mypc-bar-value">${esc(has(r.watts) ? W(r.watts, 1) : DASH)}</span>
          </li>`).join('')}
      </ul>
      <dl class="mypc-facts">
        <div><dt>${esc(T('mypc.pw_load_label'))}</dt><dd>${esc(`${num(p.load * 100, 0)} %`)}</dd></div>
        <div><dt>${esc(T('mypc.pw_12v'))}</dt><dd>${esc(`${unit(p.amps12, 'mypc.unit_a', 1)} / ${unit(p.rail12, 'mypc.unit_a', 1)}`)}</dd></div>
        <div><dt>${esc(T('mypc.pw_nvidia'))}</dt><dd>${esc(W(p.systemPower))}</dd></div>
        <div><dt>${esc(T('mypc.pw_gpu_rec'))}</dt><dd>${esc(has(MYPC_GPU.psuRec) ? W(MYPC_GPU.psuRec) : DASH)}</dd></div>
      </dl>
      <p class="tool-note">${esc(T('mypc.pw_note'))}</p>`;
  }

  // ----- Holguras -----
  const CLEAR_KEY = { gpu: 'mypc.cl_gpu', radiator: 'mypc.cl_radiator', frontFans: 'mypc.cl_front_fans', psu: 'mypc.cl_psu', cooler: 'mypc.cl_cooler', board: 'mypc.cl_board', slots: 'mypc.cl_slots' };
  function renderClearance() {
    const el = $('mypc-clearance');
    if (!el) return;
    const cell = c => {
      if (c.id === 'radiator') return [MM(c.size, 0), T('mypc.cl_radiator_max', { max: MM(c.max, 0), low: MM(MYPC_CASE.radiators.topLowProfile, 0) }), T('mypc.cl_radiator_fit', { rear: MM(c.gaps.rear, 0), front: MM(c.gaps.front, 0) })];
      if (c.id === 'frontFans') return [`${c.size} × ${MM(120, 0)}`, T('mypc.v_front_fans', { n120: MYPC_CASE.fans.front.n120, n140: MYPC_CASE.fans.front.n140 }), T('mypc.cl_front_fit', { free: c.margin })];
      if (c.id === 'psu') return [MM(c.size, 0), T('mypc.cl_psu_max', { cage: MM(c.max, 0), free: MM(c.withoutCage, 0) }), MM(c.margin, 0)];
      if (c.id === 'board') return [`ATX · ${dims(c.size)}`, T('mypc.cl_board_max', { max: dims(c.max) }), T('mypc.cl_fits')];
      if (c.id === 'slots') return [MM(c.size, 0), T('mypc.cl_slots_max', { n: MYPC_CASE.slots }), T('mypc.cl_covers', { slots: c.covers.join(', ') })];
      return [MM(c.size, c.id === 'cooler' ? 2 : 0), MM(c.max, 0), MM(c.margin, c.id === 'cooler' ? 2 : 0)];
    };
    el.innerHTML = `
      <thead><tr><th scope="col">${esc(T('mypc.col_part'))}</th><th scope="col">${esc(T('mypc.cl_size'))}</th><th scope="col">${esc(T('mypc.cl_max'))}</th><th scope="col">${esc(T('mypc.cl_margin'))}</th></tr></thead>
      <tbody>${mypcClearance().map(c => {
        const [a, b, m] = cell(c);
        return `<tr class="is-${c.status}"><th scope="row">${esc(T(CLEAR_KEY[c.id]))}</th><td>${esc(a)}</td><td>${esc(b)}</td><td><span class="mypc-ok">${ICONS.check || ''}</span> ${esc(m)}</td></tr>`;
      }).join('')}</tbody>`;
  }

  // ----- Almacenamiento -----
  function renderStorage() {
    const el = $('mypc-storage');
    if (!el) return;
    const total = $('mypc-storage-total');
    if (total) total.textContent = size(STORAGE.totalGb);
    el.innerHTML = STORAGE.drives.map(s => {
      const d = s.drive;
      const iface = d && d.kind === 'hdd' ? 'SATA 6 Gb/s' : d ? `${pcie(d.pcie, d.lanes)} NVMe` : DASH;
      return `
      <article class="mb-format mypc-drive">
        <span class="mypc-drive-role">${esc(T(ROLE_KEY[s.role]))}</span>
        <h3>${esc(nameOf(s.part))}</h3>
        <dl class="mypc-facts">
          <div><dt>${esc(T('mypc.row_capacity'))}</dt><dd>${esc(size(s.gb))}</dd></div>
          <div><dt>${esc(T(s.slot ? 'mypc.row_slot' : 'mypc.row_port'))}</dt><dd>${esc(s.slot || s.port)}</dd></div>
          <div><dt>${esc(T('mypc.row_interface'))}</dt><dd>${esc(iface)}</dd></div>
          <div><dt>${esc(T('mypc.row_speed'))}</dt><dd>${esc(d && d.kind === 'hdd' ? MBS(s.read) : `${MBS(s.read)} / ${MBS(s.write)}`)}</dd></div>
        </dl>
        <p class="mb-format-note">${esc(T(ROLE_DESC_KEY[s.role]))}</p>
      </article>`;
    }).join('');
  }

  // ----- Mejoras posibles -----
  function renderUpgrades() {
    const el = $('mypc-upgrades');
    if (!el) return;
    const u = mypcUpgrades(cat);
    const m2b = driveOf('m2b');
    const slot2 = MYPC_BOARD.m2.find(m => m.id === m2b.slot);
    const items = [
      ['mypc.up_ssd', T('mypc.up_ssd_text', { drive: nameOf('m2b'), slot: slot2.id, link: pcie(slot2.gen, slot2.lanes), now: pcie(m2b.drive.pcie, m2b.drive.lanes) })],
      ['mypc.up_m2', T('mypc.up_m2_text', { free: u.m2.free, total: u.m2.total })],
      ['mypc.up_sata', T('mypc.up_sata_text', { free: u.sata.free, total: u.sata.total, hdd: u.bays.hdd, ssd: u.bays.ssd })],
      ['mypc.up_pcie', T('mypc.up_pcie_text', { list: u.pcie.map(p => `${p.id} (${p.gen}.0 ×${p.lanes})`).join(', '), covered: u.covered.join(', ') })],
      ['mypc.up_ram', T('mypc.up_ram_text', { gb: GB(u.ram.gb), board: GB(u.ram.boardMax), cpu: GB(u.ram.cpuMax) })],
      ['mypc.up_fans', T('mypc.up_fans_text', { lnc: u.fans.lnc })],
      ['mypc.up_headers', T('mypc.up_headers_text', { fans: list(u.headers.fan) || DASH, usb: list(u.headers.usb2) || DASH, rgb: list(u.headers.rgb) || DASH })],
      ['mypc.up_power', T('mypc.up_power_text', { spare: W(u.power.spare) })],
      ['mypc.up_gpu', T('mypc.up_gpu_text', { max: MM(u.gpuLength, 0), now: MM(MYPC_GPU.length, 0) })]
    ];
    el.innerHTML = items.map(([title, text]) => `
      <li class="mypc-upgrade"><strong>${esc(T(title))}</strong><span>${esc(text)}</span></li>`).join('');
  }

  // ----- Guía de montaje -----
  function renderGuide() {
    const el = $('mypc-guide');
    if (!el) return;
    el.innerHTML = MYPC_STEPS.map((s, i) => `
      <li class="mypc-guide-step">
        <span class="mypc-guide-num" aria-hidden="true">${i + 1}</span>
        <div>
          <h3>${esc(T(`mypc.steps.${s.id}.title`))}</h3>
          <p>${esc(T(`mypc.steps.${s.id}.text`))}</p>
          <button type="button" class="mypc-show" data-mypc-goto="${i + 1}" ${viewer ? '' : 'disabled'}>${esc(T('mypc.show_step'))}</button>
        </div>
      </li>`).join('');
  }

  // ----- Notas y fuentes -----
  function renderSources() {
    const el = $('mypc-sources');
    if (!el) return;
    el.innerHTML = Object.values(MYPC_SOURCES)
      .map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" lang="en">${esc(s.name)}</a></li>`).join('');
  }

  function renderAll() {
    renderStats();
    renderSheet();
    renderCompat();
    renderPower();
    renderClearance();
    renderStorage();
    renderUpgrades();
    renderGuide();
    renderSources();
    syncControls();
  }

  // ===== CONTROLES DEL VISOR =====
  const section = $('learn-section');
  const controls = $('mypc-controls');
  let viewer = null;
  let api = null;
  let stepMode = false;
  let lastStepText = '';
  const ctlButtons = () => (controls ? [...controls.querySelectorAll('[data-mypc], [data-mypc-color], [data-mypc-effect], [data-mypc-view]')] : []);
  const pressed = (el, on) => { if (el) el.setAttribute('aria-pressed', String(!!on)); };
  const ctl = name => (controls ? controls.querySelector(`[data-mypc="${name}"]`) : null);

  function setEnabled(on) {
    ctlButtons().forEach(b => { b.disabled = !on; });
    document.querySelectorAll('[data-mypc-goto]').forEach(b => { b.disabled = !on; });
  }

  // Texto del paso actual (0: todo desmontado; N: montado)
  function stepInfo(step) {
    const n = MYPC_STEPS.length;
    if (step <= 0) return { label: T('mypc.step_of', { n: 0, total: n }), title: T('mypc.step_zero_title'), text: T('mypc.step_zero_text') };
    const s = MYPC_STEPS[step - 1];
    return { label: T('mypc.step_of', { n: step, total: n }), title: T(`mypc.steps.${s.id}.title`), text: T(`mypc.steps.${s.id}.text`) };
  }

  function syncControls() {
    if (!controls) return;
    const st = api ? api.get() : { step: MYPC_STEPS.length, exploded: false, glassOff: false, frontOff: false, xray: false, cables: true, airflow: false, rgb: true, rgbColor: 'accent', rgbEffect: 'static' };
    pressed(ctl('steps'), stepMode);
    pressed(ctl('exploded'), st.exploded);
    pressed(ctl('glass'), st.glassOff);
    pressed(ctl('front'), st.frontOff);
    pressed(ctl('xray'), st.xray);
    pressed(ctl('cables'), st.cables);
    pressed(ctl('airflow'), st.airflow);
    pressed(ctl('rgb'), st.rgb);
    controls.querySelectorAll('[data-mypc-color]').forEach(b => pressed(b, b.dataset.mypcColor === st.rgbColor));
    controls.querySelectorAll('[data-mypc-effect]').forEach(b => pressed(b, b.dataset.mypcEffect === (st.rgbEffect || 'static')));
    const stepper = $('mypc-stepper');
    if (stepper) stepper.hidden = !stepMode;
    const info = stepInfo(st.step);
    const label = $('mypc-step-label');
    const title = $('mypc-step-title');
    const text = $('mypc-step-text');
    if (label) label.textContent = info.label;
    if (title) title.textContent = info.title;
    // Solo se vuelve a escribir (y a anunciar) si cambia
    if (text && lastStepText !== info.text) { text.textContent = info.text; lastStepText = info.text; }
    const prev = ctl('prev');
    const next = ctl('next');
    if (prev && api) prev.disabled = st.step <= 0;
    if (next && api) next.disabled = st.step >= MYPC_STEPS.length;
    if (controls) controls.classList.toggle('is-running', !!(api && api.running()));
  }

  // XP la primera vez que el PC queda desmontado del todo (una sola vez: clave «mypc:disassembled»)
  function checkDisassembled() {
    if (api && api.get().step === 0 && !api.get().exploded && window.GPUProgress) window.GPUProgress.track('mypc', 'disassembled');
  }

  function goToStep(step, follow = stepMode) {
    if (!api) return;
    api.stop();
    api.set({ step: Math.max(0, Math.min(MYPC_STEPS.length, step)), exploded: false }, reduced());
    if (follow) api.view(api.stepView(api.get().step), reduced());
    checkDisassembled();
    syncControls();
  }

  // Montar o desmontar entero, pieza a pieza en el orden real (con «reducir movimiento», de golpe)
  function runTo(to) {
    if (!api) return;
    if (reduced()) return goToStep(to);
    if (api.get().exploded) api.set({ exploded: false });
    api.run(to, {
      onStep: step => {
        if (stepMode) api.view(api.stepView(step));
        syncControls();
      },
      onDone: () => { checkDisassembled(); syncControls(); }
    });
    syncControls();
  }

  function onControl(e) {
    const b = e.target.closest('button');
    if (!b || !api || b.disabled) return;
    const st = api.get();
    const instant = reduced();
    if (b.dataset.mypcColor) {
      api.set({ rgb: true, rgbColor: b.dataset.mypcColor }, instant);
    } else if (b.dataset.mypcEffect) {
      // Fijo, respiración, arcoíris u ola (con «reducir movimiento» se ven quietos)
      api.set({ rgb: true, rgbEffect: b.dataset.mypcEffect }, instant);
    } else if (b.dataset.mypcView !== undefined) {
      api.view(b.dataset.mypcView === 'home' ? null : b.dataset.mypcView, instant);
    } else {
      switch (b.dataset.mypc) {
        case 'disassemble': runTo(0); break;
        case 'assemble': runTo(MYPC_STEPS.length); break;
        case 'steps':
          stepMode = !stepMode;
          if (stepMode) api.view(api.stepView(st.step), instant);
          break;
        case 'prev': goToStep(st.step - 1, true); break;
        case 'next': goToStep(st.step + 1, true); break;
        case 'exploded': api.stop(); api.set({ exploded: !st.exploded }, instant); break;
        case 'glass': api.set({ glassOff: !st.glassOff }, instant); break;
        case 'front': api.set({ frontOff: !st.frontOff }, instant); break;
        case 'xray': api.set({ xray: !st.xray }, instant); break;
        case 'cables': api.set({ cables: !st.cables }, instant); break;
        case 'airflow': api.set({ airflow: !st.airflow }, instant); break;
        case 'rgb': api.set({ rgb: !st.rgb }, instant); break;
        default: return;
      }
    }
    syncControls();
  }
  if (controls) controls.addEventListener('click', onControl);

  // «Ver en 3D» desde la ficha resumen y la guía: lleva al visor
  const scrollToViewer = () => { if (section) section.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); };
  document.addEventListener('click', e => {
    const show = e.target.closest('[data-mypc-show]');
    if (show) {
      const chip = document.querySelector(`#part-list [data-part="${show.dataset.mypcShow}"]`);
      if (chip && !chip.classList.contains('active')) chip.click();
      scrollToViewer();
      if (chip) chip.focus({ preventScroll: true });
      return;
    }
    const go = e.target.closest('[data-mypc-goto]');
    if (go && api) {
      stepMode = true;
      goToStep(Number(go.dataset.mypcGoto), true);
      scrollToViewer();
    }
  });

  // Cerrar la ficha de la pieza: botón y tecla Escape (como volver a pulsar la pieza de la lista)
  function closePart() {
    const active = document.querySelector('#part-list .part-chip.active');
    if (active) active.click();
  }
  const closeBtn = $('mypc-panel-close');
  if (closeBtn) closeBtn.addEventListener('click', closePart);
  [section, controls].forEach(el => el && el.addEventListener('keydown', e => { if (e.key === 'Escape') closePart(); }));
  if (section) {
    section.addEventListener('learn3d:ready', e => {
      viewer = e.detail;
      api = viewer.model && viewer.model.api;
      if (!api) return;
      setEnabled(true);
      renderGuide();
      syncControls();
    });
    section.addEventListener('learn3d:fallback', () => {
      setEnabled(false);
      const note = $('mypc-nogl');
      if (note) note.hidden = false;
    });
  }
  setEnabled(false);

  // ----- Compartir -----
  const share = $('mypc-share');
  if (share) {
    share.addEventListener('click', async () => {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      const link = url.toString();
      if (window.GPUProgress) window.GPUProgress.track('share', 'my-pc');
      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      if (navigator.share && isTouch) {
        try { await navigator.share({ title: `${T('mypc.share_title')} — SiliconHub`, url: link }); return; } catch (err) { /* cancelado: se copia */ }
      }
      const copied = window.copyText ? await window.copyText(link) : false;
      if (window.showToast) window.showToast({ icon: ICONS.share, tone: copied ? 'success' : 'warning', text: copied ? T('fx.share_copied') : link, timeout: copied ? 3000 : 8000 });
    });
  }

  window.addEventListener('i18n:change', renderAll);
  renderAll();
})();
