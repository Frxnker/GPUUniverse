// Fase 2a: búsqueda global (Ctrl+K). Encuentra GPU, CPU, placas base y RAM desde cualquier página, agrupa
// los resultados por componente con su tipo visible, lleva a la ficha correcta, se usa con teclado y
// lector de pantalla y es rápida con todos los datos cargados. Cada componente apunta su buscador en
// window.SEARCH_PROVIDERS desde su archivo de datos (registro: COMPONENTS de scripts/shell.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage, delay } = require('./helpers/env');
const { COMPONENTS } = require('../scripts/shell');

const press = (window, target, key, extra = {}) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, ...extra }));

// Abre el buscador con Ctrl+K, espera a que lleguen los datos de los demás componentes y escribe
async function openAndType(window, query) {
  const { document } = window;
  press(window, document, 'k', { ctrlKey: true });
  await window.loadSearchData();
  await delay(20);
  const input = document.getElementById('palette-input');
  input.value = query;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  return input;
}
const groups = document => [...document.querySelectorAll('#palette-list .palette-group')].map(g => ({
  label: g.querySelector('.palette-group-label').textContent,
  items: [...g.querySelectorAll('.palette-item')].map(o => ({
    type: o.querySelector('.palette-type')?.textContent || '',
    title: o.querySelector('.palette-item-title').textContent
  }))
}));

test('registro: cada componente con páginas tiene archivo de datos y su buscador se registra solo', async () => {
  const withData = COMPONENTS.filter(c => c.hub).map(c => [c.id, c.data]);
  assert.deepEqual(withData, [['gpu', 'data.js'], ['cpu', 'data-cpu.js'], ['motherboard', 'data-mb.js'], ['ram', 'data-ram.js'], ['storage', 'data-storage.js']]);
  for (const page of ['index.html', 'pages/gaming.html', 'pages/cpu-desktop.html', 'pages/mb-tools.html', 'pages/ram-compare.html', 'pages/storage-nvme.html', '404.html']) {
    const { window, errors, close } = await loadPage(page, { lang: 'es' });
    await window.loadSearchData();
    await delay(20);
    const providers = Array.from(window.SEARCH_PROVIDERS);
    const ids = providers.map(p => p.id).sort();
    const fields = providers.filter(p => !(p.type && p.group && typeof p.items === 'function' && typeof p.meta === 'function' && (p.open || p.href)));
    // Ningún archivo de datos se carga dos veces (repetiría sus constantes)
    const scripts = ['data.js', 'data-cpu.js', 'data-mb.js', 'data-ram.js', 'data-storage.js'].map(f => [...window.document.scripts].filter(s => s.src.endsWith(`/js/${f}`)).length);
    close();
    assert.deepEqual(errors, [], page);
    assert.deepEqual(ids, ['cpu', 'gpu', 'motherboard', 'ram', 'storage'], page);
    assert.deepEqual(fields, [], page);
    assert.deepEqual(scripts, [1, 1, 1, 1, 1], page);
  }
});

