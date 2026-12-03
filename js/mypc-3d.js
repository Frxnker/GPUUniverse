// ===== MI PC EN 3D (pages/my-pc.html) =====
// Modelo de la torre completa para el visor de js/learn-3d.js, que lo recibe en window.LEARN_MODELS.pc (este
// archivo se carga antes que él y solo en esta página). Todo es procedural, a escala real (1 unidad = 40 mm) y
// con las medidas de los fabricantes de js/data-mypc.js: caja, placa (plano del manual de MSI), gráfica, fuente,
// radiador, bloque, SSD y disco duro. Sin logotipos ni diseños copiados: formas y colores parecidos y los
// nombres solo en el panel de la pieza. Lo que las fichas no dan (posiciones dentro de la caja, alto de la
// memoria, número de ventiladores de la gráfica…) es una aproximación para el dibujo y no se muestra como dato.
// Coordenadas en mm de la caja: X desde la trasera (0) hacia el frontal (453), Y desde el suelo (0) hacia
// arriba (466) y Z desde el lateral opaco (0) hacia el cristal (230). En la escena: +x frontal, +y arriba, +z cristal.
// Cada pieza que se monta tiene su capa (grupo) y su animación: e = 0 montada, e = 1 quitada (sale por su camino
// real y se desvanece), e = -1 vista explosionada. La placa tiene además e = 1 «en la mesa» (fuera de la caja,
// donde se le ponen la CPU, la memoria y los SSD) y e = 2 quitada.
(function () {
  if (typeof MYPC_BOARD === 'undefined' || typeof MYPC_CASE === 'undefined') return;

  const S = 1 / 40;
  const [L, W, H] = MYPC_CASE.size;
  const P = (X, Y, Z) => [(X - L / 2) * S, Y * S, (Z - W / 2) * S];
  // Placa: borde trasero (lado de la E/S) en X = 20, borde de arriba en Y = 410 y su cara en Z = 35
  const BX0 = 20, BY0 = 410, FACE = 35;
  const BX = bx => BX0 + bx, BY = by => BY0 - by;
  const LAY = MYPC_BOARD.layout;
  const STEPS = MYPC_STEPS;
  const N = STEPS.length;
  // Capas que se mueven en cada paso del montaje (al cerrar la caja se ponen los dos laterales)
  const STEP_KEYS = STEPS.map(s => (s.id === 'glass' ? ['glass', 'side'] : s.parts));
  const MB_STEP = STEPS.findIndex(s => s.id === 'mb');
  const KEYS = ['glass', 'side', 'front', 'cables', 'gpu', 'hdd', 'aio', 'mb', 'psu', 'ram', 'm2a', 'm2b', 'cpu'];
  // Capa animada de cada pieza del visor (la caja y sus ventiladores no se mueven)
  const KEY_OF = { glass: 'glass', front: 'front', cables: 'cables', gpu: 'gpu', hdd: 'hdd', aio: 'aio', mb: 'mb', psu: 'psu', ram: 'ram', m2a: 'm2a', m2b: 'm2b', cpu: 'cpu' };
  const XRAY = 0.12;
  const clamp01 = k => Math.min(1, Math.max(0, k));
  const seg = (e, a, b) => clamp01((e - a) / (b - a));
  const smooth = k => k * k * (3 - 2 * k);
  const fadeFrom = (e, a) => 1 - smooth(seg(e, a, 1));

  // Estado de la vista (lo cambia la página con api.set)
  const state = { step: N, exploded: false, glassOff: false, frontOff: false, xray: false, cables: true, airflow: false, rgb: true, rgbColor: 'accent' };

  function build(ctx) {
    const { THREE, mat, add, addStatic, box, rbox, cyl, roundRect, circle, slab, layers, Q, lowPower } = ctx;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const at = (X, Y, Z) => V(...P(X, Y, Z));
    const seg3 = lowPower ? 20 : 32;

    // ----- Texturas (CanvasTexture) -----
    // Rejilla de agujeros (frontal, techo, rejillas): blanco = chapa, negro = agujero; se usa como alphaMap
    function holes(size, r, hex = true) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, size, size);
      g.fillStyle = '#000';
      const step = size / 4;
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
          const x = col * step + (hex && row % 2 ? step / 2 : 0), y = row * step;
          g.beginPath();
          g.arc(x % size, y % size, r * size, 0, Math.PI * 2);
          g.fill();
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    }
    // Rayas (aletas del radiador y del disipador de la gráfica)
    function stripes(size, dark, light, n = 8) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      g.fillStyle = light;
      g.fillRect(0, 0, size, size);
      g.fillStyle = dark;
      for (let i = 0; i < n; i++) g.fillRect((i * size) / n, 0, size / n / 2, size);
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    const TEX = Q.texScale;
    const holeTex = holes(TEX, 0.09);
    const withRepeat = (tex, x, y) => { const t = tex.clone(); t.repeat.set(x, y); t.needsUpdate = true; return t; };

    // ----- Materiales -----
    const M = {
      steel: mat('case', 0x121416, 0.55, 0.45),
      steelIn: mat('case', 0x1a1d20, 0.7, 0.35),
      plastic: mat('case', 0x1c1f22, 0.8, 0.05),
      metalCase: mat('case', 0x8a9096, 0.35, 0.8),
      grille: mat('case', 0x15181b, 0.6, 0.4, { alphaMap: withRepeat(holeTex, 14, 14), side: THREE.DoubleSide }),
      sideSteel: mat('case', 0x121416, 0.55, 0.45),
      frontFrame: mat('front', 0x111315, 0.6, 0.3),
      frontMesh: mat('front', 0x1a1d20, 0.55, 0.45, { alphaMap: withRepeat(holeTex, 24, 24), side: THREE.DoubleSide }),
      glass: mat('glass', 0x0c1216, 0.05, 0.1, { opacity: 0.2, depthWrite: false }),
      glassEdge: mat('glass', 0x050607, 0.4, 0.1),
      fanFrame: mat('fans', 0x15181a, 0.75, 0.05),
      fanBlade: mat('fans', 0x2a2e33, 0.6, 0.05, { side: THREE.DoubleSide }),
      pcb: mat('mb', 0x14171a, 0.75, 0.15),
      mbHs: mat('mb', 0x3a3f45, 0.4, 0.75),
      mbDark: mat('mb', 0x0e1012, 0.6, 0.2),
      mbSlot: mat('mb', 0x22262a, 0.6, 0.05),
      mbArmor: mat('mb', 0xa4aab0, 0.3, 0.9),
      mbSocket: mat('mb', 0x9aa0a6, 0.35, 0.85),
      mbGold: mat('mb', 0xc9a04a, 0.35, 0.9),
      mbConn: mat('mb', 0x0b0c0d, 0.7, 0.05),
      cpuSub: mat('cpu', 0x23432c, 0.6, 0.2),
      cpuIhs: mat('cpu', 0xc3c7cb, 0.28, 0.95),
      ramBody: mat('ram', 0x15171a, 0.45, 0.6),
      ramBar: mat('ram', 0xd9dde2, 0.35, 0.0, { emissive: 0x000000 }),
      kioxiaPcb: mat('m2a', 0x14161a, 0.7, 0.1),
      kioxiaLabel: mat('m2a', 0x1f5fd1, 0.55, 0.05),
      kioxiaGold: mat('m2a', 0xc9a04a, 0.35, 0.9),
      samsungPcb: mat('m2b', 0x14161a, 0.7, 0.1),
      samsungLabel: mat('m2b', 0x1d2026, 0.5, 0.1),
      samsungBand: mat('m2b', 0x8c939b, 0.45, 0.3),
      samsungGold: mat('m2b', 0xc9a04a, 0.35, 0.9),
      gpuShroud: mat('gpu', 0x16181b, 0.55, 0.35),
      gpuFins: mat('gpu', 0x5b6168, 0.45, 0.7, { map: withRepeat(stripes(TEX, '#2a2e33', '#9aa1a8', 8), 18, 1) }),
      gpuPcb: mat('gpu', 0x111315, 0.7, 0.2),
      gpuPlate: mat('gpu', 0x2b2f34, 0.4, 0.8),
      gpuBracket: mat('gpu', 0x9aa0a6, 0.35, 0.85),
      gpuFan: mat('gpu', 0x23272b, 0.6, 0.05, { side: THREE.DoubleSide }),
      gpuGold: mat('gpu', 0xc9a04a, 0.35, 0.9),
      gpuAccent: mat('gpu', 0x7f868d, 0.35, 0.8),
      aioBlock: mat('aio', 0x16181b, 0.45, 0.45),
      aioCap: mat('aio', 0x1d2024, 0.3, 0.5),
      aioRing: mat('aio', 0xd9dde2, 0.35, 0.0, { emissive: 0x000000 }),
      aioTube: mat('aio', 0x0f1113, 0.85, 0.05),
      aioRad: mat('aio', 0x2a2e33, 0.5, 0.6, { map: withRepeat(stripes(TEX, '#121416', '#3d434a', 8), 30, 1) }),
      aioTank: mat('aio', 0x121416, 0.5, 0.4),
      aioFanFrame: mat('aio', 0x15181a, 0.75, 0.05),
      aioBlade: mat('aio', 0x2c3036, 0.55, 0.05, { side: THREE.DoubleSide }),
      psuBody: mat('psu', 0x111315, 0.6, 0.35),
      psuPlate: mat('psu', 0x6f767d, 0.4, 0.7),
      psuGrille: mat('psu', 0x1b1e21, 0.55, 0.5, { alphaMap: withRepeat(holeTex, 8, 5), side: THREE.DoubleSide }),
      psuSocket: mat('psu', 0x050607, 0.7, 0.05),
      hddBase: mat('hdd', 0x2a2d31, 0.55, 0.6),
      hddTop: mat('hdd', 0xb9bec3, 0.32, 0.9),
      hddLabel: mat('hdd', 0xd8dbde, 0.7, 0.0),
      hddConn: mat('hdd', 0x0b0c0d, 0.7, 0.05),
      tray: mat('hdd', 0x2c3035, 0.8, 0.05),
      cable: mat('cables', 0x0d0e10, 0.85, 0.05),
      cableData: mat('cables', 0x3a2024, 0.7, 0.05),
      cablePlug: mat('cables', 0x050506, 0.7, 0.05)
    };
    // Chapa de la caja y frontal: se ven en transparencia con «Transparencia»
    const XRAY_MATS = [M.steel, M.steelIn, M.plastic, M.metalCase, M.grille, M.sideSteel, M.frontFrame, M.frontMesh];
    // RGB: barras de la memoria y anillos de los ventiladores del radiador y de la tapa del bloque
    const RGB_MATS = [M.ramBar, M.aioRing];

    // ----- Ayudas -----
    // Caja entre dos esquinas (mm de la caja); r: radio de las esquinas (mm)
    function slabBox(x0, x1, y0, y1, z0, z1, r = 0) {
      const sx = (x1 - x0) * S, sy = (y1 - y0) * S, sz = (z1 - z0) * S;
      return r ? rbox(sx, sy, sz, Math.min(r * S, Math.min(sx, sy, sz) / 2.01)) : box(sx, sy, sz);
    }
    const center = (x0, x1, y0, y1, z0, z1) => P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    // Pieza (se puede elegir) o decoración (layer) entre dos esquinas
    function part(id, material, x0, x1, y0, y1, z0, z1, r = 0) {
      const mesh = add(id, new THREE.Mesh(slabBox(x0, x1, y0, y1, z0, z1, r), material), center(x0, x1, y0, y1, z0, z1));
      return mesh;
    }
    function deco(layer, material, x0, x1, y0, y1, z0, z1, r = 0) {
      return addStatic(new THREE.Mesh(slabBox(x0, x1, y0, y1, z0, z1, r), material), center(x0, x1, y0, y1, z0, z1), layer);
    }
    // Lo mismo en coordenadas de la placa (bx, by en mm del plano y dz, altura sobre su cara)
    function onBoard(id, material, bx0, bx1, by0, by1, dz0, dz1, r = 0) {
      return part(id, material, BX(bx0), BX(bx1), BY(by1), BY(by0), FACE + dz0, FACE + dz1, r);
    }
    const noShadow = mesh => { mesh.castShadow = false; mesh.receiveShadow = false; return mesh; };
    const quiet = list => list.forEach(noShadow);
    // InstancedMesh con matrices propias (posición en escena, cuaternión y escala)
    function instanced(id, geometry, material, items) {
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      const m4 = new THREE.Matrix4();
      items.forEach(([pos, quat, scale], i) => mesh.setMatrixAt(i, m4.compose(pos, quat || new THREE.Quaternion(), scale || V(1, 1, 1))));
      return add(id, mesh);
    }
    // Mueve una malla (ya añadida con add) a otro grupo; al montar el modelo todos los grupos están en el
    // origen, así que conserva su posición
    function adopt(group, mesh) {
      group.add(mesh);
      return mesh;
    }

    // Ventilador de tamaño `size` (mm) y grosor `thick`, con su eje en Y local; frame: con marco cuadrado.
    // Devuelve el grupo de las aspas (gira en animate) y el grupo entero (para orientarlo)
    const spinners = [];
    function fan(id, layerKey, size, thick, { frame, frameMat, bladeMat, ring = null, blades = 7, speed = 9 }) {
      const group = new THREE.Group();
      layers[layerKey].add(group);
      const R = size / 2;
      if (frame) {
        const shape = new THREE.Shape();
        roundRect(shape, -R * S, -R * S, R * S, R * S, 6 * S);
        shape.holes.push(circle(0, 0, (R - 3) * S));
        const g = slab(shape, thick * S, 0, seg3).translate(0, (-thick / 2) * S, 0);
        adopt(group, add(id, new THREE.Mesh(g, frameMat)));
      }
      if (ring) {
        const torus = new THREE.TorusGeometry((R - 4) * S, 1.6 * S, 6, seg3 * 2).rotateX(Math.PI / 2);
        adopt(group, add(id, new THREE.Mesh(torus, ring), [0, (thick / 2 - 3) * S, 0]));
      }
      const spin = new THREE.Group();
      group.add(spin);
      const hub = add(id, new THREE.Mesh(cyl(R * 0.32 * S, thick * 0.8 * S, seg3), bladeMat));
      adopt(spin, hub);
      // Aspas: placas finas con inclinación, repartidas alrededor del eje
      const bladeGeo = box(R * 0.62 * S, 1.4 * S, R * 0.42 * S);
      const items = [];
      for (let i = 0; i < blades; i++) {
        const a = (i / blades) * Math.PI * 2;
        // Gira en Y hasta su ángulo (el largo del aspa queda hacia fuera) y se inclina sobre su largo
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, a, 0, 'YXZ'));
        items.push([V(Math.cos(a) * R * 0.6 * S, 0, -Math.sin(a) * R * 0.6 * S), q]);
      }
      const bladeMesh = instanced(id, bladeGeo, bladeMat, items);
      adopt(spin, bladeMesh);
      spinners.push({ spin, speed });
      [...group.children, ...spin.children].forEach(o => { if (o.isMesh) noShadow(o); });
      return group;
    }
    // Orienta un ventilador: eje 'x' (sopla a lo largo de x) o 'y'
    function place(group, pos, axis) {
      group.position.set(...pos);
      if (axis === 'x') group.rotation.z = -Math.PI / 2;
      return group;
    }

    // ===== CAJA =====
    // Patas, suelo, techo con rejilla, trasera con E/S, ranuras y rejilla del ventilador, bandeja de la placa,
    // cubierta de la fuente con su lateral perforado, barra de cables y jaula de discos
    [[18, 78], [375, 435]].forEach(([x0, x1]) => [[12, 42], [188, 218]].forEach(([z0, z1]) => part('case', M.plastic, x0, x1, 0, 12, z0, z1, 3)));
    part('case', M.steel, 3, 450, 12, 15, 3, 227);
    // Techo: marco y rejilla
    part('case', M.steel, 3, 450, 462, 466, 3, 227, 2);
    part('case', M.grille, 40, 420, 455, 462, 25, 205);
    part('case', M.steel, 3, 40, 455, 462, 3, 227);
    part('case', M.steel, 420, 450, 455, 462, 3, 227);
    part('case', M.steel, 40, 420, 455, 462, 3, 25);
    part('case', M.steel, 40, 420, 455, 462, 205, 227);
    // Trasera: chapa, rejilla del ventilador, tapas de las 7 ranuras y escudo de la E/S de la placa
    part('case', M.steel, 0, 3, 15, 455, 3, 227);
    part('case', M.grille, -1, 0, 300, 420, 90, 210);
    for (let i = 0; i < MYPC_CASE.slots; i++) {
      const y = BY(LAY.pcie.PCI_E1) - i * 20.32;
      if (i === 0 || i === 1) continue; // las dos que ocupa la gráfica: van con ella
      part('case', M.metalCase, -1.5, 0, y - 7, y + 7, 40, 150);
    }
    part('case', M.metalCase, -1.5, 0, BY(LAY.io[3]), BY(LAY.io[1]), FACE, FACE + 45);
    // Bandeja de la placa, cubierta de la fuente y barra de cables
    part('case', M.steelIn, 3, 436, 106, 455, 25, 27);
    part('case', M.steel, 3, 410, 103, 106, 27, 227);
    part('case', M.steel, 3, 410, 15, 103, 224, 227);
    part('case', M.grille, 280, 400, 30, 90, 227, 228);
    part('case', M.steel, 270, 296, 106, 455, 27, 31);
    [[150, 250], [300, 400]].forEach(([y0, y1]) => part('case', M.plastic, 276, 290, y0, y1, 31, 32));
    // Jaula de discos (dos bandejas; la de abajo lleva el disco duro y sale con él)
    part('case', M.steelIn, 296, 299, 15, 100, 36, 196);
    part('case', M.steelIn, 401, 404, 15, 100, 36, 196);
    part('case', M.steelIn, 296, 404, 97, 100, 36, 196);
    part('case', M.plastic, 299, 401, 58, 61, 40, 196);
    // Marco frontal (detrás del frontal de quita y pon)
    part('case', M.steel, 436, 440, 15, 455, 3, 15);
    part('case', M.steel, 436, 440, 15, 455, 215, 227);
    part('case', M.steel, 436, 440, 15, 30, 3, 227);
    part('case', M.steel, 436, 440, 440, 455, 3, 227);
    // Lateral opaco (capa propia: sale al cerrar o abrir la caja)
    deco('side', M.sideSteel, 3, 450, 15, 455, 0, 2.5, 1);
    // Luz de relleno desde el lado del cristal, sin sombra: la luz principal entra muy de arriba y el interior
    // negro de la caja no se distinguía. Su intensidad sigue al tema (applyRgb)
    const fill = new THREE.DirectionalLight(0xffffff, 1);
    fill.position.set(6, 3, 14);
    layers.case.add(fill);
    // Ventiladores de serie: uno delante (mete aire) y otro detrás (lo saca)
    const frontFan = place(fan('fans', 'case', 120, 25, { frame: true, frameMat: M.fanFrame, bladeMat: M.fanBlade }), P(425.5, 380, 115), 'x');
    const rearFan = place(fan('fans', 'case', 120, 25, { frame: true, frameMat: M.fanFrame, bladeMat: M.fanBlade }), P(16, 360, 150), 'x');

    // ===== FRONTAL (malla) Y CRISTAL =====
    part('front', M.frontFrame, 440, 453, 12, 466, 0, 12, 3);
    part('front', M.frontFrame, 440, 453, 12, 466, 218, 230, 3);
    part('front', M.frontFrame, 440, 453, 12, 26, 0, 230, 3);
    part('front', M.frontFrame, 440, 453, 452, 466, 0, 230, 3);
    part('front', M.frontMesh, 447, 450, 26, 452, 12, 218);
    part('glass', M.glass, 6, 447, 18, 452, 227, 230);
    [[6, 447, 18, 30], [6, 447, 440, 452]].forEach(([x0, x1, y0, y1]) => part('glass', M.glassEdge, x0, x1, y0, y1, 230, 230.6));
    [[6, 18], [435, 447]].forEach(([x0, x1]) => part('glass', M.glassEdge, x0, x1, 30, 440, 230, 230.6));

    // ===== FUENTE (en el sótano, ventilador hacia abajo) =====
    const PSU = { x0: 12, x1: 172, y0: 14, y1: 100, z0: 40, z1: 190 };
    part('psu', M.psuBody, PSU.x0, PSU.x1, PSU.y0, PSU.y1, PSU.z0, PSU.z1, 4);
    part('psu', M.psuGrille, PSU.x0 - 1, PSU.x0, PSU.y0 + 8, PSU.y1 - 8, PSU.z0 + 8, PSU.z1 - 60);
    part('psu', M.psuSocket, PSU.x0 - 1.5, PSU.x0, 40, 70, 150, 180);
    part('psu', M.psuPlate, 40, 145, 30, 85, PSU.z1, PSU.z1 + 0.6);
    // Conectores modulares en la cara de dentro
    [[25, 45, 52, 98], [25, 45, 102, 148], [55, 75, 52, 82], [55, 75, 88, 118], [55, 75, 124, 154], [80, 92, 60, 150]].forEach(([y0, y1, z0, z1]) => part('psu', M.psuSocket, PSU.x1, PSU.x1 + 1.5, y0, y1, z0, z1));

    // ===== PLACA BASE =====
    onBoard('mb', M.pcb, 0, MYPC_BOARD.size[1], 0, MYPC_BOARD.size[0], -1.6, 0);
    // Tapa de la E/S y disipadores del VRM (a la izquierda y encima del zócalo)
    onBoard('mb', M.mbHs, 0, 36, 2, 150, 0, 40, 3);
    onBoard('mb', M.mbHs, 42, 82, 44, 140, 0, 32, 3);
    onBoard('mb', M.mbHs, 62, 152, 14, 42, 0, 30, 3);
    // Zócalo LGA 1700 con su palanca
    const [sx, sy] = LAY.socket;
    onBoard('mb', M.mbSocket, sx - 30, sx + 30, sy - 35, sy + 35, 0, 5, 1);
    onBoard('mb', M.mbDark, sx - 20, sx + 20, sy - 24, sy + 24, 5, 5.4);
    quiet([onBoard('mb', M.mbSocket, sx + 33, sx + 35, sy - 33, sy + 33, 2, 4)]);
    // Ranuras DIMM (4) con sus pestillos
    const dimmX = ['DIMMA1', 'DIMMA2', 'DIMMB1', 'DIMMB2'].map(k => LAY.dimms[k]);
    const dimmLen = LAY.dimms.bottom - LAY.dimms.top;
    const slotGeo = box(6 * S, dimmLen * S, 8 * S);
    instanced('mb', slotGeo, M.mbSlot, dimmX.map(x => [at(BX(x), BY((LAY.dimms.top + LAY.dimms.bottom) / 2), FACE + 4)]));
    // Ranuras PCIe: la primera con refuerzo metálico
    Object.entries({ PCI_E1: 146, PCI_E2: 131, PCI_E3: 146, PCI_E4: 131, PCI_E5: 131 }).forEach(([id, x1]) => {
      const y = LAY.pcie[id];
      quiet([onBoard('mb', id === 'PCI_E1' ? M.mbArmor : M.mbSlot, LAY.pcie.x0, x1, y - 3.5, y + 3.5, 0, 11, 1)]);
    });
    // Chipset con su disipador
    onBoard('mb', M.mbHs, LAY.chipset[0] - 8, LAY.chipset[2] + 14, LAY.chipset[1] - 8, LAY.chipset[3] + 7, 0, 10, 3);
    // Conectores: 24 pines, EPS (8 + 4), SATA y pila
    quiet([
      onBoard('mb', M.mbConn, LAY.atx[0], LAY.atx[2], LAY.atx[1], LAY.atx[3], 0, 12),
      onBoard('mb', M.mbConn, 42, 60, 2, 12, 0, 12),
      onBoard('mb', M.mbConn, 62, 71, 2, 12, 0, 12),
      onBoard('mb', M.mbConn, LAY.sata[0], LAY.sata[2], LAY.sata[1], 241, 0, 12),
      onBoard('mb', M.mbConn, LAY.sata[0], LAY.sata[2], 242, LAY.sata[3], 0, 12)
    ]);
    const battery = add('mb', new THREE.Mesh(cyl(10 * S, 3 * S, seg3).rotateX(Math.PI / 2), M.mbSocket), P(BX(27), BY(219), FACE + 1.5));
    noShadow(battery);
    // Condensadores junto al VRM y tornillos de la placa
    const capGeo = cyl(3.2 * S, 8 * S, 10).rotateX(Math.PI / 2);
    instanced('mb', capGeo, M.mbSocket, [55, 70, 85, 100, 115, 130].map(y => [at(BX(88), BY(y), FACE + 4)]));
    const screwGeo = cyl(4 * S, 1.5 * S, 12).rotateX(Math.PI / 2);
    instanced('mb', screwGeo, M.mbSocket, [[8, 8], [126, 8], [236, 8], [8, 160], [236, 160], [8, 296], [126, 296], [236, 296], [126, 160]].map(([x, y]) => [at(BX(x), BY(y), FACE + 0.6)]));
    // Disipador del M.2 de la CPU (M.2 Shield Frozr): capa propia para levantarlo al cambiar el SSD
    const m1 = LAY.m2.M2_1;
    const m2hs = onBoard('mb', M.mbHs, m1.x - 84, m1.x + 4, m1.y - 12, m1.y + 12, 5, 10, 2);
    adopt(layers.m2hs, m2hs);
    // Separador de M2_2 (no tiene disipador)
    noShadow(add('mb', new THREE.Mesh(cyl(2.5 * S, 2 * S, 10).rotateX(Math.PI / 2), M.mbSocket), P(BX(LAY.m2.M2_2.x - 80), BY(LAY.m2.M2_2.y), FACE + 1)));

    // ===== PROCESADOR =====
    onBoard('cpu', M.cpuSub, sx - 18.75, sx + 18.75, sy - 22.5, sy + 22.5, 5.4, 6.6, 1);
    onBoard('cpu', M.cpuIhs, sx - 15.5, sx + 15.5, sy - 18.5, sy + 18.5, 6.6, 9.4, 2);

    // ===== MEMORIA: 4 módulos con su barra RGB arriba =====
    const modTop = 23 + 2, modBottom = modTop + 133.35;
    const modGeo = box(7 * S, (modBottom - modTop) * S, 45 * S);
    const barGeo = rbox(5 * S, (modBottom - modTop - 6) * S, 5 * S, 2 * S);
    const ramY = BY((modTop + modBottom) / 2);
    instanced('ram', modGeo, M.ramBody, dimmX.map(x => [at(BX(x), ramY, FACE + 3 + 22.5)]));
    instanced('ram', barGeo, M.ramBar, dimmX.map(x => [at(BX(x), ramY, FACE + 48 + 2.5)]));

    // ===== SSD M.2 =====
    // KIOXIA (etiqueta azul) en M2_1, bajo el disipador; Samsung 980 (etiqueta oscura con franja gris) en M2_2
    function ssd(id, slot, pcbMat, labelMat, goldMat, band) {
      const { x, y } = LAY.m2[slot];
      onBoard(id, pcbMat, x - 80, x, y - 11, y + 11, 2, 2.8);
      onBoard(id, labelMat, x - 77, x - 3, y - 10, y + 10, 2.8, 3.3);
      if (band) onBoard(id, band, x - 30, x - 22, y - 10, y + 10, 3.3, 3.4);
      onBoard(id, goldMat, x - 3, x, y - 10, y + 10, 2.8, 2.9);
      // Pivote en el conector: el SSD se levanta por el otro extremo y sale hacia atrás
      return at(BX(x), BY(y), FACE + 2.4);
    }
    const pivotA = ssd('m2a', 'M2_1', M.kioxiaPcb, M.kioxiaLabel, M.kioxiaGold);
    const pivotB = ssd('m2b', 'M2_2', M.samsungPcb, M.samsungLabel, M.samsungGold, M.samsungBand);

    // ===== GRÁFICA (282 × 110 × 50 mm) en PCI_E1, con los ventiladores hacia abajo =====
    const GY = BY(LAY.pcie.PCI_E1); // línea de la ranura
    const G = { x0: 18, x1: 18 + MYPC_GPU.length, z0: 40, z1: 40 + MYPC_GPU.height, top: GY + 4, bottom: GY + 4 - MYPC_GPU.thickness };
    part('gpu', M.gpuBracket, 13, 16, G.bottom - 6, G.top + 8, 34, 160);
    part('gpu', M.gpuPcb, 16, G.x1 - 3, GY - 1, GY + 1.5, G.z0, G.z1);
    part('gpu', M.gpuPlate, 16, G.x1, GY + 1.5, G.top, G.z0, G.z1, 1.5);
    part('gpu', M.gpuFins, 22, G.x1 - 6, G.bottom + 12, GY - 1, G.z0 + 3, G.z1 - 3);
    part('gpu', M.gpuGold, 44, 130, GY - 1, GY + 1.5, 35, G.z0);
    // Carcasa: tapa inferior con tres huecos para los ventiladores y un faldón hacia el cristal
    const gpuFanR = 40;
    const gpuFansX = [G.x0 + 55, (G.x0 + G.x1) / 2 + 3, G.x1 - 52];
    const shroud = new THREE.Shape();
    roundRect(shroud, G.x0 * S, -G.z1 * S, G.x1 * S, -G.z0 * S, 8 * S);
    gpuFansX.forEach(x => shroud.holes.push(circle(x * S, -((G.z0 + G.z1) / 2) * S, (gpuFanR + 1.5) * S)));
    const shroudGeo = slab(shroud, 10 * S, 1 * S, seg3).translate((-L / 2) * S, 0, (-W / 2) * S);
    add('gpu', new THREE.Mesh(shroudGeo, M.gpuShroud), [0, G.bottom * S, 0]);
    part('gpu', M.gpuShroud, G.x0, G.x1, G.bottom + 10, G.bottom + 30, G.z1 - 4, G.z1, 2);
    part('gpu', M.gpuAccent, G.x0 + 20, G.x1 - 20, G.bottom + 20, G.bottom + 22, G.z1, G.z1 + 0.6);
    part('gpu', M.mbConn, G.x1 - 80, G.x1 - 62, GY - 9, GY + 1, G.z1, G.z1 + 7);
    gpuFansX.forEach(x => place(fan('gpu', 'gpu', gpuFanR * 2, 12, { frame: false, bladeMat: M.gpuFan, blades: 9, speed: 6 }), P(x, G.bottom + 6, (G.z0 + G.z1) / 2), 'y'));

    // ===== REFRIGERACIÓN LÍQUIDA: bloque sobre la CPU, tubos y radiador de 240 mm arriba =====
    const [bw, bh, bd] = MYPC_COOLER.block;
    const BZ0 = FACE + 9.4; // encima de la tapa de la CPU
    const bc = { x: BX(sx), y: BY(sy) };
    part('aio', M.aioBlock, bc.x - bw / 2, bc.x + bw / 2, bc.y - bh / 2, bc.y + bh / 2, BZ0, BZ0 + bd - 10, 10);
    part('aio', M.aioBlock, bc.x - 44, bc.x + 44, bc.y - 10, bc.y + 10, BZ0, BZ0 + 5, 2);
    const cap = add('aio', new THREE.Mesh(cyl(30 * S, 10 * S, seg3 * 2).rotateX(Math.PI / 2), M.aioCap), P(bc.x, bc.y, BZ0 + bd - 5));
    const capRing = add('aio', new THREE.Mesh(new THREE.TorusGeometry(30 * S, 1.8 * S, 8, seg3 * 2), M.aioRing), P(bc.x, bc.y, BZ0 + bd - 1));
    quiet([cap, capRing]);
    const [rl, rw, rt] = MYPC_COOLER.radiator;
    const R = { x0: 128, x1: 128 + rl, y1: 455, y0: 455 - rt, z0: 155 - rw / 2, z1: 155 + rw / 2 };
    part('aio', M.aioTank, R.x0, R.x0 + 15, R.y0 - 2, R.y1, R.z0 - 2, R.z1 + 2, 3);
    part('aio', M.aioTank, R.x1 - 15, R.x1, R.y0 - 2, R.y1, R.z0 - 2, R.z1 + 2, 3);
    part('aio', M.aioRad, R.x0 + 15, R.x1 - 15, R.y0, R.y1, R.z0, R.z1);
    // Dos ventiladores de 120 mm bajo el radiador, sacando el aire hacia arriba
    const radFansX = [R.x0 + 15 + 3.5 + 60, R.x0 + 15 + 3.5 + 180];
    radFansX.forEach(x => place(fan('aio', 'aio', 120, 25, { frame: true, frameMat: M.aioFanFrame, bladeMat: M.aioBlade, ring: M.aioRing }), P(x, R.y0 - 12.5, 155), 'y'));
    // Tubos: del lado del bloque al depósito delantero del radiador
    const tubeR = 6 * S;
    [[-8, R.z0 + 40], [8, R.z1 - 40]].forEach(([dy, zEnd]) => {
      const curve = new THREE.CatmullRomCurve3([
        at(bc.x + bw / 2 - 4, bc.y + dy, BZ0 + 35), at(bc.x + bw / 2 + 40, bc.y + dy + 10, BZ0 + 45),
        at(R.x1 - 70, R.y0 - 60, (BZ0 + 45 + zEnd) / 2), at(R.x1 - 8, R.y0 - 25, zEnd), at(R.x1 - 8, R.y0 - 2, zEnd)
      ]);
      noShadow(add('aio', new THREE.Mesh(new THREE.TubeGeometry(curve, lowPower ? 40 : 64, tubeR, lowPower ? 8 : 12, false), M.aioTube)));
    });

    // ===== DISCO DURO en la bandeja de abajo de la jaula (sale hacia el lateral opaco) =====
    const HD = { x0: 299, x1: 299 + 101.85, y0: 20, y1: 20 + 19.99, z0: 44, z1: 44 + 146.99 };
    part('hdd', M.hddBase, HD.x0, HD.x1, HD.y0, HD.y1 - 5, HD.z0, HD.z1, 2);
    part('hdd', M.hddTop, HD.x0 + 1, HD.x1 - 1, HD.y1 - 5, HD.y1, HD.z0 + 1, HD.z1 - 1, 2);
    part('hdd', M.hddLabel, HD.x0 + 12, HD.x1 - 12, HD.y1, HD.y1 + 0.3, HD.z0 + 20, HD.z1 - 25);
    part('hdd', M.hddConn, HD.x0 + 15, HD.x0 + 50, HD.y0 + 4, HD.y1 - 7, HD.z0 - 1.5, HD.z0);
    part('hdd', M.tray, 297, 404, 15.5, 20, 38, 196);
    part('hdd', M.tray, 299, 401, 15.5, 30, 34, 38);

    // ===== CABLES (simplificados): 24 pines, EPS, gráfica y SATA =====
    function cable(points, radius, material, plug) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => at(...p)));
      noShadow(add('cables', new THREE.Mesh(new THREE.TubeGeometry(curve, lowPower ? 48 : 80, radius * S, lowPower ? 6 : 10, false), material)));
      if (plug) noShadow(part('cables', M.cablePlug, ...plug));
    }
    const atxX = BX(LAY.atx[2]), atxY = (BY(LAY.atx[1]) + BY(LAY.atx[3])) / 2;
    cable([[PSU.x1 + 2, 75, 125], [230, 70, 120], [262, 70, 60], [285, 112, 18], [285, 250, 18], [288, atxY - 20, 18], [283, atxY, 40], [atxX + 12, atxY, FACE + 7]], 7, M.cable, [atxX, atxX + 10, atxY - 24, atxY + 24, FACE + 2, FACE + 14]);
    const epsX = BX(51), epsY = BY(12);
    cable([[PSU.x1 + 2, 60, 95], [200, 60, 16], [150, 110, 14], [70, 300, 14], [55, 445, 14], [epsX, 448, 34], [epsX, epsY + 10, FACE + 8]], 5, M.cable, [epsX - 9, epsX + 9, epsY, epsY + 10, FACE + 4, FACE + 14]);
    const gpuPlugX = G.x1 - 71;
    cable([[PSU.x1 + 2, 88, 160], [205, 90, 175], [240, 108, 180], [gpuPlugX, 150, 182], [gpuPlugX, GY - 4, G.z1 + 14]], 5, M.cable, [gpuPlugX - 8, gpuPlugX + 8, GY - 9, GY + 1, G.z1 + 7, G.z1 + 12]);
    cable([[PSU.x1 + 2, 40, 60], [240, 36, 22], [300, 30, 20], [330, 28, HD.z0 - 8], [335, 28, HD.z0 - 1]], 3, M.cable);
    const sataY = BY(232);
    cable([[BX(LAY.sata[2]) + 1, sataY, FACE + 6], [292, sataY, 33], [300, 150, 16], [318, 60, 16], [318, 28, HD.z0 - 8], [320, 28, HD.z0 - 1]], 2.5, M.cableData);

    // ===== FLUJO DE AIRE: flechas que recorren el camino del aire =====
    // Entra por el frontal (y por debajo, a la fuente y a la gráfica) y sale por arriba (radiador) y por detrás
    const FLOWS = [
      { cold: true, pts: [[520, 380, 115], [440, 380, 115], [360, 360, 130], [280, 330, 140]] },
      { cold: true, pts: [[520, 250, 115], [440, 250, 120], [360, 235, 130], [300, 215, 135]] },
      { cold: true, pts: [[200, 130, 95], [200, 160, 95], [200, 178, 95]] },
      { cold: true, pts: [[92, -45, 115], [92, -5, 115], [92, 14, 115]] },
      { cold: false, pts: [[230, 330, 150], [250, 380, 155], [266, 430, 155], [270, 520, 155]] },
      { cold: false, pts: [[190, 345, 150], [110, 355, 150], [30, 360, 150], [-60, 360, 150]] },
      { cold: false, pts: [[40, 57, 115], [10, 57, 115], [-60, 57, 115]] }
    ].map(f => ({ ...f, curve: new THREE.CatmullRomCurve3(f.pts.map(p => at(...p))) }));
    const PER = 5;
    const arrowGeo = new THREE.ConeGeometry(7 * S, 20 * S, 10);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false });
    const arrows = new THREE.InstancedMesh(arrowGeo, arrowMat, FLOWS.length * PER);
    const cold = new THREE.Color(0x4fb6ff), warm = new THREE.Color(0xff7a3d);
    FLOWS.forEach((f, i) => { for (let k = 0; k < PER; k++) arrows.setColorAt(i * PER + k, f.cold ? cold : warm); });
    noShadow(arrows);
    addStatic(arrows, [0, 0, 0], 'airflow');
    layers.airflow.visible = false;
    const UP = V(0, 1, 0), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpS = V(1, 1, 1);
    let flowTime = 0;
    function updateArrows() {
      FLOWS.forEach((f, i) => {
        for (let k = 0; k < PER; k++) {
          const t = (k / PER + flowTime * 0.22) % 1;
          const pos = f.curve.getPointAt(t);
          tmpQ.setFromUnitVectors(UP, f.curve.getTangentAt(t));
          const s = Math.sin(Math.PI * t) * 0.9 + 0.1;
          tmpS.set(s, s, s);
          arrows.setMatrixAt(i * PER + k, tmpM.compose(pos, tmpQ, tmpS));
        }
      });
      arrows.instanceMatrix.needsUpdate = true;
    }
    updateArrows();

    // ----- Sombras -----
    // Dentro de la caja no se reciben sombras (la tapa de arriba lo dejaría todo a oscuras) y las piezas
    // pequeñas no las proyectan: menos trabajo en cada fotograma. El suelo sigue recibiendo la de la torre.
    Object.values(layers).forEach(layer => layer.traverse(o => {
      if (!o.isMesh) return;
      o.receiveShadow = false;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.isInstancedMesh || o.geometry.boundingSphere.radius < 1 || o.material === M.glass) o.castShadow = false;
    }));

    // ===== CAPAS Y ANIMACIONES =====
    // Pivotes: los SSD giran por su conector; el resto se mueve desde su sitio
    const pivots = { m2a: pivotA, m2b: pivotB };
    Object.entries(pivots).forEach(([key, pivot]) => {
      const g = layers[key];
      g.position.copy(pivot);
      g.children.forEach(c => c.position.sub(pivot));
    });
    // Materiales de cada capa animada (sin entrar en las capas animadas que lleva dentro)
    const keyGroups = new Set(KEYS.map(k => layers[k]));
    function matsOf(group) {
      const set = new Set();
      const walk = o => o.children.forEach(c => {
        if (keyGroups.has(c)) return;
        if (c.material) [].concat(c.material).forEach(m => set.add(m));
        walk(c);
      });
      walk(group);
      return [...set];
    }
    const MATS = Object.fromEntries(KEYS.map(k => [k, matsOf(layers[k])]));
    const allMats = new Set([...Object.values(MATS).flat(), ...matsOf(layers.case)]);
    allMats.forEach(m => { m.userData.base = m.opacity; m.userData.alpha = 1; m.userData.noDepth = m.depthWrite === false; });
    XRAY_MATS.forEach(m => { m.userData.xray = true; });
    function refresh(m) {
      const x = state.xray && m.userData.xray ? XRAY : 1;
      m.opacity = m.userData.base * m.userData.alpha * x;
      m.depthWrite = !m.userData.noDepth && m.userData.alpha > 0.98 && x === 1;
    }
    function setAlpha(key, a, group) {
      MATS[key].forEach(m => { m.userData.alpha = a; refresh(m); });
      group.visible = a > 0.002;
    }

    // Camino de cada pieza: explode (mm, vista explosionada) y path(e) para 0 < e ≤ 1 (quitarla)
    const PATHS = {
      glass: { explode: [-470, 0, 80], path: e => ({ p: [0, 0, 170 * smooth(e)], a: fadeFrom(e, 0.35) }) },
      side: { explode: [0, 0, -150], path: e => ({ p: [0, 0, -170 * smooth(e)], a: fadeFrom(e, 0.35) }) },
      front: { explode: [170, 0, 0], path: e => ({ p: [150 * smooth(e), 0, 0], a: fadeFrom(e, 0.35) }) },
      cables: { explode: [0, 0, 0], path: e => ({ p: [0, 0, 0], a: 1 - smooth(e) }) },
      // La gráfica: suelta el pestillo, sale de la ranura (hacia el cristal) y se aparta
      gpu: { explode: [0, -25, 185], ms: 1100, path: e => { const a = smooth(seg(e, 0, 0.35)), b = smooth(seg(e, 0.35, 1)); return { p: [0, 40 * b, 25 * a + 200 * b], a: fadeFrom(e, 0.6) }; } },
      hdd: { explode: [0, 0, -160], path: e => ({ p: [0, 0, -210 * smooth(e)], a: fadeFrom(e, 0.55) }) },
      // El AIO: el bloque se separa de la CPU y el radiador baja del techo con él
      aio: { explode: [0, 120, 140], ms: 1200, path: e => { const a = smooth(seg(e, 0, 0.3)), b = smooth(seg(e, 0.3, 1)); return { p: [0, -60 * b, 40 * a + 170 * b], a: fadeFrom(e, 0.6) }; } },
      psu: { explode: [0, 0, -140], path: e => ({ p: [0, 0, -230 * smooth(e)], a: fadeFrom(e, 0.5) }) },
      ram: { explode: [0, 0, 115], path: e => ({ p: [0, 0, 95 * smooth(e)], a: fadeFrom(e, 0.5) }) },
      cpu: { explode: [0, 0, 80], path: e => ({ p: [0, 0, 85 * smooth(e)], a: fadeFrom(e, 0.5) }) }
    };
    const anim = {};
    function linear(key) {
      const g = layers[key];
      const base = g.position.clone();
      const spec = PATHS[key];
      anim[key] = {
        group: g, ms: spec.ms,
        apply(e, ease) {
          let r;
          if (e < 0) { const k = ease(-e); r = { p: spec.explode.map(v => v * k), a: 1 }; } else r = spec.path(Math.min(e, 1));
          g.position.set(base.x + r.p[0] * S, base.y + r.p[1] * S, base.z + r.p[2] * S);
          setAlpha(key, r.a, g);
        }
      };
    }
    Object.keys(PATHS).forEach(linear);
    // SSD: (A) se levanta el disipador si lo hay, (B) el SSD gira 20° por su conector, (C) sale hacia atrás y
    // (D) el disipador vuelve a su sitio (es de la placa)
    function m2(key, hs) {
      const g = layers[key];
      const base = g.position.clone();
      const hsBase = hs ? hs.position.clone() : null;
      const tilt = THREE.MathUtils.degToRad(20);
      anim[key] = {
        group: g, ms: 1100,
        apply(e, ease) {
          let ry = 0, out = 0, lift = 0, hsLift = 0, a = 1;
          if (e < 0) {
            const k = ease(-e);
            lift = 40 * k;
            hsLift = 75 * k;
          } else {
            hsLift = hs ? 30 * smooth(seg(e, 0, 0.15)) * (1 - smooth(seg(e, 0.85, 1))) : 0;
            ry = tilt * smooth(seg(e, hs ? 0.15 : 0, 0.45));
            out = 45 * smooth(seg(e, 0.45, 0.8));
            a = 1 - smooth(seg(e, 0.6, 0.8));
          }
          g.rotation.y = ry;
          g.position.set(base.x - Math.cos(ry) * out * S, base.y, base.z + (Math.sin(ry) * out + lift) * S);
          if (hs) hs.position.set(hsBase.x, hsBase.y, hsBase.z + hsLift * S);
          setAlpha(key, a, g);
        }
      };
    }
    m2('m2a', layers.m2hs);
    m2('m2b', null);
    // Placa: 0 → 1 a la mesa (delante de la caja), 1 → 2 se quita; -1 vista explosionada
    (function board() {
      const g = layers.mb;
      const base = g.position.clone();
      anim.mb = {
        group: g, ms: 1000,
        apply(e, ease) {
          let p = [0, 0, 0], a = 1;
          if (e < 0) { const k = ease(-e); p = [0, 0, 60 * k]; } else {
            const k = smooth(seg(e, 0, 1));
            p = [0, -20 * k, 300 * k + 60 * smooth(seg(e, 1, 2))];
            a = 1 - smooth(seg(e, 1, 2));
          }
          g.position.set(base.x + p[0] * S, base.y + p[1] * S, base.z + p[2] * S);
          setAlpha('mb', a, g);
        }
      };
    })();

    // ----- Estado → destino de cada capa -----
    function targets() {
      const t = {};
      const step = state.exploded ? N : state.step;
      STEP_KEYS.forEach((keys, i) => keys.forEach(k => { t[k] = i < step ? 0 : 1; }));
      if (step <= MB_STEP) t.mb = step > 0 ? 1 : 2;
      t.front = state.frontOff ? 1 : 0;
      if (state.glassOff && t.glass === 0) t.glass = 1;
      if (state.exploded) {
        KEYS.forEach(k => { t[k] = -1; });
        t.cables = 1;
        if (state.glassOff) t.glass = 1;
        if (state.frontOff) t.front = 1;
      }
      return t;
    }
    // Visible según el destino (lo que se va ya no se puede elegir)
    function shown(id) {
      if (id === 'cables' && !state.cables) return false;
      const key = KEY_OF[id];
      if (!key) return true;
      const to = anim[key].to === undefined ? 0 : anim[key].to;
      return key === 'mb' ? to <= 1 : to <= 0;
    }

    // ----- RGB -----
    const rgbColor = new THREE.Color();
    const COLORS = { white: 0xf2f4f7, red: 0xff2d3d, green: 0x2dff7a, blue: 0x2d7bff, purple: 0xa34dff };
    function applyRgb(accent, look) {
      fill.intensity = look.key * (ctx.isLight() ? 0.35 : 0.5);
      if (state.rgbColor === 'accent') rgbColor.copy(accent);
      else rgbColor.set(COLORS[state.rgbColor] || 0xffffff);
      const glow = ctx.isLight() ? 1.2 : 2.2;
      RGB_MATS.forEach(m => {
        m.color.set(state.rgb ? 0xffffff : 0xd9dde2).multiplyScalar(state.rgb ? 0.35 : 0.55);
        if (state.rgb) m.color.lerp(rgbColor, 0.5);
        m.userData.emissive.copy(state.rgb ? rgbColor : new THREE.Color(0x000000));
        m.userData.glow = state.rgb ? glow : 0;
      });
    }

    // ----- Animación continua: ventiladores y flechas del aire -----
    function animate(delta) {
      spinners.forEach(f => { f.spin.rotation.y += delta * f.speed; });
      if (state.airflow) {
        flowTime += delta;
        updateArrows();
      }
    }

    // ----- Vistas -----
    const mid = [0, (H / 2) * S, 0];
    const VIEWS = {
      front: { target: mid, dir: [1, 0.14, 0.04], radius: 7.4 },
      side: { target: mid, dir: [0.04, 0.12, 1], radius: 7.6 },
      back: { target: mid, dir: [-1, 0.14, -0.04], radius: 7.4 },
      top: { target: mid, dir: [0.06, 1, 0.16], radius: 7.2 },
      inside: { target: P(BX(sx) + 20, BY(sy) - 40, FACE + 30), dir: [0.5, 0.05, 1], dist: 4.4 },
      bench: { target: P(BX(122), BY(152) - 20, FACE + 300), dir: [0.2, 0.25, 1], radius: 4.8 },
      psu: { target: P(110, 60, 160), dir: [0.6, 0.45, 1], radius: 4.2 },
      hdd: { target: P(350, 30, 60), dir: [0.45, 0.5, -1], radius: 4.4 },
      gpu: { target: P(160, 200, 120), dir: [0.3, -0.25, 1], radius: 5.5 }
    };
    // Vista de cada paso del montaje (null: la de inicio)
    function stepView(step) {
      const id = step > 0 ? STEPS[step - 1].id : null;
      if (!id || ['cpu', 'ram', 'm2a', 'm2b'].includes(id)) return step === 0 ? null : VIEWS.bench;
      if (id === 'psu') return VIEWS.psu;
      if (id === 'hdd') return VIEWS.hdd;
      if (id === 'gpu') return VIEWS.gpu;
      return null;
    }

    // ----- API para la página -----
    let core = null;
    let sequence = null;
    const api = {
      N, views: VIEWS, stepView,
      get: () => ({ ...state }),
      // Cambia el estado; instant: sin animación (también con «reducir movimiento»)
      set(partial, instant) {
        Object.assign(state, partial);
        allMats.forEach(refresh);
        layers.cablesOn.visible = state.cables;
        layers.airflow.visible = state.airflow;
        if (state.airflow) updateArrows();
        if (core) {
          core.setTargets(targets(), instant);
          core.relight();
        }
      },
      // Monta o desmonta paso a paso hasta `to` (0 = desmontado, N = montado); cada paso espera al anterior
      run(to, { onStep, onDone } = {}) {
        api.stop();
        const token = {};
        sequence = token;
        const next = () => {
          if (sequence !== token) return;
          if (state.step === to) { sequence = null; if (onDone) onDone(); return; }
          const step = state.step + (to > state.step ? 1 : -1);
          api.set({ step, exploded: false });
          if (onStep) onStep(step);
          const wait = () => {
            if (sequence !== token) return;
            if (core && core.moving()) setTimeout(wait, 60);
            else setTimeout(next, 120);
          };
          setTimeout(wait, 60);
        };
        next();
      },
      stop() { sequence = null; },
      running: () => !!sequence,
      view(name, instant) { if (core) core.view(name ? VIEWS[name] || name : null, instant); }
    };

    return {
      anim, shown, api,
      targets: () => targets(),
      focusDir: { case: [0.55, 0.35, 1], glass: [0.3, 0.2, 1], front: [1, 0.2, 0.3], fans: [1, 0.25, 0.6], psu: [0.6, 0.45, 1], mb: [0.15, 0.12, 1], cpu: [0.3, 0.25, 1], aio: [0.45, 0.35, 1], ram: [0.7, 0.3, 1], m2a: [0.2, 0.35, 1], m2b: [0.2, 0.35, 1], gpu: [0.3, -0.3, 1], hdd: [0.45, 0.5, -1], cables: [0.2, 0.25, 1] },
      animate,
      onLighting: applyRgb,
      pickThrough: () => (state.xray ? ['glass', 'case', 'front'] : ['glass']),
      connect(c) {
        core = c;
        api.set({});
      }
    };
  }

  // Textos y fichas de las piezas: los da js/mypc.js (window.MyPC), que se carga antes
  const MyPC = () => window.MyPC || {};
  window.LEARN_MODELS = window.LEARN_MODELS || {};
  window.LEARN_MODELS.pc = {
    ui: {
      parts: Object.fromEntries(MYPC_VIEW_PARTS.map(id => [id, []])),
      examples: [], partLayer: {}, firstLayer: 'pc', partDefault: null,
      title: id => (MyPC().partTitle ? MyPC().partTitle(id) : id),
      desc: id => (MyPC().partDesc ? MyPC().partDesc(id) : ''),
      rows: id => (MyPC().partRows ? MyPC().partRows(id) : []),
      extra: id => (MyPC().partExtra ? MyPC().partExtra(id) : ''),
      stat: () => '', val: () => '', note: () => ''
    },
    // Cámara de inicio (desde delante, a la izquierda y arriba: se ve el cristal), sin giro automático
    scene: { cameraHome: [11.5, 5.8, 18.3], radius: 12, groupY: -(H / 2) * S, floorY: -(H / 2) * S - 0.02, portrait: 1.15, portraitMax: 2.3, spin: false },
    layers: { case: null, side: null, glass: null, front: null, psu: null, mb: null, cpu: 'mb', ram: 'mb', m2a: 'mb', m2hs: 'mb', m2b: 'mb', aio: null, gpu: null, hdd: null, cablesOn: null, cables: 'cablesOn', airflow: null },
    base: 'case',
    layerOf: { case: 'case', fans: 'case', glass: 'glass', front: 'front', psu: 'psu', mb: 'mb', cpu: 'cpu', ram: 'ram', m2a: 'm2a', m2b: 'm2b', aio: 'aio', gpu: 'gpu', hdd: 'hdd', cables: 'cables' },
    fades: MYPC_VIEW_PARTS,
    // El visor va dentro de la página (no a pantalla completa): la barra no lo tapa
    overlays: ['part-info-panel'],
    build
  };
})();
