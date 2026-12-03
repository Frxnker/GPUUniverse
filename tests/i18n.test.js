// Traducciones: paridad entre idiomas y cobertura de las claves que usa el código publicado
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, LANGS, listPages, scriptsOf, loadTranslations, flattenKeys, loadData } = require('./helpers/env');

const translations = loadTranslations();
const flat = Object.fromEntries(LANGS.map(lang => [lang, Object.fromEntries(flattenKeys(translations[lang]))]));
const NAMESPACES = Object.keys(translations.es);

// Claves que el código construye por partes: cada patrón debe declararse aquí con sus valores posibles.
// Si aparece un patrón nuevo sin declarar, la prueba falla y pide añadirlo.
const DYNAMIC = {
  'defs.*': ['tflops', 'tdp', 'dlss_fsr', 'msrp', 'ai'],
  'ui.tier_*': ['entry', 'mid', 'high', 'ultra'],
  'fx.cat_*': ['desktop', 'laptop', 'workstation', 'server'],
  'fx.empty_*': ['favorites', 'recent', 'compare'],
  'fx.reason_*': ['view', 'page', 'favorite', 'compare', 'quiz', 'layer', 'tool', 'daily', 'share', 'achievement', 'dailyChallenge', 'game', 'cpuView', 'mbView', 'ramView', 'storageView', 'mypc'],
  'levels.titles.l*': ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  'levels.g_*': ['daily', 'hl', 'year', 'arch', 'time', 'expert'],
  'levels.g_*_desc': ['daily', 'hl', 'year', 'arch', 'time'],
  'levels.color_*': ['emerald', 'blue', 'amber', 'magenta', 'red', 'gold'],
  'levels.*': ['done', 'current', 'locked'],
  'levels.ach.*.name': ACHIEVEMENT_IDS(),
  'levels.ach.*.desc': ACHIEVEMENT_IDS(),
  'workload.*': ['training', 'inference', 'hpc'],
  'learn.parts.*.title': LEARN().parts,
  'learn.parts.*.desc': LEARN().parts,
  'learn.stat.*': LEARN().stats,
  'learn.val.*': LEARN().vals,
  'cpu_learn.parts.*.title': LEARN('CPU_PARTS').parts,
  'cpu_learn.parts.*.desc': LEARN('CPU_PARTS').parts,
  'cpu_learn.stat.*': LEARN('CPU_PARTS').stats,
  'cpu_learn.val.*': LEARN('CPU_PARTS').vals,
  'cpu.seg_*': ['desktop', 'workstation', 'server'],
  'cpu_quiz.why_*': ['gaming', 'create', 'office'],
  'quiz.why_*': ['1080', '1440', '4k'],
  // Placas base (Fase 2): las notas y los matices del overclocking salen de js/data-mb.js
  'mb_learn.parts.*.title': LEARN('MB_PARTS').parts,
  'mb_learn.parts.*.desc': LEARN('MB_PARTS').parts,
  'mb_learn.stat.*': LEARN('MB_PARTS').stats,
  'mb_learn.val.*': LEARN('MB_PARTS').vals,
  'mb.seg_*': ['desktop', 'workstation'],
  'mb.status_*': ['yes', 'bios', 'beta', 'no'],
  'mb.oc_*': MB_DATA().ocNotes,
  'mb.note_*': MB_DATA().notes,
  'mb_quiz.format_*': ['atx', 'matx', 'itx'],
  'mb_tools.check_*': ['socket', 'chipset', 'memory', 'oc'],
  'mb_tools.check_chipset_*': ['yes', 'bios', 'beta', 'no'],
  'mb_tools.verdict_*': ['ok', 'warn', 'fail'],
  // Memoria RAM (Fase 3): formatos, comprobaciones de las herramientas y piezas del visor 3D
  'ram_learn.parts.*.title': LEARN('RAM_PARTS').parts,
  'ram_learn.parts.*.desc': LEARN('RAM_PARTS').parts,
  'ram_learn.stat.*': LEARN('RAM_PARTS').stats,
  'ram_learn.val.*': LEARN('RAM_PARTS').vals,
  'ram.format_*_desc': RAM_DATA().formats,
  'ram.fact_*': RAM_DATA().facts,
  'ram_tools.check_*': ['type', 'form', 'speed', 'profile', 'slots', 'capacity'],
  'ram_tools.check_profile_*': ['expo', 'xmp', 'xmp_amd', 'expo_intel', 'none'],
  'ram_tools.verdict_*': ['ok', 'warn', 'fail'],
  // Almacenamiento (Fase 4): tipos, formatos, comprobaciones de las herramientas y piezas del visor 3D
  'storage_learn.parts.*.title': LEARN('STORAGE_PARTS').parts,
  'storage_learn.parts.*.desc': LEARN('STORAGE_PARTS').parts,
  'storage_learn.stat.*': LEARN('STORAGE_PARTS').stats,
  'storage_learn.val.*': LEARN('STORAGE_PARTS').vals,
  'storage.kind_*': ['nvme', 'sata', 'hdd'],
  'storage.note_*': ['nvme', 'sata', 'hdd'],
  'storage.line_*': STORAGE_DATA().lines,
  'storage.nand_*': STORAGE_DATA().nand,
  'storage.rec_*': STORAGE_DATA().rec,
  'storage.format_*_desc': STORAGE_DATA().formats,
  'storage_tools.use_*': STORAGE_DATA().uses,
  'storage_tools.verdict_*': ['ok', 'warn', 'fail'],
  'storage_tools.check_*_label': ['slot', 'link', 'form', 'm2sata', 'sata', 'bay'],
  'storage_tools.cp_ref_*': ['hdd', 'sata', 'pcie3', 'pcie4', 'pcie5'],
  'storage_tools.cp_limit_*': ['read', 'write', 'both'],
  // Mi PC (Fase M): piezas del visor 3D y pasos del montaje de js/data-mypc.js
  'mypc.parts.*.title': MYPC_DATA().parts,
  'mypc.parts.*.desc': MYPC_DATA().parts,
  'mypc.steps.*.title': MYPC_DATA().steps,
  'mypc.steps.*.text': MYPC_DATA().steps
};

