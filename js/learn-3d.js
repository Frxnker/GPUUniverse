// ===== VISOR 3D DE UNA GPU (pages/learn.html) =====
// Script clásico: prepara los textos y la lista de piezas, comprueba WebGL y solo entonces carga
// Three.js (módulo ES local en vendor/three). Sin WebGL, las piezas se pueden leer igualmente.
(function () {
  const section = document.getElementById('learn-section');
  const container = document.getElementById('canvas-container');
  if (!section || !container) return;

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
    els.title.textContent = T(`learn.parts.${selectedId}.title`);
    els.desc.textContent = T(`learn.parts.${selectedId}.desc`);
    const rows = PARTS[selectedId].map(([label, value]) => `
      <div class="part-stat">
        <span class="part-stat-label">${esc(T(`learn.stat.${label}`))}</span>
        <span class="part-stat-value">${esc(typeof value === 'object' ? T(`learn.val.${value.v}`) : value)}</span>
      </div>`).join('');
    const note = RTX_5090_EXAMPLES.includes(selectedId) ? `<p class="part-note">${esc(T('learn.example_note'))}</p>` : '';
    els.stats.innerHTML = rows + note;
  }

  function renderList() {
    if (!els.list) return;
    els.list.innerHTML = Object.keys(PARTS).map(id => `
      <li><button type="button" class="part-chip${id === selectedId ? ' active' : ''}" data-part="${id}" aria-pressed="${id === selectedId}">${esc(T(`learn.parts.${id}.title`))}</button></li>`).join('');
  }

  function selectPart(id, fromModel) {
    selectedId = id;
    renderPart();
    renderList();
    els.panel.classList.toggle('visible', !!id);
    if (viewer && !fromModel) viewer.highlight(id);
  }

  let currentLayer = 'full';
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
      // Muestra la capa en la que se ve la pieza: las de la placa quedan tapadas por el disipador
      // y la carcasa, y el disipador por la carcasa
      setLayer(PART_LAYER[id] || 'pcb-only');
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
  setLayer('full');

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

    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
    const CAMERA_HOME = [15, 12, 18];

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
    // La cámara de la sombra abarca solo la tarjeta: una esfera de radio 9,6 la contiene en cualquier giro
    const R = 9.6;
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

    // Suelo invisible que solo recibe la sombra, para que la tarjeta no "flote"
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.5 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.22;
    floor.receiveShadow = true;
    scene.add(floor);

    await yieldToMain();
    // ----- Materiales -----
    // Cada pieza tiene los suyos (compartidos entre sus mallas) para poder resaltarla sola. Los de la
    // carcasa, los ventiladores y el disipador son transparentes desde el principio (con opacidad 1):
    // así se desvanecen en la vista explosionada sin tener que recompilar shaders.
    const LAYER_OF = { heatsink: 'heatsink', shroud: 'shroud', fan: 'shroud' };
    const partMats = {};
    const accentMats = [];
    const accent = new THREE.Color();
    function mat(part, color, roughness, metalness, extra = {}) {
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, transparent: !!LAYER_OF[part], ...extra });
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

    const gpuGroup = new THREE.Group();
    const layers = { pcb: new THREE.Group(), heatsink: new THREE.Group(), shroud: new THREE.Group() };
    gpuGroup.add(layers.pcb, layers.heatsink, layers.shroud);
    gpuGroup.position.y = -1;
    scene.add(gpuGroup);

    const meshesByPart = {};
    const interactable = [];
    // Añade una malla de una pieza a su capa. Cada malla guarda su pieza en userData.part, que usan el
    // raycast y la lista de piezas.
    function add(part, mesh, [x, y, z] = [0, 0, 0]) {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.part = part;
      layers[LAYER_OF[part] || 'pcb'].add(mesh);
      interactable.push(mesh);
      (meshesByPart[part] = meshesByPart[part] || []).push(mesh);
      return mesh;
    }
    // Lo que se repite va en una InstancedMesh (una sola llamada de dibujo). Cada copia:
    // [x, y, z, giro en Y, escala X, escala Y, escala Z]
    const dummy = new THREE.Object3D();
    function instances(part, geometry, material, list) {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach(([x, y, z, ry = 0, sx = 1, sy = 1, sz = 1], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      return add(part, mesh);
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
        text(g, 'GPU UNIVERSE', 6.2, 3.0, 0.34, '"Exo 2", sans-serif', 'bold');
        text(g, 'GU202-PG145 · REV A01', 6.2, 3.42, 0.12);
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
      g.fillText('GU7X16-28', 128, 174);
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

    // Caja de cada pieza en reposo y en coordenadas del modelo: con ella se encuadra la cámara
    gpuGroup.updateMatrixWorld(true);
    const toModel = gpuGroup.matrixWorld.clone().invert();
    const partBox = {};
    Object.keys(meshesByPart).forEach(id => {
      const b = new THREE.Box3();
      meshesByPart[id].forEach(m => b.expandByObject(m));
      partBox[id] = b.applyMatrix4(toModel);
    });

    // ----- Capas: vista explosionada -----
    // e = 0: en su sitio y opaca; e = 1: levantada y transparente (oculta)
    const layerAnim = {
      heatsink: { group: layers.heatsink, lift: 2.2, e: 0, to: 0, mats: partMats.heatsink, solid: true },
      shroud: { group: layers.shroud, lift: 3.4, e: 0, to: 0, mats: [...partMats.shroud, ...partMats.fan], solid: true }
    };
    let layerMode = 'full';
    const LAYER_MS = 700;
    const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
    function applyLayer(s) {
      const k = easeInOut(s.e);
      s.group.position.y = k * s.lift;
      s.mats.forEach(m => { m.opacity = 1 - k; });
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
        s.e = s.to > s.e ? Math.min(s.to, s.e + (delta * 1000) / LAYER_MS) : Math.max(s.to, s.e - (delta * 1000) / LAYER_MS);
        applyLayer(s);
        moving = true;
      });
      return moving;
    }
    const layerShown = layer => layer === 'pcb' || (layer === 'heatsink' ? layerMode !== 'pcb-only' : layerMode === 'full');
    // Visible según la capa elegida (no a mitad de la animación): lo que se va ya no se puede tocar
    const isVisible = id => !!meshesByPart[id] && layerShown(LAYER_OF[id] || 'pcb');

    function setLayer(mode, instant) {
      layerMode = mode;
      layerAnim.shroud.to = mode === 'full' ? 0 : 1;
      layerAnim.heatsink.to = mode === 'pcb-only' ? 1 : 0;
      if (instant || reduceMotion.matches) {
        Object.values(layerAnim).forEach(s => { s.e = s.to; applyLayer(s); });
      }
      if (highlighted && !isVisible(highlighted)) highlight(null);
      requestRender();
    }

    // ----- Encuadre: la cámara va a la pieza elegida y vuelve a CAMERA_HOME al deseleccionar -----
    // El modelo se centra en el hueco que dejan la barra y los paneles (sin contar sus transformaciones
    // de entrada y salida), desplazando la proyección con setViewOffset.
    const overlays = ['navbar', 'controls-panel', 'part-info-panel'].map(id => document.getElementById(id)).filter(Boolean);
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
    // En pantallas verticales la tarjeta (16 × 8) no cabe a la distancia de escritorio: se aleja la cámara
    const homeScale = () => clamp(1.25 / (w / h), 1, 2.4);
    const fitLimits = () => { controls.maxDistance = Math.max(40, Math.hypot(...CAMERA_HOME) * homeScale() * 1.3); };
    function homeView() {
      const pos = new THREE.Vector3(...CAMERA_HOME).multiplyScalar(homeScale());
      return { pos, target: new THREE.Vector3(), offset: freeArea().offset };
    }
    // Desde dónde se mira cada pieza (en coordenadas del modelo); las demás, desde CAMERA_HOME
    const FOCUS_DIR = {
      pcie: [0.3, 0.45, 1], backplate: [0.35, -0.8, 0.55], io: [-1, 0.55, 0.5], power: [0.45, 0.8, -0.8],
      die: [0.25, 1, 0.6], vram: [0.25, 1, 0.6], vrm: [0.3, 1, 0.5], fan: [0.3, 1, 0.6]
    };
    function focusView(id) {
      const b = partBox[id];
      const radius = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 1.5);
      gpuGroup.updateMatrixWorld();
      const target = gpuGroup.localToWorld(b.getCenter(new THREE.Vector3()));
      const dir = new THREE.Vector3(...(FOCUS_DIR[id] || CAMERA_HOME)).normalize().applyQuaternion(gpuGroup.quaternion);
      const area = freeArea();
      // Distancia para que la pieza ocupe algo más de la mitad del hueco libre (se ve lo que la rodea)
      const dist = clamp(radius * h / (0.55 * Math.tan(degToRad(camera.fov / 2)) * Math.min(area.w, area.h)), controls.minDistance, controls.maxDistance);
      return { pos: target.clone().addScaledVector(dir, dist), target, offset: area.offset };
    }
    const currentView = () => (highlighted ? focusView(highlighted) : homeView());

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
      highlighted = id && meshesByPart[id] ? id : null;
      if (highlighted) {
        partMats[highlighted].forEach(m => m.emissive.copy(accent));
        glow(performance.now());
      }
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

    // Si el equipo no llega a 40 fotogramas por segundo con la animación, se baja la calidad: primero
    // la densidad de píxeles y después la sombra
    const perf = { frames: 0, time: 0, done: false };
    function measure(delta) {
      if (perf.done || !delta || dragging) return;
      perf.frames++;
      perf.time += delta;
      if (perf.frames < 90) return;
      const fps = perf.frames / perf.time;
      perf.frames = perf.time = 0;
      if (fps >= 40) perf.done = true;
      else if (pixelRatio > 1) renderer.setPixelRatio(pixelRatio = 1);
      else {
        setShadowQuality(512, 3, 6);
        perf.done = true;
      }
    }

    function draw(now) {
      frame = 0;
      const delta = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const anim = animating();
      if (anim) {
        if (layers.shroud.visible) {
          for (let f = 0; f < fanAngle.length; f++) fanAngle[f] += delta * 9;
          placeBlades();
        }
        // Con una pieza elegida el modelo se queda quieto, para que no se salga del encuadre
        if (!dragging && !highlighted && !tween) gpuGroup.rotation.y += delta * 0.1;
        measure(delta);
      }
      const layersMoving = stepLayers(delta);
      if (tween) stepTween(now);
      if (highlighted && anim) glow(now);
      const moving = controls.update();
      renderer.render(scene, camera);
      if (anim || moving || dragging || layersMoving || tween) requestRender();
      else last = 0;
    }
    function requestRender() {
      if (ready && !frame) frame = requestAnimationFrame(draw);
    }

    controls.addEventListener('start', () => { dragging = true; tween = null; requestRender(); });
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
      const hit = raycaster.intersectObjects(interactable.filter(m => isVisible(m.userData.part)), false)[0];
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
    if (parallel) await renderer.compileAsync(scene, camera);
    else {
      const meshes = [];
      gpuGroup.traverse(o => { if (o.isMesh) meshes.push(o); });
      meshes.forEach(m => { m.visible = false; });
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      for (const m of meshes) {
        const programs = renderer.info.programs.length;
        m.visible = true;
        renderer.render(scene, camera);
        m.visible = false;
        if (renderer.info.programs.length > programs) await yieldToMain();
      }
      meshes.forEach(m => { m.visible = true; });
      renderer.setScissorTest(false);
      renderer.clear();
    }
    await yieldToMain();
    ready = true;
    section.classList.add('has-webgl');
    updateLighting();
    requestRender();
    return { highlight, setLayer, isVisible };
  }
})();
