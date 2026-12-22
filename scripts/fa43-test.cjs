// Only synthetic data. Real report and platform code with local storage/share doubles.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '../src/foundation43');
function load(file, deps) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const code = ts.transpileModule(text, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  new Function('require', 'exports', code)(key => {
    if (Object.hasOwn(deps, key)) return deps[key];
    throw Error('Unexpected dependency ' + key);
  }, exports);
  return exports;
}
const table = load('tableExport.ts', {});
const { inventoryReport, confirmedInventory } = load('report.ts', { './tableExport.ts': table });
const first = { title: '=2+2', mediaIds: ['privatePhoto'], lifecycle: 'active', answer: 'privateAnswer',
  id: 'privateID', notes: 'privateNotes', source: 'privateSource', location: 'privateLocation' };
const items = [
  first, { ...first, title: 'Pintura, "azul"\nPlanta', mediaIds: [] },
  { ...first, title: 'privateSample', demo: true },
  { ...first, title: 'privateArchive', lifecycle: 'archived' },
  { ...first, title: 'privateDeleted', lifecycle: 'recently_deleted' },
];
const before = JSON.stringify(items);
const { count, csv } = inventoryReport(items);
assert.ok(csv.includes('"\u0027=2+2","1"'), 'CSV_GUARD');
assert.equal(count, 2);
assert.equal(csv, '\ufeff"Memory title","Photo count"\r\n"\'=2+2","1"\r\n"Pintura, ""azul""\nPlanta","0"\r\n');
assert.ok(!csv.includes('private'));
assert.equal(confirmedInventory(items, csv), csv);
assert.throws(() => confirmedInventory(items.slice(1), csv), /Inventory changed/);
assert.throws(() => inventoryReport(items.slice(2)), /No active/);
assert.equal(JSON.stringify(items), before);
for (const prefix of ['=','+','-','@','  \t=','\u200b＝','＠','\n']) {
  assert.ok(inventoryReport([{ ...first, title: prefix + 'T' }]).csv.includes('"\'' + prefix + 'T"'));
}
async function run() {
  const platform = { OS: 'ios' };
  const log = [];
  let stored, corrupt = false, available = true, granted = false, lowSpace = false;
  class File {
    constructor(dir, name) { assert.ok(name.endsWith('.csv')); this.uri = dir + name; }
    create() { this.exists = true; log.push('create'); }
    write(b) { stored = b; }
    async bytes() { return corrupt ? stored.slice(1) : stored; }
    delete() { this.exists = false; log.push('delete'); }
  }
  const { saveInventory } = load('save.native.ts', {
    'react-native': { Platform: platform },
    'expo-file-system': { File, Paths: { cache: 'cache/' } },
    '../storage-space.native': { requireNativeCapacity: async () => { if (lowSpace) throw Error('space'); } },
    'expo-sharing': { isAvailableAsync: async () => available, shareAsync: async (uri, options) => {
      assert.equal(options.mimeType, 'text/csv');
      assert.ok(uri.startsWith('cache/'));
      assert.deepEqual(stored, new TextEncoder().encode(csv));
      log.push('share');
    } },
    'expo-file-system/legacy': {
      StorageAccessFramework: {
        requestDirectoryPermissionsAsync: async () => ({ granted, directoryUri: 'folder/' }),
        createFileAsync: async (dir, name, mime) => {
          assert.equal(mime, 'text/csv'); log.push('save'); return dir + name;
        },
      },
      writeAsStringAsync: async (_, value) => { stored = value; },
      readAsStringAsync: async () => corrupt ? 'broken' : stored,
      deleteAsync: async () => log.push('remove'),
    },
  });
  lowSpace = true;
  await assert.rejects(saveInventory(csv), /space/);
  lowSpace = false;
  assert.throws(() => table.tableExport([['\0Bad header']]), /row 1, column 1/);
  for (const title of ['A\0B','\0=1+1','A\0','\0']) {
    const item = Object.freeze({ ...first, title });
    assert.throws(() => inventoryReport([first, item]), /row 3, column 1/);
    await assert.rejects(async () => saveInventory(confirmedInventory([item], csv)), /row 2, column 1/);
    assert.deepEqual(log, []);
    assert.equal(item.title, title);
    assert.equal(inventoryReport([...items, { ...item, demo: true }]).csv, csv);
  }
  console.log('PASS invalid CSV field blocked before preparing an inventory file');
  available = false;
  await assert.rejects(saveInventory(csv), /unavailable/);
  assert.deepEqual(log, []);
  available = true;
  corrupt = true;
  await assert.rejects(saveInventory(csv), /verify/);
  assert.deepEqual(log.splice(0), ['create', 'delete']);
  corrupt = false;
  assert.match(await saveInventory(csv), /Check your destination/);
  assert.deepEqual(log.splice(0), ['create', 'share', 'delete']);
  platform.OS = 'android';
  assert.match(await saveInventory(csv), /canceled/);
  assert.deepEqual(log, []);
  granted = true;
  corrupt = true;
  await assert.rejects(saveInventory(csv), /verification/);
  assert.deepEqual(log.splice(0), ['save', 'remove']);
  corrupt = false;
  assert.match(await saveInventory(csv), /saved and verified/);
  assert.equal(stored, csv);
  assert.deepEqual(log, ['save']);
  console.log('PASS CasitaDex inventory, lifecycle exclusions, formula guard, stale review and simulated iOS/Android file adapters');
}
run().catch(err => { console.error(err); process.exitCode = 1; });