// Piezas del visor y pasos del montaje de «Mi PC» (js/data-mypc.js)
function MYPC_DATA() {
  const { MYPC_VIEW_PARTS, MYPC_STEPS } = loadData('data-mypc.js');
  return { parts: Array.from(MYPC_VIEW_PARTS), steps: Array.from(MYPC_STEPS).map(s => s.id) };
}

// Formatos, usos y valores que se traducen de js/data-storage.js
function STORAGE_DATA() {
  const { STORAGE_DRIVES, STORAGE_FORMATS, STORAGE_USES } = loadData('data-storage.js');
  const drives = Array.from(STORAGE_DRIVES);
  const unique = list => [...new Set(list.filter(Boolean))];
  return {
    formats: Array.from(STORAGE_FORMATS).map(f => f.id),
    uses: Array.from(STORAGE_USES).map(u => u.id),
    lines: unique(drives.map(d => d.line)),
    nand: unique(drives.map(d => d.nand)),
    rec: unique(drives.flatMap(d => Array.from(d.variants).map(v => v.rec))).map(r => r.toLowerCase())
  };
}

// Formatos de módulo (ram.format_*_desc) y sus datos (ram.fact_*) de js/data-ram.js
function RAM_DATA() {
  const { RAM_FORMATS } = loadData('data-ram.js');
  return {
    formats: Array.from(RAM_FORMATS).map(f => f.id),
    facts: [...new Set(Array.from(RAM_FORMATS).flatMap(f => Array.from(f.facts).map(x => x[0])))]
  };
}

// Notas (mb.note_*) y matices del overclocking (mb.oc_*) que usan los chipsets de js/data-mb.js
function MB_DATA() {
  const { MB_CHIPSETS } = loadData('data-mb.js');
  return {
    notes: [...new Set(Array.from(MB_CHIPSETS).flatMap(c => Array.from(c.notes || [])))],
    ocNotes: [...new Set(Array.from(MB_CHIPSETS).map(c => c.ocNote).filter(Boolean))]
  };
}

