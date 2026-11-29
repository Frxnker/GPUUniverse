// Coherencia de la base de datos de CPUs (js/data-cpu.js): campos obligatorios, sin duplicados,
// fuentes conocidas y datos que se contradicen. Lo que no está verificado va a null, nunca inventado.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData, LANGS } = require('./helpers/env');

const data = loadData('data-cpu.js');
const LISTS = { DESKTOP_CPUS: 'desktop', WORKSTATION_CPUS: 'workstation', SERVER_CPUS: 'server' };
const BRANDS = ['amd', 'intel'];
const PRICE_NOTES = ['pending', 'no-official'];

// Campos que deben existir siempre (un dato sin verificar va a null, pero la clave está)
const REQUIRED = ['brand', 'name', 'arch', 'year', 'launch', 'cores', 'threads', 'base', 'boost', 'l3', 'tdp', 'socket', 'mem', 'memCh', 'msrp', 'src'];
// Los de escritorio dicen además si tienen gráficos integrados ('none', el modelo o null)
const REQUIRED_DESKTOP = ['igpu'];
// Lo que necesita el asistente «Monta tu PC» (Fase 6) para comprobar la compatibilidad: no puede faltar
const NOT_NULL = ['brand', 'name', 'arch', 'cores', 'threads', 'socket', 'mem', 'tdp', 'src'];

const each = fn => Object.keys(LISTS).flatMap(list => data[list].map((cpu, i) => fn(list, cpu, i))).filter(Boolean);
const has = v => v !== null && v !== undefined;
const key = name => name.toLowerCase().replace(/[\s-]+/g, '');

test('CPU: las tres listas existen y no están vacías', () => {
  for (const list of Object.keys(LISTS)) assert.ok(Array.isArray(data[list]) && data[list].length > 0, list);
});

