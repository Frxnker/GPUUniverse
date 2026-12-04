// ===== MI PC EN 3D (pages/my-pc.html) =====
// Modelo de la torre completa para el visor de js/learn-3d.js, que lo recibe en window.LEARN_MODELS.pc (este
// archivo se carga antes que él y solo en esta página). Todo es procedural, a escala real (1 unidad = 40 mm) y
// con las medidas de los fabricantes de js/data-mypc.js. Lo que puede chocar (radiador, ventiladores, tubos,
// memoria, conectores de la placa) se coloca con mypcLayout(), la misma geometría que comprueban las pruebas.
// Sin logotipos ni diseños copiados: formas y colores parecidos y los nombres solo en el panel de la pieza. Lo
// que las fichas no dan (posiciones dentro de la caja, número de aspas, forma de los disipadores…) es una
// aproximación para el dibujo y no se muestra como dato.
// Coordenadas en mm de la caja: X desde la trasera (0) hacia el frontal (453), Y desde el suelo (0) hacia
// arriba (466) y Z desde el lateral opaco (0) hacia el cristal (230). En la escena: +x frontal, +y arriba, +z cristal.
// Cada pieza que se monta tiene su capa (grupo) y su animación: e = 0 montada, e = 1 quitada (sale por su camino
// real y se desvanece), e = -1 vista explosionada. La placa tiene además e = 1 «en la mesa» (fuera de la caja,
// donde se le ponen la CPU, la memoria y los SSD) y e = 2 quitada.
// Rendimiento: lo estático de cada pieza se funde en una malla por material (pocas llamadas de dibujo); lo que se
// repite (aspas, aletas, pines, LED, tornillos) va en InstancedMesh. En equipos modestos se construye con menos
// detalle; si el visor va lento baja la resolución de las sombras y de la imagen, pero no oculta nada.
// Lo que es opaco se dibuja opaco (con profundidad) mientras la pieza está entera, se vea desde donde se vea:
// solo pasa a transparente mientras se desvanece (setOpacity de learn-3d.js). Rejillas y filtros recortan sus
// agujeros con alphaTest. Cristal, flechas y halos son translúcidos y se dibujan después, en un orden fijo.
(function () {
  if (typeof MYPC_BOARD === 'undefined' || typeof MYPC_CASE === 'undefined' || typeof mypcLayout !== 'function') return;

  const S = 1 / 40;
  const [L, W, H] = MYPC_CASE.size;
  const P = (X, Y, Z) => [(X - L / 2) * S, Y * S, (Z - W / 2) * S];
  const LY = mypcLayout();
  const PL = MYPC_PLACE;
  // Placa: borde trasero (lado de la E/S) en X = 20, borde de arriba en Y = 410 y su cara en Z = 35
  const BX0 = PL.board.x0, BY0 = PL.board.top, FACE = PL.board.face;
  const BX = bx => BX0 + bx, BY = by => BY0 - by;
  const LAY = MYPC_BOARD.layout;
  const STEPS = MYPC_STEPS;
  const N = STEPS.length;
  // Capas que se mueven en cada paso del montaje (al cerrar la caja se ponen los dos laterales)
  const STEP_KEYS = STEPS.map(s => (s.id === 'glass' ? ['glass', 'side'] : s.parts));
  const MB_STEP = STEPS.findIndex(s => s.id === 'mb');
  const KEYS = ['glass', 'side', 'front', 'cables', 'gpu', 'hdd', 'aio', 'sp120', 'lnc', 'mb', 'psu', 'ram', 'm2a', 'm2b', 'cpu'];
  // Capa animada de cada pieza del visor (la caja y su ventilador trasero no se mueven)
  const KEY_OF = { glass: 'glass', front: 'front', cables: 'cables', gpu: 'gpu', hdd: 'hdd', aio: 'aio', sp120: 'sp120', lnc: 'lnc', mb: 'mb', psu: 'psu', ram: 'ram', m2a: 'm2a', m2b: 'm2b', cpu: 'cpu' };
  const XRAY = 0.12;
  const clamp01 = k => Math.min(1, Math.max(0, k));
  const seg = (e, a, b) => clamp01((e - a) / (b - a));
  const smooth = k => k * k * (3 - 2 * k);
  const fadeFrom = (e, a) => 1 - smooth(seg(e, a, 1));

  // Estado de la vista (lo cambia la página con api.set)
  const EFFECTS = ['static', 'breathing', 'rainbow', 'wave'];
  const state = { step: N, exploded: false, glassOff: false, frontOff: false, xray: false, cables: true, airflow: false, rgb: true, rgbColor: 'accent', rgbEffect: 'static' };

  function build(ctx) {
    const { THREE, mat, add, addStatic, box, rbox, roundRect, circle, layers, Q, lowPower, isLight, rand, setOpacity, fadeShader } = ctx;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const V2 = (x, y) => new THREE.Vector2(x, y);
    const at = (X, Y, Z) => V(...P(X, Y, Z));
    // Detalle alto en escritorio; en móviles y equipos modestos, menos segmentos y sin los detalles finos
    const HI = !lowPower;
    const SEG = HI ? 28 : 16;

    // ===== GEOMETRÍA =====
    const M4 = new THREE.Matrix4(), ONE = V(1, 1, 1);
    const quat = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    const mtx = (pos, q, s) => new THREE.Matrix4().compose(pos, q || new THREE.Quaternion(), s || ONE);

    // Caja entre dos esquinas (mm de la caja); r: radio de las esquinas (mm)
    function boxAt(x0, x1, y0, y1, z0, z1, r = 0) {
      const sx = (x1 - x0) * S, sy = (y1 - y0) * S, sz = (z1 - z0) * S;
      const g = r ? rbox(sx, sy, sz, Math.min(r * S, Math.min(sx, sy, sz) / 2.01)) : box(sx, sy, sz);
      return g.translate(...P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    }
    // Cilindro con su eje en x, y o z, centrado en (X, Y, Z); rTop: radio del extremo positivo
    function cylAt(X, Y, Z, r, h, axis = 'y', segs = SEG, rTop = r) {
      const g = new THREE.CylinderGeometry(rTop * S, r * S, h * S, segs);
      if (axis === 'x') g.rotateZ(-Math.PI / 2);
      if (axis === 'z') g.rotateX(Math.PI / 2);
      return g.translate(...P(X, Y, Z));
    }
    // Orienta una geometría local: sus ejes x, y, z pasan a los de la caja indicados y su origen a `origin` (mm)
    const AX = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };
    function orient(g, axes, origin) {
      const [a, b, c] = axes.map(k => V(...AX[k]));
      return g.applyMatrix4(M4.makeBasis(a, b, c).setPosition(V(...P(...origin))));
    }
    // Extruye una forma 2D (mm) `depth` mm en su z local
    function extr(shape, depth, bevel = 0, curve = HI ? 10 : 5) {
      return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: curve }).scale(S, S, S);
    }
    // Prisma: un perfil en coordenadas de la caja (mm) extruido a lo largo de un eje, de `from` a `to`.
    // Eje x: perfil (y, z); eje y: perfil (z, x); eje z: perfil (x, y)
    const PRISM = { x: [['+y', '+z', '+x'], o => [o, 0, 0]], y: [['+z', '+x', '+y'], o => [0, o, 0]], z: [['+x', '+y', '+z'], o => [0, 0, o]] };
    function prism(shape, axis, from, to, bevel = 0) {
      const [axes, origin] = PRISM[axis];
      return orient(extr(shape, to - from, bevel), axes, origin(from));
    }
    // Formas: rectángulo redondeado (Shape) y huecos (Path)
    const rr = (a0, b0, a1, b1, r = 0.3) => roundRect(new THREE.Shape(), a0, b0, a1, b1, Math.max(r, 0.3));
    const hole = (a0, b0, a1, b1, r = 0.3) => roundRect(new THREE.Path(), a0, b0, a1, b1, Math.max(r, 0.3));
    const holed = (shape, ...paths) => { shape.holes.push(...paths); return shape; };
    // Perfil de disipador: base de u0 a u1 (ancho) y de h0 a h1 (alto), con ranuras de `depth` cada `pitch` mm
    // en la cara de arriba. swap: el perfil va como (alto, ancho)
    function finShape(u0, u1, h0, h1, depth, pitch, swap = false) {
      const pts = [];
      const pt = (u, h) => pts.push(swap ? V2(h, u) : V2(u, h));
      pt(u0, h0); pt(u1, h0); pt(u1, h1);
      const n = Math.max(1, Math.floor((u1 - u0 - 4) / pitch));
      const gap = pitch * 0.45;
      for (let i = n - 1; i >= 0; i--) {
        const s1 = u0 + 2 + i * pitch + (pitch + gap) / 2, s0 = s1 - gap;
        pt(s1, h1); pt(s1, h1 - depth); pt(s0, h1 - depth); pt(s0, h1);
      }
      pt(u0, h1);
      return new THREE.Shape(pts);
    }

    // ----- Cubos: lo estático se funde por capa, pieza y material -----
    // opts: layer (si no es la de la pieza), detail (en equipos modestos no se construye) y shadow (proyecta
    // sombra en el suelo)
    const bins = new Map();
    function put(part, material, geometry, opts = {}) {
      if (opts.detail && !HI) { geometry.dispose(); return; }
      const key = `${opts.layer || ''}|${part}|${material.uuid}|${opts.detail ? 1 : 0}|${opts.shadow ? 1 : 0}`;
      let b = bins.get(key);
      if (!b) bins.set(key, b = { part, material, layer: opts.layer || null, detail: !!opts.detail, shadow: !!opts.shadow, geos: [] });
      b.geos.push(geometry);
    }
    const part = (id, material, x0, x1, y0, y1, z0, z1, r = 0, opts) => put(id, material, boxAt(x0, x1, y0, y1, z0, z1, r), opts);
    // En coordenadas de la placa: bx, by en mm de su plano y dz, altura sobre su cara
    const onBoard = (id, material, bx0, bx1, by0, by1, dz0, dz1, r = 0, opts) => part(id, material, BX(bx0), BX(bx1), BY(by1), BY(by0), FACE + dz0, FACE + dz1, r, opts);
    // Una geometría con su pieza y su capa; sin pieza es decoración (no se puede elegir)
    function reg(id, mesh, layer, opts = {}) {
      if (id) {
        add(id, mesh);
        if (layer) layers[layer].add(mesh);
      } else addStatic(mesh, [0, 0, 0], layer || 'case');
      mesh.userData.shadow = !!opts.shadow;
      return mesh;
    }
    // Funde las geometrías de cada cubo (posición, normal y uv; con índice)
    function merge(geos) {
      let nv = 0, ni = 0;
      geos.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let v = 0, i = 0;
      geos.forEach(g => {
        const a = g.attributes, n = a.position.count;
        pos.set(a.position.array, v * 3);
        if (a.normal) nor.set(a.normal.array, v * 3);
        if (a.uv) uv.set(a.uv.array, v * 2);
        if (g.index) { const s = g.index.array; for (let k = 0; k < s.length; k++) idx[i + k] = s[k] + v; i += s.length; } else { for (let k = 0; k < n; k++) idx[i + k] = v + k; i += n; }
        v += n;
        g.dispose();
      });
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      out.setIndex(new THREE.BufferAttribute(idx, 1));
      out.computeBoundingSphere();
      return out;
    }
    function flush() {
      bins.forEach(b => reg(b.part, new THREE.Mesh(merge(b.geos), b.material), b.layer, b));
      bins.clear();
    }
    // InstancedMesh: una sola llamada de dibujo para lo que se repite (matrices en coordenadas de la escena)
    function inst(id, geometry, material, matrices, opts = {}) {
      if (opts.detail && !HI) return null;
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      if (opts.colors) matrices.forEach((m, i) => mesh.setColorAt(i, opts.colors));
      mesh.computeBoundingSphere();
      return reg(id, mesh, opts.layer, opts);
    }

    // Barrido de un perfil a lo largo de una curva por puntos (mm): tubo de radio r o cinta plana de ancho w y
    // grosor t con `wires` hilos (v de la textura). Marco sin giros que empieza con la cara plana hacia `up`; u de
    // la textura en mm / period
    function sweep(points, { r = 0, w = 0, t = 0, wires = 1, up = [0, 0, 1], period = 8, radial = HI ? 10 : 6 }) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => at(...p)), false, 'centripetal');
      const len = curve.getLength() / S;
      const n = Math.max(8, Math.min(HI ? 140 : 60, Math.round(len / (HI ? 3.5 : 8))));
      const pts = curve.getSpacedPoints(n);
      // Anillo del perfil: [x (a lo ancho), y (normal), nx, ny, v] y pares de vértices que forman caras
      const ring = [], pairs = [];
      if (r) {
        for (let k = 0; k <= radial; k++) { const a = (k / radial) * Math.PI * 2; ring.push([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a), k / radial]); }
        for (let k = 0; k < radial; k++) pairs.push([k, k + 1]);
      } else {
        const hw = w / 2, ht = t / 2;
        ring.push([hw, -ht, 1, 0, 0], [hw, ht, 1, 0, 0.25], [hw, ht, 0, 1, 0], [-hw, ht, 0, 1, wires], [-hw, ht, -1, 0, 0], [-hw, -ht, -1, 0, 0.25], [-hw, -ht, 0, -1, 0], [hw, -ht, 0, -1, wires]);
        pairs.push([0, 1], [2, 3], [4, 5], [6, 7]);
      }
      const R = ring.length;
      const pos = new Float32Array((n + 1) * R * 3), nor = new Float32Array((n + 1) * R * 3), uv = new Float32Array((n + 1) * R * 2);
      let Nv = V(...up).normalize();
      const T = V(0, 0, 0), B = V(0, 0, 0), tmp = V(0, 0, 0);
      for (let i = 0; i <= n; i++) {
        curve.getTangentAt(i / n, T);
        tmp.copy(Nv).addScaledVector(T, -Nv.dot(T));
        if (tmp.lengthSq() < 1e-8) tmp.set(Math.abs(T.y) < 0.9 ? 0 : 1, Math.abs(T.y) < 0.9 ? 1 : 0, 0).addScaledVector(T, -T.y);
        Nv = tmp.normalize().clone();
        B.crossVectors(T, Nv);
        const u = ((i / n) * len) / period;
        ring.forEach(([x, y, nx, ny, v], k) => {
          const o = (i * R + k) * 3;
          pos[o] = pts[i].x + (B.x * x + Nv.x * y) * S;
          pos[o + 1] = pts[i].y + (B.y * x + Nv.y * y) * S;
          pos[o + 2] = pts[i].z + (B.z * x + Nv.z * y) * S;
          nor[o] = B.x * nx + Nv.x * ny; nor[o + 1] = B.y * nx + Nv.y * ny; nor[o + 2] = B.z * nx + Nv.z * ny;
          uv[(i * R + k) * 2] = u; uv[(i * R + k) * 2 + 1] = v;
        });
      }
      const index = [];
      for (let i = 0; i < n; i++) {
        pairs.forEach(([a, b]) => {
          const A = i * R + a, Bv = i * R + b, A2 = A + R, B2 = Bv + R;
          index.push(A, A2, Bv, A2, B2, Bv);
        });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      return g;
    }

    // ===== TEXTURAS (CanvasTexture, a la resolución de Q.texScale) =====
    const TEX = Q.texScale;
    function canvas(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(2, Math.round(w));
      c.height = Math.max(2, Math.round(h));
      return [c, c.getContext('2d')];
    }
    function tex(c, { srgb = false, repeat = null, fine = false } = {}) {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.repeat.set(...repeat);
      if (fine) t.anisotropy = Q.anisotropy;
      return t;
    }
    const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
    // Agujeros (blanco = chapa, negro = agujero): alphaMap de rejillas y filtros
    function holes(size, r, hex = true, n = 4) {
      const [c, g] = canvas(size, size);
      g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
      g.fillStyle = '#000';
      const step = size / n;
      for (let row = -1; row <= n; row++) for (let col = -1; col <= n; col++) {
        const x = col * step + (hex && row % 2 ? step / 2 : 0), y = row * step;
        g.beginPath(); g.arc(x, y, r * size, 0, Math.PI * 2); g.fill();
      }
      return tex(c, { fine: true });
    }
    // Triángulos alternos: la malla de chapa del frontal
    function triangles(size) {
      const [c, g] = canvas(size, size);
      g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
      g.fillStyle = '#000';
      const n = 4, s = size / n, k = 0.62;
      for (let r = 0; r < n; r++) for (let i = -1; i <= n * 2; i++) {
        const x = (i * s) / 2, y = r * s, upT = (r + i) % 2 === 0;
        const v = upT ? [[x, y + s], [x + s / 2, y], [x + s, y + s]] : [[x, y], [x + s, y], [x + s / 2, y + s]];
        const cx = (v[0][0] + v[1][0] + v[2][0]) / 3, cy = (v[0][1] + v[1][1] + v[2][1]) / 3;
        g.beginPath();
        v.forEach(([px, py], j) => (j ? g.lineTo : g.moveTo).call(g, cx + (px - cx) * k, cy + (py - cy) * k));
        g.fill();
      }
      return tex(c, { fine: true });
    }
    // Aletas finas y tubos del radiador: líneas verticales oscuras sobre aluminio y una banda por tubo
    function radiatorTex(size) {
      const [c, g] = canvas(size, size);
      g.fillStyle = '#4a5057'; g.fillRect(0, 0, size, size);
      g.fillStyle = '#16181b';
      const n = 16;
      for (let i = 0; i < n; i++) g.fillRect((i * size) / n, 0, size / n / 2.2, size);
      g.fillStyle = '#23262a'; g.fillRect(0, size * 0.78, size, size * 0.22);
      return tex(c, { srgb: true, fine: true });
    }
    // Rayas (aletas de la gráfica)
    function stripes(size, dark, light, n = 8) {
      const [c, g] = canvas(size, size);
      g.fillStyle = light; g.fillRect(0, 0, size, size);
      g.fillStyle = dark;
      for (let i = 0; i < n; i++) g.fillRect((i * size) / n, 0, size / n / 2, size);
      return tex(c, { srgb: true, fine: true });
    }
    // Trenzado: funda de los tubos del AIO y de los cables de los ventiladores
    function braid(size, base, line) {
      const [c, g] = canvas(size, size);
      g.fillStyle = base; g.fillRect(0, 0, size, size);
      g.strokeStyle = line; g.lineWidth = size / 14;
      for (let i = -size; i <= size * 2; i += size / 4) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + size, size); g.stroke();
        g.beginPath(); g.moveTo(i + size, 0); g.lineTo(i, size); g.stroke();
      }
      return tex(c, { srgb: true });
    }
    // Cable plano: un hilo por unidad de v (claro en el centro, oscuro en la unión con el siguiente)
    function wire(size) {
      const [c, g] = canvas(4, size);
      const grd = g.createLinearGradient(0, 0, 0, size);
      [['#020203', 0], ['#17191c', 0.18], ['#2c2f34', 0.5], ['#17191c', 0.82], ['#020203', 1]].forEach(([col, k]) => grd.addColorStop(k, col));
      g.fillStyle = grd; g.fillRect(0, 0, 4, size);
      return tex(c, { srgb: true });
    }
    // Halo: degradado radial (alfa)
    function radial(size) {
      const [c, g] = canvas(size, size);
      const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      [[0, 'rgba(255,255,255,0.9)'], [0.25, 'rgba(255,255,255,0.45)'], [0.6, 'rgba(255,255,255,0.12)'], [1, 'rgba(255,255,255,0)']].forEach(([k, col]) => grd.addColorStop(k, col));
      g.fillStyle = grd; g.fillRect(0, 0, size, size);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    // Brillo de las aspas: de la luz del buje (u = 0) a la punta (u = 1)
    function ramp(size) {
      const [c, g] = canvas(size, 2);
      const grd = g.createLinearGradient(0, 0, size, 0);
      [[0, '#ffffff'], [0.35, '#9a9a9a'], [1, '#1c1c1c']].forEach(([k, col]) => grd.addColorStop(k, col));
      g.fillStyle = grd; g.fillRect(0, 0, size, 2);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    // Blanco liso: los LED sin degradado llevan también un mapa de emisión, así comparten programa con las aspas
    function white() {
      const [c, g] = canvas(2, 2);
      g.fillStyle = '#fff'; g.fillRect(0, 0, 2, 2);
      return new THREE.CanvasTexture(c);
    }
    // Placa base: pistas, planos de cobre, vías y serigrafía (contornos y nombres de los conectores, sin marcas)
    function boardTexture() {
      const [bh, bw] = MYPC_BOARD.size;
      const k = HI ? 2.2 : 1.2;
      const [c, g] = canvas(bw * k, bh * k);
      g.scale(k, k);
      g.fillStyle = '#15181b'; g.fillRect(0, 0, bw, bh);
      g.fillStyle = '#191d20';
      for (let i = 0; i < 16; i++) g.fillRect(rand() * bw, rand() * bh, 10 + rand() * 40, 6 + rand() * 30);
      g.strokeStyle = '#232a2e'; g.lineWidth = 0.35;
      for (let i = 0; i < (HI ? 320 : 140); i++) {
        let x = rand() * bw, y = rand() * bh;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 3; s++) {
          const d = 4 + rand() * 22, dir = Math.floor(rand() * 8) * (Math.PI / 4);
          x += Math.cos(dir) * d; y += Math.sin(dir) * d;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.fillStyle = '#2a3035';
      for (let i = 0; i < (HI ? 500 : 200); i++) { g.beginPath(); g.arc(rand() * bw, rand() * bh, 0.35, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(214,219,224,0.7)'; g.fillStyle = 'rgba(214,219,224,0.78)';
      g.lineWidth = 0.35;
      g.font = '2.4px sans-serif'; g.textBaseline = 'middle';
      const label = (txt, x, y, align = 'center') => { g.textAlign = align; g.fillText(txt, x, y); };
      const outline = (x0, y0, x1, y1) => g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ['DIMMA1', 'DIMMA2', 'DIMMB1', 'DIMMB2'].forEach(id => { const x = LAY.dimms[id]; outline(x - 4, LAY.dimms.top - 2, x + 4, LAY.dimms.bottom + 2); });
      label('DIMMA1  A2  B1  B2', 196, LAY.dimms.bottom + 5);
      Object.entries(LAY.pcie).forEach(([id, y]) => { if (id.startsWith('PCI')) { outline(LAY.pcie.x0 - 2, y - 5, LAY.pcie.x1 + 2, y + 5); label(id, LAY.pcie.x1 + 10, y); } });
      Object.entries(LAY.m2).forEach(([id, p]) => { outline(p.x - 82, p.y - 12, p.x + 2, p.y + 12); label(id, p.x - 40, p.y + 15); });
      const [sx, sy] = LAY.socket;
      outline(sx - 27, sy - 33, sx + 27, sy + 33);
      label('LGA1700', sx, sy + 37);
      Object.entries({ ...LAY.fanHeaders, ...LAY.usb, ...LAY.rgb, ...LAY.panel }).forEach(([id, [x, y]]) => {
        outline(x - 6, y - 3.5, x + 6, y + 3.5);
        label(id, x, y + (y > 280 ? -6 : 6));
      });
      outline(LAY.atx[0] - 1, LAY.atx[1] - 1, LAY.atx[2] + 1, LAY.atx[3] + 1);
      label('ATX_PWR1', LAY.atx[0] - 10, (LAY.atx[1] + LAY.atx[3]) / 2);
      outline(LAY.sata[0] - 1, LAY.sata[1] - 1, LAY.sata[2] + 1, LAY.sata[3] + 1);
      label('SATA', LAY.sata[0] - 8, (LAY.sata[1] + LAY.sata[3]) / 2);
      label('CPU_PWR1', 56, 17);
      g.beginPath(); g.arc(LAY.battery[0], LAY.battery[1], 11, 0, Math.PI * 2); g.stroke();
      return tex(c, { srgb: true, fine: true });
    }

    const T = {
      // fine (filtros de polvo): agujeros de 0,44 del paso, un 62 % abierto. De lejos el filtro se promedia por
      // debajo del umbral del alphaTest y deja ver los ventiladores; de cerca se ve la malla
      holes: holes(TEX, 0.09), fine: holes(TEX, 0.055, false, 8), slots: holes(TEX, 0.16, false, 2),
      tri: triangles(TEX), rad: radiatorTex(TEX), gpuFins: stripes(TEX, '#24282c', '#8f969d', 8),
      braid: braid(TEX / 2, '#0c0d0f', '#2b2e33'), sleeve: braid(TEX / 2, '#08090a', '#202327'), wire: wire(32),
      glowRadial: radial(TEX), ramp: ramp(64), board: boardTexture(), white: white()
    };

    // ===== MATERIALES =====
    // Las LED: el color de cada copia (instanceColor) da el del brillo (emissive), no el de la superficie
    const ledMats = [];
    function ledShader(shader) {
      fadeShader(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\n\ttotalEmissiveRadiance *= vColor.rgb;\n#endif');
    }
    function ledMat(id, base, rough = 0.35, extra = {}, k = 1) {
      const m = mat(id, base, rough, 0, { emissiveMap: T.white, ...extra });
      m.emissive.set(0xffffff);
      m.userData.emissive = m.emissive.clone();
      m.userData.glow = 0;
      m.userData.k = k;
      m.userData.base = new THREE.Color(base);
      m.onBeforeCompile = ledShader;
      ledMats.push(m);
      return m;
    }
    const M = {
      // Caja
      steel: mat('case', 0x121416, 0.55, 0.45),
      steelIn: mat('case', 0x1a1d20, 0.7, 0.35),
      plastic: mat('case', 0x1c1f22, 0.8, 0.05),
      rubber: mat('case', 0x0a0b0c, 0.95, 0),
      metalCase: mat('case', 0x8a9096, 0.35, 0.8),
      screw: mat('case', 0x7b8187, 0.35, 0.85),
      grille: mat('case', 0x15181b, 0.6, 0.4, { alphaMap: rep(T.holes, 14, 14), side: THREE.DoubleSide }),
      filter: mat('case', 0x0d0e10, 0.85, 0.1, { alphaMap: rep(T.fine, 48, 48), side: THREE.DoubleSide }),
      ioPanel: mat('case', 0x0e0f11, 0.6, 0.2),
      port: mat('case', 0x030304, 0.8, 0),
      usbBlue: mat('case', 0x2b5cc9, 0.5, 0),
      sideSteel: mat('case', 0x121416, 0.55, 0.45),
      // Frontal y cristal
      frontFrame: mat('front', 0x111315, 0.6, 0.3),
      frontMesh: mat('front', 0x181b1e, 0.55, 0.5, { alphaMap: rep(T.tri, 11, 23), side: THREE.DoubleSide }),
      frontFilter: mat('front', 0x0b0c0e, 0.85, 0.05, { alphaMap: rep(T.fine, 30, 60), side: THREE.DoubleSide }),
      glass: mat('glass', 0x0c1216, 0.05, 0.1, { opacity: 0.2, depthWrite: false }),
      glassEdge: mat('glass', 0x050607, 0.4, 0.1),
      // Ventilador trasero de serie
      fanFrame: mat('fans', 0x15181a, 0.75, 0.05),
      fanBlade: mat('fans', 0x24282d, 0.6, 0.05),
      // SP120 RGB ELITE: marco negro, aspas translúcidas que ilumina el buje y sus LED
      spFrame: mat('sp120', 0x101113, 0.7, 0.05),
      spHub: mat('sp120', 0x0b0c0d, 0.5, 0.1),
      spBlade: ledMat('sp120', 0x2b2f35, 0.45, { emissiveMap: T.ramp, opacity: 1 }, 0.55),
      spLed: ledMat('sp120', 0xe8eaec, 0.3),
      spScrew: mat('sp120', 0x2a2d31, 0.4, 0.8),
      // Lighting Node CORE
      lncBody: mat('lnc', 0x141517, 0.65, 0.05),
      lncPort: mat('lnc', 0x030304, 0.8, 0),
      lncTape: mat('lnc', 0xd8d4c8, 0.9, 0),
      // Placa base
      pcb: mat('mb', 0xffffff, 0.7, 0.1, { map: T.board }),
      mbHs: mat('mb', 0x34383d, 0.5, 0.6),
      mbHsDark: mat('mb', 0x1b1e22, 0.45, 0.6),
      mbSlot: mat('mb', 0x1f2226, 0.6, 0.05),
      mbLatch: mat('mb', 0x34383d, 0.6, 0.05),
      mbArmor: mat('mb', 0xa4aab0, 0.3, 0.9),
      mbSocket: mat('mb', 0x9aa0a6, 0.35, 0.85),
      mbSocketBody: mat('mb', 0x0f1012, 0.7, 0.05),
      mbConn: mat('mb', 0x0b0c0d, 0.7, 0.05),
      mbPin: mat('mb', 0xd4ad55, 0.3, 0.95),
      mbChip: mat('mb', 0x0c0d0f, 0.45, 0.2),
      mbCap: mat('mb', 0x9aa0a6, 0.35, 0.8),
      mbIo: mat('mb', 0xa6acb2, 0.3, 0.9),
      mbIoBlue: mat('mb', 0x2b5cc9, 0.5, 0),
      mbJack: [0x3c9a4a, 0xd46a9a, 0x4a7fd4].map(c => mat('mb', c, 0.5, 0)),
      mbShield: mat('mb', 0x2a2d31, 0.5, 0.6),
      mbAntenna: mat('mb', 0x0e0f11, 0.8, 0),
      mbBattery: mat('mb', 0xc7ccd1, 0.3, 0.9),
      mbShieldPad: mat('mb', 0x6f757b, 0.8, 0),
      mbPort: mat('mb', 0x030304, 0.8, 0),
      // Procesador
      cpuSub: mat('cpu', 0x1f4a2a, 0.6, 0.2),
      cpuIhs: mat('cpu', 0xc3c7cb, 0.28, 0.95),
      // Memoria: disipador, PCB con sus chips y barra de luz difusa
      ramSpreader: mat('ram', 0x1b1d21, 0.42, 0.65),
      ramTrim: mat('ram', 0x2c3035, 0.35, 0.8),
      ramPcb: mat('ram', 0x101214, 0.7, 0.1),
      ramChip: mat('ram', 0x0b0c0d, 0.45, 0.2),
      ramGold: mat('ram', 0xd4ad55, 0.3, 0.95),
      ramBar: ledMat('ram', 0xe4e6e9, 0.55, {}, 0.5),
      // SSD
      kioxiaPcb: mat('m2a', 0x111315, 0.7, 0.1),
      kioxiaLabel: mat('m2a', 0x1f5fd1, 0.55, 0.05),
      kioxiaChip: mat('m2a', 0x0c0d0f, 0.45, 0.2),
      kioxiaGold: mat('m2a', 0xc9a04a, 0.35, 0.9),
      samsungPcb: mat('m2b', 0x111315, 0.7, 0.1),
      samsungLabel: mat('m2b', 0x15171b, 0.5, 0.1),
      samsungBand: mat('m2b', 0x8c939b, 0.45, 0.3),
      samsungChip: mat('m2b', 0x0c0d0f, 0.45, 0.2),
      samsungGold: mat('m2b', 0xc9a04a, 0.35, 0.9),
      // Gráfica
      gpuShroud: mat('gpu', 0x16181b, 0.5, 0.35),
      gpuAccent: mat('gpu', 0x8a9198, 0.3, 0.85),
      gpuFins: mat('gpu', 0xffffff, 0.45, 0.7, { map: rep(T.gpuFins, 34, 1) }),
      gpuPcb: mat('gpu', 0x0f1113, 0.7, 0.2),
      gpuPlate: mat('gpu', 0x202326, 0.5, 0.6),
      gpuBracket: mat('gpu', 0x9aa0a6, 0.35, 0.85),
      gpuBlade: mat('gpu', 0x1c1f23, 0.6, 0.05),
      gpuHub: mat('gpu', 0x0d0e10, 0.45, 0.2),
      gpuGold: mat('gpu', 0xc9a04a, 0.35, 0.9),
      gpuPipe: mat('gpu', 0x7e8389, 0.4, 0.9),
      gpuPort: mat('gpu', 0x030304, 0.8, 0),
      gpuVent: mat('gpu', 0x8f959b, 0.35, 0.85, { alphaMap: rep(T.slots, 14, 2), side: THREE.DoubleSide }),
      // Refrigeración líquida
      aioBlock: mat('aio', 0x16181b, 0.42, 0.45),
      aioMirror: mat('aio', 0x07080a, 0.22, 0.7),
      aioRing: ledMat('aio', 0xdfe2e6, 0.4, {}, 0.65),
      aioTube: mat('aio', 0xffffff, 0.85, 0.05, { map: rep(T.braid, 1, 1) }),
      aioFitting: mat('aio', 0x2a2d31, 0.35, 0.8),
      aioRad: mat('aio', 0xffffff, 0.5, 0.6, { map: rep(T.rad, 15, 12) }),
      aioTank: mat('aio', 0x121416, 0.5, 0.4),
      aioFanFrame: mat('aio', 0x15181a, 0.75, 0.05),
      aioBlade: mat('aio', 0x262a2f, 0.55, 0.05),
      aioBracket: mat('aio', 0x2c3034, 0.45, 0.7),
      // Fuente
      psuBody: mat('psu', 0x111315, 0.6, 0.35),
      psuPlate: mat('psu', 0x6f767d, 0.4, 0.7),
      psuGrille: mat('psu', 0x1b1e21, 0.55, 0.5, { alphaMap: rep(T.holes, 8, 5), side: THREE.DoubleSide }),
      psuSocket: mat('psu', 0x050607, 0.7, 0.05),
      psuMetal: mat('psu', 0x2a2e33, 0.4, 0.75),
      // Disco duro
      hddBase: mat('hdd', 0x2a2d31, 0.55, 0.6),
      hddTop: mat('hdd', 0xb9bec3, 0.32, 0.9),
      hddLabel: mat('hdd', 0xd8dbde, 0.7, 0),
      hddPcb: mat('hdd', 0x153022, 0.7, 0.1),
      hddChip: mat('hdd', 0x0c0d0f, 0.45, 0.2),
      hddConn: mat('hdd', 0x0b0c0d, 0.7, 0.05),
      hddScrew: mat('hdd', 0x7b8187, 0.35, 0.85),
      tray: mat('hdd', 0x2c3035, 0.8, 0.05),
      // Cables: cintas planas, fundas trenzadas, conectores y peines
      ribbon: mat('cables', 0xffffff, 0.7, 0.05, { map: rep(T.wire, 1, 1) }),
      sleeve: mat('cables', 0xffffff, 0.85, 0.05, { map: rep(T.sleeve, 1, 1) }),
      round: mat('cables', 0x0d0e10, 0.75, 0.05),
      data: mat('cables', 0x111214, 0.6, 0.05),
      plug: mat('cables', 0x050506, 0.7, 0.05),
      comb: mat('cables', 0x1c1e21, 0.6, 0.05)
    };
    T.board.anisotropy = Q.anisotropy;
    // Chapa de la caja y frontal: se ven en transparencia con «Transparencia»
    const XRAY_MATS = [M.steel, M.steelIn, M.plastic, M.metalCase, M.grille, M.filter, M.sideSteel, M.frontFrame, M.frontMesh, M.frontFilter, M.rubber, M.ioPanel];

    // ===== VENTILADORES =====
    // Eje y local (sopla hacia +y local: la entrada mira a +y), centrados en el origen. `facing`: hacia dónde mira la
    // entrada en la caja ('+x' delante y detrás; '-y' los del radiador y los de la gráfica)
    function fanMatrix(pos, facing) {
      const m = new THREE.Matrix4();
      if (facing === '+x') m.makeRotationZ(-Math.PI / 2);
      else if (facing === '-y') m.makeRotationX(Math.PI);
      return m.setPosition(at(...pos));
    }
    const toXZ = g => g.rotateX(-Math.PI / 2);
    // Marco de 120 mm: dos bridas cuadradas con sus agujeros, la pared del tubo, los postes de las esquinas, el
    // soporte del motor con cuatro radios (lado de salida) y el buje. Devuelve { frame, hub } (geometrías locales)
    function fanFrameGeos(size, thick, hubR) {
      const R = size / 2, rb = R - 2.5, fl = 3.2, c = R - 7.5;
      const flange = () => holed(rr(-R, -R, R, R, 6), circle(0, 0, rb), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => circle(a * c, b * c, 2.2)));
      const frame = [
        toXZ(extr(flange(), fl)).translate(0, (thick / 2 - fl) * S, 0),
        toXZ(extr(flange(), fl)).translate(0, (-thick / 2) * S, 0),
        toXZ(extr(holed(new THREE.Shape().absarc(0, 0, rb + 1.6, 0, Math.PI * 2, false), circle(0, 0, rb)), thick - 2 * fl)).translate(0, (-thick / 2 + fl) * S, 0)
      ];
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => frame.push(new THREE.CylinderGeometry(4 * S, 4 * S, (thick - 2 * fl) * S, 10).translate(a * c * S, 0, b * c * S)));
      // Soporte del motor (salida) y sus radios
      frame.push(new THREE.CylinderGeometry(hubR * 0.92 * S, hubR * 0.92 * S, fl * S, SEG).translate(0, (-thick / 2 + fl / 2) * S, 0));
      for (let i = 0; i < 4; i++) {
        const len = rb - hubR * 0.9 + 1;
        frame.push(new THREE.BoxGeometry(len * S, fl * S, 3 * S).translate((hubR * 0.9 + len / 2) * S, (-thick / 2 + fl / 2) * S, 0).rotateY(Math.PI / 4 + (i * Math.PI) / 2));
      }
      const hub = [new THREE.CylinderGeometry(hubR * S, hubR * S, thick * 0.72 * S, SEG).translate(0, thick * 0.08 * S, 0)];
      return { frame, hub };
    }
    // Aspa: forma curvada (la punta se adelanta) con paso que disminuye hacia la punta; u de la textura = 0 en el
    // buje y 1 en la punta (para el brillo de las aspas iluminadas)
    function bladeGeo(R, rHub, n, { chord = 0.8, sweepK = 0.45, pitch = 0.55, thick = 1.2, camber = 0.007 } = {}) {
      const k = HI ? 7 : 4;
      const span = ((Math.PI * 2) / n) * chord;
      const centre = f => sweepK * f * f;
      const half = f => (span / 2) * (0.78 + 0.22 * f);
      const r0 = rHub - 1.5, r1 = R - 1.5;
      const pts = [];
      for (let i = 0; i <= k; i++) { const f = i / k, r = r0 + (r1 - r0) * f, a = centre(f) + half(f); pts.push(V2(r * Math.cos(a), r * Math.sin(a))); }
      for (let i = 1; i < 4; i++) { const a = centre(1) + half(1) - (2 * half(1) * i) / 4; pts.push(V2((R - 0.8) * Math.cos(a), (R - 0.8) * Math.sin(a))); }
      for (let i = k; i >= 0; i--) { const f = i / k, r = r0 + (r1 - r0) * f, a = centre(f) - half(f); pts.push(V2(r * Math.cos(a), r * Math.sin(a))); }
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: thick, bevelEnabled: false, curveSegments: 2 });
      g.translate(0, 0, -thick / 2).rotateX(-Math.PI / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        const r = Math.hypot(x, z), a = Math.atan2(-z, x);
        const f = clamp01((r - rHub) / (R - rHub));
        const t = r * (a - centre(f));
        p.setY(i, p.getY(i) + t * Math.tan(pitch * (1 - 0.35 * f)) - camber * t * t);
        uv.setXY(i, f, 0.5);
      }
      g.scale(S, S, S);
      g.computeVertexNormals();
      return g;
    }
    // Aspas de varios ventiladores iguales en una sola InstancedMesh; cada uno gira a su velocidad (rad/s)
    const spinSets = [];
    const ROT = new THREE.Matrix4(), TMP = new THREE.Matrix4();
    function spinUpdate(set) {
      set.fans.forEach((f, i) => {
        for (let k = 0; k < set.n; k++) {
          ROT.makeRotationY(f.angle + (k / set.n) * Math.PI * 2);
          set.mesh.setMatrixAt(i * set.n + k, TMP.multiplyMatrices(f.base, ROT));
        }
      });
      set.mesh.instanceMatrix.needsUpdate = true;
    }
    function spinSet(id, geo, material, fans, n, layer) {
      const mesh = new THREE.InstancedMesh(geo, material, fans.length * n);
      const set = { mesh, n, fans: fans.map((f, i) => ({ ...f, base: fanMatrix(f.pos, f.facing), angle: i * 0.9 })) };
      spinUpdate(set);
      // Las aspas giran en cada fotograma: sin recorte por frustum (la esfera calculada sirve para elegir la pieza)
      mesh.computeBoundingSphere();
      mesh.frustumCulled = false;
      reg(id, mesh, layer);
      spinSets.push(set);
      return set;
    }
    // Marco y buje de un ventilador, en los cubos de su pieza
    function fanBody(id, pos, facing, { size = 120, thick = 25, hubR = 19, frameMat, hubMat, layer }) {
      const base = fanMatrix(pos, facing);
      const { frame, hub } = fanFrameGeos(size, thick, hubR);
      frame.forEach(g => put(id, frameMat, g.applyMatrix4(base), { layer }));
      hub.forEach(g => put(id, hubMat, g.applyMatrix4(base), { layer }));
      return base;
    }

    // ===== RGB: LED, zonas, luces y halos =====
    // Cada LED: una copia de una InstancedMesh con un material LED, su zona, u (posición a lo largo de la zona) y
    // w (altura en la caja, para la ola). Cada zona suma el color de sus LED: da el de su luz puntual, el de su
    // halo y el de las aspas que ilumina
    const leds = [];
    const ledMeshes = new Set();
    const zones = [];
    function zone(name, key, center, opts = {}) {
      const z = { name, key, center: center.clone(), color: new THREE.Color(), n: 0, blades: [], halos: [], alpha: 0, power: opts.power || 1 };
      zones.push(z);
      return z;
    }
    function addLed(z, mesh, i, u, Y) {
      leds.push({ z, mesh, i, u, w: Y / H });
      z.n++;
      ledMeshes.add(mesh);
    }

    // ===== CAJA (Corsair 4000D AIRFLOW) =====
    const SH = { shadow: true };
    // Patas: base de plástico y taco de goma
    [[22, 78], [375, 431]].forEach(([x0, x1]) => [[14, 44], [186, 216]].forEach(([z0, z1]) => {
      part('case', M.plastic, x0, x1, 4, 12, z0, z1, 4);
      part('case', M.rubber, x0 + 3, x1 - 3, 0, 4, z0 + 3, z1 - 3, 2);
    }));
    // Suelo (con el filtro de la fuente debajo)
    part('case', M.steel, 3, 450, 12, 15, 3, 227, 1, SH);
    part('case', M.filter, 20, 200, 11, 12, 40, 190);
    // Techo: chapa doblada con el hueco de ventilación (rejilla) y el filtro magnético encima
    put('case', M.steel, prism(holed(rr(3, 3, 227, 450, 4), hole(25, 40, 205, 420, 6)), 'y', 462, 466), SH);
    part('case', M.grille, 40, 420, 461, 462, 25, 205);
    put('case', M.plastic, prism(holed(rr(16, 30, 214, 425, 5), hole(22, 36, 208, 419, 3)), 'y', 466, 467.4));
    part('case', M.filter, 36, 419, 466.4, 466.9, 22, 208);
    // Panel de E/S arriba, delante: encendido, reinicio, USB-C, USB-A y audio
    part('case', M.ioPanel, 428, 446, 465.6, 466.4, 62, 170, 2);
    put('case', M.screw, cylAt(437, 466.8, 152, 6.5, 1.6));
    put('case', M.plastic, cylAt(437, 466.6, 132, 3, 1.2));
    part('case', M.port, 432.5, 441.5, 465.9, 466.5, 112, 121, 1.5);
    part('case', M.port, 433, 441, 465.9, 466.5, 90, 103, 0.6);
    part('case', M.usbBlue, 436, 438, 466.0, 466.55, 91.5, 101.5);
    put('case', M.port, cylAt(437, 466.2, 76, 3, 0.8));
    // Trasera: chapa con los huecos de la E/S, el ventilador, las 7 ranuras y la fuente
    const SLOT_Y = i => BY(LAY.pcie.PCI_E1) - i * 20.32;
    const rearHoles = [hole(257, 33, 410, 82, 2), circle(360, 150, 58), hole(18, 40, 96, 190, 3)];
    for (let i = 0; i < MYPC_CASE.slots; i++) rearHoles.push(hole(SLOT_Y(i) - 7.5, 32, SLOT_Y(i) + 7.5, 160, 1));
    put('case', M.steel, prism(holed(rr(15, 3, 455, 227, 2), ...rearHoles), 'x', 0, 3), SH);
    part('case', M.grille, 0.8, 1.4, 302, 418, 92, 208);
    // Tapas de las ranuras libres (las dos primeras las ocupa la gráfica) con sus tornillos
    for (let i = 2; i < MYPC_CASE.slots; i++) {
      part('case', M.metalCase, -0.6, 0.4, SLOT_Y(i) - 9, SLOT_Y(i) + 9, 30, 166);
      part('case', M.port, -0.7, -0.6, SLOT_Y(i) - 2, SLOT_Y(i) + 2, 50, 140, 0, { detail: true });
    }
    const screwGeo = (X, Y, Z, axis, r = 3, h = 2.5) => cylAt(X, Y, Z, r, h, axis, 12);
    for (let i = 0; i < MYPC_CASE.slots; i++) if (i > 1) put('case', M.screw, screwGeo(-1.6, SLOT_Y(i), 162, 'x'), { detail: true });
    // Tornillos de mano de los laterales (atrás, dos por lateral)
    [60, 420].forEach(y => [2, 228].forEach(z => {
      put('case', M.screw, cylAt(-3.5, y, z, 5, 6, 'x', 14));
      put('case', M.screw, cylAt(-0.5, y, z, 3, 2, 'x', 10));
    }));
    // Bandeja de la placa con su hueco de arriba (EPS) y los de la barra de cables; gomas pasacables con su ranura
    put('case', M.steelIn, prism(holed(rr(3, 106, 436, 455, 1), hole(30, 443, 85, 453, 3), hole(272, 140, 294, 260, 4), hole(272, 290, 294, 410, 4), hole(423, 96, 433, 432, 4)), 'z', 25, 27));
    function grommet(axis, a0, b0, a1, b1, from, to, vertical) {
      const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
      const slit = vertical ? hole(ca - 0.7, b0 + 4, ca + 0.7, b1 - 4, 0.5) : hole(a0 + 4, cb - 0.7, a1 - 4, cb + 0.7, 0.5);
      put('case', M.rubber, prism(holed(rr(a0, b0, a1, b1, 3), slit), axis, from, to));
    }
    grommet('z', 30, 443, 85, 453, 25, 28.5, false);
    // Barra de cables: chapa delante de los huecos, con dos aberturas y sus gomas
    put('case', M.steel, prism(holed(rr(268, 106, 298, 455, 2), hole(273, 145, 293, 255, 4), hole(273, 295, 293, 405, 4)), 'z', 27, 30.5));
    grommet('z', 273, 145, 293, 255, 27.5, 30.8, true);
    grommet('z', 273, 295, 293, 405, 27.5, 30.8, true);
    // Cubierta de la fuente: arriba con dos pasacables y en el lado del cristal con rejilla
    put('case', M.steel, prism(holed(rr(27, 3, 227, 410, 2), hole(29, 50, 56, 115, 3), hole(29, 185, 56, 255, 3)), 'y', 103, 106));
    grommet('y', 29, 50, 56, 115, 103.4, 106.6, true);
    grommet('y', 29, 185, 56, 255, 103.4, 106.6, true);
    put('case', M.steel, prism(holed(rr(3, 15, 410, 103, 2), hole(250, 28, 400, 92, 4)), 'z', 224, 227), SH);
    part('case', M.grille, 250, 400, 28, 92, 225, 226);
    // Jaula de discos: paredes, estante y la bandeja de arriba (la de abajo lleva el disco y sale con él)
    part('case', M.steelIn, 296, 299, 15, 100, 36, 196);
    part('case', M.steelIn, 401, 404, 15, 100, 36, 196);
    part('case', M.steelIn, 296, 404, 97, 100, 36, 196);
    part('case', M.plastic, 299, 401, 58, 61, 40, 196);
    part('case', M.plastic, 330, 370, 56, 63, 33, 40, 2);
    // Chasis delante (detrás del frontal): hueco de los ventiladores, raíles y tornillos de los SP120
    put('case', M.steel, prism(holed(rr(15, 3, 455, 227, 2), hole(78, 52, 442, 178, 6)), 'x', 436, 440), SH);
    // Lateral opaco (capa propia: sale al cerrar o abrir la caja)
    put(null, M.sideSteel, boxAt(3, 450, 15, 455, 0, 2.5, 1), { layer: 'side', shadow: true });
    put(null, M.sideSteel, boxAt(3, 450, 15, 20, 2.5, 6, 1), { layer: 'side' });
    put(null, M.sideSteel, boxAt(3, 450, 450, 455, 2.5, 6, 1), { layer: 'side' });
    // Luz de relleno desde el lado del cristal, sin sombra: la luz principal entra muy de arriba y el interior
    // negro de la caja no se distinguía. Su intensidad sigue al tema (applyRgb)
    const fill = new THREE.DirectionalLight(0xffffff, 1);
    fill.position.set(6, 3, 14);
    layers.case.add(fill);

    // Ventilador trasero de serie (AirGuide): mete el aire caliente hacia fuera
    const RF = LY.rearFan;
    fanBody('fans', [RF.x, RF.y, RF.z], '+x', { frameMat: M.fanFrame, hubMat: M.fanFrame });
    spinSet('fans', bladeGeo(57, 19, 7), M.fanBlade, [{ pos: [RF.x, RF.y, RF.z], facing: '+x', speed: 10 }], 7);

    // ===== FRONTAL (malla de triángulos) Y CRISTAL =====
    put('front', M.frontFrame, prism(holed(rr(12, 0, 466, 230, 7), hole(30, 15, 448, 215, 4)), 'x', 440, 453), SH);
    part('front', M.frontMesh, 446.5, 448, 30, 448, 15, 215);
    part('front', M.frontFilter, 442, 442.6, 30, 448, 15, 215, 0, { detail: true });
    put('glass', M.glass, boxAt(6, 447, 18, 452, 226, 230));
    put('glass', M.glassEdge, prism(holed(rr(6, 18, 447, 452, 4), hole(17, 30, 436, 440, 3)), 'z', 230, 230.4));

    // ===== FUENTE (abajo, ventilador hacia el suelo) =====
    const PS = { x0: 3.5, x1: 3.5 + MYPC_PSU.size[0], y0: 14, y1: 14 + MYPC_PSU.size[2], z0: 40, z1: 40 + MYPC_PSU.size[1] };
    part('psu', M.psuBody, PS.x0, PS.x1, PS.y0, PS.y1, PS.z0, PS.z1, 4, SH);
    // Trasera: rejilla, toma de corriente y su interruptor
    part('psu', M.psuGrille, PS.x0 - 0.6, PS.x0, PS.y0 + 8, PS.y1 - 8, PS.z0 + 8, PS.z1 - 52);
    part('psu', M.psuSocket, PS.x0 - 1.5, PS.x0, 28, 52, 150, 178, 2);
    part('psu', M.psuMetal, PS.x0 - 2, PS.x0 - 1.5, 33, 47, 155, 173, 0, { detail: true });
    part('psu', M.psuSocket, PS.x0 - 2.5, PS.x0, 60, 74, 158, 170, 1.5);
    // Rejilla del ventilador (abajo): aros y radios
    const psuFan = [(PS.x0 + PS.x1) / 2, PS.y0 - 0.5, (PS.z0 + PS.z1) / 2];
    [22, 42, 62].forEach(r => put('psu', M.psuMetal, new THREE.TorusGeometry(r * S, 1 * S, 6, SEG * 2).rotateX(Math.PI / 2).translate(...P(...psuFan)), { detail: true }));
    for (let i = 0; i < 4; i++) put('psu', M.psuMetal, new THREE.BoxGeometry(130 * S, 1.6 * S, 2 * S).rotateY((i * Math.PI) / 4).translate(...P(...psuFan)), { detail: true });
    // Lateral con la placa de datos (sin marca) y panel modular delante con sus tomas
    part('psu', M.psuPlate, 40, 145, 30, 85, PS.z1, PS.z1 + 0.6);
    const PSU_SOCK = { atx: [62, 90, 120, 178], cpu1: [28, 52, 50, 70], cpu2: [28, 52, 74, 94], pcie: [28, 52, 98, 118], pcie2: [28, 52, 122, 142], sata: [64, 84, 50, 66], sata2: [64, 84, 70, 86], sata3: [64, 84, 90, 106] };
    Object.values(PSU_SOCK).forEach(([y0, y1, z0, z1]) => part('psu', M.psuSocket, PS.x1, PS.x1 + 1.6, y0, y1, z0, z1, 0.8));
    const sockAt = (id, dz = 0) => { const [y0, y1, z0, z1] = PSU_SOCK[id]; return [PS.x1 + 6, (y0 + y1) / 2, (z0 + z1) / 2 + dz]; };

    // ===== PLACA BASE (MSI B760 GAMING PLUS WIFI DDR4) =====
    const [BH, BW] = MYPC_BOARD.size;
    put('mb', M.pcb, boxAt(BX(0), BX(BW), BY(BH), BY(0), FACE - 1.6, FACE), SH);
    // Tornillos de la placa
    const screwPts = [[8, 8], [126, 8], [236, 8], [8, 160], [236, 160], [8, 296], [126, 296], [236, 296], [126, 160]];
    inst('mb', new THREE.CylinderGeometry(4 * S, 4 * S, 1.6 * S, 12).rotateX(Math.PI / 2), M.mbSocket, screwPts.map(([x, y]) => mtx(at(BX(x), BY(y), FACE + 0.8))));
    // Disipadores del VRM con aletas: el de la E/S (izquierda), el de al lado del zócalo y el de arriba
    const [vrmIo, vrmSide, vrmTop] = LY.vrm;
    put('mb', M.mbHs, prism(finShape(vrmIo.x0, vrmIo.x1, vrmIo.z0, vrmIo.z1, 7, 5, true), 'y', vrmIo.y0, vrmIo.y1));
    put('mb', M.mbHsDark, boxAt(vrmIo.x0 - 0.5, vrmIo.x1 + 0.5, vrmIo.y0 - 1, vrmIo.y0 + 10, vrmIo.z0, vrmIo.z1 + 1, 2));
    put('mb', M.mbHs, prism(finShape(vrmSide.x0, vrmSide.x1, vrmSide.z0, vrmSide.z1, 6, 5, true), 'y', vrmSide.y0, vrmSide.y1));
    put('mb', M.mbHs, prism(finShape(vrmTop.y0, vrmTop.y1, vrmTop.z0, vrmTop.z1, 6, 4.5), 'x', vrmTop.x0, vrmTop.x1));
    // Bobinas bajo los disipadores (asoman por los lados)
    inst('mb', box(9 * S, 9 * S, 6 * S), M.mbChip, [0, 1, 2, 3, 4, 5, 6, 7].map(i => mtx(at(vrmTop.x0 + 6 + i * 11, vrmTop.y0 - 6, FACE + 3))), { detail: true });
    // Zócalo LGA 1700: cuerpo, marco de carga con su ventana, bisagra y palanca
    const [sx, sy] = LAY.socket;
    onBoard('mb', M.mbSocketBody, sx - 25, sx + 25, sy - 31, sy + 31, 0, 5.4, 1);
    put('mb', M.mbSocket, prism(holed(rr(BX(sx - 23), BY(sy + 29), BX(sx + 23), BY(sy - 29), 2), hole(BX(sx - 16.5), BY(sy + 19.5), BX(sx + 16.5), BY(sy - 19.5), 1)), 'z', FACE + 6.6, FACE + 7.4));
    onBoard('mb', M.mbSocket, sx - 20, sx + 20, sy - 33, sy - 29, 4, 7.4, 1);
    put('mb', M.mbSocket, cylAt(BX(sx + 29), BY(sy), FACE + 4, 1.1, 64, 'y', 8));
    onBoard('mb', M.mbSocket, sx + 27, sx + 37, sy + 30, sy + 33, 3, 5.5, 1);
    onBoard('mb', M.mbSocketBody, sx + 26, sx + 32, sy - 35, sy - 32, 0, 6, 1);
    // Ranuras DIMM con su pestillo arriba y el tope abajo
    const dimmX = ['DIMMA1', 'DIMMA2', 'DIMMB1', 'DIMMB2'].map(k => LAY.dimms[k]);
    dimmX.forEach(x => {
      onBoard('mb', M.mbSlot, x - 3, x + 3, LAY.dimms.top, LAY.dimms.bottom, 0, 8, 0.6);
      onBoard('mb', M.mbLatch, x - 3.2, x + 3.2, LAY.dimms.top - 8, LAY.dimms.top, 0, 12, 1);
      onBoard('mb', M.mbLatch, x - 3.2, x + 3.2, LAY.dimms.bottom, LAY.dimms.bottom + 4, 0, 9, 0.8);
    });
    // Ranuras PCIe: ×16 (PCI_E1 con refuerzo metálico y PCI_E3) y ×1, con el cierre de las largas
    MYPC_BOARD.pcie.forEach(slot => {
      const y = LAY.pcie[slot.id];
      const long = slot.id === 'PCI_E1' || slot.id === 'PCI_E3';
      const x1 = long ? LAY.pcie.x1 - 15 : LAY.pcie.x0 + 25;
      onBoard('mb', slot.id === 'PCI_E1' ? M.mbArmor : M.mbSlot, LAY.pcie.x0, x1, y - 3.6, y + 3.6, 0, 11, 1);
      if (slot.id === 'PCI_E1') onBoard('mb', M.mbSlot, LAY.pcie.x0 + 1, x1 - 1, y - 1, y + 1, 11, 11.3);
      if (long) onBoard('mb', M.mbLatch, x1, LAY.pcie.x1 - 6, y - 3.2, y + 3.2, 0, 13, 1);
    });
    // Chipset con su disipador biselado y ranuras
    const [c0x, c0y, c1x, c1y] = LAY.chipset;
    put('mb', M.mbHs, prism(finShape(BY(c1y + 7), BY(c0y - 8), FACE, FACE + 10, 1.2, 6), 'x', BX(c0x - 8), BX(c1x + 14)));
    // Conectores de la placa: cuerpo y pines (los pines van en una InstancedMesh)
    const pins = [];
    function header(bx, by, cols, rows, { vertical = false, pitch = 2.54, h = 7, material = M.mbConn, pad = 1.2, pinsOn = true } = {}) {
      const w = cols * pitch + pad, d = rows * pitch + pad;
      const [dx, dy] = vertical ? [d, w] : [w, d];
      onBoard('mb', material, bx - dx / 2, bx + dx / 2, by - dy / 2, by + dy / 2, 0, h, 0.4);
      if (!pinsOn) return;
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const u = (c - (cols - 1) / 2) * pitch, v = (r - (rows - 1) / 2) * pitch;
        const [px, py] = vertical ? [v, u] : [u, v];
        pins.push(mtx(at(BX(bx + px), BY(by + py), FACE + h - 1)));
      }
    }
    Object.entries(LAY.fanHeaders).forEach(([id, [x, y]]) => header(x, y, 4, 1, { vertical: x > 230 }));
    header(...LAY.rgb.JRGB1, 4, 1);
    header(...LAY.rgb.JARGB_V2_1, 3, 1);
    header(...LAY.rgb.JARGB_V2_2, 3, 1);
    header(...LAY.usb.JUSB1, 4, 2, { vertical: true, h: 8, pinsOn: false, pitch: 2.5, pad: 3 });
    header(...LAY.usb.JUSB2, 10, 2, { vertical: true, h: 9, pinsOn: false, pad: 3 });
    header(...LAY.usb.JUSB3, 5, 2);
    header(...LAY.usb.JUSB4, 5, 2);
    Object.entries(LAY.panel).forEach(([id, [x, y]]) => {
      const cols = { JFP1: 5, JFP2: 4, JAUD1: 5, JTPM1: 7, JCOM1: 5, JLPT1: 10, JCI1: 2, JTBT1: 5, JBAT1: 3 }[id] || 4;
      header(x, y, cols, ['JCI1', 'JTBT1', 'JBAT1'].includes(id) ? 1 : 2);
    });
    // 24 pines (vertical, 2 × 12) y EPS 8 + 4
    onBoard('mb', M.mbConn, LAY.atx[0], LAY.atx[2], LAY.atx[1], LAY.atx[3], 0, 12, 0.6);
    for (let r = 0; r < 12; r++) for (let c = 0; c < 2; c++) pins.push(mtx(at(BX(LAY.atx[0] + 2.4 + c * 4.2), BY(LAY.atx[1] + 1.4 + r * 4.2 + 1.4), FACE + 10)));
    onBoard('mb', M.mbConn, 42, 60, 2, 12, 0, 12, 0.6);
    onBoard('mb', M.mbConn, 62, 71, 2, 12, 0, 12, 0.6);
    // SATA: dos bloques de dos puertos en ángulo recto, con la boca hacia el borde de la placa
    [[LAY.sata[1], 241], [242, LAY.sata[3]]].forEach(([y0, y1]) => {
      onBoard('mb', M.mbConn, LAY.sata[0], LAY.sata[2], y0, y1, 0, 12, 0.6);
      [y0 + 4.5, y1 - 4.5].forEach(y => onBoard('mb', M.mbPort, LAY.sata[2] - 0.2, LAY.sata[2] + 0.3, y - 1.5, y + 1.5, 2, 10));
    });
    inst('mb', box(0.64 * S, 0.64 * S, 6 * S), M.mbPin, pins, { detail: true });
    // Pila CR2032 en su soporte
    const [batX, batY] = LAY.battery;
    put('mb', M.mbConn, cylAt(BX(batX), BY(batY), FACE + 1.5, 11, 3, 'z'));
    put('mb', M.mbBattery, cylAt(BX(batX), BY(batY), FACE + 3.4, 10, 1.6, 'z'));
    // Condensadores del audio y del VRM
    inst('mb', new THREE.CylinderGeometry(3.2 * S, 3.2 * S, 8 * S, 10).rotateX(Math.PI / 2), M.mbCap, [[60, 260], [68, 260], [60, 270], [68, 270], [40, 250], [48, 250], [88, 150], [88, 160]].map(([x, y]) => mtx(at(BX(x), BY(y), FACE + 4))), { detail: true });
    // Chips sueltos: audio, red, controlador de E/S
    [[40, 280, 8, 8], [26, 170, 10, 10], [212, 300 - 30, 10, 10], [60, 190, 7, 7]].forEach(([x, y, w, d]) => onBoard('mb', M.mbChip, x - w / 2, x + w / 2, y - d / 2, y + d / 2, 0, 1.2, 0, { detail: true }));
    // E/S trasera: cada bloque de puertos sale por la trasera de la caja
    const IO_X = [1, BX(26)];
    const ioBox = (by0, by1, z0, z1, m = M.mbIo) => part('mb', m, IO_X[0], IO_X[1], BY(by1), BY(by0), FACE + z0, FACE + z1);
    const ioOpen = (by0, by1, z0, z1, m = M.mbPort) => part('mb', m, IO_X[0] - 0.4, IO_X[0] + 0.6, BY(by1), BY(by0), FACE + z0, FACE + z1);
    const usbStack = (by0, by1, z0) => {
      ioBox(by0, by1, z0, z0 + 15);
      ioOpen(by0 + 1.5, by1 - 1.5, z0 + 1.5, z0 + 6.5);
      ioOpen(by0 + 1.5, by1 - 1.5, z0 + 8.5, z0 + 13.5);
      [z0 + 4, z0 + 11].forEach(z => part('mb', M.mbIoBlue, IO_X[0] - 0.5, IO_X[0] + 0.7, BY(by1 - 3), BY(by0 + 3), FACE + z - 0.8, FACE + z + 0.8));
    };
    LAY.ioBlocks.forEach(([by0, by1, kind]) => {
      if (kind === 'ps2usb2') { usbStack(by0, by1, 3); put('mb', M.mbIo, cylAt(IO_X[0] + 8, BY((by0 + by1) / 2), FACE + 28, 6.5, 16, 'x', 16)); put('mb', M.mbPort, cylAt(IO_X[0] - 0.1, BY((by0 + by1) / 2), FACE + 28, 4.5, 1, 'x', 16)); }
      if (kind === 'video') { ioBox(by0, by1, 3, 12); ioOpen(by0 + 2, by1 - 2, 5, 10); ioBox(by0, by1, 15, 24); ioOpen(by0 + 1.5, by1 - 1.5, 17, 22); }
      if (kind === 'lanusb') { usbStack(by0, by1, 3); ioBox(by0, by1, 20, 35); ioOpen(by0 + 3, by1 - 3, 22, 33); }
      if (kind === 'usb2c') { usbStack(by0, by1, 3); ioBox(by0 + 4, by1 - 4, 21, 27); ioOpen(by0 + 5, by1 - 5, 22.5, 25.5); }
      if (kind === 'wifi') [12, 30].forEach(z => put('mb', M.mbPin, cylAt(IO_X[0] - 3, BY((by0 + by1) / 2), FACE + z, 3.2, 10, 'x', 12)));
      if (kind === 'audio') [8, 20, 32].forEach((z, i) => { ioBox(by0 + 4, by1 - 4, z - 5, z + 5, M.mbConn); put('mb', M.mbJack[i], cylAt(IO_X[0] - 0.2, BY((by0 + by1) / 2), FACE + z, 3.4, 1.2, 'x', 14)); });
    });
    // Chapa de E/S (escudo) y las dos antenas Wi-Fi atornilladas detrás
    put('mb', M.mbShield, prism(holed(rr(BY(151), FACE - 1, BY(1), FACE + 47, 1)), 'x', 2.2, 3));
    const wifiY = BY((LAY.ioBlocks.find(b => b[2] === 'wifi')[0] + LAY.ioBlocks.find(b => b[2] === 'wifi')[1]) / 2);
    [12, 30].forEach((z, i) => {
      put('mb', M.mbAntenna, cylAt(-10, wifiY, FACE + z, 4.5, 10, 'x', 12));
      const g = new THREE.CylinderGeometry(3.2 * S, 4.6 * S, 108 * S, 12).translate(0, 54 * S, 0).rotateZ(0.16 + i * 0.05).rotateX(-0.12 + i * 0.24);
      put('mb', M.mbAntenna, g.translate(...P(-15, wifiY, FACE + z)));
    });
    // Disipador del M.2 de la CPU (M.2 Shield Frozr): capa propia para levantarlo al cambiar el SSD
    const m1 = LAY.m2.M2_1;
    put('mb', M.mbHs, prism(finShape(BY(m1.y + 12), BY(m1.y - 12), FACE + 5, FACE + 10.5, 1.4, 5.5), 'x', BX(m1.x - 84), BX(m1.x + 4), 0.6), { layer: 'm2hs' });
    put('mb', M.mbShieldPad, boxAt(BX(m1.x - 82), BX(m1.x + 2), BY(m1.y + 11), BY(m1.y - 11), FACE + 3.4, FACE + 5), { layer: 'm2hs' });
    put('mb', M.mbSocket, cylAt(BX(m1.x - 82), BY(m1.y), FACE + 11.2, 2.4, 1.6, 'z', 10), { layer: 'm2hs' });
    put('mb', M.mbSocket, cylAt(BX(m1.x + 2), BY(m1.y), FACE + 11.2, 2.4, 1.6, 'z', 10), { layer: 'm2hs' });
    // Separador y conector de M2_2 (no tiene disipador) y conector de M2_1
    [LAY.m2.M2_1, LAY.m2.M2_2].forEach(m => onBoard('mb', M.mbConn, m.x - 1, m.x + 4, m.y - 11, m.y + 11, 0, 3.6, 0.4));
    put('mb', M.mbSocket, cylAt(BX(LAY.m2.M2_2.x - 80), BY(LAY.m2.M2_2.y), FACE + 1, 2.5, 2, 'z', 10));

    // ===== PROCESADOR (Core i5-14600KF): sustrato y tapa (IHS) con sus orejas =====
    onBoard('cpu', M.cpuSub, sx - 18.75, sx + 18.75, sy - 22.5, sy + 22.5, 5.4, 6.6, 0.8);
    const ihsC = [BX(sx), BY(sy)];
    const ihs = new THREE.Shape([[-16.5, -20], [16.5, -20], [16.5, -4], [14.5, -4], [14.5, 4], [16.5, 4], [16.5, 20], [-16.5, 20], [-16.5, 4], [-14.5, 4], [-14.5, -4], [-16.5, -4]].map(([x, y]) => V2(ihsC[0] + x, ihsC[1] + y)));
    put('cpu', M.cpuIhs, prism(ihs, 'z', FACE + 6.6, FACE + 7.4));
    put('cpu', M.cpuIhs, boxAt(BX(sx - 14.5), BX(sx + 14.5), BY(sy + 18), BY(sy - 18), FACE + 7.4, FACE + 9.4, 1.4));

    // ===== MEMORIA (4 × VENGEANCE RGB PRO): PCB con chips, dos disipadores y la barra de luz difusa =====
    const RAM_SEG = HI ? 20 : 10;
    const ramB = LY.ram;
    const ramZ0 = FACE + 2, ramTop = ramZ0 + PL.ramHeight;
    const ramLen = ramB[0].y1 - ramB[0].y0;
    // Disipador: chapa con el borde de arriba en escalones (perfil en y, z) y 1,6 mm de grosor
    const sp = new THREE.Shape([V2(0, 3), V2(ramLen, 3), V2(ramLen, 40), V2(ramLen - 12, 44), V2(ramLen - 30, 44), V2(ramLen - 36, 41), V2(36, 41), V2(30, 44), V2(12, 44), V2(0, 40)]);
    // La forma va en (y, z) de la caja: x local → y, y local → z; extruida en x. Geometría local: la coloca cada copia
    const spreader = orient(extr(sp, 1.6), ['+y', '+z', '+x'], [L / 2, 0, W / 2]);
    const ramMats = [], trimMats = [], pcbMats = [], chipMats = [], goldMats = [];
    ramB.forEach(b => {
      const cx = (b.x0 + b.x1) / 2;
      [-1, 1].forEach(s => ramMats.push(mtx(at(cx + s * 2.6 - 0.8, b.y0, ramZ0))));
      trimMats.push(mtx(at(cx, (b.y0 + b.y1) / 2, ramTop - 6.5)));
      pcbMats.push(mtx(at(cx, (b.y0 + b.y1) / 2, ramZ0 + 15)));
      goldMats.push(mtx(at(cx, (b.y0 + b.y1) / 2, ramZ0 + 1)));
      for (let i = 0; i < 8; i++) [-1, 1].forEach(s => chipMats.push(mtx(at(cx + s * 1.3, b.y0 + 10.5 + i * 16, ramZ0 + 20))));
    });
    inst('ram', spreader, M.ramSpreader, ramMats);
    inst('ram', box(7.2 * S, (ramLen - 4) * S, 2.2 * S), M.ramTrim, trimMats);
    inst('ram', box(1.2 * S, ramLen * S, 30 * S), M.ramPcb, pcbMats);
    inst('ram', box(1.3 * S, (ramLen - 6) * S, 2 * S), M.ramGold, goldMats);
    inst('ram', box(1 * S, 11 * S, 9 * S), M.ramChip, chipMats, { detail: true });
    // Barra de luz: segmentos seguidos (difusor) con su color cada uno: degradado a lo largo del módulo
    const barSeg = (ramLen - 8) / RAM_SEG;
    const barMats = [];
    ramB.forEach(b => { for (let i = 0; i < RAM_SEG; i++) barMats.push(mtx(at((b.x0 + b.x1) / 2, b.y1 - 4 - barSeg * (i + 0.5), ramTop - 2.6))); });
    const ramBar = inst('ram', new THREE.BoxGeometry(5.4 * S, barSeg * S, 5.2 * S), M.ramBar, barMats, { colors: new THREE.Color(0) });
    const ramZone = zone('ram', 'ram', at((ramB[0].x0 + ramB[3].x1) / 2, (ramB[0].y0 + ramB[0].y1) / 2, ramTop + 8), { power: 1.1 });
    ramB.forEach((b, m) => { for (let i = 0; i < RAM_SEG; i++) addLed(ramZone, ramBar, m * RAM_SEG + i, i / RAM_SEG, b.y1 - 4 - barSeg * (i + 0.5)); });
    ramZone.halos.push({ pos: at((ramB[0].x0 + ramB[3].x1) / 2, (ramB[0].y0 + ramB[0].y1) / 2, ramTop + 1), q: quat(), s: V(60 * S, 160 * S, 1) });

    // ===== SSD M.2 =====
    // KIOXIA (etiqueta azul) en M2_1, bajo el disipador; Samsung 980 (etiqueta oscura con franja gris) en M2_2.
    // PCB con su controlador y su NAND (asoman bajo la etiqueta), contactos y muesca del tornillo
    function ssd(id, slot, m) {
      const { x, y } = LAY.m2[slot];
      put(id, m.pcb, prism(holed(rr(BX(x - 80), BY(y + 11), BX(x), BY(y - 11), 1), circle(BX(x - 77.5), BY(y), 1.75)), 'z', FACE + 2, FACE + 2.8));
      onBoard(id, m.chip, x - 26, x - 12, y - 7, y + 7, 2.8, 3.8, 0.4);
      onBoard(id, m.chip, x - 58, x - 32, y - 8, y + 8, 2.8, 4.1, 0.4);
      onBoard(id, m.label, x - 74, x - 6, y - 10, y + 10, 4.15, 4.4, 0.6);
      if (m.band) onBoard(id, m.band, x - 30, x - 22, y - 10, y + 10, 4.4, 4.5);
      onBoard(id, m.gold, x - 3.5, x, y - 10, y + 10, 2.8, 2.9);
      // Pivote en el conector: el SSD se levanta por el otro extremo y sale hacia atrás
      return at(BX(x), BY(y), FACE + 2.4);
    }
    const pivotA = ssd('m2a', 'M2_1', { pcb: M.kioxiaPcb, chip: M.kioxiaChip, label: M.kioxiaLabel, gold: M.kioxiaGold });
    const pivotB = ssd('m2b', 'M2_2', { pcb: M.samsungPcb, chip: M.samsungChip, label: M.samsungLabel, gold: M.samsungGold, band: M.samsungBand });

    // ===== GRÁFICA (282 × 110 × 50 mm) en PCI_E1, ventiladores hacia abajo =====
    const GY = BY(LAY.pcie.PCI_E1); // línea de la ranura
    const G = { x0: 4, x1: 4 + MYPC_GPU.length, z0: 40, z1: 40 + MYPC_GPU.height, top: GY + 4, bottom: GY + 4 - MYPC_GPU.thickness };
    // Soporte de E/S (dos ranuras): 3 DisplayPort y 1 HDMI abajo y rejilla de salida arriba, con su tornillo
    part('gpu', M.gpuBracket, 0.4, 1.6, GY - 30, GY + 9, 32, 166);
    part('gpu', M.gpuBracket, -3, 1.6, GY - 30, GY + 9, 160, 166);
    put('gpu', M.gpuBracket, cylAt(-4.5, GY - 10, 163, 3, 3, 'x', 12));
    [[50, 'dp'], [72, 'dp'], [94, 'hdmi'], [116, 'dp']].forEach(([z, kind]) => {
      part('gpu', M.gpuBracket, 0.6, 9, GY - 13, GY - 3, z - 9, z + 9, 0.6);
      part('gpu', M.gpuPort, 0.1, 0.7, GY - 11.5, GY - 4.5, z - (kind === 'hdmi' ? 7 : 8), z + (kind === 'hdmi' ? 7 : 8), 0.4);
    });
    part('gpu', M.gpuVent, 0.2, 0.4, GY - 30, GY - 16, 40, 150);
    // PCB, contactos en la ranura, placa trasera con sus aberturas y aletas a la vista
    part('gpu', M.gpuPcb, 2, G.x1 - 3, GY - 1, GY + 1.5, G.z0, G.z1);
    part('gpu', M.gpuGold, BX(LAY.pcie.x0), BX(LAY.pcie.x1 - 15), GY - 1, GY + 1.5, 35, G.z0);
    put('gpu', M.gpuPlate, prism(holed(rr(G.z0, G.x0, G.z1, G.x1, 3), hole(G.z0 + 20, G.x1 - 70, G.z1 - 20, G.x1 - 20, 4)), 'y', GY + 1.5, G.top), SH);
    part('gpu', M.gpuFins, 10, G.x1 - 6, G.bottom + 12, GY - 1, G.z0 + 3, G.z1 - 3);
    // Tubos de calor: salen de la base y doblan a la vista por el canto del lado del cristal
    [96, 124, 152, 180].forEach((x, i) => {
      const r = 8 + i * 1.2, y = GY - 13;
      const zc = G.z1 - 4 - r - 3;
      put('gpu', M.gpuPipe, new THREE.TorusGeometry(r * S, 3 * S, 8, HI ? 16 : 8, Math.PI).rotateX(Math.PI / 2).translate(...P(x, y, zc)));
      [-1, 1].forEach(s => put('gpu', M.gpuPipe, cylAt(x + s * r, y, (G.z0 + 8 + zc) / 2, 3, zc - G.z0 - 8, 'z', 8)));
    });
    // Carcasa: tapa inferior con tres huecos para los ventiladores, faldones y la línea de acento
    const gpuFanR = 41;
    const gpuFansX = [G.x0 + 54, (G.x0 + G.x1) / 2 + 2, G.x1 - 54];
    const gz = (G.z0 + G.z1) / 2;
    put('gpu', M.gpuShroud, prism(holed(rr(G.z0, G.x0, G.z1, G.x1, 8), ...gpuFansX.map(x => circle(gz, x, gpuFanR + 1.5))), 'y', G.bottom, G.bottom + 8), SH);
    part('gpu', M.gpuShroud, G.x0, G.x1, G.bottom + 8, G.bottom + 26, G.z1 - 3, G.z1, 2);
    part('gpu', M.gpuShroud, G.x0, G.x1, G.bottom + 8, G.bottom + 26, G.z0, G.z0 + 3, 2);
    part('gpu', M.gpuShroud, G.x1 - 4, G.x1, G.bottom, GY - 1, G.z0, G.z1, 2);
    part('gpu', M.gpuAccent, G.x0 + 16, G.x1 - 16, G.bottom + 16, G.bottom + 18, G.z1, G.z1 + 0.6);
    gpuFansX.forEach(x => part('gpu', M.gpuAccent, x - 28, x + 28, G.bottom - 0.4, G.bottom, gz + gpuFanR + 6, gz + gpuFanR + 8));
    // Toma de corriente en el canto (el conector exacto no se ha podido comprobar)
    const gpuPlugX = G.x1 - 71;
    part('gpu', M.gpuPort, gpuPlugX - 11, gpuPlugX + 11, GY - 10, GY + 1, G.z1 - 1, G.z1 + 7, 1);
    // Ventiladores: buje fijo (sin marca) y aspas; el del medio gira al revés (giro alterno)
    gpuFansX.forEach(x => put('gpu', M.gpuHub, cylAt(x, G.bottom + 6, gz, 13, 9, 'y')));
    spinSet('gpu', bladeGeo(gpuFanR - 1, 13, 9, { pitch: 0.6, thick: 1 }), M.gpuBlade, gpuFansX.map((x, i) => ({ pos: [x, G.bottom + 6, gz], facing: '-y', speed: i === 1 ? -5 : 5 })), 9);

    // ===== REFRIGERACIÓN LÍQUIDA (MSI MAG CORELIQUID A13 240) =====
    // Radiador centrado en el techo: depósitos en los extremos, núcleo con aletas finas y tubos, y racores
    const R = LY.radiator;
    part('aio', M.aioTank, R.x0, R.x0 + 15, R.y0 - 2, R.y1, R.z0 - 2, R.z1 + 2, 3, SH);
    part('aio', M.aioTank, R.x1 - 15, R.x1, R.y0 - 2, R.y1, R.z0 - 2, R.z1 + 2, 3, SH);
    part('aio', M.aioRad, R.x0 + 15, R.x1 - 15, R.y0, R.y1, R.z0, R.z1, 0, SH);
    [R.z0 - 0.8, R.z1 + 0.8].forEach(z => part('aio', M.aioTank, R.x0 + 15, R.x1 - 15, R.y0, R.y1, z - 0.8, z + 0.8));
    const fit = LY.fittings;
    LY.tubes.forEach(t => {
      const [fx, , z] = t[t.length - 1];
      put('aio', M.aioFitting, cylAt((R.x1 + fx) / 2, fit.y1 - 7, z, 7, fx - R.x1 + 4, 'x'));
      put('aio', M.aioFitting, new THREE.SphereGeometry(7.6 * S, 14, 10).translate(...P(fx, fit.y1 - 7, z)));
      put('aio', M.aioFitting, cylAt(fx, (fit.y0 + fit.y1 - 7) / 2, z, 6.8, fit.y1 - 7 - fit.y0, 'y'));
      put('aio', M.aioFitting, cylAt(fx, fit.y0 + 2, z, 7.6, 4, 'y'));
    });
    // Ventiladores del radiador (debajo, sacando el aire hacia arriba) con su anillo ARGB
    LY.radFans.forEach(f => fanBody('aio', [f.x, f.y, f.z], '-y', { frameMat: M.aioFanFrame, hubMat: M.aioFanFrame }));
    spinSet('aio', bladeGeo(57, 19, 9, { chord: 0.75 }), M.aioBlade, LY.radFans.map((f, i) => ({ pos: [f.x, f.y, f.z], facing: '-y', speed: 12 + i * 0.8 })), 9);
    const RING = HI ? 24 : 16;
    const ringMats = [];
    LY.radFans.forEach(f => {
      const base = fanMatrix([f.x, f.y, f.z], '-y');
      for (let k = 0; k < RING; k++) {
        const a = (k / RING) * Math.PI * 2;
        ringMats.push(new THREE.Matrix4().multiplyMatrices(base, mtx(V(Math.cos(a) * 56.4 * S, (12.5 - 1.2) * S, Math.sin(a) * 56.4 * S), quat(0, -a, 0))));
      }
    });
    const ringGeo = new THREE.BoxGeometry(2.2 * S, 2.2 * S, ((2 * Math.PI * 56.4) / RING + 0.4) * S);
    const aioRings = inst('aio', ringGeo, M.aioRing, ringMats, { colors: new THREE.Color(0) });
    LY.radFans.forEach((f, j) => {
      const z = zone(`rad${j}`, 'aio', at(f.x, f.y - 20, f.z), { power: 0.8 });
      for (let k = 0; k < RING; k++) addLed(z, aioRings, j * RING + k, k / RING, f.y);
      z.halos.push({ pos: at(f.x, f.y - 13.5, f.z), q: quat(Math.PI / 2, 0, 0), s: V(150 * S, 150 * S, 1) });
    });
    // Bloque con la bomba sobre la CPU: cuerpo, tapa de espejo con su anillo de luz y soporte con tuercas
    const BL = LY.block;
    const bc = { x: (BL.x0 + BL.x1) / 2, y: (BL.y0 + BL.y1) / 2 };
    part('aio', M.aioBlock, BL.x0, BL.x1, BL.y0, BL.y1, BL.z0, BL.z1 - 9, 10, SH);
    put('aio', M.aioBlock, cylAt(bc.x, bc.y, BL.z1 - 5, 31.5, 8, 'z', SEG * 2));
    put('aio', M.aioMirror, cylAt(bc.x, bc.y, BL.z1 - 0.6, 26, 1.2, 'z', SEG * 2));
    [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([a, b]) => {
      const g = new THREE.BoxGeometry(56 * S, 9 * S, 4 * S).rotateZ(Math.atan2(b, a)).translate(...P(bc.x + a * 19.5, bc.y + b * 19.5, BL.z0 + 2));
      put('aio', M.aioBracket, g);
      put('aio', M.aioBracket, cylAt(bc.x + a * 39, bc.y + b * 39, BL.z0 + 3, 5, 7, 'z', 12));
    });
    const CAP = HI ? 28 : 18;
    const capMats = [];
    for (let k = 0; k < CAP; k++) {
      const a = (k / CAP) * Math.PI * 2;
      capMats.push(mtx(at(bc.x + Math.cos(a) * 28.6, bc.y + Math.sin(a) * 28.6, BL.z1 - 0.9), quat(0, 0, a), null));
    }
    const capRing = inst('aio', new THREE.BoxGeometry(2.4 * S, ((2 * Math.PI * 28.6) / CAP + 0.3) * S, 1.6 * S), M.aioRing, capMats, { colors: new THREE.Color(0) });
    const capZone = zone('cap', 'aio', at(bc.x, bc.y, BL.z1 - 3), { power: 0.9 });
    for (let k = 0; k < CAP; k++) addLed(capZone, capRing, k, k / CAP, bc.y + Math.sin((k / CAP) * Math.PI * 2) * 28.6);
    capZone.halos.push({ pos: at(bc.x, bc.y, BL.z1 - 6), q: quat(), s: V(110 * S, 110 * S, 1) });
    // Racores giratorios del bloque y tubos con funda trenzada (recorrido de mypcLayout: de la bomba al radiador)
    LY.tubes.forEach(t => {
      const [x, y, z] = t[0];
      put('aio', M.aioFitting, cylAt(BL.x1 + 3, y, z, 7.2, 7, 'x'));
      put('aio', M.aioFitting, cylAt(x - 1, y, z, 6.6, 4, 'x'));
      put('aio', M.aioTube, sweep(t, { r: LY.tubeRadius, period: 9, radial: HI ? 14 : 8 }));
    });

    // ===== VENTILADORES DEL FRONTAL: 3 × SP120 RGB ELITE metiendo aire =====
    // Marco negro, buje con 8 LED RGB en el centro y aspas translúcidas que se iluminan con su luz
    const SPF = LY.frontFans;
    SPF.forEach(f => fanBody('sp120', [f.x, f.y, f.z], '+x', { frameMat: M.spFrame, hubMat: M.spHub, hubR: 20 }));
    const spSet = spinSet('sp120', bladeGeo(57, 20.5, 7, { chord: 0.82, sweepK: 0.5 }), M.spBlade, SPF.map((f, i) => ({ pos: [f.x, f.y, f.z], facing: '+x', speed: 8.5 + i * 0.6 })), 7);
    for (let i = 0; i < SPF.length * 7; i++) spSet.mesh.setColorAt(i, new THREE.Color(0));
    const hubLedMats = [];
    SPF.forEach(f => {
      const base = fanMatrix([f.x, f.y, f.z], '+x');
      for (let k = 0; k < MYPC_FANS.leds; k++) {
        const a = (k / MYPC_FANS.leds) * Math.PI * 2;
        hubLedMats.push(new THREE.Matrix4().multiplyMatrices(base, mtx(V(Math.cos(a) * 20.4 * S, 3 * S, Math.sin(a) * 20.4 * S), quat(0, -a, 0))));
      }
    });
    const hubLeds = inst('sp120', new THREE.BoxGeometry(1.4 * S, 2.2 * S, 3.2 * S), M.spLed, hubLedMats, { colors: new THREE.Color(0) });
    SPF.forEach((f, j) => {
      const z = zone(`sp${j}`, 'sp120', at(f.x - 34, f.y, f.z), { power: 1.3 });
      for (let k = 0; k < MYPC_FANS.leds; k++) addLed(z, hubLeds, j * MYPC_FANS.leds + k, k / MYPC_FANS.leds, f.y + Math.sin((k / MYPC_FANS.leds) * Math.PI * 2) * 20);
      for (let k = 0; k < 7; k++) z.blades.push({ mesh: spSet.mesh, i: j * 7 + k });
      z.halos.push({ pos: at(f.x - 2, f.y, f.z), q: quat(0, Math.PI / 2, 0), s: V(150 * S, 150 * S, 1) });
    });
    // Tornillos de los SP120 (por delante del chasis)
    const spScrews = [];
    SPF.forEach(f => [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => spScrews.push(mtx(at(440.8, f.y + a * 52.5, f.z + b * 52.5)))));
    inst('sp120', new THREE.CylinderGeometry(3 * S, 3 * S, 1.6 * S, 10).rotateZ(Math.PI / 2), M.spScrew, spScrews, { detail: true });

    // ===== LIGHTING NODE CORE: pegado detrás de la bandeja =====
    const LN = LY.lnc;
    part('lnc', M.lncBody, LN.x0, LN.x1, LN.y0, LN.y1, LN.z0, LN.z1 - 0.6, 2.5);
    part('lnc', M.lncTape, LN.x0 + 4, LN.x1 - 4, LN.y0 + 4, LN.y1 - 4, LN.z1 - 0.6, LN.z1);
    const lncPort = i => LN.y0 + 6 + i * ((LN.y1 - LN.y0 - 12) / 5);
    for (let i = 0; i < MYPC_LNC.maxFans; i++) part('lnc', M.lncPort, LN.x1 - 0.4, LN.x1 + 0.3, lncPort(i) - 2.4, lncPort(i) + 2.4, LN.z0 + 3, LN.z1 - 3);
    part('lnc', M.lncPort, LN.x0 - 0.3, LN.x0 + 0.4, (LN.y0 + LN.y1) / 2 - 4, (LN.y0 + LN.y1) / 2 + 4, LN.z0 + 4.5, LN.z1 - 4.5);
    part('lnc', M.lncPort, LN.x0 + 22, LN.x0 + 44, LN.y0 - 0.3, LN.y0 + 0.4, LN.z0 + 3, LN.z1 - 3);

    // ===== DISCO DURO en la bandeja de abajo de la jaula (sale hacia el lateral opaco) =====
    const HD = { x0: 299, x1: 299 + 101.85, y0: 20, y1: 20 + 19.99, z0: 44, z1: 44 + 146.99 };
    part('hdd', M.hddBase, HD.x0, HD.x1, HD.y0 + 1.6, HD.y1 - 4, HD.z0, HD.z1, 2.5);
    part('hdd', M.hddTop, HD.x0 + 1, HD.x1 - 1, HD.y1 - 4, HD.y1, HD.z0 + 1, HD.z1 - 1, 2);
    part('hdd', M.hddLabel, HD.x0 + 12, HD.x1 - 12, HD.y1, HD.y1 + 0.3, HD.z0 + 24, HD.z1 - 28);
    part('hdd', M.hddPcb, HD.x0 + 8, HD.x1 - 8, HD.y0, HD.y0 + 1.6, HD.z0 + 4, HD.z0 + 80);
    [[HD.x0 + 20, 20, HD.z0 + 30], [HD.x0 + 50, 14, HD.z0 + 40], [HD.x0 + 72, 10, HD.z0 + 22]].forEach(([x, s, z]) => part('hdd', M.hddChip, x - s / 2, x + s / 2, HD.y0 - 0.8, HD.y0, z - s / 2, z + s / 2, 0, { detail: true }));
    inst('hdd', new THREE.CylinderGeometry(1.8 * S, 1.8 * S, 0.6 * S, 10), M.hddScrew, [[8, 8], [8, 139], [93.85, 8], [93.85, 139], [50.9, 60]].map(([x, z]) => mtx(at(HD.x0 + x, HD.y1 + 0.2, HD.z0 + z))), { detail: true });
    // Conectores SATA (datos de 7 pines y corriente de 15) en la cara de atrás
    part('hdd', M.hddConn, HD.x0 + 14, HD.x0 + 30, HD.y0 + 2, HD.y0 + 9, HD.z0 - 5, HD.z0, 0.5);
    part('hdd', M.hddConn, HD.x0 + 33, HD.x0 + 58, HD.y0 + 2, HD.y0 + 9, HD.z0 - 5, HD.z0, 0.5);
    part('hdd', M.tray, 297, 404, 15.5, 20, 38, 196);
    part('hdd', M.tray, 299, 401, 15.5, 30, 34, 38);
    part('hdd', M.tray, 330, 370, 18, 27, 30, 34, 2);

    // ===== CABLES =====
    // Cintas planas de la fuente (Corsair tipo 4) y fundas redondas de ventiladores y USB, con sus conectores,
    // pasando por detrás de la bandeja y por las gomas
    const cab = (pts, o, m) => put('cables', m, sweep(pts, o));
    const plug = (x0, x1, y0, y1, z0, z1) => part('cables', M.plug, x0, x1, y0, y1, z0, z1, 0.8);
    const comb = (X, Y, Z, w, h, d) => part('cables', M.comb, X - w / 2, X + w / 2, Y - h / 2, Y + h / 2, Z - d / 2, Z + d / 2, 0.6);
    const atxC = [(BX(LAY.atx[0]) + BX(LAY.atx[2])) / 2, (BY(LAY.atx[1]) + BY(LAY.atx[3])) / 2];
    // 24 pines: del panel modular, por el sótano y detrás de la bandeja, sale por la barra de cables
    plug(BX(LAY.atx[0]) - 1, BX(LAY.atx[2]) + 1, BY(LAY.atx[3]) - 1, BY(LAY.atx[1]) + 1, FACE + 12, FACE + 24);
    cab([[atxC[0], atxC[1], FACE + 23], [atxC[0], atxC[1], FACE + 31], [atxC[0] + 16, atxC[1], FACE + 30], [283, atxC[1] - 2, 44], [283, atxC[1] - 6, 30], [283, atxC[1] - 20, 15], [283, 250, 13], [283, 150, 13], [262, 112, 14], [225, 95, 40], [190, 80, 110], sockAt('atx')], { w: 44, t: 2.8, wires: 24, up: [1, 0, 0] }, M.ribbon);
    plug(PS.x1 + 1.6, PS.x1 + 8, PSU_SOCK.atx[0], PSU_SOCK.atx[1], PSU_SOCK.atx[2] + 2, PSU_SOCK.atx[3] - 2);
    // EPS 8 + 4: por el hueco de arriba de la bandeja
    const eps = [[BX(51), 'cpu1', 16, 8], [BX(66.5), 'cpu2', 8, 4]];
    eps.forEach(([x, sock, w, n], i) => {
      plug(x - w / 2 - 1.5, x + w / 2 + 1.5, BY(12) - 1, BY(2) + 1, FACE + 12, FACE + 22);
      cab([[x, BY(7), FACE + 21], [x, BY(7), FACE + 30], [x - 4, 428, FACE + 26], [57 + i * 6, 447, 34], [57 + i * 6, 448, 22], [52 + i * 6, 438, 12], [42 + i * 6, 300, 11], [44 + i * 6, 140, 11], [70, 100, 22], [130, 80, 60], sockAt(sock)], { w, t: 2.6, wires: n, up: [0, 0, 1] }, M.ribbon);
      plug(PS.x1 + 1.6, PS.x1 + 8, PSU_SOCK[sock][0], PSU_SOCK[sock][1], PSU_SOCK[sock][2] + 2, PSU_SOCK[sock][3] - 2);
    });
    comb(BX(57), 425, FACE + 26, 30, 5, 7);
    // Gráfica: del panel modular sube por el pasacables de la cubierta y llega por el lado del cristal
    plug(gpuPlugX - 10, gpuPlugX + 10, GY - 9, GY, G.z1 + 7, G.z1 + 15);
    cab([[gpuPlugX, GY - 4.5, G.z1 + 14], [gpuPlugX, GY - 4.5, G.z1 + 22], [gpuPlugX + 6, GY - 40, G.z1 + 24], [gpuPlugX + 10, 150, G.z1 + 16], [228, 118, 120], [222, 107, 44], [215, 96, 40], [180, 75, 80], sockAt('pcie')], { w: 16, t: 2.6, wires: 8, up: [0, 0, 1] }, M.ribbon);
    comb(gpuPlugX + 9, 140, G.z1 + 13, 20, 6, 5);
    plug(PS.x1 + 1.6, PS.x1 + 8, PSU_SOCK.pcie[0], PSU_SOCK.pcie[1], PSU_SOCK.pcie[2] + 2, PSU_SOCK.pcie[3] - 2);
    // SATA de corriente en cadena: disco duro y Lighting Node CORE
    const hddPow = [HD.x0 + 45.5, HD.y0 + 5.5, HD.z0 - 9];
    plug(HD.x0 + 33, HD.x0 + 58, HD.y0 + 1.5, HD.y0 + 9.5, HD.z0 - 13, HD.z0 - 5);
    cab([sockAt('sata'), [200, 60, 40], [270, 40, 22], [320, 35, 24], [hddPow[0], hddPow[1], hddPow[2] - 4]], { w: 10, t: 2.4, wires: 5, up: [0, 1, 0] }, M.ribbon);
    cab([[hddPow[0] + 8, hddPow[1], hddPow[2] - 4], [360, 40, 22], [366, 120, 12], [LN.x0 + 33, LN.y0 - 30, 15], [LN.x0 + 33, LN.y0 - 6, 19]], { w: 10, t: 2.4, wires: 5, up: [0, 0, 1] }, M.ribbon);
    plug(LN.x0 + 21, LN.x0 + 45, LN.y0 - 7, LN.y0 - 0.3, LN.z0 + 2, LN.z1 - 2);
    plug(PS.x1 + 1.6, PS.x1 + 8, PSU_SOCK.sata[0], PSU_SOCK.sata[1], PSU_SOCK.sata[2] + 2, PSU_SOCK.sata[3] - 2);
    // SATA de datos: de SATA5 (bloque de abajo) al disco duro, por la goma de abajo de la barra
    const sataPort = [BX(LAY.sata[2]) + 5, BY(LAY.sata[3] - 4.5), FACE + 6];
    plug(BX(LAY.sata[2]) + 0.3, BX(LAY.sata[2]) + 9, sataPort[1] - 4, sataPort[1] + 4, FACE + 2, FACE + 10);
    plug(HD.x0 + 14, HD.x0 + 30, HD.y0 + 1.5, HD.y0 + 9.5, HD.z0 - 12, HD.z0 - 5);
    cab([[sataPort[0] + 3, sataPort[1], sataPort[2]], [280, sataPort[1], 38], [283, sataPort[1] - 12, 22], [290, 120, 12], [305, 60, 16], [HD.x0 + 22, HD.y0 + 5.5, HD.z0 - 22], [HD.x0 + 22, HD.y0 + 5.5, HD.z0 - 11]], { w: 8, t: 1.6, wires: 1, up: [0, 0, 1] }, M.data);
    // Ventiladores: cada SP120 con su cable PWM a un SYS_FAN de la placa y el RGB a su puerto del Lighting
    // Node CORE (en orden, del 1 al 3); el trasero a SYS_FAN5; los del radiador a CPU_FAN1 y la bomba a PUMP_FAN1
    const HD_ = LY.headers;
    const hdr = id => HD_[id];
    const fanPlug = (id, w = 10) => { const [x, y] = hdr(id); const v = x > 250; plug(x - (v ? 3.5 : w / 2), x + (v ? 3.5 : w / 2), y - (v ? w / 2 : 3.5), y + (v ? w / 2 : 3.5), FACE + 6, FACE + 14); return [x, y, FACE + 13]; };
    const fanOpts = { r: 1.6, period: 5, radial: HI ? 8 : 5 };
    const pwmTo = { 0: 'SYS_FAN1', 1: 'SYS_FAN2', 2: 'SYS_FAN4' };
    SPF.forEach((f, i) => {
      const exit = [f.box.x0 + 2, f.y - 58, f.z - 58];
      const [hx, hy, hz] = fanPlug(pwmTo[i]);
      const behind = [432, f.y - 62, 12];
      const route = i === 2
        ? [[118, 99, 13], [86, 99, 16], [hx, 106, 40]]
        : [[300, hy + 4, 12], [283, hy + 2, 20], [283, hy, 32], [hx + 8, hy, hz + 6]];
      cab([exit, [exit[0] + 8, exit[1] - 2, 36], [432, f.y - 62, 24], behind, ...route, [hx, hy, hz + 4], [hx, hy, hz]], fanOpts, M.sleeve);
      const port = lncPort(i);
      cab([[exit[0], exit[1] + 3, exit[2] + 2], [exit[0] + 8, exit[1] + 1, 38], [434, f.y - 60, 26], [434, f.y - 60, 14], [418, port + (i - 1) * 6, 18], [LN.x1 + 7, port, (LN.z0 + LN.z1) / 2]], fanOpts, M.sleeve);
      plug(LN.x1 + 0.3, LN.x1 + 7, port - 2.6, port + 2.6, LN.z0 + 2.5, LN.z1 - 2.5);
    });
    {
      const [hx, hy, hz] = fanPlug('SYS_FAN5');
      cab([[RF.box.x1 - 2, RF.box.y0 + 6, RF.box.z0 + 4], [RF.box.x1 + 10, RF.box.y0, 70], [hx - 10, hy + 6, 50], [hx, hy, hz + 5], [hx, hy, hz]], fanOpts, M.sleeve);
    }
    {
      const [hx, hy, hz] = fanPlug('CPU_FAN1');
      LY.radFans.forEach(f => cab([[f.box.x0 + 4, f.box.y0 + 2, f.box.z0 + 4], [f.box.x0 + 2, f.box.y0 - 4, 70], [hx + 2, hy + 8, 52], [hx, hy, hz + 5], [hx, hy, hz]], fanOpts, M.sleeve));
      const [px, py, pz] = fanPlug('PUMP_FAN1');
      cab([[BL.x1 - 6, BL.y1 - 4, BL.z1 - 14], [BL.x1 + 6, BL.y1 + 18, 80], [px + 4, py - 6, 55], [px, py, pz + 5], [px, py, pz]], fanOpts, M.round);
      const [ax, ay, az] = fanPlug('JARGB_V2_2', 8);
      cab([[BL.x1 - 10, BL.y1 - 2, BL.z1 - 16], [BL.x1 + 14, BL.y1 + 10, 85], [ax + 6, ay - 8, 56], [ax, ay, az + 5], [ax, ay, az]], fanOpts, M.round);
      cab([[BL.x1 - 14, BL.y1 - 2, BL.z1 - 12], [BL.x1 + 10, BL.y1 + 30, 100], [LY.radFans[0].box.x1 - 10, LY.radFans[0].box.y0 - 6, 100], [LY.radFans[0].box.x1 - 10, LY.radFans[0].box.y0 + 2, 100]], fanOpts, M.round);
    }
    // USB 2.0 del Lighting Node CORE a JUSB3, por el pasacables de la cubierta
    {
      const [ux, uy] = hdr('JUSB3');
      plug(ux - 7.5, ux + 7.5, uy - 3.5, uy + 3.5, FACE + 6, FACE + 16);
      cab([[LN.x0 - 3, (LN.y0 + LN.y1) / 2, (LN.z0 + LN.z1) / 2], [320, 200, 13], [230, 112, 12], [215, 100, 30], [205, 107, 44], [ux + 4, uy - 4, FACE + 24], [ux, uy, FACE + 16]], { r: 2.3, period: 6 }, M.round);
    }
    // Frontal de la caja: USB-C (JUSB1), USB 3.0 (JUSB2), botones (JFP1) y audio (JAUD1), desde el panel de arriba
    {
      const top = [430, 455, 14];
      const [c1x, c1y] = hdr('JUSB1');
      plug(c1x - 4, c1x + 4, c1y - 6, c1y + 6, FACE + 7, FACE + 17);
      cab([top, [425, 380, 12], [300, c1y - 4, 12], [283, c1y - 2, 22], [283, c1y, 34], [c1x + 6, c1y, FACE + 20], [c1x, c1y, FACE + 16]], { r: 2.4, period: 6 }, M.round);
      const [c2x, c2y] = hdr('JUSB2');
      plug(c2x - 5.5, c2x + 5.5, c2y - 13, c2y + 13, FACE + 8, FACE + 19);
      cab([[top[0] - 4, top[1], top[2]], [420, 390, 13], [300, c2y + 6, 13], [283, c2y + 4, 22], [283, c2y + 2, 34], [c2x + 8, c2y, FACE + 22], [c2x, c2y, FACE + 18]], { r: 3, period: 6 }, M.round);
      [['JFP1', 228, 13], ['JAUD1', 75, 16]].forEach(([id, gx, dz]) => {
        const [hx, hy] = hdr(id);
        plug(hx - 7, hx + 7, hy - 3, hy + 3, FACE + 6, FACE + 15);
        cab([[top[0] - 8, top[1], top[2] + 4], [418, 300, 11], [300, 112, 11], [gx + 10, 100, dz], [gx, 106, 42], [hx, hy - 4, FACE + 20], [hx, hy, FACE + 14]], { r: 1.7, period: 5 }, M.round);
      });
    }

    // ===== FLUJO DE AIRE: entra por los tres SP120 y sale por el radiador y por detrás =====
    const FLOWS = [
      ...SPF.map(f => ({ cold: true, pts: [[540, f.y, f.z], [450, f.y, f.z], [370, f.y - 8, f.z + 10], [290, f.y - 20, f.z + 22]] })),
      ...LY.radFans.map(f => ({ cold: false, pts: [[f.x, 330, f.z], [f.x, 395, f.z], [f.x, 450, f.z], [f.x, 540, f.z]] })),
      { cold: false, pts: [[170, RF.y, RF.z], [100, RF.y, RF.z], [20, RF.y, RF.z], [-70, RF.y, RF.z]] }
    ].map(f => ({ ...f, curve: new THREE.CatmullRomCurve3(f.pts.map(p => at(...p))) }));
    const PER = 5;
    const arrowGeo = new THREE.ConeGeometry(7 * S, 20 * S, 10);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false });
    const arrows = new THREE.InstancedMesh(arrowGeo, arrowMat, FLOWS.length * PER);
    const cold = new THREE.Color(0x4fb6ff), warm = new THREE.Color(0xff7a3d);
    FLOWS.forEach((f, i) => { for (let k = 0; k < PER; k++) arrows.setColorAt(i * PER + k, f.cold ? cold : warm); });
    arrows.frustumCulled = false;
    arrows.renderOrder = 1;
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

    // ----- Halos y luces de la iluminación -----
    // Halos: discos con degradado y mezcla aditiva (un brillo suave sin posprocesado), en una InstancedMesh.
    // Luces puntuales: una por zona en escritorio y dos en equipos modestos. Van en la capa de la caja (siempre
    // visible: si se ocultaran cambiaría el número de luces y se recompilarían los shaders) y siguen a su pieza
    const haloList = zones.flatMap(z => z.halos.map(h => ({ z, h })));
    const haloMat = new THREE.MeshBasicMaterial({ map: T.glowRadial, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), haloMat, haloList.length);
    haloList.forEach(({ h }, i) => { h.i = i; halo.setMatrixAt(i, mtx(h.pos, h.q, h.s)); halo.setColorAt(i, new THREE.Color(0)); });
    halo.frustumCulled = false;
    halo.renderOrder = 2;
    addStatic(halo, [0, 0, 0], 'case');
    // Pocas luces puntuales, cada una con varias zonas: cada luz más alarga la compilación de todos los shaders
    // y el sombreado de cada píxel. Con poca potencia, solo la de dentro
    const LIGHT_GROUPS = HI ? [['sp0', 'sp1', 'sp2'], ['cap', 'ram', 'rad0', 'rad1']] : [['cap', 'ram', 'rad0', 'rad1']];
    const lights = LIGHT_GROUPS.map(names => {
      const light = new THREE.PointLight(0xffffff, 0, 9, 2);
      layers.case.add(light);
      return { light, zones: names.map(n => zones.find(z => z.name === n)) };
    });

    flush();
    // Lo translúcido se dibuja después de todo lo opaco y en un orden fijo, no según su distancia a la cámara:
    // flechas del aire (1), halos (2) y, encima, el cristal (3), que tiñe lo que hay detrás
    Object.values(layers).forEach(layer => layer.traverse(o => { if (o.isMesh && o.material === M.glass) o.renderOrder = 3; }));

    // ----- Sombras -----
    // Dentro de la caja no se reciben sombras (la tapa de arriba lo dejaría todo a oscuras) y solo proyectan
    // sombra en el suelo las piezas grandes: menos trabajo en cada fotograma
    Object.values(layers).forEach(layer => layer.traverse(o => {
      if (!o.isMesh) return;
      o.receiveShadow = false;
      o.castShadow = !!o.userData.shadow;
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
    allMats.forEach(m => { m.userData.baseOpacity = m.opacity; m.userData.alpha = 1; m.userData.noDepth = m.depthWrite === false; });
    XRAY_MATS.forEach(m => { m.userData.xray = true; });
    MATS.side.forEach(m => { m.userData.ghostable = true; });
    let ghostSide = false;
    // Lo opaco (fades) solo es transparente mientras le falta opacidad; lo translúcido (cristal, halos) nunca
    // escribe profundidad
    function refresh(m) {
      const x = state.xray && m.userData.xray ? XRAY : 1;
      const ghost = ghostSide && m.userData.ghostable ? 0.1 : 1;
      const a = m.userData.baseOpacity * m.userData.alpha * x * ghost;
      if (m.userData.fades) setOpacity(m, a);
      else { m.opacity = a; m.depthWrite = false; }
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
      // Los SP120 salen por delante (con el frontal quitado) y el Lighting Node CORE, por el lateral opaco
      sp120: { explode: [120, 0, 0], path: e => ({ p: [120 * smooth(e), 0, 0], a: fadeFrom(e, 0.3) }) },
      lnc: { explode: [0, 0, -110], path: e => ({ p: [0, 0, -150 * smooth(e)], a: fadeFrom(e, 0.4) }) },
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

    // ----- RGB: color, efectos, luces y halos -----
    const rgbColor = new THREE.Color();
    const COLORS = { white: 0xf2f4f7, red: 0xff2d3d, green: 0x2dff7a, blue: 0x2d7bff, purple: 0xa34dff };
    let fxTime = 0;
    const tmpC = new THREE.Color();
    // Color de un LED en el instante t (s): fijo, respiración (4 s), arcoíris (recorre el tono a lo largo de cada
    // zona y de abajo arriba) u ola (una franja de luz que sube por la caja)
    function ledColor(l, t, out) {
      if (state.rgbEffect === 'rainbow') return out.setHSL((((t * 0.09 + l.u * 0.35 + l.w * 0.6) % 1) + 1) % 1, 1, 0.5);
      out.copy(rgbColor);
      if (state.rgbEffect === 'breathing') return out.multiplyScalar(0.1 + 0.9 * (0.5 + 0.5 * Math.cos((t / 4) * Math.PI * 2)));
      if (state.rgbEffect === 'wave') { const k = 0.5 + 0.5 * Math.cos((l.w * 1.8 - t * 0.5) * Math.PI * 2); return out.multiplyScalar(0.06 + 0.94 * k * k); }
      return out;
    }
    function paintRgb() {
      zones.forEach(z => z.color.setRGB(0, 0, 0));
      leds.forEach(l => {
        ledColor(l, fxTime, tmpC);
        l.mesh.setColorAt(l.i, tmpC);
        l.z.color.add(tmpC);
      });
      zones.forEach(z => {
        z.color.multiplyScalar(1 / Math.max(1, z.n));
        z.blades.forEach(b => b.mesh.setColorAt(b.i, z.color));
      });
      ledMeshes.forEach(m => { m.instanceColor.needsUpdate = true; });
      spSet.mesh.instanceColor.needsUpdate = true;
    }
    // Opacidad de una capa (0 si está oculta)
    function alphaOf(key) {
      for (let o = layers[key]; o; o = o.parent) if (!o.visible) return 0;
      const ms = MATS[key];
      return ms && ms.length ? ms[0].userData.alpha : 1;
    }
    // Antes de cada dibujo, las luces y los halos siguen a su pieza (que puede estar moviéndose o desvanecida)
    const tmpV = V(0, 0, 0), tmpV2 = V(0, 0, 0), tmpC2 = new THREE.Color(), tmpQ2 = new THREE.Quaternion(), tmpS2 = V(1, 1, 1), tmpM2 = new THREE.Matrix4();
    function syncGlow() {
      const k = isLight() ? 0.55 : 1;
      halo.visible = state.rgb;
      layers.case.updateWorldMatrix(true, false);
      const toCase = tmpM2.copy(layers.case.matrixWorld).invert();
      zones.forEach(z => {
        const g = layers[z.key];
        const a = state.rgb ? alphaOf(z.key) : 0;
        const c = z.color;
        z.alpha = a;
        z.halos.forEach(h => {
          tmpV.copy(h.pos).applyMatrix4(g.matrixWorld).applyMatrix4(toCase);
          halo.setMatrixAt(h.i, tmpM.compose(tmpV, h.q, h.s));
          halo.setColorAt(h.i, tmpC.copy(c).multiplyScalar((isLight() ? 0.22 : 0.42) * a));
        });
      });
      // Cada luz: en el centro de sus zonas, con su color medio y la suma de sus potencias
      lights.forEach(({ light, zones: zs }) => {
        tmpV2.set(0, 0, 0);
        tmpC2.setRGB(0, 0, 0);
        let power = 0;
        zs.forEach(z => {
          tmpV.copy(z.center).applyMatrix4(layers[z.key].matrixWorld).applyMatrix4(toCase);
          tmpV2.add(tmpV);
          const w = z.power * z.alpha;
          tmpC2.add(tmpC.copy(z.color).multiplyScalar(w));
          power += w;
        });
        light.position.copy(tmpV2.multiplyScalar(1 / zs.length));
        light.updateMatrixWorld();
        const m = Math.max(tmpC2.r, tmpC2.g, tmpC2.b, 1e-4);
        light.color.setRGB(tmpC2.r / m, tmpC2.g / m, tmpC2.b / m);
        light.intensity = power > 0 ? k * m * (HI ? 1 : 1.6) : 0;
      });
      halo.instanceMatrix.needsUpdate = true;
      halo.instanceColor.needsUpdate = true;
    }
    let sceneRoot = layers.case;
    while (sceneRoot.parent) sceneRoot = sceneRoot.parent;
    sceneRoot.onBeforeRender = syncGlow;
    function applyRgb(accent, look) {
      fill.intensity = look.key * (isLight() ? 0.35 : 0.5);
      if (state.rgbColor === 'accent') rgbColor.copy(accent);
      else rgbColor.set(COLORS[state.rgbColor] || 0xffffff);
      const glow = isLight() ? 1.5 : 2.4;
      ledMats.forEach(m => {
        m.color.copy(m.userData.base).multiplyScalar(state.rgb ? 0.15 : 1);
        m.userData.emissive.setRGB(1, 1, 1);
        m.userData.glow = state.rgb ? glow * m.userData.k : 0;
      });
      paintRgb();
    }

    // ----- Animación continua: ventiladores, efectos de luz y flechas del aire -----
    function animate(delta) {
      spinSets.forEach(s => { s.fans.forEach(f => { f.angle += delta * f.speed; }); spinUpdate(s); });
      if (state.rgb && state.rgbEffect !== 'static') { fxTime += delta; paintRgb(); }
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
      gpu: { target: P(160, 200, 120), dir: [0.3, -0.25, 1], radius: 5.5 },
      fans: { target: P(400, 260, 115), dir: [-0.35, 0.12, 1], radius: 5 }
    };
    // Vista de cada paso del montaje (null: la de inicio)
    function stepView(step) {
      const id = step > 0 ? STEPS[step - 1].id : null;
      if (!id || ['cpu', 'ram', 'm2a', 'm2b'].includes(id)) return step === 0 ? null : VIEWS.bench;
      if (id === 'psu') return VIEWS.psu;
      if (id === 'sp120') return VIEWS.fans;
      if (id === 'hdd') return VIEWS.hdd;
      if (id === 'gpu') return VIEWS.gpu;
      return null;
    }

    // ----- API para la página -----
    let core = null;
    let sequence = null;
    const api = {
      N, views: VIEWS, stepView, effects: EFFECTS,
      get: () => ({ ...state }),
      // Cambia el estado; instant: sin animación (también con «reducir movimiento»)
      set(partial, instant) {
        Object.assign(state, partial);
        if (!EFFECTS.includes(state.rgbEffect)) state.rgbEffect = 'static';
        allMats.forEach(refresh);
        layers.cablesOn.visible = state.cables;
        layers.airflow.visible = state.airflow;
        if (state.airflow) updateArrows();
        paintRgb();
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
      focusDir: { case: [0.55, 0.35, 1], glass: [0.3, 0.2, 1], front: [1, 0.2, 0.3], fans: [-0.6, 0.25, 0.8], sp120: [-0.45, 0.15, 1], lnc: [0.25, 0.2, -1], psu: [0.6, 0.45, 1], mb: [0.15, 0.12, 1], cpu: [0.3, 0.25, 1], aio: [0.45, 0.35, 1], ram: [0.7, 0.3, 1], m2a: [0.2, 0.35, 1], m2b: [0.2, 0.35, 1], gpu: [0.3, -0.3, 1], hdd: [0.45, 0.5, -1], cables: [0.2, 0.25, 1] },
      animate,
      onLighting: applyRgb,
      // Al elegir el Lighting Node CORE (detrás de la bandeja), el lateral opaco se vuelve casi transparente
      onSelect(id) {
        const ghost = id === 'lnc';
        if (ghost === ghostSide) return;
        ghostSide = ghost;
        MATS.side.forEach(refresh);
      },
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
    layers: { case: null, side: null, glass: null, front: null, psu: null, sp120: null, lnc: null, mb: null, cpu: 'mb', ram: 'mb', m2a: 'mb', m2hs: 'mb', m2b: 'mb', aio: null, gpu: null, hdd: null, cablesOn: null, cables: 'cablesOn', airflow: null },
    base: 'case',
    layerOf: { case: 'case', fans: 'case', glass: 'glass', front: 'front', sp120: 'sp120', lnc: 'lnc', psu: 'psu', mb: 'mb', cpu: 'cpu', ram: 'ram', m2a: 'm2a', m2b: 'm2b', aio: 'aio', gpu: 'gpu', hdd: 'hdd', cables: 'cables' },
    fades: MYPC_VIEW_PARTS,
    // El visor va dentro de la página (no a pantalla completa): la barra no lo tapa
    overlays: ['part-info-panel'],
    build
  };
})();