test('desde una página de GPU encuentra CPU y placas base, agrupadas y con su tipo visible', async () => {
  const { window, document, errors, close } = await loadPage('pages/history.html', { lang: 'es' });
  await openAndType(window, '9800x3d');
  const cpu = groups(document);
  const input = await openAndType(window, 'b650');
  const mb = groups(document);
  input.value = '4070ti';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const gpu = groups(document);
  input.value = 'am5';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const am5 = groups(document).map(g => g.label);
  // Memoria RAM: por velocidad y latencia, y por referencia del fabricante
  input.value = '6000 cl28';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const ram = groups(document);
  input.value = 'cmk32gx5m2b6000c30';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const part = groups(document);
  // Almacenamiento: por nombre y por referencia del fabricante
  input.value = '990 pro';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const drive = groups(document);
  input.value = 'mz-v9p2t0bw';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const drivePart = groups(document);
  close();
  assert.deepEqual(errors, []);
  assert.equal(cpu[0].label, 'Procesadores');
  assert.deepEqual(cpu[0].items[0], { type: 'CPU', title: 'Ryzen 7 9800X3D' });
  assert.equal(mb[0].label, 'Placas base');
  assert.deepEqual(mb[0].items.slice(0, 2).map(i => i.title), ['B650', 'B650E']);
  assert.ok(mb[0].items.every(i => i.type === 'Placa base'));
  assert.equal(gpu[0].label, 'Tarjetas gráficas');
  assert.deepEqual(gpu[0].items[0], { type: 'GPU', title: 'RTX 4070 Ti' });
  // «am5» está en procesadores y en chipsets: los dos grupos
  assert.ok(am5.includes('Procesadores') && am5.includes('Placas base'));
  assert.equal(ram[0].label, 'Memoria RAM');
  assert.deepEqual(ram[0].items[0], { type: 'RAM', title: 'Trident Z5 Neo RGB DDR5-6000 CL28 32 GB' });
  assert.equal(part[0].items[0].title, 'Vengeance DDR5-6000 CL30 32 GB');
  assert.equal(drive[0].label, 'Almacenamiento');
  assert.deepEqual(drive[0].items[0], { type: 'SSD y HDD', title: '990 PRO' });
  assert.equal(drivePart[0].items[0].title, '990 PRO');
});

test('al elegir un resultado lleva a su ficha: en la página si se puede y si no, a la página del componente', async () => {
  // En una página de CPU, la ficha de la CPU se abre allí mismo (con Enter)
  const cpuPage = await loadPage('pages/cpu-compare.html', { lang: 'es' });
  const input = await openAndType(cpuPage.window, '9800x3d');
  press(cpuPage.window, input, 'Enter');
  const cpuTitle = cpuPage.document.getElementById('modal-title')?.textContent;
  const paletteClosed = cpuPage.document.getElementById('palette').getAttribute('aria-hidden');
  cpuPage.close();
  assert.equal(cpuTitle, 'Ryzen 7 9800X3D');
  assert.equal(paletteClosed, 'true');

  // En una página de placas, la ficha del chipset; las GPU se abren en cualquier página
  const mbPage = await loadPage('pages/mb-compare.html', { lang: 'es' });
  const mbInput = await openAndType(mbPage.window, 'z790');
  press(mbPage.window, mbInput, 'Enter');
  const mbTitle = mbPage.document.getElementById('modal-title')?.textContent;
  mbPage.window.closeGpuModal();
  const gpuInput = await openAndType(mbPage.window, 'rtx 5090');
  press(mbPage.window, gpuInput, 'Enter');
  const gpuTitle = mbPage.document.getElementById('modal-title')?.textContent;
  mbPage.close();
  assert.equal(mbTitle, 'Intel Z790');
  assert.equal(gpuTitle, 'RTX 5090');

  // Desde la portada, los de CPU y placas van a la página de su segmento con la ficha abierta
  const home = await loadPage('index.html', { lang: 'es' });
  await home.window.loadSearchData();
  await delay(20);
  const providers = Array.from(home.window.SEARCH_PROVIDERS);
  const href = (id, name) => { const p = providers.find(x => x.id === id); return p.href(p.items().find(i => i.name === name)); };
  const links = [href('cpu', 'Ryzen 7 9800X3D'), href('cpu', 'EPYC 9965'), href('motherboard', 'B650'), href('motherboard', 'WRX90'),
    href('ram', 'Vengeance DDR5-6000 CL30 32 GB'), href('ram', 'Ripjaws V DDR4-3200 CL16 32 GB'), href('ram', 'Aegis DDR3-1600 CL11 16 GB'),
    href('storage', '990 PRO'), href('storage', '870 EVO'), href('storage', 'WD Red Plus')];
  home.close();
  assert.deepEqual(links, [
    'pages/cpu-desktop.html?cpu=Ryzen%207%209800X3D',
    'pages/cpu-server.html?cpu=EPYC%209965',
    'pages/mb-desktop.html?chipset=B650',
    'pages/mb-workstation.html?chipset=WRX90',
    'pages/ram-ddr5.html?kit=CMK32GX5M2B6000C30',
    'pages/ram-ddr4.html?kit=F4-3200C16D-32GVK',
    'pages/ram-ddr4.html?kit=F3-1600C11D-16GIS',
    'pages/storage-nvme.html?drive=samsung-990-pro',
    'pages/storage-sata.html?drive=samsung-870-evo',
    'pages/storage-hdd.html?drive=wd-red-plus'
  ]);
  // En una página de RAM, el kit se abre allí mismo
  const ramPage = await loadPage('pages/ram-tools.html', { lang: 'es' });
  const ramInput = await openAndType(ramPage.window, 'flare x5 16gb');
  press(ramPage.window, ramInput, 'Enter');
  const ramTitle = ramPage.document.getElementById('modal-title')?.textContent;
  ramPage.close();
  assert.equal(ramTitle, 'G.Skill Flare X5 DDR5-6000 CL30 16 GB');
  // Y en una de almacenamiento, la unidad
  const drivePage = await loadPage('pages/storage-compare.html', { lang: 'es' });
  const driveInput = await openAndType(drivePage.window, '870 evo');
  press(drivePage.window, driveInput, 'Enter');
  const driveTitle = drivePage.document.getElementById('modal-title')?.textContent;
  drivePage.close();
  assert.equal(driveTitle, 'Samsung 870 EVO');
});

