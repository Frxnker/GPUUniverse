// ===== VISOR 3D DE UNA GPU, UNA CPU, UNA PLACA BASE, UN MÓDULO DE MEMORIA O UN SSD Y UN DISCO DURO
// (pages/learn.html, cpu-learn.html, mb-learn.html, ram-learn.html y storage-learn.html) =====
// Script clásico: prepara los textos y la lista de piezas, comprueba WebGL y solo entonces carga
// Three.js (módulo ES local en vendor/three). Sin WebGL, las piezas se pueden leer igualmente.
// El modelo sale de data-model en #learn-section: "gpu" (por defecto), "cpu", "mb", "ram" o "storage". Todos
// comparten la escena, las capas, la selección de piezas, el encuadre de la cámara y los ajustes de rendimiento.
// Otro archivo puede traer su propio modelo en window.LEARN_MODELS[data-model] (se carga antes que este): así
// lo hace «Mi PC» (js/mypc-3d.js), que solo se descarga en su página. Ver «Modelos externos» más abajo.
(function () {
  const section = document.getElementById('learn-section');
  const container = document.getElementById('canvas-container');
  if (!section || !container) return;

  // Modelo externo: { ui, scene, layers, base, layerOf, fades, overlays, build(ctx) } (ver js/mypc-3d.js)
  const EXT = (window.LEARN_MODELS || {})[section.dataset.model] || null;
  const MODEL = EXT ? 'ext' : ['cpu', 'mb', 'ram', 'storage'].includes(section.dataset.model) ? section.dataset.model : 'gpu';
  const T = key => window.tr(key, '');
  const THREE_URL = new URL('../vendor/three/three-viewer.min.js', document.currentScript.src).href;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Piezas del modelo. Las cifras de ejemplo son de la RTX 5090 (chip GB202), igual que en data.js:
  // 92.200 millones de transistores, 750 mm² y TSMC 4N; 32 GB GDDR7 en 16 chips con bus de 512 bits a 28 Gbps.
  // `v:` es una clave traducible de learn.val; el resto se muestra tal cual.
  const PARTS = {
    pcb: [['material', { v: 'pcb_material' }], ['function', { v: 'pcb_function' }]],
    pcie: [['standard', 'PCIe 5.0 x16'], ['bandwidth', { v: 'pcie_bw' }]],
    backplate: [['material', { v: 'backplate_material' }], ['function', { v: 'backplate_function' }]],
    die: [['chip', 'GB202 (RTX 5090)'], ['transistors', { v: 'transistors' }], ['process', 'TSMC 4N'], ['die_area', { v: 'area_750' }]],
    vram: [['type', 'GDDR7'], ['config', { v: 'vram_config' }], ['speed', { v: 'speed_28' }]],
    vrm: [['input', { v: 'volts_12' }], ['components', { v: 'vrm_components' }]],
    power: [['connector', { v: 'connector' }], ['max_power', { v: 'watts_600' }], ['pcie8', { v: 'watts_150' }]],
    io: [],
    heatsink: [['material', { v: 'hs_material' }], ['heat_transport', { v: 'hs_transport' }]],
    shroud: [['function', { v: 'shroud_function' }]],
    fan: [['idle', { v: 'fan_idle' }]]
  };
  const RTX_5090_EXAMPLES = ['die', 'vram'];
  // Capa en la que se ve cada pieza al elegirla en la lista (las demás son de la placa: 'pcb-only')
  const PART_LAYER = { heatsink: 'pcb-cooler', shroud: 'full', fan: 'full' };

  // Piezas de la CPU. Las cifras de ejemplo son del Ryzen 9 9950X, las mismas de js/data-cpu.js:
  // 16 núcleos y 32 hilos, 64 MB de L3, 5,7 GHz de turbo, DDR5-5600 y zócalo AM5.
  // `v:` es una clave traducible de cpu_learn.val; el resto se muestra tal cual.
  const CPU_PARTS = {
    ihs: [['material', { v: 'ihs_material' }], ['function', { v: 'ihs_function' }]],
    ccd: [['cores', '16 / 32'], ['l3', '64 MB'], ['boost', { v: 'boost_9950x' }], ['function', { v: 'ccd_function' }]],
    iod: [['memory', 'DDR5-5600'], ['function', { v: 'iod_function' }]],
    substrate: [['function', { v: 'substrate_function' }]],
    contacts: [['type', { v: 'contacts_type' }], ['socket', 'AM5']],
    socket: [['socket', 'AM5'], ['function', { v: 'socket_function' }]],
    caps: [['function', { v: 'caps_function' }]]
  };
  const RYZEN_9950X_EXAMPLES = ['ccd', 'iod', 'contacts', 'socket'];
  // Capa de cada pieza de la CPU: la tapa tapa los chips y los contactos solo se ven fuera del zócalo
  const CPU_PART_LAYER = { ihs: 'cpu-full', contacts: 'cpu-socket', socket: 'cpu-socket' };

  // Piezas de la placa base. Las cifras de ejemplo son de la ROG CROSSHAIR X870E HERO, una de las placas
  // de ejemplo de js/data-mb.js (ficha técnica de ASUS): ATX de 305 × 244 mm, zócalo AM5, chipset X870E,
  // 4 ranuras DDR5, 5 M.2 (el primero, PCIe 5.0 x4), ranuras PCIe 5.0 x16 y 4 puertos SATA.
  // `v:` es una clave traducible de mb_learn.val; el resto se muestra tal cual.
  const MB_PARTS = {
    pcb: [['format', 'ATX · 305 × 244 mm'], ['function', { v: 'pcb_function' }]],
    socket: [['socket', 'AM5'], ['function', { v: 'socket_function' }]],
    vrm: [['input', { v: 'volts_12' }], ['components', { v: 'vrm_components' }]],
    heatsink: [['material', { v: 'hs_material' }], ['function', { v: 'hs_function' }]],
    dimm: [['type', 'DDR5'], ['slots', '4'], ['function', { v: 'dimm_function' }]],
    pcie: [['standard', 'PCIe 5.0 ×16'], ['function', { v: 'pcie_function' }]],
    m2: [['standard', 'PCIe 5.0 ×4'], ['slots', '5'], ['function', { v: 'm2_function' }]],
    chipset: [['chip', 'AMD X870E'], ['function', { v: 'chipset_function' }]],
    atx24: [['connector', { v: 'atx24_connector' }], ['function', { v: 'atx24_function' }]],
    eps: [['connector', { v: 'eps_connector' }], ['function', { v: 'eps_function' }]],
    io: [['function', { v: 'io_function' }]],
    sata: [['standard', 'SATA 6 Gbit/s'], ['ports', '4']]
  };
  const MB_EXAMPLES = ['pcb', 'socket', 'dimm', 'pcie', 'm2', 'chipset', 'sata'];
  // Capa de cada pieza de la placa: el VRM, el M.2 y el chipset quedan debajo de sus disipadores
  const MB_PART_LAYER = { vrm: 'mb-bare', m2: 'mb-bare', chipset: 'mb-bare' };

  // Piezas del módulo de memoria. Las cifras de ejemplo son del kit Crucial Pro DDR5-6000 de
  // js/data-ram.js (CP2K16G60C36U5B, según su ficha: módulos de 16 GB con chips de 16 Gbit, 1,35 V con el
  // perfil y entrada de 5 V) y del estándar DDR5 de JEDEC (DIMM de 288 contactos y 133,35 mm; SPD de
  // 1024 bytes en un bus I3C). `v:` es una clave traducible de ram_learn.val; el resto se muestra tal cual.
  const RAM_PARTS = {
    pcb: [['format', { v: 'pcb_format' }], ['function', { v: 'pcb_function' }]],
    chips: [['type', 'DDR5'], ['density', '16 Gbit'], ['count', { v: 'chips_count' }], ['function', { v: 'chips_function' }]],
    pmic: [['input', '5 V'], ['output', { v: 'pmic_output' }], ['function', { v: 'pmic_function' }]],
    spd: [['bus', 'I3C'], ['size', '1024 B'], ['function', { v: 'spd_function' }]],
    heatsink: [['function', { v: 'hs_function' }]],
    notch: [['function', { v: 'notch_function' }]],
    contacts: [['pins', '288'], ['function', { v: 'contacts_function' }]],
    slot: [['type', 'DIMM DDR5'], ['function', { v: 'slot_function' }]]
  };
  const RAM_EXAMPLES = ['chips', 'pmic', 'spd', 'contacts'];
  // Capa de cada pieza del módulo: el disipador tapa los chips, el PMIC y el SPD; los contactos y la muesca
  // solo se ven con el módulo fuera de la ranura
  const RAM_PART_LAYER = { heatsink: 'ram-full', slot: 'ram-full', notch: 'ram-out', contacts: 'ram-out' };

  // Piezas del SSD M.2 y del disco duro. Las cifras de ejemplo son del Samsung 990 PRO de 2 TB y del WD Red Plus
  // de 12 TB de js/data-storage.js (según sus fichas). `v:` es una clave traducible de storage_learn.val; el
  // resto se muestra tal cual.
  const STORAGE_PARTS = {
    heatsink: [['function', { v: 'hs_function' }]],
    ctrl: [['interface', 'PCIe 4.0 ×4 · NVMe 2.0'], ['read', { v: 'read' }], ['write', { v: 'write' }], ['function', { v: 'ctrl_function' }]],
    nand: [['type', 'V-NAND TLC'], ['size', { v: 'nand_size' }], ['function', { v: 'nand_function' }]],
    dram: [['type', 'LPDDR4'], ['size', { v: 'dram_size' }], ['function', { v: 'dram_function' }]],
    m2: [['format', 'M.2 2280'], ['positions', { v: 'm2_positions' }]],
    cover: [['function', { v: 'cover_function' }]],
    platter: [['layer', { v: 'platter_layer' }], ['recording', 'CMR']],
    head: [['function', { v: 'head_function' }]],
    arm: [['actuator', { v: 'arm_actuator' }], ['function', { v: 'arm_function' }]],
    motor: [['speed', { v: 'motor_speed' }], ['function', { v: 'motor_function' }]],
    board: [['interface', 'SATA 6 Gbit/s'], ['cache', { v: 'board_cache' }], ['rate', { v: 'rate' }]]
  };
  const STORAGE_EXAMPLES = ['ctrl', 'nand', 'dram', 'm2', 'platter', 'motor', 'board'];
  // Capa de cada pieza: el disipador y la tapa solo se ven con todo cerrado; el motor queda bajo los platos y
  // la placa, bajo la caja
  const STORAGE_PART_LAYER = { heatsink: 'st-full', cover: 'st-full', motor: 'st-exploded', board: 'st-exploded' };

  // Lo que cambia entre modelos en los paneles: piezas, capas y claves de texto. Las claves se
  // escriben enteras (sin prefijo variable) para que las pruebas de traducciones las encuentren.
  const UI = EXT ? EXT.ui : MODEL === 'cpu'
    ? {
      parts: CPU_PARTS, examples: RYZEN_9950X_EXAMPLES, partLayer: CPU_PART_LAYER,
      firstLayer: 'cpu-full', partDefault: 'cpu-no-ihs',
      title: id => T(`cpu_learn.parts.${id}.title`),
      desc: id => T(`cpu_learn.parts.${id}.desc`),
      stat: key => T(`cpu_learn.stat.${key}`),
      val: key => T(`cpu_learn.val.${key}`),
      note: () => T('cpu_learn.example_note')
    }
    : MODEL === 'mb' ? {
      parts: MB_PARTS, examples: MB_EXAMPLES, partLayer: MB_PART_LAYER,
      firstLayer: 'mb-full', partDefault: 'mb-full',
      title: id => T(`mb_learn.parts.${id}.title`),
      desc: id => T(`mb_learn.parts.${id}.desc`),
      stat: key => T(`mb_learn.stat.${key}`),
      val: key => T(`mb_learn.val.${key}`),
      note: () => T('mb_learn.example_note')
    }
    : MODEL === 'ram' ? {
      parts: RAM_PARTS, examples: RAM_EXAMPLES, partLayer: RAM_PART_LAYER,
      firstLayer: 'ram-full', partDefault: 'ram-bare',
      title: id => T(`ram_learn.parts.${id}.title`),
      desc: id => T(`ram_learn.parts.${id}.desc`),
      stat: key => T(`ram_learn.stat.${key}`),
      val: key => T(`ram_learn.val.${key}`),
      note: () => T('ram_learn.example_note')
    }
    : MODEL === 'storage' ? {
      parts: STORAGE_PARTS, examples: STORAGE_EXAMPLES, partLayer: STORAGE_PART_LAYER,
      firstLayer: 'st-full', partDefault: 'st-open',
      title: id => T(`storage_learn.parts.${id}.title`),
      desc: id => T(`storage_learn.parts.${id}.desc`),
      stat: key => T(`storage_learn.stat.${key}`),
      val: key => T(`storage_learn.val.${key}`),
      note: () => T('storage_learn.example_note')
    }
    : {
      parts: PARTS, examples: RTX_5090_EXAMPLES, partLayer: PART_LAYER,
      firstLayer: 'full', partDefault: 'pcb-only',
      title: id => T(`learn.parts.${id}.title`),
      desc: id => T(`learn.parts.${id}.desc`),
      stat: key => T(`learn.stat.${key}`),
      val: key => T(`learn.val.${key}`),
      note: () => T('learn.example_note')
    };

  const els = {
    panel: document.getElementById('part-info-panel'),
    title: document.getElementById('part-title'),
    desc: document.getElementById('part-desc'),
    stats: document.getElementById('part-stats'),
    list: document.getElementById('part-list'),
    layerBtns: [...document.querySelectorAll('.layer-btn')]
  };
  const esc = window.escapeHtml;
  let selectedId = null;
  let viewer = null; // API del visor cuando WebGL está disponible

  function renderPart() {
    if (!selectedId) {
      els.title.textContent = T('learn.panel_title');
      els.desc.textContent = T('learn.part_hint');
      els.stats.innerHTML = '';
      return;
    }
    els.title.textContent = UI.title(selectedId);
    els.desc.textContent = UI.desc(selectedId);
    // Un modelo externo puede dar las filas ya traducidas (rows) y un pie con enlaces (extra, HTML escapado)
    const pairs = UI.rows ? UI.rows(selectedId)
      : UI.parts[selectedId].map(([label, value]) => [UI.stat(label), typeof value === 'object' ? UI.val(value.v) : value]);
    const rows = pairs.map(([label, value]) => `
      <div class="part-stat">
        <span class="part-stat-label">${esc(label)}</span>
        <span class="part-stat-value">${esc(value)}</span>
      </div>`).join('');
    const note = UI.examples.includes(selectedId) ? `<p class="part-note">${esc(UI.note())}</p>` : '';
    els.stats.innerHTML = rows + note + (UI.extra ? UI.extra(selectedId) : '');
  }

  function renderList() {
    if (!els.list) return;
    els.list.innerHTML = Object.keys(UI.parts).map(id => `
      <li><button type="button" class="part-chip${id === selectedId ? ' active' : ''}" data-part="${id}" aria-pressed="${id === selectedId}">${esc(UI.title(id))}</button></li>`).join('');
  }

  function selectPart(id, fromModel) {
    selectedId = id;
    renderPart();
    renderList();
    els.panel.classList.toggle('visible', !!id);
    if (viewer && !fromModel) viewer.highlight(id);
    // La página puede seguir la pieza elegida (p. ej. «Mi PC», para su ficha)
    section.dispatchEvent(new CustomEvent('learn3d:select', { detail: { id } }));
  }

  let currentLayer = UI.firstLayer;
  function setLayer(mode) {
    currentLayer = mode;
    els.layerBtns.forEach(b => {
      const active = b.dataset.layer === mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    if (viewer) viewer.setLayer(mode);
  }

  els.layerBtns.forEach(btn => btn.addEventListener('click', () => {
    setLayer(btn.dataset.layer);
    // Si la pieza elegida queda oculta en la nueva capa, se deselecciona
    if (selectedId && viewer && !viewer.isVisible(selectedId)) selectPart(null);
  }));

  if (els.list) {
    els.list.addEventListener('click', e => {
      const btn = e.target.closest('[data-part]');
      if (!btn) return;
      const id = btn.dataset.part;
      if (id === selectedId) return selectPart(null);
      // Muestra la capa en la que se ve la pieza: en la GPU, las de la placa quedan tapadas por el
      // disipador y la carcasa, y el disipador por la carcasa; en la CPU, los chips por la tapa. Un modelo
      // externo sin capas no cambia nada
      const layer = UI.partLayer[id] || UI.partDefault;
      if (layer) setLayer(layer);
      selectPart(id);
    });
  }

  window.addEventListener('i18n:change', () => { renderPart(); renderList(); });

  function showFallback() {
    section.classList.add('no-webgl');
    container.innerHTML = `
      <div class="learn-fallback" role="status">
        <strong>${esc(T('learn.no_webgl_title'))}</strong>
        <p>${esc(T('learn.no_webgl'))}</p>
      </div>`;
    section.dispatchEvent(new CustomEvent('learn3d:fallback'));
  }

  function hasWebGL() {
    try {
      const canvas = document.createElement('canvas');
      return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch (e) {
      return false;
    }
  }

  renderPart();
  renderList();
  setLayer(UI.firstLayer);

  // ----- Opacidad de los materiales que se desvanecen -----
  // En reposo (opacidad 1) van en la cola opaca, sin mezcla y escribiendo profundidad; mientras se van, en la
  // transparente, mezclados y sin escribirla. Three añade OPAQUE al shader (alfa a 1) solo con transparent =
  // false y mezcla normal: en reposo se usa NoBlending, así los dos estados comparten programa y cambiar de uno
  // a otro no recompila nada. Como sin OPAQUE el alfa de salida sería el de las texturas, fadeShader lo deja en
  // la opacidad del material (tras descartar los agujeros con alphaTest): en reposo, 1.
  function fadeShader(shader) {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n\tdiffuseColor.a = opacity;');
  }
  const THREE_CONST = { NoBlending: 0, NormalBlending: 1 }; // valores de Three.js (el módulo se carga después)
  function setOpacity(m, opacity) {
    m.opacity = opacity;
    if (!m.userData.fades) return;
    const solid = opacity >= 1;
    if (m.transparent === !solid && m.userData.solid === solid) return;
    m.userData.solid = solid;
    m.transparent = !solid;
    m.depthWrite = solid;
    m.blending = solid ? THREE_CONST.NoBlending : THREE_CONST.NormalBlending;
  }

  // ----- Materiales, capas, mallas y geometrías de un modelo -----
  // Todo lo que necesita un modelo para construirse, sin renderer: lo usa el visor y también las pruebas
  // (tests/mypc-3d.test.js), que construyen el modelo de «Mi PC» sin WebGL
  function createKit(THREE, SCENE) {
    // ----- Materiales -----
    // Cada pieza tiene los suyos (compartidos entre sus mallas) para poder resaltarla sola. Los de las
    // piezas que se desvanecen (FADES: en la GPU, carcasa, ventiladores y disipador; en la CPU, la tapa; en
    // «Mi PC», todas) son opacos mientras la pieza está entera y transparentes solo mientras se va (ver
    // setOpacity). Si estuvieran siempre en la cola transparente, Three los ordenaría por la distancia de su
    // centro a la cámara y, al girar, unas piezas taparían o dejarían de tapar a otras.
    // Las rejillas y mallas (alphaMap) llevan alphaTest: sus agujeros no se dibujan ni escriben profundidad.
    // LAYER_OF: capa (grupo) de cada pieza; las que no salen van en la base (la PCB o la placa base).
    // En la placa base, «build» son los componentes montados (decoración, sin pieza en la lista). En el
    // módulo de memoria, «mod» es el módulo (sale de la ranura) y «hs», su disipador, que va dentro. En el
    // almacenamiento, «hs» y «chips» son del SSD, y «cover», «body» (caja y motor), «disk» y «arm», del disco duro.
    const LAYER_OF = EXT ? EXT.layerOf : MODEL === 'cpu'
      ? { ihs: 'ihs', ccd: 'pkg', iod: 'pkg', substrate: 'pkg', contacts: 'pkg', caps: 'pkg' }
      : MODEL === 'mb' ? { heatsink: 'hs' }
        : MODEL === 'ram' ? { heatsink: 'hs', pcb: 'mod', chips: 'mod', pmic: 'mod', spd: 'mod', notch: 'mod', contacts: 'mod' }
        : MODEL === 'storage' ? { heatsink: 'hs', ctrl: 'chips', nand: 'chips', dram: 'chips', cover: 'cover', platter: 'disk', head: 'arm', arm: 'arm', motor: 'body' }
          : { heatsink: 'heatsink', shroud: 'shroud', fan: 'shroud' };
    const FADES = EXT ? EXT.fades : MODEL === 'cpu' ? ['ihs'] : MODEL === 'mb' ? ['heatsink', 'build'] : MODEL === 'ram' ? ['heatsink'] : MODEL === 'storage' ? ['heatsink', 'cover'] : ['heatsink', 'shroud', 'fan'];
    const partMats = {};
    const accentMats = [];
    const accent = new THREE.Color();
    function mat(part, color, roughness, metalness, extra = {}) {
      // Translúcido de por sí (cristal, calcomanías): siempre en la cola transparente, sin escribir profundidad
      const see = extra.transparent === true || extra.depthWrite === false || (extra.opacity ?? 1) < 1;
      const fades = FADES.includes(part) && !see;
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, transparent: see, ...extra });
      if (m.alphaMap && !(m.alphaTest > 0)) m.alphaTest = 0.5;
      if (fades) {
        m.userData.fades = true;
        m.onBeforeCompile = fadeShader;
        setOpacity(m, 1);
      }
      m.userData.emissive = m.emissive.clone();
      m.userData.glow = m.emissiveIntensity;
      (partMats[part] = partMats[part] || []).push(m);
      return m;
    }
    // Detalle de acento: brilla (emissive) con el color de acento del tema
    function accentMat(part) {
      const m = mat(part, 0x0b0d0c, 0.4, 0.2);
      accentMats.push(m);
      return m;
    }

    // Grupos: en la GPU, PCB, disipador y carcasa; en la CPU, la placa base con el zócalo, el
    // procesador (que sale del zócalo) y su tapa, que va dentro del procesador; en la placa base, la
    // placa, sus disipadores y los componentes montados
    const modelGroup = new THREE.Group();
    // Modelo externo: un grupo por capa; layers dice dentro de qué capa va cada una (null: en el modelo)
    const layers = EXT ? Object.fromEntries(Object.keys(EXT.layers).map(key => [key, new THREE.Group()])) : MODEL === 'cpu'
      ? { base: new THREE.Group(), pkg: new THREE.Group(), ihs: new THREE.Group() }
      : MODEL === 'mb'
        ? { base: new THREE.Group(), hs: new THREE.Group(), build: new THREE.Group() }
        : MODEL === 'ram'
          ? { base: new THREE.Group(), mod: new THREE.Group(), hs: new THREE.Group() }
        : MODEL === 'storage'
          ? { base: new THREE.Group(), hs: new THREE.Group(), chips: new THREE.Group(), cover: new THREE.Group(), body: new THREE.Group(), disk: new THREE.Group(), arm: new THREE.Group() }
          : { pcb: new THREE.Group(), heatsink: new THREE.Group(), shroud: new THREE.Group() };
    const BASE_LAYER = EXT ? EXT.base : MODEL === 'gpu' ? 'pcb' : 'base';
    if (EXT) {
      Object.entries(EXT.layers).forEach(([key, parent]) => (parent ? layers[parent] : modelGroup).add(layers[key]));
    } else if (MODEL === 'cpu') {
      layers.pkg.add(layers.ihs);
      modelGroup.add(layers.base, layers.pkg);
    } else if (MODEL === 'mb') {
      modelGroup.add(layers.base, layers.hs, layers.build);
    } else if (MODEL === 'ram') {
      layers.mod.add(layers.hs);
      modelGroup.add(layers.base, layers.mod);
    } else if (MODEL === 'storage') {
      modelGroup.add(...Object.values(layers));
    } else {
      modelGroup.add(layers.pcb, layers.heatsink, layers.shroud);
    }
    modelGroup.position.y = SCENE.groupY;

    const meshesByPart = {};
    const interactable = [];
    // Añade una malla de una pieza a su capa. Cada malla guarda su pieza en userData.part, que usan el
    // raycast y la lista de piezas.
    function add(part, mesh, [x, y, z] = [0, 0, 0]) {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.part = part;
      layers[LAYER_OF[part] || BASE_LAYER].add(mesh);
      interactable.push(mesh);
      (meshesByPart[part] = meshesByPart[part] || []).push(mesh);
      return mesh;
    }
    // Decoración que no es una pieza de la lista (la placa base alrededor del zócalo, los componentes
    // montados en la placa base): no se puede elegir ni se resalta. Va en la base o en la capa indicada.
    function addStatic(mesh, [x, y, z] = [0, 0, 0], layer = BASE_LAYER) {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      layers[layer].add(mesh);
      return mesh;
    }
    // Lo que se repite va en una InstancedMesh (una sola llamada de dibujo). Cada copia:
    // [x, y, z, giro en Y, escala X, escala Y, escala Z]. Con part = null es decoración (addStatic, en la
    // capa `layer` si se indica).
    const dummy = new THREE.Object3D();
    function instances(part, geometry, material, list, layer) {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach(([x, y, z, ry = 0, sx = 1, sy = 1, sz = 1], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.computeBoundingSphere();
      return part ? add(part, mesh) : addStatic(mesh, undefined, layer);
    }

    // ----- Geometrías auxiliares -----
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const rbox = (x, y, z, r) => new THREE.RoundedBoxGeometry(x, y, z, 2, r);
    const cyl = (r, height, segments) => new THREE.CylinderGeometry(r, r, height, segments);
    // Rectángulo de esquinas redondeadas en una forma 2D (Shape o Path)
    function roundRect(path, x0, y0, x1, y1, r) {
      path.moveTo(x0 + r, y0);
      path.lineTo(x1 - r, y0);
      path.quadraticCurveTo(x1, y0, x1, y0 + r);
      path.lineTo(x1, y1 - r);
      path.quadraticCurveTo(x1, y1, x1 - r, y1);
      path.lineTo(x0 + r, y1);
      path.quadraticCurveTo(x0, y1, x0, y1 - r);
      path.lineTo(x0, y0 + r);
      path.quadraticCurveTo(x0, y0, x0 + r, y0);
      return path;
    }
    const circle = (x, y, r, path = new THREE.Path()) => path.absarc(x, y, r, 0, Math.PI * 2, false);
    // Extruye una forma dibujada en planta (la y de la forma es -z) y la tumba: grosor hacia +y.
    // Grupo 0 = caras de arriba y abajo; grupo 1 = cantos y bisel.
    function slab(shape, depth, bevel, curveSegments = 12) {
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments
      });
      return geometry.rotateX(-Math.PI / 2);
    }
    // Números pseudoaleatorios con semilla (mulberry32): la placa sale siempre igual
    let seed = 5090;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    return {
      modelGroup, layers, BASE_LAYER, LAYER_OF, FADES, partMats, accentMats, accent, meshesByPart, interactable, dummy,
      mat, accentMat, add, addStatic, instances, box, rbox, cyl, roundRect, circle, slab, rand
    };
  }
  window.Learn3D = { createKit, setOpacity, fadeShader };

  if (!hasWebGL()) {
    showFallback();
    return;
  }
  // El modelo se crea cuando la página ya ha cargado y el navegador está libre, para no retrasar el
  // primer pintado de los paneles
  const whenIdle = cb => (window.requestIdleCallback ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 200));
  const start = () => whenIdle(() => {
    import(THREE_URL)
      .then(createViewer)
      .then(api => {
        viewer = api;
        // Lo que se haya elegido mientras se montaba el modelo (la capa, sin animar)
        viewer.setLayer(currentLayer, true);
        if (selectedId) viewer.highlight(selectedId);
        // La página que lo necesite (p. ej. «Mi PC», con sus controles) recibe el visor ya listo
        section.learnViewer = api;
        section.dispatchEvent(new CustomEvent('learn3d:ready', { detail: api }));
      })
      .catch(err => {
        console.warn('No se pudo iniciar el visor 3D:', err);
        showFallback();
      });
  });
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });

  // Devuelve el control al navegador entre pasos largos (menos bloqueo del hilo principal)
  const yieldToMain = () => new Promise(resolve => {
    if (window.scheduler && typeof window.scheduler.yield === 'function') window.scheduler.yield().then(resolve);
    else setTimeout(resolve, 0);
  });

  // ----- Escena de Three.js -----
  async function createViewer(THREE) {
    let ready = false; // no se dibuja nada hasta tener los shaders compilados (ver el final)
    const root = document.documentElement;
    const isLight = () => root.getAttribute('data-theme') === 'light';
    const { lerp, clamp, degToRad } = THREE.MathUtils;

    // Calidad según el equipo. En móviles (puntero táctil) y equipos con pocos núcleos o poca memoria:
    // menos píxeles, mapa de sombras más pequeño y texturas a la mitad. Si aun así va lento, se baja
    // más tras medir los primeros fotogramas (ver measure).
    const lowPower = window.matchMedia('(pointer: coarse)').matches ||
      (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    const Q = lowPower
      ? { pixelRatio: 1.5, shadowMap: 512, shadowRadius: 5, blurSamples: 8, texScale: 64, anisotropy: 4 }
      : { pixelRatio: 2, shadowMap: 1024, shadowRadius: 10, blurSamples: 14, texScale: 128, anisotropy: 8 };

    // Aspecto de cada tema (ajustable): exposición del tone mapping, intensidad del entorno y de las
    // luces, opacidad de la sombra del suelo, brillo de los detalles de acento y del resaltado
    const LOOK = {
      dark: { exposure: 1.1, env: 0.65, key: 2.6, rim: 1.4, shadow: 0.6, glow: 2.4, highlight: 1 },
      light: { exposure: 1.0, env: 1.0, key: 2.4, rim: 0.8, shadow: 0.28, glow: 1.6, highlight: 2.4 }
    };
    let look = LOOK.dark;

    const size = () => ({ w: container.clientWidth || window.innerWidth, h: container.clientHeight || window.innerHeight });
    let { w, h } = size();

    const scene = new THREE.Scene();
    scene.background = null; // transparente: se ve el fondo CSS

    // Medidas de cada modelo: posición de la cámara al empezar, radio de la esfera que lo contiene
    // (para la cámara de la sombra), altura del modelo y del suelo, y cuánto se aleja la cámara en
    // pantallas verticales (la tarjeta mide 16 × 8; la CPU, con su trozo de placa base, 10 × 10; la placa
    // base, 12,2 × 15,25; el módulo de memoria, 13,3 × 3,1, de pie en su ranura sobre un trozo de placa de 16 × 6;
    // el disco duro y el SSD, juntos, 12,5 × 10,9)
    const SCENE = EXT ? EXT.scene : MODEL === 'cpu'
      ? { cameraHome: [9.5, 9.5, 11.5], radius: 7.8, groupY: -0.5, floorY: -0.66, portrait: 0.9, portraitMax: 1.8 }
      : MODEL === 'mb'
        ? { cameraHome: [12, 15.5, 16.5], radius: 10.4, groupY: -0.4, floorY: -0.52, portrait: 1.0, portraitMax: 2.2 }
        : MODEL === 'ram'
          ? { cameraHome: [7, 8.5, 17], radius: 11, groupY: -2.2, floorY: -2.36, portrait: 1.2, portraitMax: 2.6 }
          : MODEL === 'storage' ? { cameraHome: [6, 13.5, 15.5], radius: 9.2, groupY: -0.9, floorY: -0.92, portrait: 1.0, portraitMax: 2.2 }
          : { cameraHome: [15, 12, 18], radius: 9.6, groupY: -1, floorY: -1.22, portrait: 1.25, portraitMax: 2.4 };
    // Plano cercano: lo ajusta fitNear en cada dibujo. El lejano, a 200, deja de sobra la distancia máxima
    // (40, más en vertical) y el suelo
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.02, 200);
    // Con la cámara dentro del modelo o cerca, 0,02 (en «Mi PC», 0,8 mm): al acercarse o mirar desde dentro de
    // la caja no se corta nada. Con la cámara lejos se aleja (a la mitad de lo que la separa de una esfera del
    // doble del radio de la escena, que contiene también las piezas apartadas: en «Mi PC», el cristal de la vista
    // explosionada llega a 1,6 radios): así no se pierde precisión de profundidad y las caras muy juntas no
    // parpadean
    const NEAR_R = SCENE.radius * 2;
    function fitNear() {
      const near = Math.max(0.02, (camera.position.length() - NEAR_R) * 0.5);
      if (Math.abs(near - camera.near) > camera.near * 0.05) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
    }
    const CAMERA_HOME = SCENE.cameraHome;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    // Color gestionado: los colores se dan en sRGB, la luz se calcula en lineal y la salida vuelve a
    // sRGB tras el tone mapping (ACES), que da contraste sin quemar los brillos de los metales
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setSize(w, h);
    let pixelRatio = Math.min(window.devicePixelRatio || 1, Q.pixelRatio);
    renderer.setPixelRatio(pixelRatio);
    // Sombras suaves. PCFSoftShadowMap ya no existe en r186 (Three avisa y usa PCF), y PCF compara la
    // textura de profundidad con filtrado lineal, que es lo que provoca el aviso de WebGL en Firefox.
    // VSM difumina la sombra y lee la profundidad sin comparación. Necesita dibujar en texturas de
    // coma flotante; si la GPU no puede, se usa PCF.
    renderer.shadowMap.enabled = true;
    const vsm = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    renderer.shadowMap.type = vsm ? THREE.VSMShadowMap : THREE.PCFShadowMap;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    await yieldToMain();
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reduceMotion.matches;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 40;
    controls.minDistance = 3;

    // Entorno: un estudio generado en local (RoomEnvironment) y prefiltrado con PMREM, sin descargar
    // ningún HDRI. Da los reflejos de los metales y la luz de relleno. Se genera al final, antes de
    // compilar los materiales (ver createEnvironment).
    // Con compilación en paralelo (KHR_parallel_shader_compile), sus shaders (los de la sala y el
    // desenfoque y la convolución GGX de PMREM) se compilan desde ya, sin bloquear el hilo, mientras se
    // monta el modelo; si no, fromScene los compila de golpe (~300 ms en Chrome con la caché vacía).
    // Usa piezas internas de PMREMGenerator (r186) con el mismo tamaño (256) que fromScene: si no
    // están, se salta este paso.
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new THREE.RoomEnvironment();
    let envShaders = null;
    if (parallel && pmrem._setSize && pmrem._allocateTargets) {
      pmrem._setSize(256);
      const target = pmrem._allocateTargets();
      const [blurMesh, ggxMesh] = pmrem._lodMeshes || [];
      if (ggxMesh && pmrem._blurMaterial && pmrem._ggxMaterial) {
        blurMesh.material = pmrem._blurMaterial;
        ggxMesh.material = pmrem._ggxMaterial;
        renderer.setRenderTarget(target); // mismo destino (lineal, sin tone mapping) que en fromScene
        envShaders = Promise.all([room, blurMesh, ggxMesh].map(o => renderer.compileAsync(o, camera)));
        renderer.setRenderTarget(null);
      }
      target.dispose();
    }
    async function createEnvironment() {
      if (envShaders) await envShaders;
      // Mientras se genera, Three no revisa el registro de los shaders: el de convolución de PMREM deja
      // un aviso inofensivo del compilador HLSL de ANGLE en Windows (X4122, redondeo de una constante).
      // Solo afecta a este paso; después se vuelve a revisar todo.
      renderer.debug.checkShaderErrors = false;
      scene.environment = pmrem.fromScene(room, 0.04).texture;
      renderer.debug.checkShaderErrors = true;
      room.dispose();
      pmrem.dispose();
    }

    // Luz principal (la que proyecta la sombra) y contraluz, con el color de acento en el tema oscuro,
    // para separar la silueta del fondo
    const keyLight = new THREE.DirectionalLight(0xffffff);
    keyLight.position.set(-5, 15, 7);
    keyLight.castShadow = true;
    const rimLight = new THREE.DirectionalLight(0xffffff);
    rimLight.position.set(-12, 5, -10);
    scene.add(keyLight, rimLight);
    // La cámara de la sombra abarca solo el modelo: una esfera de radio R lo contiene en cualquier giro
    const R = SCENE.radius;
    const lightDist = keyLight.position.length();
    Object.assign(keyLight.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: lightDist - R - 2, far: lightDist + R + 2 });
    keyLight.shadow.camera.updateProjectionMatrix();
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    function setShadowQuality(mapSize, radius, samples) {
      const shadow = keyLight.shadow;
      shadow.mapSize.set(mapSize, mapSize);
      shadow.radius = radius;
      shadow.blurSamples = samples;
      shadow.dispose(); // se vuelve a crear con el tamaño nuevo en el siguiente dibujo
      shadow.map = null;
      shadow.mapPass = null;
    }
    setShadowQuality(Q.shadowMap, Q.shadowRadius, Q.blurSamples);

    // Suelo invisible que solo recibe la sombra, para que el modelo no "flote"
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.5 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = SCENE.floorY;
    floor.receiveShadow = true;
    scene.add(floor);

    await yieldToMain();
    const { modelGroup, layers, BASE_LAYER, LAYER_OF, FADES, partMats, accentMats, accent, meshesByPart, interactable, dummy,
      mat, accentMat, add, addStatic, instances, box, rbox, cyl, roundRect, circle, slab, rand } = createKit(THREE, SCENE);
    scene.add(modelGroup);

    // ===== Modelo de la GPU =====
    // Devuelve sus capas para la vista explosionada, cuándo se ve cada pieza, desde dónde se mira y
    // la animación de los ventiladores
    async function buildGpu() {
      // ----- Distribución de la placa -----
      // Medidas en unidades de la escena (1 ≈ 19 mm). x a lo largo de la tarjeta; z a lo ancho, con el
      // conector PCIe en el borde z = +4 y la alimentación en el borde z = -4. La cara de la PCB está en y = 0,092.
      const TOP = 0.092;
      // 16 chips de memoria alrededor del chip gráfico, como la RTX 5090: [x, z, girado]
      const VRAM = [];
      [-2, -1, 0, 1, 2].forEach(x => VRAM.push([x, -2.05, false], [x, 2.05, false]));
      [-0.8, 0, 0.8].forEach(z => VRAM.push([-2.25, z, true], [2.25, z, true]));
      // Fases del VRM a cada lado del chip: etapa de potencia (MOSFET), bobina y condensador
      const PHASES = [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4];
      const VRM_X = { stage: 3.05, choke: 3.6, cap: 4.2 };
      const BULK_CAPS = [[5.15, -3.3], [5.6, -3.3], [5.15, -2.85], [5.6, -2.85]];
      const POWER = { x: 6.9, z: -3.5 };
      // Salidas de vídeo en el soporte: [z, tipo, ancho, alto]
      const PORTS = [[-2.4, 0.78, 0.27], [-1.1, 0.86, 0.3], [0.2, 0.86, 0.3], [1.5, 0.86, 0.3]];
      // Tres ventiladores grandes que llenan el largo de la tapa (15,84), como en una gráfica real: los
      // huecos (radio 2,48) y los cuatro tabiques (en los extremos y entre huecos) se reparten por igual,
      // 3 × 4,96 + 4 × 0,24 = 15,84
      const FAN_HOLE = 2.48;
      const FANS_X = [-5.2, 0, 5.2];
      const HOLES =[[-3.35, -3.05], [3.35, -3.05], [-3.35, 3.05], [3.35, 3.05], [7.55, 3.55]];

      // Componentes SMD (condensadores y resistencias): alrededor del chip, junto al VRM y repartidos
      // por la placa fuera de las zonas ocupadas. [x, z, girado, tipo]
      const KEEP_OUT = [
        [-2.7, -2.5, 2.7, 2.5], [-4.5, -2.8, -2.8, 2.8], [2.8, -2.8, 4.5, 2.8], [4.85, -3.95, 7.7, -2.55],
        [-8, -3.1, -6.85, 2.2], [5.1, 0.85, 7.15, 1.7], [4.75, 2.6, 7.65, 3.75], [-3.05, 2.45, 1.35, 4.6]
      ];
      const free = (x, z, m = 0.08) => !KEEP_OUT.some(([x0, z0, x1, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m) &&
        !HOLES.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 0.3);
      const SMD = [];
      for (let i = -5; i <= 5; i++) SMD.push([i * 0.24, -1.55, false, i & 1], [i * 0.24, 1.55, false, i & 1]);
      for (let i = -4; i <= 4; i++) SMD.push([-1.55, i * 0.24, true, i & 1], [1.55, i * 0.24, true, i & 1]);
      for (const s of [-1, 1]) PHASES.forEach(z => SMD.push([s * 4.62, z - 0.16, true, 0], [s * 4.62, z + 0.16, true, 1]));
      for (let tries = 0; tries < 900 && SMD.length < 240; tries++) {
        const x = -7.6 + rand() * 15.2, z = -3.7 + rand() * 7.4;
        if (free(x, z)) SMD.push([x, z, rand() < 0.5, rand() < 0.35 ? 1 : 0]);
      }

      // ----- Texturas de la PCB (CanvasTexture) -----
      // Se dibujan dos a la vez en coordenadas de la placa: el color y un mapa ORM (R = relieve para el
      // bumpMap, G = rugosidad, B = metal), así el cobre al aire brilla y la máscara es mate.
      function pcbTextures(S) {
        const X0 = -8, Z0 = -4, W = 16, H = 8.6;
        const ctxs = [0, 1].map(() => {
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(W * S);
          canvas.height = Math.round(H * S);
          return canvas.getContext('2d');
        });
        const ORM = (relief, rough, metal) => `rgb(${relief},${rough},${metal})`;
        const toBoard = g => g.setTransform(S, 0, 0, S, -X0 * S, -Z0 * S);
        function paint(color, orm, drawOn) {
          ctxs.forEach((g, i) => {
            toBoard(g);
            g.fillStyle = g.strokeStyle = i ? orm : color;
            g.lineCap = g.lineJoin = 'round';
            drawOn(g);
          });
        }
        const dot = (g, x, z, r) => { g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); g.fill(); };
        const ring = (g, x, z, r) => { g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); g.stroke(); };
        const line = (g, pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
        // El texto se escribe sin la escala de la placa: las fuentes diminutas escaladas se ven mal
        const text = (g, str, x, z, height, family = 'monospace', weight = 'normal') => {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.font = `${weight} ${Math.max(6, Math.round(height * S))}px ${family}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(str, (x - X0) * S, (z - Z0) * S);
          toBoard(g);
        };

        // Primero se generan las pistas y vías (con la semilla), luego se pintan igual en las dos texturas
        const traces = [], vias = [], tests = [];
        // 16 carriles PCIe (pares diferenciales) desde los contactos hasta el chip, entre los chips de memoria
        for (let i = 0; i < 16; i++) {
          const x = -2.9 + i * 0.27;
          const gap = [-1.5, -0.5, 0.5, 1.5][i >> 2] + ((i & 3) - 1.5) * 0.05;
          for (const d of [-0.016, 0.016]) traces.push([[x + d, 4.1], [x + d, 3.0], [gap + d, 2.55], [gap + d, 1.38]]);
        }
        // Bus de memoria: 8 pistas de cada chip hacia el sustrato
        VRAM.forEach(([x, z, turned]) => {
          for (let k = 0; k < 8; k++) {
            const o = (k - 3.5) * 0.045;
            traces.push(turned
              ? [[Math.sign(x) * 1.36, z * 0.6 + o], [x - Math.sign(x) * 0.3, z + o]]
              : [[x * 0.55 + o, Math.sign(z) * 1.36], [x + o, z - Math.sign(z) * 0.3]]);
          }
        });
        // Buses sueltos: grupos de pistas paralelas con un giro de 45°, en las zonas libres
        const REGIONS = [[-7.6, -3.7, -4.75, 3.7], [4.8, -2.3, 7.6, 3.6], [-2.6, -3.85, 2.6, -2.55], [1.5, 2.6, 4.6, 3.85], [-4.6, 2.95, -3.1, 3.85]];
        REGIONS.forEach(([x0, z0, x1, z1]) => {
          const inside = ([x, z]) => [clamp(x, x0, x1), clamp(z, z0, z1)];
          const count = Math.round((x1 - x0) * (z1 - z0) * 1.1);
          for (let b = 0; b < count; b++) {
            const n = 3 + Math.floor(rand() * 6), across = rand() < 0.5, turn = rand() < 0.5 ? -1 : 1;
            const sx = x0 + rand() * (x1 - x0), sz = z0 + rand() * (z1 - z0);
            const l1 = 0.3 + rand() * 1.4, l2 = 0.2 + rand() * 0.8;
            for (let k = 0; k < n; k++) {
              const o = k * 0.05;
              const pts = across
                ? [[sx, sz + o], [sx + l1, sz + o], [sx + l1 + l2, sz + o + turn * l2]]
                : [[sx + o, sz], [sx + o, sz + l1], [sx + o + turn * l2, sz + l1 + l2]];
              traces.push(pts.map(inside));
              vias.push(inside(pts[2]));
            }
          }
          for (let k = 0; k < 5; k++) tests.push([x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)]);
        });
        // Vías de masa a lo largo del borde
        for (let x = -7.7; x <= 7.7; x += 0.2) vias.push([x, -3.88], [x, 3.88]);
        for (let z = -3.7; z <= 3.7; z += 0.2) vias.push([7.88, z], [-7.88, z]);
        const bars = [];
        for (let x = 5.35; x < 6.9;) { const bw = 0.012 + rand() * 0.035; bars.push([x, bw]); x += bw + 0.012 + rand() * 0.025; }

        // Máscara de soldadura y planos de cobre debajo (algo más claros y en relieve)
        paint('#0c2318', ORM(90, 150, 0), g => g.fillRect(X0, Z0, W, H));
        paint('#0f2a1d', ORM(112, 150, 0), g => {
          [[-4.6, -2.95, -2.78, 2.95], [2.78, -2.95, 4.6, 2.95], [4.75, -3.85, 7.75, -2.5]].forEach(([x0, z0, x1, z1]) => g.fillRect(x0, z0, x1 - x0, z1 - z0));
        });
        paint('#16402f', ORM(150, 138, 0), g => { g.lineWidth = 0.014; traces.forEach(p => line(g, p)); });
        paint('#1b4d38', ORM(168, 130, 0), g => vias.forEach(([x, z]) => dot(g, x, z, 0.024)));
        // Cobre al aire (dorado y brillante): pads de los SMD, agujeros de montaje y puntos de prueba
        paint('#c9a552', ORM(125, 55, 255), g => {
          SMD.forEach(([x, z, turned]) => [-1, 1].forEach(s => {
            if (turned) g.fillRect(x - 0.03, z + s * 0.045 - 0.02, 0.06, 0.04);
            else g.fillRect(x + s * 0.045 - 0.02, z - 0.03, 0.04, 0.06);
          }));
          g.lineWidth = 0.07;
          HOLES.forEach(([x, z]) => ring(g, x, z, 0.15));
          tests.forEach(([x, z]) => dot(g, x, z, 0.035));
        });
        paint('#040605', ORM(40, 255, 0), g => HOLES.forEach(([x, z]) => dot(g, x, z, 0.1)));
        // Serigrafía: contornos de los componentes, referencias y textos
        paint('#d9e1d6', ORM(180, 215, 0), g => {
          g.lineWidth = 0.014;
          VRAM.forEach(([x, z, turned]) => {
            const [hw, hd] = turned ? [0.36, 0.41] : [0.41, 0.36];
            g.strokeRect(x - hw, z - hd, hw * 2, hd * 2);
            dot(g, x - hw - 0.05, z - hd - 0.05, 0.022);
          });
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) line(g, [[sx * 1.45, sz * 1.15], [sx * 1.45, sz * 1.45], [sx * 1.15, sz * 1.45]]);
          for (const s of [-1, 1]) PHASES.forEach((z, i) => {
            ring(g, s * VRM_X.choke, z, 0.24);
            ring(g, s * VRM_X.cap, z, 0.15);
            text(g, `L${s < 0 ? i + 1 : i + 8}`, s * VRM_X.choke, z + 0.36, 0.08);
          });
          g.strokeRect(6.2, -3.9, 1.4, 0.8);
          text(g, '12V-2x6', 6.9, -2.95, 0.12);
          text(g, 'PCI EXPRESS 5.0 x16', -0.9, 3.78, 0.12);
          text(g, 'SILICONHUB', 6.2, 3.0, 0.34, '"Exo 2", sans-serif', 'bold');
          text(g, 'SH202-PG145 · REV A01', 6.2, 3.42, 0.12);
        });
        // Etiqueta con código de barras
        paint('#e8ebe4', ORM(190, 230, 0), g => g.fillRect(5.25, 1.0, 1.75, 0.55));
        paint('#121512', ORM(190, 230, 0), g => {
          bars.forEach(([x, bw]) => g.fillRect(x, 1.06, bw, 0.32));
          text(g, 'SN 0590-2026-1128', 6.12, 1.47, 0.07);
        });
        return ctxs.map(g => g.canvas);
      }
      // Serigrafía de los chips de memoria
      function vramLabel() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 220;
        const g = canvas.getContext('2d');
        g.fillStyle = '#141414';
        g.fillRect(0, 0, 256, 220);
        g.fillStyle = '#8c8f8d';
        g.textAlign = 'center';
        g.font = 'bold 54px "Exo 2", sans-serif';
        g.fillText('GDDR7', 128, 96);
        g.font = '26px monospace';
        g.fillText('2GB 28Gbps', 128, 140);
        g.fillText('SH7X16-28', 128, 174);
        g.beginPath();
        g.arc(26, 196, 9, 0, Math.PI * 2);
        g.fillStyle = '#2b2b2b';
        g.fill();
        return canvas;
      }
      const maxAniso = Math.min(Q.anisotropy, renderer.capabilities.getMaxAnisotropy());
      function texture(canvas, srgb) {
        const t = new THREE.CanvasTexture(canvas);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        return t;
      }

      // Las texturas usan las fuentes de la página: se espera a que estén cargadas
      try { await document.fonts.ready; } catch (e) { /* sin fuentes: se usan las del sistema */ }
      await yieldToMain();
      const [pcbColorCanvas, pcbOrmCanvas] = pcbTextures(Q.texScale);
      const pcbColor = texture(pcbColorCanvas, true);
      const pcbOrm = texture(pcbOrmCanvas, false);
      const vramTop = texture(vramLabel(), true);
      await yieldToMain();
      // Se suben ya a la GPU (con sus mipmaps), en su propio turno, en vez de en el primer fotograma
      [pcbColor, pcbOrm, vramTop].forEach(t => renderer.initTexture(t));
      await yieldToMain();

      // ----- Capa 1: PCB y lo que va montado en ella -----
      // Placa con esquinas redondeadas y la pestaña PCIe, con su muesca entre alimentación y datos
      const pcbShape = new THREE.Shape();
      const cr = 0.22;
      pcbShape.moveTo(-8 + cr, -4);
      [[-5.6, -4], [-5.6, -4.44], [-5.54, -4.5], [-4.2, -4.5], [-4.2, -4.12], [-4.06, -4.12], [-4.06, -4.5], [1.54, -4.5], [1.6, -4.44], [1.6, -4]]
        .forEach(([x, y]) => pcbShape.lineTo(x, y));
      pcbShape.lineTo(8 - cr, -4);
      pcbShape.quadraticCurveTo(8, -4, 8, -4 + cr);
      pcbShape.lineTo(8, 4 - cr);
      pcbShape.quadraticCurveTo(8, 4, 8 - cr, 4);
      pcbShape.lineTo(-8 + cr, 4);
      pcbShape.quadraticCurveTo(-8, 4, -8, 4 - cr);
      pcbShape.lineTo(-8, -4 + cr);
      pcbShape.quadraticCurveTo(-8, -4, -8 + cr, -4);
      const pcbGeo = slab(pcbShape, 0.16, 0.012, 6).translate(0, -0.08, 0);
      // UV en coordenadas de la placa, igual que el dibujo de la textura (incluida la pestaña PCIe)
      const pcbPos = pcbGeo.attributes.position, pcbUv = pcbGeo.attributes.uv;
      for (let i = 0; i < pcbUv.count; i++) pcbUv.setXY(i, (pcbPos.getX(i) + 8) / 16, 1 - (pcbPos.getZ(i) + 4) / 8.6);
      add('pcb', new THREE.Mesh(pcbGeo, [
        mat('pcb', 0xffffff, 1, 1, { map: pcbColor, roughnessMap: pcbOrm, metalnessMap: pcbOrm, bumpMap: pcbOrm, bumpScale: 0.6 }),
        mat('pcb', 0x34422f, 0.75, 0.05) // canto de fibra de vidrio
      ]));
      // Condensadores cerámicos (marrón claro) y resistencias (negras)
      const smdGeo = box(0.1, 0.045, 0.05);
      [mat('pcb', 0x8b6b42, 0.45, 0.2), mat('pcb', 0x151515, 0.45, 0.2)].forEach((material, kind) => {
        instances('pcb', smdGeo, material, SMD.filter(c => c[3] === kind).map(([x, z, turned]) => [x, TOP + 0.0225, z, turned ? Math.PI / 2 : 0]));
      });

      // Contactos PCIe dorados, separados, por las dos caras de la pestaña
      const fingers = [];
      for (let x = -5.47; x <= -4.29; x += 0.09) fingers.push(x);
      for (let x = -3.93; x <= 1.49; x += 0.09) fingers.push(x);
      instances('pcie', box(0.062, 0.006, 0.4), mat('pcie', 0xd9ad4f, 0.22, 1),
        fingers.flatMap(x => [[x, TOP + 0.003, 4.27], [x, -TOP - 0.003, 4.27]]));

      // Placa trasera metálica con ranuras de ventilación
      const backShape = roundRect(new THREE.Shape(), -7.95, -3.96, 7.95, 3.96, 0.3);
      for (let i = 0; i < 6; i++) backShape.holes.push(roundRect(new THREE.Path(), 4.4 + i * 0.5, -2.3, 4.58 + i * 0.5, 2.3, 0.09));
      add('backplate', new THREE.Mesh(slab(backShape, 0.05, 0.012, 8), mat('backplate', 0x2b2f35, 0.38, 0.85)), [0, -0.175, 0]);

      await yieldToMain();
      // Chip gráfico: sustrato verde con sus condensadores, marco metálico y el die de silicio pulido
      add('die', new THREE.Mesh(rbox(2.7, 0.1, 2.7, 0.03), mat('die', 0x2e5b33, 0.5, 0.15)), [0, 0.15, 0]);
      add('die', new THREE.Mesh(rbox(1.55, 0.06, 1.2, 0.015), mat('die', 0xc2c7cf, 0.12, 1)), [0, 0.23, 0]);
      const frameShape = roundRect(new THREE.Shape(), -1.12, -1.12, 1.12, 1.12, 0.08);
      frameShape.holes.push(roundRect(new THREE.Path(), -0.95, -0.95, 0.95, 0.95, 0.05));
      add('die', new THREE.Mesh(slab(frameShape, 0.03, 0.005, 4), mat('die', 0x9ba1a8, 0.35, 1)), [0, 0.205, 0]);
      const dieCaps = [];
      for (let i = -4; i <= 4; i++) dieCaps.push([i * 0.2, 0.218, -0.78], [i * 0.2, 0.218, 0.78]);
      for (let i = -2; i <= 2; i++) dieCaps.push([-0.86, 0.218, i * 0.2, Math.PI / 2], [0.86, 0.218, i * 0.2, Math.PI / 2]);
      for (let i = -5; i <= 5; i++) {
        dieCaps.push([i * 0.2, 0.218, -1.24], [i * 0.2, 0.218, 1.24], [-1.24, 0.218, i * 0.2, Math.PI / 2], [1.24, 0.218, i * 0.2, Math.PI / 2]);
      }
      instances('die', box(0.09, 0.035, 0.05), mat('die', 0x8b6a3e, 0.45, 0.2), dieCaps);

      // Memoria: 16 chips GDDR7 con su serigrafía en la cara de arriba
      const vramSide = mat('vram', 0x131313, 0.5, 0.1);
      const vramMats = [vramSide, vramSide, mat('vram', 0xffffff, 0.45, 0.1, { map: vramTop }), vramSide, vramSide, vramSide];
      instances('vram', box(0.72, 0.09, 0.62), vramMats, VRAM.map(([x, z, turned]) => [x, 0.15, z, turned ? Math.PI / 2 : 0]));

      // VRM: en cada fase, etapa de potencia (MOSFET), bobina (núcleo de ferrita con espiras de cobre)
      // y condensador sólido; más 4 condensadores grandes junto a la entrada de 12 V
      const chokes = [], coils = [], stages = [], caps = [];
      for (const s of [-1, 1]) {
        PHASES.forEach(z => {
          chokes.push([s * VRM_X.choke, 0.242, z]);
          [0.17, 0.242, 0.314].forEach(y => coils.push([s * VRM_X.choke, y, z]));
          stages.push([s * VRM_X.stage, 0.13, z]);
          caps.push([s * VRM_X.cap, 0.242, z]);
        });
      }
      instances('vrm', cyl(0.17, 0.3, 20), mat('vrm', 0x2a2b2e, 0.55, 0.35), chokes);
      instances('vrm', new THREE.TorusGeometry(0.175, 0.032, 6, 20).rotateX(Math.PI / 2), mat('vrm', 0xc77a48, 0.3, 1), coils);
      instances('vrm', rbox(0.3, 0.07, 0.36, 0.015), mat('vrm', 0x101010, 0.4, 0.2), stages);
      const capMats = [mat('vrm', 0x2c2346, 0.4, 0.3), mat('vrm', 0xb7bcc2, 0.3, 1)];
      instances('vrm', cyl(0.12, 0.3, 18), [capMats[0], capMats[1], capMats[1]], caps);
      instances('vrm', cyl(0.17, 0.36, 20), [capMats[0], capMats[1], capMats[1]], BULK_CAPS.map(([x, z]) => [x, TOP + 0.18, z]));

      // Conector 12V-2x6: carcasa, pestillo y 12 contactos de potencia + 4 de señal, con su pin dorado
      const housing = mat('power', 0x1c1c1e, 0.45, 0.1);
      add('power', new THREE.Mesh(rbox(1.3, 0.56, 0.7, 0.04), housing), [POWER.x, 0.372, POWER.z]);
      add('power', new THREE.Mesh(box(0.5, 0.05, 0.22), housing), [POWER.x, 0.665, POWER.z - 0.18]);
      const cells = [], pins = [];
      for (let c = 0; c < 6; c++) {
        for (const y of [0.26, 0.44]) {
          const x = POWER.x + (c - 2.5) * 0.195;
          cells.push([x, y, POWER.z - 0.355]);
          pins.push([x, y, POWER.z - 0.362]);
        }
      }
      for (let c = 0; c < 4; c++) {
        const x = POWER.x + (c - 1.5) * 0.12;
        cells.push([x, 0.585, POWER.z - 0.355, 0, 0.45, 0.4, 1]);
        pins.push([x, 0.585, POWER.z - 0.362, 0, 0.5, 0.5, 1]);
      }
      instances('power', box(0.16, 0.15, 0.02), mat('power', 0x040404, 0.8, 0), cells);
      instances('power', box(0.06, 0.06, 0.012), mat('power', 0xd9ad4f, 0.25, 1), pins);

      // Soporte (bracket) con los huecos de las salidas de vídeo y rejillas, y la pestaña del tornillo.
      // La forma se dibuja en (−z, y) y se gira para que el grosor quede en x.
      const portY = hy => TOP + hy / 2 + 0.02;
      const bracketShape = roundRect(new THREE.Shape(), -4.25, -0.2, 4.25, 2.75, 0.06);
      PORTS.forEach(([z, wz, hy]) => bracketShape.holes.push(roundRect(new THREE.Path(), -z - wz / 2 - 0.04, portY(hy) - hy / 2 - 0.04, -z + wz / 2 + 0.04, portY(hy) + hy / 2 + 0.04, 0.03)));
      for (const y0 of [1.0, 1.78]) {
        for (let i = 0; i < 6; i++) bracketShape.holes.push(roundRect(new THREE.Path(), -3.7 + i * 1.25, y0, -2.7 + i * 1.25, y0 + 0.6, 0.12));
      }
      [[-4.0, -3.15], [-3.0, -2.15], [3.05, 3.95]].forEach(([s0, s1]) => bracketShape.holes.push(roundRect(new THREE.Path(), s0, 0.12, s1, 0.48, 0.1)));
      const bracketGeo = new THREE.ExtrudeGeometry(bracketShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 6 });
      const bracketMat = mat('io', 0xc4c8cd, 0.3, 1);
      add('io', new THREE.Mesh(bracketGeo.rotateY(Math.PI / 2), bracketMat), [-8.16, 0, 0]);
      add('io', new THREE.Mesh(box(0.5, 2.95, 0.05), bracketMat), [-8.4, 1.275, -4.27]);
      // 1 HDMI y 3 DisplayPort: carcasa metálica con la boca oscura
      instances('io', box(0.9, 0.3, 0.86), mat('io', 0x4d5259, 0.5, 0.7), PORTS.map(([z, wz, hy]) => [-7.75, portY(hy), z, 0, 1, hy / 0.3, wz / 0.86]));
      instances('io', box(0.02, 0.22, 0.76), mat('io', 0x070707, 0.7, 0), PORTS.map(([z, wz, hy]) => [-8.205, portY(hy), z, 0, 1, (hy - 0.08) / 0.22, (wz - 0.1) / 0.76]));

      await yieldToMain();
      // ----- Capa 2: disipador -----
      // 89 aletas de aluminio (más cortas encima del conector de alimentación), base niquelada sobre el
      // chip y 6 heatpipes de cobre que salen por los extremos en forma de U
      const fins = [];
      for (let x = -7.4; x <= 7.63; x += 0.17) {
        const z0 = x > 6.05 ? -2.95 : -3.88;
        fins.push([x, 0.95, (z0 + 3.88) / 2, 0, 1, 1, 3.88 - z0]);
      }
      instances('heatsink', box(0.035, 0.9, 1), mat('heatsink', 0xc5c9ce, 0.32, 1), fins);
      add('heatsink', new THREE.Mesh(rbox(3.3, 0.14, 3.2, 0.03), mat('heatsink', 0xb9bcc1, 0.28, 1)), [0, 0.332, 0]);
      const PIPE = [[-7.1, 0.62], [-7.62, 0.66], [-7.88, 0.86], [-7.62, 1.06], [-7.1, 1.12], [-4.6, 1.1], [-2.3, 0.46], [0, 0.44],
        [2.3, 0.46], [4.6, 1.1], [7.2, 1.12], [7.75, 1.06], [7.98, 0.86], [7.75, 0.66], [7.2, 0.62]];
      const pipeCurve = new THREE.CatmullRomCurve3(PIPE.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
      instances('heatsink', new THREE.TubeGeometry(pipeCurve, 120, 0.085, 10, false), mat('heatsink', 0xc97b4a, 0.28, 1),
        [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map(z => [0, 0, z]));

      await yieldToMain();
      // ----- Capa 3: carcasa y ventiladores -----
      // Tapa con bordes redondeados y los huecos de los ventiladores, faldones laterales y una línea de
      // luz con el color de acento del tema
      const coverShape = roundRect(new THREE.Shape(), -7.92, -3.92, 7.92, 3.92, 0.5);
      FANS_X.forEach(x => coverShape.holes.push(circle(x, 0, FAN_HOLE)));
      const shroudMat = mat('shroud', 0x16181b, 0.55, 0.5);
      add('shroud', new THREE.Mesh(slab(coverShape, 0.16, 0.05, 64), shroudMat), [0, 1.46, 0]);
      const lightBar = accentMat('shroud');
      for (const s of [-1, 1]) {
        add('shroud', new THREE.Mesh(box(15.5, 0.36, 0.05), shroudMat), [0, 1.23, s * 3.93]);
        add('shroud', new THREE.Mesh(box(11, 0.04, 0.012), lightBar), [0, 1.2, s * 3.961]);
      }

      // Ventiladores: 9 aspas curvas y torcidas, aro, buje con un anillo de acento y 3 brazos. Llenan el
      // hueco de la tapa: el bisel lo estrecha hasta 2,43, así que el aro mide 2,40 por fuera. En altura
      // siguen entre el disipador (y = 1,4) y la cara de la tapa (1,67); solo el anillo de acento asoma un
      // poco sobre el buje.
      function bladeGeometry() {
        const r0 = 0.52, r1 = 2.24, N = 14;
        const sweep = t => 0.5 * t * t; // barrido de la pala, de la raíz (t = 0) a la punta (t = 1)
        const half = t => 0.17 + 0.08 * t; // media anchura (en radianes)
        const at = (t, side) => {
          const r = r0 + (r1 - r0) * t, a = sweep(t) + side * half(t);
          return [r * Math.cos(a), r * Math.sin(a)];
        };
        const shape = new THREE.Shape();
        shape.moveTo(...at(0, 1));
        for (let i = 1; i <= N; i++) shape.lineTo(...at(i / N, 1));
        for (let i = N; i >= 0; i--) shape.lineTo(...at(i / N, -1));
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
        geometry.translate(0, 0, -0.01).rotateX(-Math.PI / 2);
        // Torsión: cada punto gira alrededor del eje de la pala, más en la raíz que en la punta. La normal
        // gira lo mismo (en el plano tangencial-vertical), así el sombreado queda suave y sin facetas.
        const p = geometry.attributes.position, n = geometry.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          const r = Math.hypot(x, z), t = clamp((r - r0) / (r1 - r0), 0, 1);
          // Inclinación pensada para que el aspa no pase de ±0,1 de alto
          const center = sweep(t), pitch = lerp(0.34, 0.17, t);
          const a0 = Math.atan2(-z, x);
          const s = r * (a0 - center); // distancia al eje de la pala, a lo largo del arco
          const a = center + (s * Math.cos(pitch)) / r;
          p.setXYZ(i, r * Math.cos(a), y + s * Math.sin(pitch), -r * Math.sin(a));
          // Normal en componentes radial, tangencial y vertical; se gira y se lleva al ángulo nuevo
          const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
          const nr = nx * Math.cos(a0) - nz * Math.sin(a0), nt = -nx * Math.sin(a0) - nz * Math.cos(a0);
          const nt2 = nt * Math.cos(pitch) - ny * Math.sin(pitch), ny2 = nt * Math.sin(pitch) + ny * Math.cos(pitch);
          n.setXYZ(i, nr * Math.cos(a) - nt2 * Math.sin(a), ny2, -nr * Math.sin(a) - nt2 * Math.cos(a));
        }
        return geometry;
      }
      const BLADES = 9;
      const fanAngle = [0.2, 1.1, 2.3];
      const blades = instances('fan', bladeGeometry(), mat('fan', 0x15171a, 0.42, 0.25), new Array(FANS_X.length * BLADES).fill([0, 0, 0]));
      function placeBlades() {
        FANS_X.forEach((x, f) => {
          for (let b = 0; b < BLADES; b++) {
            dummy.position.set(x, 1.56, 0);
            dummy.rotation.set(0, fanAngle[f] + (b * Math.PI * 2) / BLADES, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            blades.setMatrixAt(f * BLADES + b, dummy.matrix);
          }
        });
        blades.instanceMatrix.needsUpdate = true;
        blades.computeBoundingSphere();
      }
      placeBlades();
      const ringShape = circle(0, 0, 2.4, new THREE.Shape());
      ringShape.holes.push(circle(0, 0, 2.29));
      const fanFrame = mat('fan', 0x2a2d32, 0.38, 0.7);
      instances('fan', slab(ringShape, 0.22, 0.012, 64), fanFrame, FANS_X.map(x => [x, 1.43, 0]));
      instances('fan', cyl(0.61, 0.2, 48), mat('fan', 0x1b1d21, 0.35, 0.4), FANS_X.map(x => [x, 1.57, 0]));
      instances('fan', new THREE.TorusGeometry(0.43, 0.026, 6, 48).rotateX(Math.PI / 2), accentMat('fan'), FANS_X.map(x => [x, 1.672, 0]));
      // Brazos del buje (radio 0,61) al aro (2,29)
      instances('fan', box(1.68, 0.04, 0.13), fanFrame, FANS_X.flatMap(x => [0, 1, 2].map(k => {
        const a = (k * Math.PI * 2) / 3 + Math.PI / 6;
        return [x + 1.45 * Math.cos(a), 1.45, -1.45 * Math.sin(a), a];
      })));

      return {
        // Vista explosionada: el disipador y la carcasa (con los ventiladores) suben y se desvanecen
        anim: {
          heatsink: { group: layers.heatsink, lift: 2.2, fade: true, mats: partMats.heatsink },
          shroud: { group: layers.shroud, lift: 3.4, fade: true, mats: [...partMats.shroud, ...partMats.fan] }
        },
        targets: mode => ({ shroud: mode === 'full' ? 0 : 1, heatsink: mode === 'pcb-only' ? 1 : 0 }),
        shown: (id, mode) => {
          const layer = LAYER_OF[id] || 'pcb';
          return layer === 'pcb' || (layer === 'heatsink' ? mode !== 'pcb-only' : mode === 'full');
        },
        // Desde dónde se mira cada pieza (en coordenadas del modelo); las demás, desde CAMERA_HOME
        focusDir: {
          pcie: [0.3, 0.45, 1], backplate: [0.35, -0.8, 0.55], io: [-1, 0.55, 0.5], power: [0.45, 0.8, -0.8],
          die: [0.25, 1, 0.6], vram: [0.25, 1, 0.6], vrm: [0.3, 1, 0.5], fan: [0.3, 1, 0.6]
        },
        // Los ventiladores giran mientras se ven
        animate(delta) {
          if (!layers.shroud.visible) return;
          for (let f = 0; f < fanAngle.length; f++) fanAngle[f] += delta * 9;
          placeBlades();
        }
      };
    }


    // ===== Modelo de la CPU =====
    // Un procesador de chiplets en su zócalo LGA, sobre un trozo de placa base. Medidas en unidades de
    // la escena (1 ≈ 10 mm): el sustrato mide 4 × 4, como los 40 × 40 mm de un AM5. La cara de la placa
    // está en y = 0. Capas: la placa base con el zócalo; el marco de presión del zócalo, que se abre
    // girando sobre su bisagra; el procesador, que sale del zócalo y se inclina para enseñar los
    // contactos, y su tapa, que sube y se desvanece.
    async function buildCpu() {
      layers.plate = new THREE.Group();
      layers.plate.position.set(-2.75, 0, 0); // bisagra del marco, en el lado izquierdo del zócalo
      layers.base.add(layers.plate);

      // ----- Textura de la placa base: máscara oscura, pistas, vías y serigrafía -----
      function boardTexture(S) {
        const X0 = -5, Z0 = -5, W = 10;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = Math.round(W * S);
        const g = canvas.getContext('2d');
        g.setTransform(S, 0, 0, S, -X0 * S, -Z0 * S);
        g.fillStyle = '#101512';
        g.fillRect(X0, Z0, W, W);
        g.lineCap = g.lineJoin = 'round';
        // Buses de pistas fuera del zócalo, con un giro de 45°
        g.strokeStyle = '#1d2a23';
        g.lineWidth = 0.016;
        const outside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 2.8;
        for (let b = 0; b < 70; b++) {
          const sx = -4.8 + rand() * 9.6, sz = -4.8 + rand() * 9.6;
          if (!outside(sx, sz)) continue;
          const n = 3 + Math.floor(rand() * 5), across = rand() < 0.5, turn = rand() < 0.5 ? -1 : 1;
          const l1 = 0.3 + rand() * 1.2, l2 = 0.2 + rand() * 0.6;
          for (let k = 0; k < n; k++) {
            const o = k * 0.055;
            const pts = across
              ? [[sx, sz + o], [sx + l1, sz + o], [sx + l1 + l2, sz + o + turn * l2]]
              : [[sx + o, sz], [sx + o, sz + l1], [sx + o + turn * l2, sz + l1 + l2]];
            if (!pts.every(([x, z]) => outside(x, z) && Math.abs(x) < 4.9 && Math.abs(z) < 4.9)) continue;
            g.beginPath();
            pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
            g.stroke();
          }
        }
        // Serigrafía: contorno del zócalo, marca del pin 1 y textos
        g.strokeStyle = g.fillStyle = '#c9d1c8';
        g.lineWidth = 0.02;
        g.strokeRect(-2.75, -2.75, 5.5, 5.5);
        g.beginPath();
        g.moveTo(-2.95, 2.95); g.lineTo(-2.6, 2.95); g.lineTo(-2.95, 2.6);
        g.closePath();
        g.fill();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = (str, x, z, size, weight = 'normal', family = 'monospace') => {
          g.font = `${weight} ${Math.max(6, Math.round(size * S))}px ${family}`;
          g.fillText(str, (x - X0) * S, (z - Z0) * S);
        };
        label('CPU1', 0, -3.05, 0.16);
        label('SILICONHUB', 2.6, 4.35, 0.3, 'bold', '"Exo 2", sans-serif');
        label('CPU_FAN', 3.75, -3.75, 0.13);
        return canvas;
      }
      // Grabado de la tapa (fondo transparente)
      function lidTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const g = canvas.getContext('2d');
        g.fillStyle = 'rgba(46, 50, 56, 0.6)';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = 'bold 66px "Exo 2", sans-serif';
        g.fillText('SILICONHUB', 256, 196);
        g.font = '40px monospace';
        g.fillText('SH-9950X', 256, 268);
        g.fillText('16 CORES · AM5', 256, 320);
        // Código de seguimiento: una cuadrícula de puntos que sale siempre igual
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) if (rand() < 0.5) g.fillRect(224 + c * 8, 360 + r * 8, 7, 7);
        }
        return canvas;
      }
      const maxAniso = Math.min(Q.anisotropy, renderer.capabilities.getMaxAnisotropy());
      const texture = canvas => {
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        return t;
      };
      // Las texturas usan las fuentes de la página: se espera a que estén cargadas
      try { await document.fonts.ready; } catch (e) { /* sin fuentes: se usan las del sistema */ }
      await yieldToMain();
      const boardMap = texture(boardTexture(Q.texScale));
      const lidMap = texture(lidTexture());
      [boardMap, lidMap].forEach(t => renderer.initTexture(t));
      await yieldToMain();

      // ----- Placa base (decoración) -----
      const boardShape = roundRect(new THREE.Shape(), -5, -5, 5, 5, 0.25);
      [[-3.9, -3.9], [3.9, -3.9], [-3.9, 3.9], [3.9, 3.9]].forEach(([x, z]) => boardShape.holes.push(circle(x, -z, 0.16)));
      const boardGeo = slab(boardShape, 0.14, 0.01, 8).translate(0, -0.14, 0);
      const boardPos = boardGeo.attributes.position, boardUv = boardGeo.attributes.uv;
      for (let i = 0; i < boardUv.count; i++) boardUv.setXY(i, (boardPos.getX(i) + 5) / 10, 1 - (boardPos.getZ(i) + 5) / 10);
      addStatic(new THREE.Mesh(boardGeo, [mat('board', 0xffffff, 0.8, 0.1, { map: boardMap }), mat('board', 0x2b3528, 0.75, 0.05)]));
      // Componentes SMD repartidos fuera del zócalo y de los agujeros
      const smd = [];
      for (let tries = 0; tries < 700 && smd.length < 150; tries++) {
        const x = -4.7 + rand() * 9.4, z = -4.7 + rand() * 9.4;
        if (Math.max(Math.abs(x), Math.abs(z)) < 3.05 || Math.abs(x) > 3.6 && Math.abs(z) > 3.6 || x < -3.7) continue;
        smd.push([x, 0.022, z, rand() < 0.5 ? Math.PI / 2 : 0]);
      }
      instances(null, box(0.1, 0.045, 0.05), mat('board', 0x8b6b42, 0.45, 0.2), smd);
      // Fases de alimentación de la CPU a la izquierda del zócalo: bobina y etapa de potencia
      const PHASES_Z = [-3.25, -2.15, -1.05, 0.05, 1.15, 2.25, 3.35];
      instances(null, rbox(0.62, 0.42, 0.62, 0.05), mat('board', 0x2a2b2e, 0.55, 0.35), PHASES_Z.map(z => [-4.25, 0.21, z]));
      instances(null, rbox(0.34, 0.07, 0.4, 0.015), mat('board', 0x101010, 0.4, 0.2), PHASES_Z.map(z => [-3.55, 0.035, z]));
      // Conector del ventilador de la CPU
      addStatic(new THREE.Mesh(rbox(0.5, 0.3, 0.22, 0.02), mat('board', 0xf2f2ee, 0.5, 0)), [3.75, 0.15, -4.05]);

      await yieldToMain();
      // ----- Zócalo: carcasa, lecho de pines, palanca y marco de presión -----
      const housingShape = roundRect(new THREE.Shape(), -2.6, -2.6, 2.6, 2.6, 0.12);
      housingShape.holes.push(roundRect(new THREE.Path(), -2.12, -2.12, 2.12, 2.12, 0.05));
      const plastic = mat('socket', 0x1b1c1f, 0.6, 0.05);
      add('socket', new THREE.Mesh(slab(housingShape, 0.24, 0.01, 6), plastic));
      add('socket', new THREE.Mesh(box(4.24, 0.02, 4.24), plastic), [0, 0.01, 0]);
      // Pines elásticos del zócalo LGA (los del procesador son contactos planos)
      const GRID = 36, PITCH = 0.107;
      const grid = [];
      for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) grid.push([(i - (GRID - 1) / 2) * PITCH, (j - (GRID - 1) / 2) * PITCH]);
      const gold = mat('socket', 0xd9ad4f, 0.25, 1);
      instances('socket', box(0.045, 0.05, 0.045), gold, grid.map(([x, z]) => [x, 0.045, z]));
      // Palanca de cierre, a la derecha
      const metal = mat('socket', 0xb9bdc3, 0.3, 1);
      add('socket', new THREE.Mesh(cyl(0.055, 5.1, 12).rotateX(Math.PI / 2), metal), [2.88, 0.1, 0]);
      add('socket', new THREE.Mesh(cyl(0.055, 0.8, 12).rotateZ(Math.PI / 2), metal), [3.25, 0.1, 2.55]);
      add('socket', new THREE.Mesh(cyl(0.09, 0.35, 12).rotateZ(Math.PI / 2), mat('socket', 0x1b1c1f, 0.5, 0.1)), [3.6, 0.1, 2.55]);
      // Marco de presión: apoya en las patas de la tapa y gira sobre la bisagra (coordenadas del marco)
      const plateShape = roundRect(new THREE.Shape(), -2.6, -2.6, 2.6, 2.6, 0.1);
      plateShape.holes.push(roundRect(new THREE.Path(), -1.66, -1.66, 1.66, 1.66, 0.12));
      const skirtShape = roundRect(new THREE.Shape(), -2.6, -2.6, 2.6, 2.6, 0.1);
      skirtShape.holes.push(roundRect(new THREE.Path(), -2.48, -2.48, 2.48, 2.48, 0.06));
      [
        add('socket', new THREE.Mesh(slab(plateShape, 0.04, 0.008, 6), metal), [2.75, 0.33, 0]),
        add('socket', new THREE.Mesh(slab(skirtShape, 0.09, 0, 6), metal), [2.75, 0.24, 0]),
        add('socket', new THREE.Mesh(box(0.3, 0.06, 1.2), metal), [5.45, 0.32, 0]) // pestaña de la palanca
      ].forEach(m => layers.plate.add(m));

      await yieldToMain();
      // ----- Procesador: contactos, sustrato, condensadores y chips -----
      instances('contacts', box(0.07, 0.006, 0.07), mat('contacts', 0xd9ad4f, 0.22, 1), grid.map(([x, z]) => [x, 0.077, z]));
      add('substrate', new THREE.Mesh(rbox(4.0, 0.12, 4.0, 0.02), mat('substrate', 0x1f5a3a, 0.55, 0.12)), [0, 0.14, 0]);
      const triangle = new THREE.Shape();
      triangle.moveTo(-1.95, -1.95); triangle.lineTo(-1.6, -1.95); triangle.lineTo(-1.95, -1.6);
      add('substrate', new THREE.Mesh(slab(triangle, 0.004, 0, 1), mat('substrate', 0xd9ad4f, 0.25, 1)), [0, 0.2, 0]);
      // Condensadores entre las patas de la tapa: en el centro de cada lado y en las esquinas
      const caps = [];
      for (const s of [-1, 1]) {
        for (let k = -2; k <= 2; k++) {
          caps.push([s * 1.7, 0.225, k * 0.13, Math.PI / 2], [k * 0.13, 0.225, s * 1.7]);
          if (k >= -1 && k <= 1) caps.push([s * 1.86, 0.225, k * 0.13, Math.PI / 2], [k * 0.13, 0.225, s * 1.86]);
        }
        for (const t of [-1, 1]) caps.push([s * 1.72, 0.225, t * 1.6], [s * 1.6, 0.225, t * 1.72, Math.PI / 2]);
      }
      instances('caps', box(0.1, 0.05, 0.06), mat('caps', 0x8b6a3e, 0.45, 0.2), caps);
      // Dos chiplets de núcleos y el chip de entrada y salida, de silicio pulido
      const silicon = { roughness: 0.16, metalness: 0.9 };
      instances('ccd', rbox(0.72, 0.05, 1.0, 0.01), mat('ccd', 0x8f9aab, silicon.roughness, silicon.metalness), [[-0.5, 0.225, -0.68], [0.5, 0.225, -0.68]]);
      add('iod', new THREE.Mesh(rbox(1.25, 0.05, 1.0, 0.01), mat('iod', 0x858fa0, silicon.roughness, silicon.metalness)), [0, 0.225, 0.72]);

      // ----- Tapa (IHS): placa superior, 8 patas y el grabado -----
      const nickel = mat('ihs', 0xc9ccd1, 0.22, 1);
      add('ihs', new THREE.Mesh(rbox(3.05, 0.2, 3.05, 0.04), nickel), [0, 0.43, 0]);
      const legs = [];
      for (const s of [-1, 1]) {
        for (const t of [-0.95, 0.95]) legs.push([s * 1.62, 0.265, t, 0], [t, 0.265, s * 1.62, Math.PI / 2]);
      }
      instances('ihs', box(0.36, 0.13, 0.5), nickel, legs);
      add('ihs', new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8).rotateX(-Math.PI / 2),
        mat('ihs', 0xffffff, 0.4, 0.6, { map: lidMap, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })), [0, 0.531, 0]);

      return {
        // Vista explosionada: la tapa sube y se desvanece; el marco se abre; el procesador sale del
        // zócalo y se inclina hacia la cámara para enseñar los contactos
        anim: {
          ihs: { group: layers.ihs, lift: 1.5, fade: true, mats: partMats.ihs },
          plate: { group: layers.plate, hinge: 2.0 },
          pkg: { group: layers.pkg, lift: 2.6, tilt: 0.95 }
        },
        targets: mode => ({ ihs: mode === 'cpu-no-ihs' ? 1 : 0, plate: mode === 'cpu-full' ? 0 : 1, pkg: mode === 'cpu-socket' ? 1 : 0 }),
        shown: (id, mode) => id !== 'ihs' || mode !== 'cpu-no-ihs',
        focusDir: {
          ihs: [0.3, 1, 0.55], ccd: [0.15, 1, 0.3], iod: [0.15, 1, 0.3], caps: [0.35, 1, 0.5],
          // Los contactos, ya fuera del zócalo e inclinados hacia la cámara: por encima de la placa base
          substrate: [0.4, 0.8, 0.7], contacts: [0.15, 0.12, 1], socket: [0.35, 1, 0.6]
        }
      };
    }

    // ===== Modelo de la placa base =====
    // Una placa ATX vista desde arriba. Medidas en unidades de la escena (1 ≈ 20 mm): 12,2 × 15,25
    // (244 × 305 mm, las del formato ATX). x a lo ancho, con el panel trasero en el borde x = -6,1; z a lo
    // largo, con el borde de arriba (EPS y ranuras de memoria) en z = -7,6. La cara de la placa está en
    // y = 0. Capas: la placa con sus piezas; los disipadores (VRM, M.2 y chipset), que suben y se
    // desvanecen, y los componentes montados (procesador, memoria y SSD, decoración), que bajan a su sitio.
    async function buildMb() {
      const W = 12.2, L = 15.25, X0 = -W / 2, Z0 = -L / 2;
      const SOCKET = [-1.0, -3.9];                   // centro del zócalo
      const DIMM_X = [2.15, 2.6, 3.05, 3.5];         // ranuras de memoria, a la derecha del zócalo
      const DIMM = { z: -3.8, len: 6.9 };
      const PCIE_Z = [1.15, 5.0];                    // ranuras PCIe x16
      const PCIE = { x: -2.35, len: 4.45 };
      const M2_Z = [-1.0, 3.05];                     // M.2_1 (con disipador) y M.2_2 (al aire)
      const M2 = { x0: -3.95, x1: 0.1 };
      const CHIPSET = [3.3, 3.6];
      const HOLES = [[-5.55, -7.05], [1.25, -7.05], [5.55, -7.05], [-5.55, 0.3], [1.25, 0.3], [5.55, 0.3], [-5.55, 6.9], [1.25, 6.9], [5.55, 6.9]];
      // Zonas ocupadas (x0, z0, x1, z1): ahí no van ni pistas sueltas ni componentes pequeños
      const BUSY = [
        [-6.1, -7.6, -4.6, -1.8], [SOCKET[0] - 1.7, SOCKET[1] - 1.7, SOCKET[0] + 1.7, SOCKET[1] + 1.7],
        [-4.0, -6.8, 1.6, -5.6], [-4.0, -6.6, -2.8, -2.0], [1.9, -7.5, 3.8, -0.1], [5.2, -3.1, 6.1, -0.1],
        [-4.8, 0.85, 0.2, 1.45], [-4.8, 4.7, 0.2, 5.3], [-4.2, -1.6, 0.4, -0.4], [-4.2, 2.45, 0.4, 3.65],
        [1.8, 2.2, 4.8, 5.0], [5.2, 3.1, 6.1, 5.8], [-5.0, -7.6, -4.0, -6.8], [-2.15, 5.9, -1.05, 7.0]
      ];
      const free = (x, z, m = 0) => !BUSY.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m) &&
        !HOLES.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 0.4) && Math.abs(x) < W / 2 - 0.15 && Math.abs(z) < L / 2 - 0.15;

      // ----- Textura de la placa: máscara oscura, pistas, buses de memoria y PCIe y serigrafía -----
      function boardTexture(S) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(W * S);
        canvas.height = Math.round(L * S);
        const g = canvas.getContext('2d');
        g.setTransform(S, 0, 0, S, -X0 * S, -Z0 * S);
        g.fillStyle = '#0f1412';
        g.fillRect(X0, Z0, W, L);
        g.lineCap = g.lineJoin = 'round';
        // Buses rectos con un giro de 45°, fuera de las piezas
        g.strokeStyle = '#1b2721';
        g.lineWidth = 0.02;
        for (let b = 0; b < 160; b++) {
          const sx = X0 + 0.3 + rand() * (W - 0.6), sz = Z0 + 0.3 + rand() * (L - 0.6);
          const n = 3 + Math.floor(rand() * 6), across = rand() < 0.5, turn = rand() < 0.5 ? -1 : 1;
          const l1 = 0.4 + rand() * 1.6, l2 = 0.2 + rand() * 0.8;
          for (let k = 0; k < n; k++) {
            const o = k * 0.06;
            const pts = across
              ? [[sx, sz + o], [sx + l1, sz + o], [sx + l1 + l2, sz + o + turn * l2]]
              : [[sx + o, sz], [sx + o, sz + l1], [sx + o + turn * l2, sz + l1 + l2]];
            if (!pts.every(([x, z]) => free(x, z, 0.05))) continue;
            g.beginPath();
            pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
            g.stroke();
          }
        }
        // Bus de memoria: del zócalo a las ranuras; y las líneas PCIe hacia la primera ranura
        g.strokeStyle = '#22342b';
        for (let k = 0; k < 22; k++) {
          const z = SOCKET[1] - 1.2 + k * 0.11;
          g.beginPath(); g.moveTo(SOCKET[0] + 1.75, z); g.lineTo(1.85, z); g.stroke();
        }
        for (let k = 0; k < 14; k++) {
          const x = SOCKET[0] - 0.7 + k * 0.1;
          g.beginPath(); g.moveTo(x, SOCKET[1] + 1.75); g.lineTo(x, -1.7); g.moveTo(x, -0.3); g.lineTo(x, 0.8); g.stroke();
        }
        // Serigrafía: contornos y textos
        g.strokeStyle = g.fillStyle = '#c9d1c8';
        g.lineWidth = 0.02;
        g.strokeRect(SOCKET[0] - 1.62, SOCKET[1] - 1.62, 3.24, 3.24);
        M2_Z.forEach(z => g.strokeRect(M2.x0 - 0.1, z - 0.6, M2.x1 - M2.x0 + 0.3, 1.2));
        g.strokeRect(CHIPSET[0] - 0.7, CHIPSET[1] - 0.7, 1.4, 1.4);
        HOLES.forEach(([x, z]) => { g.beginPath(); g.arc(x, z, 0.3, 0, Math.PI * 2); g.stroke(); });
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = (str, x, z, size, weight = 'normal', family = 'monospace') => {
          g.font = `${weight} ${Math.max(6, Math.round(size * S))}px ${family}`;
          g.fillText(str, (x - X0) * S, (z - Z0) * S);
        };
        label('CPU', SOCKET[0], SOCKET[1] - 1.85, 0.18);
        ['A1', 'A2', 'B1', 'B2'].forEach((t, i) => label(t, DIMM_X[i], 0.15, 0.12));
        label('PCIEX16_1', PCIE.x - 1.1, PCIE_Z[0] - 0.4, 0.14);
        label('PCIEX16_2', PCIE.x - 1.1, PCIE_Z[1] - 0.4, 0.14);
        label('M.2_1', M2.x0 + 0.5, M2_Z[0] - 0.75, 0.14);
        label('M.2_2', M2.x0 + 0.5, M2_Z[1] - 0.75, 0.14);
        label('ATX_PWR', 5.15, -1.6, 0.12);
        label('EATX12V', -4.5, -6.6, 0.12);
        label('SATA6G', 4.95, 4.45, 0.12);
        label('SILICONHUB', 2.3, 6.6, 0.42, 'bold', '"Exo 2", sans-serif');
        label('SH-X870E · ATX', 2.3, 7.05, 0.15);
        return canvas;
      }
      const maxAniso = Math.min(Q.anisotropy, renderer.capabilities.getMaxAnisotropy());
      const texture = canvas => {
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        return t;
      };
      // Las texturas usan las fuentes de la página: se espera a que estén cargadas
      try { await document.fonts.ready; } catch (e) { /* sin fuentes: se usan las del sistema */ }
      await yieldToMain();
      const boardMap = texture(boardTexture(Q.texScale * 0.8));
      renderer.initTexture(boardMap);
      await yieldToMain();

      // ----- PCB (pieza «pcb»): toda la placa, con sus agujeros de montaje -----
      const boardShape = roundRect(new THREE.Shape(), X0, Z0, -X0, -Z0, 0.14);
      HOLES.forEach(([x, z]) => boardShape.holes.push(circle(x, -z, 0.17)));
      const boardGeo = slab(boardShape, 0.08, 0.008, 8).translate(0, -0.08, 0);
      const boardPos = boardGeo.attributes.position, boardUv = boardGeo.attributes.uv;
      for (let i = 0; i < boardUv.count; i++) boardUv.setXY(i, (boardPos.getX(i) - X0) / W, 1 - (boardPos.getZ(i) - Z0) / L);
      add('pcb', new THREE.Mesh(boardGeo, [mat('pcb', 0xffffff, 0.8, 0.1, { map: boardMap }), mat('pcb', 0x2b3528, 0.75, 0.05)]));
      // Componentes SMD, condensadores sólidos, pila del reloj y conectores internos (decoración)
      const smd = [];
      for (let tries = 0; tries < 2500 && smd.length < 260; tries++) {
        const x = X0 + rand() * W, z = Z0 + rand() * L;
        if (free(x, z, 0.12)) smd.push([x, 0.022, z, rand() < 0.5 ? Math.PI / 2 : 0]);
      }
      instances(null, box(0.1, 0.045, 0.05), mat('board', 0x8b6b42, 0.45, 0.2), smd);
      const caps = [];
      for (let k = 0; k < 6; k++) caps.push([-2.55, 0.17, -5.2 + k * 0.5], [-3.3 + k * 0.55, 0.17, -5.35]);
      const capMats = [mat('board', 0x2c2346, 0.4, 0.3), mat('board', 0xb7bcc2, 0.3, 1)];
      instances(null, cyl(0.13, 0.32, 16), [capMats[0], capMats[1], capMats[1]], caps);
      addStatic(new THREE.Mesh(cyl(0.5, 0.06, 32), mat('board', 0xc9ccd1, 0.25, 1)), [-1.6, 0.04, 6.45]);
      const header = mat('board', 0x111214, 0.5, 0.1);
      [[4.6, 7.2, 0.9], [2.9, 7.2, 0.9], [0.4, -7.3, 0.4], [4.4, -7.35, 0.4], [-0.9, 7.25, 0.9]]
        .forEach(([x, z, wx]) => addStatic(new THREE.Mesh(box(wx, 0.28, 0.32), header), [x, 0.14, z]));

      await yieldToMain();
      // ----- Zócalo (AM5): carcasa, lecho de contactos, marco de presión y palanca -----
      const [sx, sz] = SOCKET;
      add('socket', new THREE.Mesh(rbox(3.1, 0.12, 3.1, 0.03), mat('socket', 0x1b1c1f, 0.6, 0.05)), [sx, 0.06, sz]);
      add('socket', new THREE.Mesh(box(2.3, 0.02, 2.3), mat('socket', 0xb38a3e, 0.35, 0.9)), [sx, 0.13, sz]);
      const plateShape = roundRect(new THREE.Shape(), -1.5, -1.5, 1.5, 1.5, 0.08);
      plateShape.holes.push(roundRect(new THREE.Path(), -1.07, -1.07, 1.07, 1.07, 0.08));
      const steel = mat('socket', 0xb9bdc3, 0.3, 1);
      add('socket', new THREE.Mesh(slab(plateShape, 0.04, 0.008, 6), steel), [sx, 0.14, sz]);
      add('socket', new THREE.Mesh(cyl(0.045, 3.0, 12).rotateX(Math.PI / 2), steel), [sx + 1.68, 0.1, sz]);
      add('socket', new THREE.Mesh(cyl(0.045, 0.6, 12).rotateZ(Math.PI / 2), steel), [sx + 1.98, 0.1, sz + 1.5]);
      instances('socket', cyl(0.1, 0.08, 12), steel, [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].map(([x, z]) => [sx + x * 1.03, 0.16, sz + z * 1.03]));

      // ----- VRM: bobinas y etapas de potencia en L, a la izquierda y encima del zócalo -----
      const chokes = [], stages = [];
      for (let k = 0; k < 7; k++) { chokes.push([-3.55, 0.18, -6.0 + k * 0.58]); stages.push([-3.0, 0.035, -6.0 + k * 0.58]); }
      for (let k = 0; k < 8; k++) { chokes.push([-2.75 + k * 0.56, 0.18, -6.35]); stages.push([-2.75 + k * 0.56, 0.035, -5.85]); }
      instances('vrm', rbox(0.42, 0.36, 0.42, 0.04), mat('vrm', 0x2a2b2e, 0.55, 0.35), chokes);
      instances('vrm', rbox(0.32, 0.07, 0.34, 0.015), mat('vrm', 0x101010, 0.4, 0.2), stages);

      // ----- Ranuras de memoria: cuerpo, ranura y pestillos -----
      const dimmBody = [mat('dimm', 0x1a1c20, 0.5, 0.1), mat('dimm', 0x3a3f47, 0.5, 0.1)];
      DIMM_X.forEach((x, i) => {
        add('dimm', new THREE.Mesh(box(0.27, 0.32, DIMM.len), dimmBody[i % 2]), [x, 0.16, DIMM.z]);
        add('dimm', new THREE.Mesh(box(0.08, 0.02, DIMM.len - 0.2), mat('dimm', 0x050505, 0.8, 0)), [x, 0.325, DIMM.z]);
      });
      instances('dimm', box(0.3, 0.44, 0.16), mat('dimm', 0x2b2f35, 0.45, 0.2), DIMM_X.flatMap(x => [[x, 0.22, DIMM.z - DIMM.len / 2 - 0.05], [x, 0.22, DIMM.z + DIMM.len / 2 + 0.05]]));

      // ----- Ranuras PCIe x16: la primera, reforzada con metal -----
      PCIE_Z.forEach((z, i) => {
        add('pcie', new THREE.Mesh(box(PCIE.len, 0.3, 0.32), i === 0 ? mat('pcie', 0xb9bdc3, 0.3, 1) : mat('pcie', 0x1c1e22, 0.5, 0.1)), [PCIE.x, 0.15, z]);
        add('pcie', new THREE.Mesh(box(PCIE.len - 0.2, 0.02, 0.08), mat('pcie', 0x050505, 0.8, 0)), [PCIE.x, 0.31, z]);
        add('pcie', new THREE.Mesh(box(0.25, 0.36, 0.36), mat('pcie', 0x2b2f35, 0.45, 0.2)), [PCIE.x + PCIE.len / 2 + 0.12, 0.18, z]);
      });

      // ----- Ranuras M.2: conector y separador para el tornillo -----
      M2_Z.forEach(z => {
        add('m2', new THREE.Mesh(box(0.2, 0.12, 0.5), mat('m2', 0x15171a, 0.5, 0.1)), [M2.x0, 0.06, z]);
        add('m2', new THREE.Mesh(cyl(0.08, 0.1, 12), mat('m2', 0xc9a24a, 0.3, 1)), [M2.x1, 0.05, z]);
      });

      // ----- Chipset: encapsulado y chip -----
      add('chipset', new THREE.Mesh(rbox(1.05, 0.06, 1.05, 0.02), mat('chipset', 0x1d3b2a, 0.55, 0.12)), [CHIPSET[0], 0.03, CHIPSET[1]]);
      add('chipset', new THREE.Mesh(box(0.6, 0.03, 0.6), mat('chipset', 0x9aa3b0, 0.18, 0.9)), [CHIPSET[0], 0.075, CHIPSET[1]]);

      // ----- Conectores de alimentación: ATX de 24 pines (borde derecho) y EPS de 8 (arriba) -----
      add('atx24', new THREE.Mesh(box(0.55, 0.55, 2.55), mat('atx24', 0x16171a, 0.5, 0.1)), [5.72, 0.275, -1.62]);
      const atxPins = [];
      for (let r = 0; r < 2; r++) for (let k = 0; k < 12; k++) atxPins.push([5.6 + r * 0.24, 0.555, -2.76 + k * 0.207]);
      instances('atx24', box(0.16, 0.012, 0.16), mat('atx24', 0x040404, 0.8, 0), atxPins);
      add('eps', new THREE.Mesh(box(0.95, 0.55, 0.55), mat('eps', 0x16171a, 0.5, 0.1)), [-4.5, 0.275, -7.22]);
      const epsPins = [];
      for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) epsPins.push([-4.83 + k * 0.22, 0.555, -7.34 + r * 0.24]);
      instances('eps', box(0.16, 0.012, 0.16), mat('eps', 0x040404, 0.8, 0), epsPins);

      // ----- SATA: cuatro puertos en ángulo en el borde derecho -----
      const sataPorts = [[3.75, 0.15], [4.3, 0.15], [3.75, 0.48], [4.3, 0.48]];
      instances('sata', box(0.42, 0.3, 0.42), mat('sata', 0x24272c, 0.5, 0.15), sataPorts.map(([z, y]) => [5.8, y, z]));
      instances('sata', box(0.02, 0.18, 0.28), mat('sata', 0x050505, 0.8, 0), sataPorts.map(([z, y]) => [6.02, y, z]));

      // ----- Panel trasero: puertos (USB, red y audio) bajo la cubierta, con su línea de acento -----
      const portMetal = mat('io', 0x9ea3aa, 0.35, 0.9);
      const usbZ = [-6.85, -6.1, -5.35, -3.1];
      instances('io', box(0.8, 0.72, 0.62), portMetal, usbZ.map(z => [-5.75, 0.36, z]));
      instances('io', box(0.02, 0.5, 0.42), mat('io', 0x06070a, 0.8, 0), usbZ.map(z => [-6.16, 0.36, z]));
      add('io', new THREE.Mesh(box(0.85, 0.66, 0.78), portMetal), [-5.73, 0.33, -4.3]);
      instances('io', cyl(0.12, 0.6, 16).rotateZ(Math.PI / 2), mat('io', 0x1d1f23, 0.5, 0.2), [0.22, 0.5].map(y => [-5.8, y, -2.45]));
      add('io', new THREE.Mesh(rbox(1.25, 1.15, 5.4, 0.1), mat('io', 0x1f2226, 0.45, 0.6)), [-5.45, 1.0, -4.75]);
      add('io', new THREE.Mesh(box(0.04, 0.06, 4.6), accentMat('io')), [-4.81, 1.25, -4.75]);

      await yieldToMain();
      // ----- Disipadores (pieza «heatsink», capa que se desvanece) -----
      const alu = mat('heatsink', 0x3a3f46, 0.38, 0.85);
      const aluLight = mat('heatsink', 0x7c838d, 0.32, 0.9);
      // VRM izquierdo y superior, con aletas, unidos por un heatpipe
      add('heatsink', new THREE.Mesh(rbox(1.15, 0.55, 4.3, 0.06), alu), [-3.3, 0.66, -4.25]);
      add('heatsink', new THREE.Mesh(rbox(4.75, 0.5, 1.15, 0.06), alu), [-0.65, 0.64, -6.1]);
      const vrmFins = [];
      for (let k = 0; k < 15; k++) vrmFins.push([-3.3, 1.08, -6.1 + k * 0.29, 0]);
      for (let k = 0; k < 15; k++) vrmFins.push([-2.6 + k * 0.29, 1.03, -6.1, Math.PI / 2]);
      instances('heatsink', box(1.05, 0.3, 0.07), aluLight, vrmFins);
      add('heatsink', new THREE.Mesh(cyl(0.09, 2.2, 12).rotateX(Math.PI / 2), mat('heatsink', 0xc97b4a, 0.28, 1)), [-2.75, 0.98, -5.45]);
      // M.2_1: una chapa con la línea de acento
      add('heatsink', new THREE.Mesh(rbox(4.4, 0.18, 1.1, 0.04), alu), [(M2.x0 + M2.x1) / 2, 0.24, M2_Z[0]]);
      add('heatsink', new THREE.Mesh(box(3.6, 0.02, 0.04), accentMat('heatsink')), [(M2.x0 + M2.x1) / 2, 0.34, M2_Z[0]]);
      // Chipset: bloque plano con ranuras
      add('heatsink', new THREE.Mesh(rbox(3.0, 0.34, 2.8, 0.08), alu), [CHIPSET[0], 0.27, CHIPSET[1]]);
      instances('heatsink', box(2.6, 0.03, 0.06), aluLight, [-0.9, -0.45, 0, 0.45, 0.9].map(dz => [CHIPSET[0], 0.445, CHIPSET[1] + dz]));

      await yieldToMain();
      // ----- Componentes montados (decoración de la capa «Con componentes») -----
      const build = (mesh, pos) => addStatic(mesh, pos, 'build');
      // Procesador en el zócalo: sustrato y tapa
      build(new THREE.Mesh(rbox(2.0, 0.08, 2.0, 0.02), mat('build', 0x1f5a3a, 0.55, 0.12)), [sx, 0.18, sz]);
      build(new THREE.Mesh(rbox(1.55, 0.18, 1.55, 0.04), mat('build', 0xc9ccd1, 0.22, 1)), [sx, 0.31, sz]);
      // Dos módulos DDR5 en las ranuras A2 y B2: placa, disipadores laterales y barra de luz
      [DIMM_X[1], DIMM_X[3]].forEach(x => {
        build(new THREE.Mesh(box(0.05, 1.3, DIMM.len - 0.3), mat('build', 0x1d4a30, 0.55, 0.1)), [x, 0.98, DIMM.z]);
        build(new THREE.Mesh(box(0.14, 1.15, DIMM.len - 0.25), mat('build', 0x24272c, 0.4, 0.7)), [x, 0.95, DIMM.z]);
        build(new THREE.Mesh(box(0.16, 0.07, DIMM.len - 0.4), accentMat('build')), [x, 1.6, DIMM.z]);
      });
      // SSD M.2 2280 en el M.2_2: placa, controlador y memoria NAND
      build(new THREE.Mesh(box(M2.x1 - M2.x0, 0.04, 1.1), mat('build', 0x111214, 0.5, 0.2)), [(M2.x0 + M2.x1) / 2, 0.12, M2_Z[1]]);
      build(new THREE.Mesh(box(0.6, 0.06, 0.6), mat('build', 0x2b2f35, 0.4, 0.4)), [M2.x0 + 0.75, 0.17, M2_Z[1]]);
      [M2.x0 + 1.75, M2.x0 + 2.95].forEach(x => build(new THREE.Mesh(box(1.0, 0.06, 0.82), mat('build', 0x1a1b1e, 0.45, 0.3)), [x, 0.17, M2_Z[1]]));

      return {
        // Capas: los disipadores suben y se desvanecen; los componentes bajan desde arriba al aparecer
        anim: {
          hs: { group: layers.hs, lift: 1.4, fade: true, mats: partMats.heatsink },
          build: { group: layers.build, lift: 1.8, fade: true, mats: partMats.build }
        },
        targets: mode => ({ hs: mode === 'mb-bare' ? 1 : 0, build: mode === 'mb-build' ? 0 : 1 }),
        shown: (id, mode) => id !== 'heatsink' || mode !== 'mb-bare',
        focusDir: {
          socket: [0.2, 1, 0.55], vrm: [-0.45, 1, 0.45], heatsink: [-0.4, 1, 0.65], dimm: [0.55, 1, 0.35],
          pcie: [0.1, 1, 0.75], m2: [0.15, 1, 0.5], chipset: [0.45, 1, 0.55], atx24: [1, 0.65, 0.3],
          eps: [-0.25, 0.85, -0.7], io: [-1, 0.6, 0.25], sata: [1, 0.55, 0.45], pcb: [0.3, 1, 0.6]
        }
      };
    }

    // ===== Modelo del módulo de memoria =====
    // Un DIMM DDR5 de pie en su ranura, sobre un trozo de placa base. Medidas en unidades de la escena
    // (1 ≈ 10 mm): el módulo mide 13,3 × 3,1 (133,35 × 31,25 mm, el DIMM de JEDEC). x a lo largo del
    // módulo, y hacia arriba (la cara de la placa base está en y = 0) y z de una cara a otra, con los chips
    // en la cara z > 0. Capas: la placa base con la ranura y sus pestillos, que se abren al sacar el
    // módulo; el módulo, que sale de la ranura, y su disipador, que sube y se desvanece.
    async function buildRam() {
      const LEN = 13.335, HGT = 3.125, THK = 0.12;
      const SEAT = 0.32;                  // lo que entra en la ranura
      const NOTCH = { x: -0.45, w: 0.22, h: 0.42 };
      const FACE = THK / 2;
      const CHIPS_X = [-5.85, -4.4, -2.95, -1.5, 1.5, 2.95, 4.4, 5.85];
      layers.latchL = new THREE.Group();
      layers.latchR = new THREE.Group();
      layers.latchL.position.set(-7.25, 0.05, 0);
      layers.latchR.position.set(7.25, 0.05, 0);
      layers.base.add(layers.latchL, layers.latchR);

      // ----- Texturas: la placa base (pistas y serigrafía) y la cara del módulo -----
      function boardTexture(S) {
        const X0 = -8, Z0 = -3, W = 16, D = 6;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(W * S);
        canvas.height = Math.round(D * S);
        const g = canvas.getContext('2d');
        g.setTransform(S, 0, 0, S, -X0 * S, -Z0 * S);
        g.fillStyle = '#101512';
        g.fillRect(X0, Z0, W, D);
        g.lineCap = g.lineJoin = 'round';
        g.strokeStyle = '#1d2a23';
        g.lineWidth = 0.018;
        // Bus de memoria: muchas pistas paralelas que llegan a la ranura desde un lado
        for (let k = 0; k < 40; k++) {
          const x = -7 + k * 0.33;
          g.beginPath(); g.moveTo(x, -2.8); g.lineTo(x, -0.9); g.lineTo(x + 0.3, -0.6); g.stroke();
          g.beginPath(); g.moveTo(x + 0.1, 2.8); g.lineTo(x + 0.1, 0.9); g.lineTo(x + 0.35, 0.65); g.stroke();
        }
        g.strokeStyle = g.fillStyle = '#c9d1c8';
        g.lineWidth = 0.02;
        g.strokeRect(-7.25, -0.45, 14.5, 0.9);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = (str, x, z, size, weight = 'normal', family = 'monospace') => {
          g.font = `${weight} ${Math.max(6, Math.round(size * S))}px ${family}`;
          g.fillText(str, (x - X0) * S, (z - Z0) * S);
        };
        label('DDR5_A2', -5.6, 1.1, 0.2);
        label('SILICONHUB', 4.6, 2.2, 0.36, 'bold', '"Exo 2", sans-serif');
        return canvas;
      }
      function moduleTexture(S) {
        const X0 = -LEN / 2;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(LEN * S);
        canvas.height = Math.round(HGT * S);
        const g = canvas.getContext('2d');
        // y del lienzo hacia abajo: se dibuja con la y del módulo (0 abajo, HGT arriba)
        g.setTransform(S, 0, 0, -S, -X0 * S, HGT * S);
        g.fillStyle = '#123a28';
        g.fillRect(X0, 0, LEN, HGT);
        g.strokeStyle = '#1d5a3e';
        g.lineWidth = 0.02;
        // Pistas de la misma longitud: de los contactos a cada chip, con meandros
        for (let k = 0; k < 120; k++) {
          const x = X0 + 0.4 + k * ((LEN - 0.8) / 120);
          if (Math.abs(x - NOTCH.x) < 0.25) continue;
          g.beginPath();
          g.moveTo(x, 0.35);
          g.lineTo(x, 0.7 + (k % 5) * 0.05);
          g.stroke();
        }
        g.strokeStyle = '#c9d1c8';
        g.fillStyle = '#c9d1c8';
        g.lineWidth = 0.015;
        CHIPS_X.forEach(x => g.strokeRect(x - 0.62, 1.35, 1.24, 1.15));
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = (str, x, y, size, weight = 'normal', family = 'monospace') => {
          g.font = `${weight} ${Math.max(6, Math.round(size * S))}px ${family}`;
          g.fillText(str, (x - X0) * S, (HGT - y) * S);
        };
        label('SILICONHUB · DDR5 · 16GB 1Rx8', 3.2, 2.85, 0.13);
        label('PMIC', 0, 2.95, 0.12);
        return canvas;
      }
      const maxAniso = Math.min(Q.anisotropy, renderer.capabilities.getMaxAnisotropy());
      const texture = canvas => {
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        return t;
      };
      try { await document.fonts.ready; } catch (e) { /* sin fuentes: se usan las del sistema */ }
      await yieldToMain();
      const boardMap = texture(boardTexture(Q.texScale * 0.6));
      const moduleMap = texture(moduleTexture(Q.texScale));
      [boardMap, moduleMap].forEach(t => renderer.initTexture(t));
      await yieldToMain();

      // ----- Placa base (decoración) con componentes SMD -----
      const boardShape = roundRect(new THREE.Shape(), -8, -3, 8, 3, 0.2);
      const boardGeo = slab(boardShape, 0.14, 0.01, 8).translate(0, -0.14, 0);
      const bPos = boardGeo.attributes.position, bUv = boardGeo.attributes.uv;
      for (let i = 0; i < bUv.count; i++) bUv.setXY(i, (bPos.getX(i) + 8) / 16, 1 - (bPos.getZ(i) + 3) / 6);
      addStatic(new THREE.Mesh(boardGeo, [mat('board', 0xffffff, 0.8, 0.1, { map: boardMap }), mat('board', 0x2b3528, 0.75, 0.05)]));
      const smd = [];
      for (let tries = 0; tries < 600 && smd.length < 90; tries++) {
        const x = -7.7 + rand() * 15.4, z = -2.7 + rand() * 5.4;
        if (Math.abs(z) < 0.75 || Math.abs(x) > 7.75) continue;
        smd.push([x, 0.022, z, rand() < 0.5 ? Math.PI / 2 : 0]);
      }
      instances(null, box(0.1, 0.045, 0.05), mat('board', 0x8b6b42, 0.45, 0.2), smd);

      // ----- Ranura DIMM: cuerpo, canal, llave y pestillos (que se abren girando hacia fuera) -----
      const slotMat = mat('slot', 0x1b1d21, 0.55, 0.08);
      add('slot', new THREE.Mesh(box(14.2, 0.85, 0.62), slotMat), [0, 0.425, 0]);
      add('slot', new THREE.Mesh(box(13.6, 0.02, 0.16), mat('slot', 0x050505, 0.8, 0)), [0, 0.855, 0]);
      add('slot', new THREE.Mesh(box(0.18, 0.4, 0.16), slotMat), [NOTCH.x, 0.68, 0]);
      const latchMat = mat('slot', 0x2b2f35, 0.45, 0.15);
      const latchL = add('slot', new THREE.Mesh(rbox(0.36, 1.35, 0.7, 0.04), latchMat), [-0.05, 0.62, 0]);
      const latchR = add('slot', new THREE.Mesh(rbox(0.36, 1.35, 0.7, 0.04), latchMat), [0.05, 0.62, 0]);
      layers.latchL.add(latchL);
      layers.latchR.add(latchR);

      await yieldToMain();
      // ----- Módulo: PCB con la muesca, contactos, chips, PMIC, SPD y componentes pequeños -----
      // La placa se dibuja en el plano x-y (y hacia arriba) y se extruye en z; abajo, su muesca
      const pcbShape = new THREE.Shape();
      const x0 = -LEN / 2, x1 = LEN / 2;
      pcbShape.moveTo(x0, 0.18);
      pcbShape.lineTo(x0 + 0.12, 0);
      pcbShape.lineTo(NOTCH.x - NOTCH.w / 2, 0);
      pcbShape.lineTo(NOTCH.x - NOTCH.w / 2, NOTCH.h);
      pcbShape.absarc(NOTCH.x, NOTCH.h, NOTCH.w / 2, Math.PI, 0, true);
      pcbShape.lineTo(NOTCH.x + NOTCH.w / 2, 0);
      pcbShape.lineTo(x1 - 0.12, 0);
      pcbShape.lineTo(x1, 0.18);
      // Las dos entallas de los lados, donde enganchan los pestillos
      pcbShape.lineTo(x1, 0.55);
      pcbShape.lineTo(x1 - 0.14, 0.62);
      pcbShape.lineTo(x1 - 0.14, 0.9);
      pcbShape.lineTo(x1, 0.97);
      pcbShape.lineTo(x1, HGT);
      pcbShape.lineTo(x0, HGT);
      pcbShape.lineTo(x0, 0.97);
      pcbShape.lineTo(x0 + 0.14, 0.9);
      pcbShape.lineTo(x0 + 0.14, 0.62);
      pcbShape.lineTo(x0, 0.55);
      pcbShape.closePath();
      const pcbGeo = new THREE.ExtrudeGeometry(pcbShape, { depth: THK, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -FACE);
      const pPos = pcbGeo.attributes.position, pUv = pcbGeo.attributes.uv;
      for (let i = 0; i < pUv.count; i++) pUv.setXY(i, (pPos.getX(i) - x0) / LEN, pPos.getY(i) / HGT);
      const Y0 = 0.86 - SEAT; // borde de abajo del módulo dentro de la ranura
      add('pcb', new THREE.Mesh(pcbGeo, [mat('pcb', 0xffffff, 0.7, 0.1, { map: moduleMap }), mat('pcb', 0x16402b, 0.7, 0.05)]), [0, Y0, 0]);
      // Marco de la muesca (pieza «notch»): los dos lados y el arco, en las dos caras
      const notchMat = mat('notch', 0x0e2a1e, 0.7, 0.05);
      [FACE + 0.004, -FACE - 0.004].forEach(z => {
        add('notch', new THREE.Mesh(box(0.035, NOTCH.h, 0.008), notchMat), [NOTCH.x - NOTCH.w / 2 - 0.018, Y0 + NOTCH.h / 2, z]);
        add('notch', new THREE.Mesh(box(0.035, NOTCH.h, 0.008), notchMat), [NOTCH.x + NOTCH.w / 2 + 0.018, Y0 + NOTCH.h / 2, z]);
        add('notch', new THREE.Mesh(box(NOTCH.w + 0.07, 0.035, 0.008), notchMat), [NOTCH.x, Y0 + NOTCH.h + NOTCH.w / 2 + 0.018, z]);
      });
      // Contactos: 144 por cara (288 en total), a los dos lados de la muesca
      const pins = [];
      const PITCH = (LEN - 0.5) / 146;
      for (let k = 0; k < 146; k++) {
        const x = x0 + 0.25 + (k + 0.5) * PITCH;
        if (Math.abs(x - NOTCH.x) < NOTCH.w / 2 + PITCH * 0.6) continue;
        pins.push([x, Y0 + 0.17, FACE + 0.003], [x, Y0 + 0.17, -FACE - 0.003]);
      }
      instances('contacts', box(PITCH * 0.62, 0.3, 0.006), mat('contacts', 0xd9ad4f, 0.22, 1), pins.slice(0, 288));
      // Ocho chips DRAM en la cara delantera (16 GB = 8 × 16 Gbit), cuatro a cada lado del PMIC
      instances('chips', rbox(1.1, 1.0, 0.11, 0.015), mat('chips', 0x15161a, 0.4, 0.25), CHIPS_X.map(x => [x, Y0 + 1.92, FACE + 0.055]));
      // PMIC y sus bobinas y condensadores, en el centro y arriba; el SPD, debajo
      add('pmic', new THREE.Mesh(rbox(0.55, 0.5, 0.09, 0.015), mat('pmic', 0x101114, 0.4, 0.3)), [0, Y0 + 2.45, FACE + 0.045]);
      instances('pmic', rbox(0.3, 0.3, 0.1, 0.02), mat('pmic', 0x3a3d44, 0.5, 0.5), [[-0.5, Y0 + 2.45, FACE + 0.05], [0.5, Y0 + 2.45, FACE + 0.05]]);
      add('spd', new THREE.Mesh(rbox(0.32, 0.26, 0.06, 0.01), mat('spd', 0x15161a, 0.45, 0.2)), [0, Y0 + 1.55, FACE + 0.03]);
      const passives = [];
      for (let k = 0; k < 44; k++) {
        const x = x0 + 0.5 + k * ((LEN - 1) / 44);
        if (Math.abs(x - NOTCH.x) < 0.3) continue;
        passives.push([x, Y0 + 0.62, FACE + 0.02]);
      }
      instances(null, box(0.1, 0.05, 0.04), mat('mod', 0x8b6b42, 0.45, 0.2), passives, 'mod');

      await yieldToMain();
      // ----- Disipador (pieza «heatsink», capa que se desvanece): dos chapas y la barra de luz -----
      const alu = mat('heatsink', 0x3a3f46, 0.38, 0.85);
      const aluLight = mat('heatsink', 0x7c838d, 0.32, 0.9);
      [FACE + 0.16, -FACE - 0.16].forEach(z => {
        add('heatsink', new THREE.Mesh(rbox(13.0, 2.6, 0.08, 0.03), alu), [0, Y0 + 1.98, z]);
        add('heatsink', new THREE.Mesh(box(11.8, 0.05, 0.02), aluLight), [0, Y0 + 1.15, z + Math.sign(z) * 0.045]);
      });
      add('heatsink', new THREE.Mesh(rbox(13.0, 0.3, 0.46, 0.06), alu), [0, Y0 + 3.35, 0]);
      add('heatsink', new THREE.Mesh(box(12.4, 0.06, 0.26), accentMat('heatsink')), [0, Y0 + 3.52, 0]);

      return {
        // Capas: el disipador sube y se desvanece; el módulo sale de la ranura (y los pestillos se abren)
        anim: {
          hs: { group: layers.hs, lift: 1.6, fade: true, mats: partMats.heatsink },
          mod: { group: layers.mod, lift: 3.3 },
          latchL: { group: layers.latchL, hinge: 0.45 },
          latchR: { group: layers.latchR, hinge: -0.45 }
        },
        targets: mode => {
          const out = mode === 'ram-out' ? 1 : 0;
          return { hs: mode === 'ram-full' ? 0 : 1, mod: out, latchL: out, latchR: out };
        },
        shown: (id, mode) => id !== 'heatsink' || mode === 'ram-full',
        focusDir: {
          pcb: [0.25, 0.55, 1], chips: [0.2, 0.35, 1], pmic: [0.1, 0.45, 1], spd: [0.1, 0.3, 1], heatsink: [0.3, 0.6, 1],
          notch: [0.1, 0.2, 1], contacts: [0.15, 0.15, 1], slot: [0.35, 0.9, 0.8]
        }
      };
    }

    // ===== Modelo del almacenamiento: un disco duro de 3,5" y un SSD M.2, uno al lado del otro =====
    // El disco duro va a escala (1 unidad = 14 mm: 101,6 × 147 × 26 mm); el SSD M.2 2280 (80 × 22 mm), ampliado
    // (1 unidad = 8 mm), para que se vean sus chips. x a lo ancho y z a lo largo, con los conectores de los
    // dos hacia delante (z positiva).
    async function buildStorage() {
      const HX = -2.5, SX = 4.6;                       // centro del disco duro y del SSD
      const HW = 7.26, HL = 10.5;                      // disco duro: ancho y largo
      const FLOOR = 0.42, RIM = 1.7;                   // fondo y borde de la caja
      const SPIN = { x: 0, z: -1.55, r: 3.39, hub: 0.86 };  // platos (desde el centro de la caja)
      const PIVOT = { x: 2.35, z: 2.45, len: 3.6 };    // eje del brazo
      const PLATTERS = [0.75, 1.05, 1.35];
      const ARMS = [0.6, 0.9, 1.2, 1.5];
      const SW = 2.75, SL = 10, SSD_TOP = 0.5, SSD_THK = 0.1;
      const KEY = { x: 0.77, w: 0.15, h: 0.4 };        // muesca de la llave M

      // ----- Texturas: la cara del SSD y la etiqueta de la tapa -----
      function ssdTexture(S) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(SW * S);
        canvas.height = Math.round(SL * S);
        const g = canvas.getContext('2d');
        g.setTransform(S, 0, 0, S, (SW / 2) * S, (SL / 2) * S);
        g.fillStyle = '#10241d';
        g.fillRect(-SW / 2, -SL / 2, SW, SL);
        g.strokeStyle = '#1c4033';
        g.lineWidth = 0.022;
        // Pistas: de los contactos al controlador, y de este a la memoria
        for (let k = 0; k < 22; k++) {
          const x = -1.1 + k * 0.105;
          if (Math.abs(x - KEY.x) > 0.14) { g.beginPath(); g.moveTo(x, 4.6); g.lineTo(x, 4.2); g.lineTo(x * 0.62, 3.9); g.stroke(); }
          g.beginPath(); g.moveTo(x * 0.7, 2.4); g.lineTo(x * 0.9, 2.05); g.lineTo(x * 0.9, -4.3); g.stroke();
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = '#c9d1c8';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = (str, x, z, size, weight = 'normal', family = 'monospace') => {
          g.font = `${weight} ${Math.max(6, Math.round(size * S))}px ${family}`;
          g.fillText(str, (x + SW / 2) * S, (z + SL / 2) * S);
        };
        label('M.2 2280 · PCIe 4.0 x4', 0, -4.55, 0.16);
        return canvas;
      }
      function labelTexture(S) {
        const W = 5.2, H = 4.4;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(W * S);
        canvas.height = Math.round(H * S);
        const g = canvas.getContext('2d');
        g.fillStyle = '#e9ecee';
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.fillStyle = '#1a2024';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        const label = (str, x, y, size, weight = 'normal', family = 'monospace') => {
          g.font = `${weight} ${Math.max(6, Math.round(size * S))}px ${family}`;
          g.fillText(str, x * S, y * S);
        };
        label('SILICONHUB', 0.35, 0.75, 0.62, 'bold', '"Exo 2", sans-serif');
        label('HDD 3.5" · SATA 6 Gbit/s', 0.35, 1.6, 0.27);
        label('7200 rpm · CMR', 0.35, 2.1, 0.27);
        // Código de barras
        for (let x = 0.35; x < 3.6;) {
          const bar = 0.025 + rand() * 0.06;
          g.fillRect(x * S, 2.9 * S, bar * S, 0.9 * S);
          x += bar + 0.03 + rand() * 0.05;
        }
        return canvas;
      }
      const maxAniso = Math.min(Q.anisotropy, renderer.capabilities.getMaxAnisotropy());
      const texture = canvas => {
        const t = new THREE.CanvasTexture(canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        return t;
      };
      try { await document.fonts.ready; } catch (e) { /* sin fuentes: se usan las del sistema */ }
      await yieldToMain();
      const ssdMap = texture(ssdTexture(Q.texScale * 0.8));
      const labelMap = texture(labelTexture(Q.texScale * 0.8));
      [ssdMap, labelMap].forEach(t => renderer.initTexture(t));
      await yieldToMain();

      // ----- SSD: soporte (decoración), placa con la llave M, contactos y chips -----
      const standMat = mat('stand', 0x1b1f22, 0.6, 0.2);
      addStatic(new THREE.Mesh(slab(roundRect(new THREE.Shape(), -1.8, -5.3, 1.8, 5.3, 0.25), 0.08, 0.02, 6), standMat), [SX, 0.02, 0]);
      addStatic(new THREE.Mesh(cyl(0.26, 0.3, 20), mat('stand', 0x9aa1a8, 0.35, 0.9)), [SX, 0.25, -4.85]);
      addStatic(new THREE.Mesh(box(1.6, 0.3, 0.4), standMat), [SX, 0.25, 3.7]);
      // La placa se dibuja en planta (y de la forma = -z): media luna del tornillo atrás y la muesca delante
      const ssd = new THREE.Shape();
      ssd.moveTo(-SW / 2, SL / 2);
      ssd.lineTo(-0.3, SL / 2);
      ssd.absarc(0, SL / 2, 0.3, Math.PI, Math.PI * 2, false);
      ssd.lineTo(SW / 2, SL / 2);
      ssd.lineTo(SW / 2, -4.55);
      ssd.lineTo(1.24, -4.7);
      ssd.lineTo(1.24, -SL / 2);
      ssd.lineTo(KEY.x + KEY.w / 2, -SL / 2);
      ssd.lineTo(KEY.x + KEY.w / 2, -SL / 2 + KEY.h);
      ssd.absarc(KEY.x, -SL / 2 + KEY.h, KEY.w / 2, 0, Math.PI, false);
      ssd.lineTo(KEY.x - KEY.w / 2, -SL / 2);
      ssd.lineTo(-1.24, -SL / 2);
      ssd.lineTo(-1.24, -4.7);
      ssd.lineTo(-SW / 2, -4.55);
      ssd.closePath();
      const ssdGeo = slab(ssd, SSD_THK, 0, 10);
      const sPos = ssdGeo.attributes.position, sUv = ssdGeo.attributes.uv;
      for (let i = 0; i < sUv.count; i++) sUv.setXY(i, sPos.getX(i) / SW + 0.5, 0.5 - sPos.getZ(i) / SL);
      addStatic(new THREE.Mesh(ssdGeo, [mat('ssdpcb', 0xffffff, 0.65, 0.1, { map: ssdMap }), mat('ssdpcb', 0x16352b, 0.7, 0.05)]), [SX, SSD_TOP - SSD_THK, 0]);
      const gold = mat('m2', 0xd9ad4f, 0.22, 1);
      const pins = [];
      for (let k = 0; k < 37; k++) {
        const x = -1.125 + k * 0.0625;
        if (Math.abs(x - KEY.x) < KEY.w / 2 + 0.05) continue;
        pins.push([SX + x, SSD_TOP + 0.003, 4.8], [SX + x, SSD_TOP - SSD_THK - 0.003, 4.8]);
      }
      instances('m2', box(0.042, 0.008, 0.36), gold, pins);
      // Marco de la muesca, para que se vea cuál es la llave
      [-1, 1].forEach(s => add('m2', new THREE.Mesh(box(0.03, 0.012, KEY.h), gold), [SX + KEY.x + s * (KEY.w / 2 + 0.02), SSD_TOP + 0.004, SL / 2 - KEY.h / 2]));
      // Controlador (con su tapa metálica), DRAM y dos chips de memoria NAND
      add('ctrl', new THREE.Mesh(rbox(1.75, 0.1, 1.75, 0.02), mat('ctrl', 0x14171a, 0.5, 0.2)), [SX, SSD_TOP + 0.05, 3.05]);
      add('ctrl', new THREE.Mesh(rbox(1.35, 0.06, 1.35, 0.02), mat('ctrl', 0xb9c1c7, 0.28, 0.95)), [SX, SSD_TOP + 0.13, 3.05]);
      add('dram', new THREE.Mesh(rbox(1.25, 0.12, 1.1, 0.02), mat('dram', 0x17191d, 0.4, 0.25)), [SX, SSD_TOP + 0.06, 1.35]);
      instances('nand', rbox(1.8, 0.14, 2.15, 0.02), mat('nand', 0x101216, 0.38, 0.3), [[SX, SSD_TOP + 0.07, -0.75], [SX, SSD_TOP + 0.07, -3.2]]);
      const ssdSmd = [];
      [4.15, 2.02, 0.55, -1.98, -4.35].forEach(z => { for (let k = -5; k <= 5; k++) ssdSmd.push([SX + k * 0.22, SSD_TOP + 0.03, z, k & 1 ? 0 : Math.PI / 2]); });
      instances(null, box(0.1, 0.06, 0.06), mat('ssdpcb', 0x8b6b42, 0.45, 0.2), ssdSmd);
      // Disipador con aletas y una línea de acento (se desvanece al abrir)
      const finMat = mat('heatsink', 0x3a3f46, 0.38, 0.85);
      add('heatsink', new THREE.Mesh(rbox(2.7, 0.16, 8.9, 0.04), finMat), [SX, SSD_TOP + 0.28, -0.35]);
      instances('heatsink', box(0.09, 0.3, 8.7), finMat, [-1.2, -0.96, -0.72, -0.48, 0.48, 0.72, 0.96, 1.2].map(x => [SX + x, SSD_TOP + 0.5, -0.35]));
      add('heatsink', new THREE.Mesh(box(0.14, 0.03, 8.4), accentMat('heatsink')), [SX, SSD_TOP + 0.375, -0.35]);

      await yieldToMain();
      // ----- Disco duro: placa con la electrónica y el conector SATA, debajo de la caja -----
      add('board', new THREE.Mesh(slab(roundRect(new THREE.Shape(), -3.1, -5.1, 3.1, 1.8, 0.2), 0.08, 0, 6), mat('board', 0x0f4030, 0.65, 0.1)), [HX, 0.08, 0]);
      const boardChip = mat('board', 0x15171b, 0.4, 0.25);
      [[-1.2, 0.6, 1.25, 1.25], [0.9, 0.2, 0.85, 1.2], [1.9, 2.6, 0.95, 0.95]].forEach(([x, z, w0, d0]) => add('board', new THREE.Mesh(rbox(w0, 0.1, d0, 0.015), boardChip), [HX + x, 0.21, z]));
      const boardSmd = [];
      for (let k = 0; k < 60; k++) {
        const x = -2.8 + rand() * 5.6, z = -1.5 + rand() * 5.4;
        boardSmd.push([HX + x, 0.185, z, rand() < 0.5 ? Math.PI / 2 : 0]);
      }
      instances('board', box(0.12, 0.05, 0.06), mat('board', 0x8b6b42, 0.45, 0.2), boardSmd);
      // Conector SATA: datos (7 contactos) y alimentación (15)
      const plug = mat('board', 0x0c0d0f, 0.55, 0.1);
      const plugPins = [];
      [[-0.9, 1.05, 7], [0.75, 2.0, 15]].forEach(([x, w0, n]) => {
        add('board', new THREE.Mesh(box(w0 + 0.22, 0.2, 0.75), plug), [HX + x, 0.26, 5.0]);
        add('board', new THREE.Mesh(box(w0, 0.06, 0.4), plug), [HX + x, 0.26, 5.5]);
        for (let k = 0; k < n; k++) plugPins.push([HX + x - w0 / 2 + (k + 0.5) * (w0 / n), 0.295, 5.48]);
      });
      instances('board', box(0.06, 0.01, 0.34), mat('board', 0xd9ad4f, 0.22, 1), plugPins);

      // Caja (decoración): fondo y paredes, con el hueco de los platos y el del brazo
      const bodyMat = [mat('body', 0x6a7178, 0.42, 0.85), mat('body', 0x596067, 0.45, 0.85)];
      const outer = () => roundRect(new THREE.Shape(), -HW / 2, -HL / 2, HW / 2, HL / 2, 0.28);
      addStatic(new THREE.Mesh(slab(outer(), 0.13, 0, 8), [mat('body', 0x2c3137, 0.55, 0.7), bodyMat[1]]), [HX, FLOOR, 0], 'body');
      const walls = outer();
      const cavity = new THREE.Path();
      const R0 = SPIN.r + 0.09, CY = -SPIN.z; // centro del hueco en la forma (y = -z)
      const right = 3.3, left = -1.6, back = -4.45;
      const a0 = -Math.asin(Math.sqrt(R0 * R0 - right * right) / R0);
      const a1 = Math.PI + Math.acos(-left / R0);
      cavity.moveTo(right, CY + R0 * Math.sin(a0));
      cavity.absarc(0, CY, R0, a0, a1, false);
      cavity.lineTo(left, back + 0.4);
      cavity.quadraticCurveTo(left, back, left + 0.4, back);
      cavity.lineTo(right - 0.4, back);
      cavity.quadraticCurveTo(right, back, right, back + 0.4);
      cavity.closePath();
      walls.holes.push(cavity);
      addStatic(new THREE.Mesh(slab(walls, RIM - FLOOR - 0.13, 0, 40), bodyMat), [HX, FLOOR + 0.13, 0], 'body');
      // Motor: buje, su tapa y los tornillos que sujetan los platos (giran con ellos)
      const hubMat = mat('motor', 0xb3bac0, 0.3, 0.95);
      add('motor', new THREE.Mesh(cyl(SPIN.hub, 1.0, 40), hubMat), [HX + SPIN.x, 1.0, SPIN.z]);
      add('motor', new THREE.Mesh(cyl(SPIN.hub * 0.92, 0.05, 40), mat('motor', 0x8d959c, 0.35, 0.95)), [HX + SPIN.x, 1.525, SPIN.z]);
      const screws = instances('motor', cyl(0.09, 0.05, 12), mat('motor', 0x3a3f46, 0.4, 0.9), [0, 1, 2, 3, 4, 5].map(k => [0.52 * Math.cos((k * Math.PI) / 3), 0, 0.52 * Math.sin((k * Math.PI) / 3)]));
      screws.position.set(HX + SPIN.x, 1.565, SPIN.z);

      await yieldToMain();
      // ----- Platos: anillos de metal pulido alrededor del buje -----
      const ring = new THREE.Shape();
      circle(0, 0, SPIN.r, ring);
      ring.holes.push(circle(0, 0, SPIN.hub + 0.02));
      const platterGeo = slab(ring, 0.06, 0, 64);
      const platterMat = mat('platter', 0xa4acb3, 0.16, 1);
      PLATTERS.forEach(y => add('platter', new THREE.Mesh(platterGeo, platterMat), [HX + SPIN.x, y - 0.03, SPIN.z]));

      // ----- Brazo: cuatro láminas con los cabezales en la punta, la bobina y los imanes del actuador -----
      const swing = new THREE.Group();
      swing.position.set(HX + PIVOT.x, 0, PIVOT.z);
      layers.arm.add(swing);
      const armShape = new THREE.Shape();
      armShape.moveTo(-0.07, PIVOT.len);
      armShape.lineTo(0.07, PIVOT.len);
      armShape.lineTo(0.42, 0.1);
      armShape.lineTo(0.42, -0.3);
      armShape.lineTo(-0.42, -0.3);
      armShape.lineTo(-0.42, 0.1);
      armShape.closePath();
      const armMat = mat('arm', 0xc3c9ce, 0.32, 0.9);
      const toSwing = mesh => { swing.add(mesh); return mesh; };
      toSwing(instances('arm', slab(armShape, 0.06, 0, 4), armMat, ARMS.map(y => [0, y - 0.03, 0])));
      toSwing(add('arm', new THREE.Mesh(cyl(0.42, 1.06, 28), mat('arm', 0x8d959c, 0.35, 0.9)), [0, 1.05, 0]));
      const coilShape = roundRect(new THREE.Shape(), -0.6, -1.65, 0.6, -0.35, 0.18);
      coilShape.holes.push(roundRect(new THREE.Path(), -0.3, -1.35, 0.3, -0.65, 0.1));
      toSwing(add('arm', new THREE.Mesh(slab(coilShape, 0.14, 0, 6), mat('arm', 0xb06a3a, 0.4, 0.85)), [0, 0.98, 0]));
      // Cabezales: uno por cara (las caras de los platos están entre las láminas)
      const HEADS = [[0.6, 1], [0.9, -1], [0.9, 1], [1.2, -1], [1.2, 1], [1.5, -1]];
      toSwing(instances('head', box(0.22, 0.07, 0.3), mat('head', 0x23272c, 0.45, 0.4), HEADS.map(([y, s]) => [0, y + s * 0.065, -PIVOT.len + 0.08])));
      // Imanes del actuador: dos chapas fijas, por encima y por debajo de la bobina
      const magnetMat = mat('arm', 0x4a5158, 0.35, 0.9);
      [0.72, 1.36].forEach(y => add('arm', new THREE.Mesh(rbox(2.1, 0.14, 1.35, 0.06), magnetMat), [HX + PIVOT.x - 0.15, y, PIVOT.z + 1.18]));

      // ----- Tapa con tornillos y etiqueta (se desvanece al abrir) -----
      add('cover', new THREE.Mesh(slab(roundRect(new THREE.Shape(), -HW / 2 + 0.06, -HL / 2 + 0.06, HW / 2 - 0.06, HL / 2 - 0.06, 0.26), 0.1, 0.02, 8), mat('cover', 0x9aa1a8, 0.34, 0.9)), [HX, RIM + 0.02, 0]);
      instances('cover', cyl(0.14, 0.05, 16), mat('cover', 0x3a3f46, 0.4, 0.9), [[-3.2, -4.85], [3.2, -4.85], [-3.2, 4.85], [3.2, 4.85], [-3.3, 0.6], [3.3, 0.6]].map(([x, z]) => [HX + x, RIM + 0.16, z]));
      const label = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.4).rotateX(-Math.PI / 2), mat('cover', 0xffffff, 0.75, 0, { map: labelMap }));
      add('cover', label, [HX, RIM + 0.146, 1.6]);
      label.castShadow = false;
      add('cover', new THREE.Mesh(box(5.2, 0.012, 0.1), accentMat('cover')), [HX, RIM + 0.146, -0.72]);

      // Los cabezales se mueven de una pista a otra y el buje gira
      const REST = 0.05;
      swing.rotation.y = REST;
      let time = 0;
      return {
        // Capas: el disipador y la tapa suben y se desvanecen; al desmontar, los chips se separan de la placa
        // y la caja, el brazo y los platos suben por encima de la electrónica
        anim: {
          hs: { group: layers.hs, lift: 1.6, fade: true, mats: partMats.heatsink },
          cover: { group: layers.cover, lift: 2.2, fade: true, mats: partMats.cover },
          chips: { group: layers.chips, lift: 1.2 },
          body: { group: layers.body, lift: 1.4 },
          arm: { group: layers.arm, lift: 2.9 },
          disk: { group: layers.disk, lift: 4.3 }
        },
        targets: mode => {
          const open = mode === 'st-full' ? 0 : 1;
          const out = mode === 'st-exploded' ? 1 : 0;
          return { hs: open, cover: open, chips: out, body: out, arm: out, disk: out };
        },
        shown: (id, mode) => (mode === 'st-full' ? !['ctrl', 'nand', 'dram', 'platter', 'head', 'arm', 'motor'].includes(id) : id !== 'heatsink' && id !== 'cover'),
        focusDir: {
          heatsink: [0.5, 0.9, 0.7], ctrl: [0.35, 1, 0.6], nand: [0.35, 1, 0.5], dram: [0.35, 1, 0.6], m2: [0.25, 0.8, 1],
          cover: [0.2, 1, 0.7], platter: [-0.2, 0.9, 0.8], head: [-0.4, 0.75, 0.8], arm: [-0.3, 0.9, 0.9], motor: [0.1, 1, 0.8], board: [0.2, 0.9, 0.9]
        },
        animate: delta => {
          time += delta;
          swing.rotation.y = REST + 0.18 * Math.sin(time * 0.9);
          screws.rotation.y -= delta * 4;
        }
      };
    }

    // ----- Modelos externos -----
    // Reciben las mismas herramientas que los modelos de aquí (materiales, capas, geometrías, InstancedMesh)
    // y devuelven lo mismo: { anim, targets, shown, focusDir, animate }. Sus capas pueden traer apply(e, ease)
    // (mueven y desvanecen ellas mismas su grupo, con e fuera de 0…1 si lo necesitan) y ms (duración).
    const ctx = {
      THREE, mat, accentMat, add, addStatic, instances, box, rbox, cyl, roundRect, circle, slab, rand, layers, setOpacity, fadeShader,
      partMats, meshesByPart, Q, lowPower, reduceMotion, yieldToMain, renderer, requestRender: () => requestRender(),
      look: () => look, accent, isLight
    };
    const model = EXT ? await EXT.build(ctx) : MODEL === 'cpu' ? await buildCpu() : MODEL === 'mb' ? await buildMb() : MODEL === 'ram' ? await buildRam() : MODEL === 'storage' ? await buildStorage() : await buildGpu();

    // Caja de cada pieza en reposo y en coordenadas del modelo: con ella se encuadra la cámara
    modelGroup.updateMatrixWorld(true);
    const toModel = modelGroup.matrixWorld.clone().invert();
    const partBox = {};
    Object.keys(meshesByPart).forEach(id => {
      const b = new THREE.Box3();
      meshesByPart[id].forEach(m => b.expandByObject(m));
      partBox[id] = b.applyMatrix4(toModel);
    });

    // ----- Capas: vista explosionada -----
    // Cada capa del modelo va de e = 0 (en su sitio) a e = 1: sube `lift`, se inclina `tilt` (giro en
    // x), se abre `hinge` (giro en z sobre su bisagra) y, si `fade`, se vuelve transparente y se oculta
    const layerAnim = model.anim;
    Object.values(layerAnim).forEach(s => Object.assign(s, { e: 0, to: 0, solid: true }));
    let layerMode = UI.firstLayer;
    const LAYER_MS = 700;
    const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    function applyLayer(s) {
      if (s.apply) return s.apply(s.e, easeInOut);
      const k = easeInOut(s.e);
      if (s.lift) s.group.position.y = k * s.lift;
      if (s.tilt) s.group.rotation.x = -k * s.tilt;
      if (s.hinge) s.group.rotation.z = k * s.hinge;
      if (!s.fade) return;
      s.mats.forEach(m => setOpacity(m, 1 - k));
      s.group.visible = s.e < 1;
      // Lo que se está yendo deja de dar y recibir sombra (con VSM también se dibuja en la sombra lo que la recibe)
      const solid = s.e < 0.3;
      if (solid !== s.solid) {
        s.solid = solid;
        s.group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = solid; });
      }
    }
    function stepLayers(delta) {
      let moving = false;
      Object.values(layerAnim).forEach(s => {
        if (s.e === s.to) return;
        const step = (delta * 1000) / (s.ms || LAYER_MS);
        s.e = s.to > s.e ? Math.min(s.to, s.e + step) : Math.max(s.to, s.e - step);
        applyLayer(s);
        moving = true;
      });
      return moving;
    }
    // Visible según la capa elegida (no a mitad de la animación): lo que se va ya no se puede tocar
    const isVisible = id => !!meshesByPart[id] && model.shown(id, layerMode);

    // Las piezas que se mueven sin ocultarse (la CPU fuera del zócalo) se encuadran donde acaban:
    // su caja con la capa en e = 1
    const movedBox = {};
    const movedBy = {};
    const inside = (obj, group) => { for (let o = obj; o; o = o.parent) if (o === group) return true; return false; };
    Object.values(layerAnim).filter(s => !s.fade && !s.apply).forEach(s => {
      s.e = 1;
      applyLayer(s);
      modelGroup.updateMatrixWorld(true);
      Object.keys(meshesByPart).forEach(id => {
        if (!meshesByPart[id].every(m => inside(m, s.group))) return;
        const b = new THREE.Box3();
        meshesByPart[id].forEach(m => b.expandByObject(m));
        movedBox[id] = b.applyMatrix4(toModel);
        movedBy[id] = s;
      });
      s.e = 0;
      applyLayer(s);
    });
    modelGroup.updateMatrixWorld(true);

    function setLayer(mode, instant) {
      layerMode = mode;
      const to = model.targets(mode);
      Object.keys(layerAnim).forEach(key => { layerAnim[key].to = to[key] || 0; });
      if (instant || reduceMotion.matches) {
        Object.values(layerAnim).forEach(s => { s.e = s.to; applyLayer(s); });
      }
      if (highlighted && !isVisible(highlighted)) highlight(null);
      requestRender();
    }

    // ----- Encuadre: la cámara va a la pieza elegida y vuelve a CAMERA_HOME al deseleccionar -----
    // El modelo se centra en el hueco que dejan la barra y los paneles (sin contar sus transformaciones
    // de entrada y salida), desplazando la proyección con setViewOffset.
    const overlays = ((EXT && EXT.overlays) || ['navbar', 'controls-panel', 'part-info-panel']).map(id => document.getElementById(id)).filter(Boolean);
    function freeArea() {
      const area = container.getBoundingClientRect();
      let left = 0, right = area.width, top = 0, bottom = area.height;
      overlays.forEach(el => {
        if (el === els.panel && !el.classList.contains('visible')) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const t = getComputedStyle(el).transform;
        const m = t && t !== 'none' ? new DOMMatrixReadOnly(t) : null;
        const x0 = r.left - area.left - (m ? m.m41 : 0), y0 = r.top - area.top - (m ? m.m42 : 0);
        const x1 = x0 + r.width, y1 = y0 + r.height;
        if (x1 <= 0 || y1 <= 0 || x0 >= area.width || y0 >= area.height) return;
        if (r.width > area.width * 0.6) { // barra arriba o abajo (móvil y barra de navegación)
          if (y0 + y1 < area.height) top = Math.max(top, y1);
          else bottom = Math.min(bottom, y0);
        } else if (x0 + x1 < area.width) left = Math.max(left, x1); // columna a la izquierda o a la derecha
        else right = Math.min(right, x0);
      });
      if (right - left < area.width * 0.3) { left = 0; right = area.width; }
      if (bottom - top < area.height * 0.12) { top = 0; bottom = area.height; }
      return { offset: [w / 2 - (left + right) / 2, h / 2 - (top + bottom) / 2], w: right - left, h: bottom - top };
    }
    // En pantallas verticales el modelo no cabe a la distancia de escritorio: se aleja la cámara
    const homeScale = () => clamp(SCENE.portrait / (w / h), 1, SCENE.portraitMax);
    const fitLimits = () => { controls.maxDistance = Math.max(40, Math.hypot(...CAMERA_HOME) * homeScale() * 1.3); };
    function homeView() {
      const pos = new THREE.Vector3(...CAMERA_HOME).multiplyScalar(homeScale());
      return { pos, target: new THREE.Vector3(), offset: freeArea().offset };
    }
    // Desde dónde se mira cada pieza (model.focusDir, en coordenadas del modelo); las demás, desde CAMERA_HOME
    const FOCUS_DIR = model.focusDir;
    // Caja de una pieza donde acaba la animación en curso (modelos externos: cualquier capa puede moverla)
    function targetBox(id) {
      const all = Object.values(layerAnim);
      const saved = all.map(s => s.e);
      all.forEach(s => { s.e = s.to; applyLayer(s); });
      modelGroup.updateMatrixWorld(true);
      const b = new THREE.Box3();
      meshesByPart[id].forEach(m => b.expandByObject(m));
      b.applyMatrix4(modelGroup.matrixWorld.clone().invert());
      all.forEach((s, i) => { s.e = saved[i]; applyLayer(s); });
      modelGroup.updateMatrixWorld(true);
      return b;
    }
    function focusView(id) {
      const b = EXT ? targetBox(id) : movedBy[id] && movedBy[id].to === 1 ? movedBox[id] : partBox[id];
      const radius = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 1.5);
      modelGroup.updateMatrixWorld();
      const target = modelGroup.localToWorld(b.getCenter(new THREE.Vector3()));
      const dir = new THREE.Vector3(...(FOCUS_DIR[id] || CAMERA_HOME)).normalize().applyQuaternion(modelGroup.quaternion);
      const area = freeArea();
      // Distancia para que la pieza ocupe algo más de la mitad del hueco libre (se ve lo que la rodea)
      const dist = clamp(radius * h / (0.55 * Math.tan(degToRad(camera.fov / 2)) * Math.min(area.w, area.h)), controls.minDistance, controls.maxDistance);
      return { pos: target.clone().addScaledVector(dir, dist), target, offset: area.offset };
    }
    // Vista fija elegida por la página (modelos externos): { dir, target, radius } en coordenadas del modelo
    let preset = null;
    function presetView(v) {
      modelGroup.updateMatrixWorld();
      const target = modelGroup.localToWorld(new THREE.Vector3(...v.target));
      const dir = new THREE.Vector3(...v.dir).normalize().applyQuaternion(modelGroup.quaternion);
      const area = freeArea();
      const dist = v.dist || clamp(v.radius * h / (0.55 * Math.tan(degToRad(camera.fov / 2)) * Math.min(area.w, area.h)), controls.minDistance, controls.maxDistance);
      return { pos: target.clone().addScaledVector(dir, dist), target, offset: area.offset };
    }
    const currentView = () => (highlighted ? focusView(highlighted) : preset ? presetView(preset) : homeView());

    let offset = [0, 0];
    function setOffset([x, y]) {
      offset = [x, y];
      camera.setViewOffset(w, h, x, y, w, h);
    }
    let tween = null;
    const TWEEN_MS = 900;
    function goTo(view, instant) {
      if (instant || reduceMotion.matches) {
        tween = null;
        controls.target.copy(view.target);
        camera.position.copy(view.pos);
        setOffset(view.offset);
      } else {
        tween = { from: { pos: camera.position.clone(), target: controls.target.clone(), offset }, to: view, t0: performance.now() };
      }
      requestRender();
    }
    const dirA = new THREE.Vector3(), dirB = new THREE.Vector3();
    function stepTween(now) {
      const { from, to, t0 } = tween;
      const k = clamp((now - t0) / TWEEN_MS, 0, 1), e = easeInOut(k);
      // El objetivo se desplaza en línea recta y la cámara gira a su alrededor (dirección y distancia aparte)
      controls.target.lerpVectors(from.target, to.target, e);
      dirA.subVectors(from.pos, from.target);
      dirB.subVectors(to.pos, to.target);
      const dist = lerp(dirA.length(), dirB.length(), e);
      dirA.normalize().lerp(dirB.normalize(), e);
      if (dirA.lengthSq() < 1e-6) dirA.set(0, 1, 0);
      camera.position.copy(controls.target).addScaledVector(dirA.normalize(), dist);
      setOffset([lerp(from.offset[0], to.offset[0], e), lerp(from.offset[1], to.offset[1], e)]);
      if (k === 1) tween = null;
    }

    // ----- Resaltado: pulso suave del emissive con el color de acento -----
    let highlighted = null;
    function restoreGlow(id) {
      partMats[id].forEach(m => { m.emissive.copy(m.userData.emissive); m.emissiveIntensity = m.userData.glow; });
    }
    function glow(now) {
      // Sin animaciones, brillo fijo
      const k = reduceMotion.matches ? 0.4 : 0.2 + 0.4 * (0.5 - 0.5 * Math.cos((now / 1600) * Math.PI * 2));
      partMats[highlighted].forEach(m => { m.emissiveIntensity = k * look.highlight; });
    }
    function highlight(id) {
      if (highlighted) restoreGlow(highlighted);
      highlighted = id && meshesByPart[id] && isVisible(id) ? id : null;
      if (highlighted) {
        partMats[highlighted].forEach(m => m.emissive.copy(accent));
        glow(performance.now());
      }
      if (model.onSelect) model.onSelect(highlighted);
      goTo(currentView());
    }

    function updateLighting() {
      look = isLight() ? LOOK.light : LOOK.dark;
      accent.set(getComputedStyle(root).getPropertyValue('--accent').trim() || '#19e6b4');
      renderer.toneMappingExposure = look.exposure;
      scene.environmentIntensity = look.env;
      keyLight.intensity = look.key;
      rimLight.intensity = look.rim;
      rimLight.color.set(0xffffff);
      if (!isLight()) rimLight.color.lerp(accent, 0.45);
      floorMat.opacity = look.shadow;
      accentMats.forEach(m => { m.userData.emissive.copy(accent); m.userData.glow = look.glow; });
      // Un modelo externo puede ajustar sus brillos propios (p. ej. el RGB de «Mi PC») antes de restaurarlos
      if (model.onLighting) model.onLighting(accent, look);
      Object.keys(partMats).forEach(id => { if (id !== highlighted) restoreGlow(id); });
      if (highlighted) {
        partMats[highlighted].forEach(m => m.emissive.copy(accent));
        glow(performance.now());
      }
      requestRender();
    }
    new MutationObserver(updateLighting).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });

    // ----- Bucle de render: solo cuando hace falta -----
    // Se anima (giro suave, ventiladores y pulso del resaltado) mientras el visor está en pantalla, la
    // pestaña visible y sin "reducir movimiento"; las transiciones de cámara y de capas también piden
    // fotogramas hasta terminar. Si no, se dibuja un único fotograma cuando algo cambia.
    let onScreen = true;
    let dragging = false;
    let frame = 0;
    let last = 0;
    const animating = () => onScreen && !document.hidden && !reduceMotion.matches;

    // Si el equipo no llega a 40 fotogramas por segundo con la animación, se baja la calidad sin quitar nada
    // de la escena: primero la densidad de píxeles, después la resolución de la sombra y, si aún hace falta, más
    // densidad de píxeles. No se mide mientras se arrastra, mientras la cámara sigue por inercia (damping) ni
    // en las transiciones de cámara.
    const perf = { frames: 0, time: 0, done: false, shadow: false };
    let coasting = false;
    function measure(delta) {
      if (perf.done || !delta || dragging || coasting || tween) return;
      perf.frames++;
      perf.time += delta;
      if (perf.frames < 90) return;
      const fps = perf.frames / perf.time;
      perf.frames = perf.time = 0;
      if (fps >= 40) perf.done = true;
      else if (pixelRatio > 1) renderer.setPixelRatio(pixelRatio = 1);
      else if (!perf.shadow) {
        perf.shadow = true;
        setShadowQuality(512, 3, 6);
      } else {
        renderer.setPixelRatio(pixelRatio = 0.75);
        perf.done = true;
      }
    }

    function draw(now) {
      frame = 0;
      const delta = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const anim = animating();
      if (anim) {
        if (model.animate) model.animate(delta);
        // Con una pieza elegida el modelo se queda quieto, para que no se salga del encuadre
        if (!dragging && !highlighted && !tween && SCENE.spin !== false) modelGroup.rotation.y += delta * 0.1;
        measure(delta);
      }
      const layersMoving = stepLayers(delta);
      if (tween) stepTween(now);
      if (highlighted && anim) glow(now);
      const moving = controls.update();
      coasting = moving && !dragging;
      fitNear();
      renderer.render(scene, camera);
      if (anim || moving || dragging || layersMoving || tween) requestRender();
      else last = 0;
    }
    function requestRender() {
      if (ready && !frame) frame = requestAnimationFrame(draw);
    }

    controls.addEventListener('start', () => { dragging = true; tween = null; preset = null; requestRender(); });
    controls.addEventListener('end', () => { dragging = false; });
    controls.addEventListener('change', requestRender);
    document.addEventListener('visibilitychange', () => { last = 0; requestRender(); });
    reduceMotion.addEventListener('change', () => { controls.enableDamping = !reduceMotion.matches; requestRender(); });
    new IntersectionObserver(entries => {
      onScreen = entries.some(e => e.isIntersecting);
      last = 0;
      if (onScreen) requestRender();
    }).observe(container);

    // ----- Selección con el puntero -----
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const canvas = renderer.domElement;
    function pick(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactable.filter(m => isVisible(m.userData.part)), false);
      // Un modelo externo puede dejar pasar el clic por algunas piezas (p. ej. el cristal de la caja)
      const through = model.pickThrough ? model.pickThrough() : [];
      const hit = hits.find(x => !through.includes(x.object.userData.part)) || hits[0];
      return hit ? hit.object.userData.part : null;
    }
    let downAt = null;
    canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerup', e => {
      // Si el puntero se ha movido más de 5 px es un arrastre, no un clic
      if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
      const id = pick(e);
      // Primero el panel: el encuadre tiene en cuenta el hueco que deja
      selectPart(id, true);
      highlight(id);
    });
    // El cursor de "mano" se calcula como mucho una vez por fotograma
    let hover = null;
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || dragging) return;
      if (!hover) requestAnimationFrame(() => { canvas.style.cursor = pick(hover) ? 'pointer' : ''; hover = null; });
      hover = e;
    });

    window.addEventListener('resize', () => {
      const prev = w / h;
      ({ w, h } = size());
      renderer.setSize(w, h);
      fitLimits();
      // Al girar la pantalla se recoloca la cámara; si no (p. ej. al mostrar u ocultar la barra del
      // móvil), solo se vuelve a centrar en el hueco libre
      if ((prev < 1) !== (w / h < 1)) goTo(currentView(), true);
      else setOffset(freeArea().offset);
      requestRender();
    });
    // Con otro idioma cambian los paneles y su hueco
    window.addEventListener('i18n:change', () => { if (!tween) setOffset(freeArea().offset); requestRender(); });

    fitLimits();
    goTo(homeView(), true);
    await yieldToMain();
    await createEnvironment();
    // Los shaders se compilan antes del primer dibujo. Con KHR_parallel_shader_compile, en paralelo y
    // sin bloquear. Sin ella (Firefox), cada programa se enlaza la primera vez que se usa y todos caerían
    // en el primer fotograma (~0,5 s seguidos): se usan de uno en uno, dibujando cada malla sola en un
    // píxel (que no llega a verse), y se cede el hilo cada vez que aparece un programa nuevo.
    await yieldToMain();
    // Las capas y piezas ocultas también se compilan, para que no se atasque el fotograma en que aparecen
    const hidden = [];
    modelGroup.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    if (parallel) await renderer.compileAsync(scene, camera);
    else {
      // Una malla por cada material y tipo de malla: las demás usan el mismo programa
      const meshes = [], seen = new Set();
      modelGroup.traverse(o => { if (o.isMesh) meshes.push(o); });
      meshes.forEach(m => { m.visible = false; });
      const firsts = meshes.filter(m => {
        const key = [].concat(m.material).map(x => x.uuid).join() + (m.isInstancedMesh ? (m.instanceColor ? 'ic' : 'i') : '') + (m.castShadow ? 's' : '');
        return !seen.has(key) && seen.add(key);
      });
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      for (const m of firsts) {
        const programs = renderer.info.programs.length;
        // Se dibuja aunque quede fuera del encuadre
        const culled = m.frustumCulled;
        m.frustumCulled = false;
        m.visible = true;
        renderer.render(scene, camera);
        m.visible = false;
        m.frustumCulled = culled;
        if (renderer.info.programs.length > programs) await yieldToMain();
      }
      meshes.forEach(m => { m.visible = true; });
      renderer.setScissorTest(false);
      renderer.clear();
    }
    hidden.forEach(o => { o.visible = false; });
    await yieldToMain();
    ready = true;
    section.classList.add('has-webgl');
    updateLighting();
    requestRender();
    // Para modelos externos: fijar a la vez el destino de varias capas (key → e) y elegir una vista fija
    function setTargets(to, instant) {
      Object.keys(to).forEach(key => { if (layerAnim[key]) layerAnim[key].to = to[key]; });
      if (instant || reduceMotion.matches) Object.values(layerAnim).forEach(s => { if (s.e !== s.to) { s.e = s.to; applyLayer(s); } });
      // Primero el panel: el encuadre tiene en cuenta el hueco que deja
      if (highlighted && !isVisible(highlighted)) { selectPart(null, true); highlight(null); }
      requestRender();
    }
    function view(v, instant) {
      preset = v || null;
      if (highlighted) {
        restoreGlow(highlighted);
        highlighted = null;
        selectPart(null, true);
        if (model.onSelect) model.onSelect(null);
      }
      goTo(currentView(), instant);
    }
    const moving = () => Object.values(layerAnim).some(s => s.e !== s.to);
    if (model.connect) model.connect({ setTargets, view, requestRender, moving, relight: updateLighting });
    return { highlight, setLayer, isVisible, setTargets, view, moving, requestRender, model };
  }
})();
