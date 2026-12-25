import test from 'node:test';
import assert from 'node:assert/strict';
import {inventoryReport, confirmedInventory, inventoryDisclosure} from '../src/foundation43/report.ts';

const memory = {title:'Amber', mediaIds:[], lifecycle:'active', description:'private detail'};
const excluded = [{...memory, title:'Sample', demo:true}, {...memory, lifecycle:'archived'}, {...memory, lifecycle:'recently_deleted'}];
test('inventory reports only active real titles and photo counts', () => {
  const items = [memory, ...excluded];
  const before = structuredClone(items);
  const report = inventoryReport(items);
  assert.equal(report.count, 1);
  assert.equal(report.csv, '\uFEFF"Memory title","Photo count"\r\n"Amber","0"\r\n');
  assert.equal(Buffer.byteLength(report.csv), 46);
  assert.equal(confirmedInventory(items,report.csv), report.csv);
  assert.deepEqual(items,before);
  assert.throws(()=>inventoryReport(excluded), /No active memories/);
});
test('confirmation handles one and many without exposing titles', () => {
  for (const [count,label] of [[1,'1 active memory.'],[23,'23 active memories.']]) {
    const copy = inventoryDisclosure(count);
    assert.ok(copy.startsWith(label));
    assert.match(copy,/private information/);
    assert.match(copy,/trusted destination/);
    assert.match(copy,/cannot restore/);
  }
});
test('changes to reviewed titles, visibility or photo counts require fresh consent', () => {
  const second = {...memory,title:'Coat',mediaIds:['private-photo']};
  const {csv} = inventoryReport([memory,second]);
  assert.ok(!csv.includes('private-photo'));
  for (const patch of [{title:'Red'}, {mediaIds:['x']}, {lifecycle:'archived'}]) {
    assert.throws(()=>confirmedInventory([{...memory,...patch},second],csv),/Inventory changed/);
  }
});
test('CSV protects spreadsheet cells, preserves quotes and rejects nulls', () => {
  const {csv} = inventoryReport([{...memory,title:' =A1,"値"',mediaIds:['a','b']}]);
  assert.ok(csv.endsWith('"\' =A1,""値""","2"\r\n'));
  assert.throws(()=>inventoryReport([{...memory,title:'x\0y'}]),/null character/);
});