test('teclado y lector de pantalla: combobox, opciones en grupos con nombre, opción activa y número de resultados', async () => {
  const { window, document, close } = await loadPage('pages/gpu.html', { lang: 'ru' });
  const input = await openAndType(window, 'x870');
  const status = document.getElementById('palette-status').textContent;
  const groupsOk = [...document.querySelectorAll('#palette-list [role="group"]')].every(g => document.getElementById(g.getAttribute('aria-labelledby')));
  const options = [...document.querySelectorAll('#palette-list [role="option"]')];
  const first = input.getAttribute('aria-activedescendant');
  press(window, input, 'ArrowDown');
  const second = input.getAttribute('aria-activedescendant');
  const selected = document.getElementById(second).getAttribute('aria-selected');
  const type = document.querySelector('#palette-list .palette-type').textContent;
  const attrs = { role: input.getAttribute('role'), controls: input.getAttribute('aria-controls'), label: input.getAttribute('aria-label') };
  close();
  assert.deepEqual({ role: attrs.role, controls: attrs.controls }, { role: 'combobox', controls: 'palette-list' });
  assert.match(attrs.label, /платы/, 'la etiqueta del campo nombra los componentes, en el idioma de la página');
  assert.ok(groupsOk);
  assert.ok(options.length >= 2);
  assert.notEqual(first, second);
  assert.equal(selected, 'true');
  assert.equal(type, 'Плата', 'el tipo, traducido');
  assert.match(status, /^\d+ результат/);
});

test('rápida con todos los datos cargados: 300 búsquedas variadas en GPU, CPU y placas', async () => {
  const { window, close } = await loadPage('pages/levels.html', { lang: 'es' });
  await window.loadSearchData();
  await delay(20);
  const queries = ['4070', 'rx 7900', 'blackwell', '9800x3d', 'i9 14900k', 'epyc', 'threadripper', 'am5', 'b650', 'z790 d4', 'x', 'r', 'strix', 'lga 1700', 'arc', 'apple m4', 'ryzen 5', 'core ultra', 'w790', 'h610', 'ddr5 6000', 'cl30', 'trident', 'cudimm'];
  window.searchAll('calentar índices'); // la primera búsqueda prepara los índices
  const t0 = Date.now();
  let found = 0;
  for (let i = 0; i < 300; i++) found += window.searchAll(queries[i % queries.length]).length;
  const ms = Date.now() - t0;
  close();
  assert.ok(found > 0);
  assert.ok(ms < 1500, `300 búsquedas en ${ms} ms`);
});