test('CPU: metadatos con fecha de revisión y fuentes con nombre y URL https', () => {
  assert.match(data.CPU_DATA_META.reviewed, /^\d{4}-\d{2}-\d{2}$/);
  const bad = Object.entries(data.CPU_SOURCES).filter(([, s]) => !s.name || !/^https:\/\//.test(s.url)).map(([k]) => k);
  assert.deepEqual(bad, []);
});

test('CPU: campos obligatorios presentes y los imprescindibles, con valor', () => {
  const missing = each((list, cpu, i) => {
    const fields = [...REQUIRED, ...(list === 'DESKTOP_CPUS' ? REQUIRED_DESKTOP : [])];
    const absent = fields.filter(f => cpu[f] === undefined || (NOT_NULL.includes(f) && !has(cpu[f])));
    return absent.length ? `${list}[${i}] ${cpu.name || '?'}: ${absent.join(', ')}` : null;
  });
  assert.deepEqual(missing, []);
});

test('CPU: sin nombres duplicados (ni dentro de una lista ni entre listas)', () => {
  const seen = new Map();
  const dups = each((list, cpu) => {
    const prev = seen.get(key(cpu.name));
    seen.set(key(cpu.name), `${list}:${cpu.name}`);
    return prev ? `${list}:${cpu.name} = ${prev}` : null;
  });
  assert.deepEqual(dups, []);
});

test('CPU: cada dato cita fuentes conocidas', () => {
  const bad = each((list, cpu) => {
    const src = Array.isArray(cpu.src) ? cpu.src : [];
    const unknown = src.filter(s => !data.CPU_SOURCES[s]);
    return !src.length || unknown.length ? `${cpu.name}: ${src.length ? unknown.join(', ') : 'sin fuentes'}` : null;
  });
  assert.deepEqual(bad, []);
  const platforms = Object.entries(data.CPU_PLATFORMS).filter(([, p]) => !(p.src || []).length || p.src.some(s => !data.CPU_SOURCES[s])).map(([k]) => k);
  assert.deepEqual(platforms, []);
});

test('CPU: marca, zócalo y memoria coherentes con su plataforma', () => {
  const bad = each((list, cpu) => {
    const platform = data.CPU_PLATFORMS[cpu.socket];
    if (!BRANDS.includes(cpu.brand)) return `${cpu.name}: marca ${cpu.brand}`;
    if (!platform) return `${cpu.name}: zócalo desconocido ${cpu.socket}`;
    if (platform.brand !== cpu.brand) return `${cpu.name}: ${cpu.socket} es de ${platform.brand}`;
    if (!Array.isArray(cpu.mem) || !cpu.mem.length) return `${cpu.name}: sin memoria`;
    const wrong = cpu.mem.filter(m => !/^DDR[345]-\d{4}$/.test(m) || !platform.memory.includes(m.split('-')[0]));
    if (wrong.length) return `${cpu.name}: memoria ${wrong.join(', ')} no encaja con ${cpu.socket}`;
    if (has(cpu.memCh) && !(Number.isInteger(cpu.memCh) && cpu.memCh >= 2 && cpu.memCh <= 12)) return `${cpu.name}: canales ${cpu.memCh}`;
    return null;
  });
  assert.deepEqual(bad, []);
  // Cada plataforma tiene su segmento y algún tipo de memoria, y se usa en el catálogo
  const used = new Set(each((list, cpu) => cpu.socket));
  const platforms = Object.entries(data.CPU_PLATFORMS).filter(([s, p]) => !['desktop', 'workstation', 'server'].includes(p.segment) || !p.memory.length || !used.has(s)).map(([s]) => s);
  assert.deepEqual(platforms, []);
});

test('CPU: núcleos, hilos, frecuencias, caché y consumo sin contradicciones', () => {
  const bad = each((list, cpu) => {
    const issues = [];
    if (!(Number.isInteger(cpu.cores) && cpu.cores > 0)) issues.push('núcleos');
    if (!(Number.isInteger(cpu.threads) && cpu.threads >= cpu.cores && cpu.threads <= cpu.cores * 2)) issues.push('hilos');
    if (has(cpu.p) || has(cpu.e)) {
      if (cpu.p + cpu.e !== cpu.cores) issues.push('P + E ≠ núcleos');
      // En los híbridos de Intel solo los núcleos P tienen dos hilos (los de Arrow Lake, ninguno)
      if (cpu.threads !== cpu.cores && cpu.threads !== cpu.p * 2 + cpu.e) issues.push('hilos de un híbrido');
    }
    if (has(cpu.base) && !(cpu.base > 0 && cpu.base < 7)) issues.push('base');
    if (has(cpu.boost) && !(cpu.boost > 0 && cpu.boost < 7)) issues.push('turbo');
    if (has(cpu.base) && has(cpu.boost) && cpu.boost < cpu.base) issues.push('turbo < base');
    if (has(cpu.l3) && !(cpu.l3 > 0)) issues.push('L3');
    if (has(cpu.l2) && !(cpu.l2 > 0)) issues.push('L2');
    if (!(cpu.tdp > 0 && cpu.tdp <= 600)) issues.push('TDP');
    if (has(cpu.maxPower) && !(cpu.maxPower >= cpu.tdp)) issues.push('potencia turbo < base');
    if (list === 'DESKTOP_CPUS' && cpu.igpu !== null && typeof cpu.igpu !== 'string') issues.push('gráficos');
    return issues.length ? `${cpu.name}: ${issues.join(', ')}` : null;
  });
  assert.deepEqual(bad, []);
});

test('CPU: fecha y precio de lanzamiento con formato válido, o pendientes con su motivo', () => {
  const bad = each((list, cpu) => {
    const issues = [];
    if (has(cpu.launch)) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(cpu.launch)) issues.push(`lanzamiento ${cpu.launch}`);
      else if (Number(cpu.launch.slice(0, 4)) !== cpu.year) issues.push('año ≠ lanzamiento');
    }
    if (has(cpu.year) && !(cpu.year >= 2011 && cpu.year <= 2026)) issues.push(`año ${cpu.year}`);
    if (has(cpu.msrp)) {
      if (!(Number.isInteger(cpu.msrp) && cpu.msrp > 0)) issues.push(`precio ${cpu.msrp}`);
      if (has(cpu.priceNote)) issues.push('precio y motivo a la vez');
    } else if (!PRICE_NOTES.includes(cpu.priceNote)) {
      issues.push(`sin precio y sin motivo (${cpu.priceNote})`);
    }
    if (has(cpu.later) && !(cpu.later.usd > 0 && /^\d{4}-\d{2}-\d{2}$/.test(cpu.later.date))) issues.push('precio posterior');
    return issues.length ? `${cpu.name}: ${issues.join(', ')}` : null;
  });
  assert.deepEqual(bad, []);
});

test('CPU: cronología ordenada y Salón de la Fama, con textos en los 6 idiomas', () => {
  // Array.from: los datos vienen de otro contexto de vm y deepEqual compara también el prototipo
  const years = Array.from(data.CPU_TIMELINE, t => Number(t.year));
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  const missing = [];
  data.CPU_TIMELINE.forEach(t => {
    if (!t.title) missing.push(`${t.year}: título`);
    LANGS.filter(l => !(t.desc && t.desc[l])).forEach(l => missing.push(`${t.year} ${t.title}: desc.${l}`));
  });
  data.CPU_HALL_OF_FAME.forEach(h => {
    if (!/^\d{4}$/.test(h.year)) missing.push(`${h.name}: año`);
    ['desc', 'impact'].forEach(f => LANGS.filter(l => !(h[f] && h[f][l])).forEach(l => missing.push(`${h.name}: ${f}.${l}`)));
  });
  assert.deepEqual(missing, []);
});