function ACHIEVEMENT_IDS() {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'progress.js'), 'utf8');
  const block = src.slice(src.indexOf('const ACHIEVEMENTS'), src.indexOf('];', src.indexOf('const ACHIEVEMENTS')));
  return [...block.matchAll(/id:\s*'([a-z0-9_]+)'/g)].map(m => m[1]);
}
// Piezas, etiquetas y valores del visor 3D, leídos de la tabla PARTS (GPU) o CPU_PARTS de js/learn-3d.js
function LEARN(table = 'PARTS') {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'learn-3d.js'), 'utf8');
  const start = src.indexOf(`const ${table} = {`);
  const block = src.slice(start, src.indexOf('};', start));
  return {
    parts: [...block.matchAll(/^\s+([a-z0-9_]+): \[/gm)].map(m => m[1]),
    stats: [...new Set([...block.matchAll(/\['([a-z0-9_]+)',/g)].map(m => m[1]))],
    vals: [...new Set([...block.matchAll(/\{ v: '([a-z0-9_]+)' \}/g)].map(m => m[1]))]
  };
}
// Código que realmente se publica: los scripts que cargan las páginas
const shippedScripts = [...new Set(listPages().flatMap(scriptsOf))].filter(s => s.startsWith('js/') && s !== 'js/i18n.js');
const shippedSources = shippedScripts.map(s => [s, fs.readFileSync(path.join(ROOT, s), 'utf8')]);
const htmlSources = listPages().map(p => [p, fs.readFileSync(path.join(ROOT, p), 'utf8')]);

function usedKeys() {
  const keys = new Map(); // clave -> archivo donde aparece
  const plurals = new Map();
  const dynamicFound = new Set();
  const nsGroup = NAMESPACES.join('|');
  const literal = new RegExp(`(['"\`])((?:${nsGroup})\\.[a-zA-Z0-9_.]+)\\1(?!\\s*\\+)`, 'g');
  const attr = /data-i18n(?:-[a-z-]+)?="([^"$]+)"/g;
  const template = /\b(?:T|t|tr|trPlural)\(\s*`([^`]*\$\{[^`]*)`/g;
  const concat = new RegExp(`(['"])((?:${nsGroup})\\.[a-zA-Z0-9_.]*)\\1\\s*\\+`, 'g');
  const plural = /trPlural\(\s*'([a-zA-Z0-9_.]+)'/g;

  for (const [file, src] of [...shippedSources, ...htmlSources]) {
    for (const m of src.matchAll(attr)) keys.set(m[1], file);
    if (file.endsWith('.html')) continue;
    for (const m of src.matchAll(plural)) plurals.set(m[1], file);
    for (const m of src.matchAll(literal)) {
      const key = m[2];
      if (/\.(html|js|css|png|webp|svg|json)$/.test(key) || key.endsWith('.')) continue;
      if (plurals.has(key)) continue;
      keys.set(key, file);
    }
    for (const m of src.matchAll(template)) {
      const pattern = m[1].replace(/\$\{[^}]*\}/g, '*');
      // "${base}_other" es la implementación de trPlural: lo cubre la prueba de plurales
      if (!pattern.startsWith('*')) dynamicFound.add([pattern, file]);
    }
    for (const m of src.matchAll(concat)) dynamicFound.add([`${m[2]}*`, file]);
  }
  return { keys, plurals, dynamicFound: [...dynamicFound] };
}

test('los 6 idiomas tienen exactamente las mismas claves', () => {
  const base = Object.keys(flat.es).sort();
  for (const lang of LANGS) {
    const keys = Object.keys(flat[lang]).sort();
    const missing = base.filter(k => !(k in flat[lang]));
    const extra = keys.filter(k => !(k in flat.es));
    assert.deepEqual({ lang, missing, extra }, { lang, missing: [], extra: [] });
  }
});

test('ninguna traducción está vacía', () => {
  for (const lang of LANGS) {
    const empty = Object.entries(flat[lang]).filter(([, v]) => typeof v !== 'string' || !v.trim()).map(([k]) => k);
    assert.deepEqual({ lang, empty }, { lang, empty: [] });
  }
});

test('las variables {x} coinciden en todos los idiomas', () => {
  const vars = s => [...String(s).matchAll(/\{([a-z_]+)\}/g)].map(m => m[1]).sort().join(',');
  const mismatches = [];
  for (const key of Object.keys(flat.es)) {
    for (const lang of LANGS) {
      if (vars(flat[lang][key]) !== vars(flat.es[key])) mismatches.push(`${lang}:${key}`);
    }
  }
  assert.deepEqual(mismatches, []);
});

test('toda clave usada en HTML y JS publicados existe en los 6 idiomas', () => {
  const { keys } = usedKeys();
  const missing = [];
  for (const [key, file] of keys) {
    for (const lang of LANGS) if (!(key in flat[lang])) missing.push(`${lang}:${key} (${file})`);
  }
  assert.deepEqual(missing, []);
});

test('las claves construidas por partes están declaradas y existen', () => {
  const { dynamicFound } = usedKeys();
  const undeclared = dynamicFound.filter(([pattern]) => !(pattern in DYNAMIC)).map(([p, f]) => `${p} (${f})`);
  assert.deepEqual(undeclared, [], 'Declara el patrón en DYNAMIC con sus valores posibles');
  const missing = [];
  for (const [pattern] of dynamicFound) {
    for (const value of DYNAMIC[pattern]) {
      const key = pattern.replace('*', value);
      for (const lang of LANGS) if (!(key in flat[lang])) missing.push(`${lang}:${key}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test('los plurales tienen todas las formas de cada idioma (ruso: one/few/many)', () => {
  const { plurals } = usedKeys();
  const missing = [];
  for (const [base] of plurals) {
    for (const lang of LANGS) {
      const rules = new Intl.PluralRules(lang);
      const needed = new Set(['other']);
      for (let n = 0; n <= 200; n++) needed.add(rules.select(n));
      for (const cat of needed) if (!(`${base}_${cat}` in flat[lang])) missing.push(`${lang}:${base}_${cat}`);
    }
  }
  assert.deepEqual(missing, []);
});
