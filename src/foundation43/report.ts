import type { MemoryV2 } from '../sb20-contract';
import { tableExport } from './tableExport.ts';

type Item = Pick<MemoryV2, 'title' | 'mediaIds' | 'lifecycle' | 'demo'>;

// Deliberately allow only two columns. Never serialize the memory or its media.
export function inventoryReport(items: readonly Item[]) {
  const active = items.filter(item => item.lifecycle === 'active' && !item.demo);
  if (!active.length) throw Error('No active memories to export. Sample memories are excluded.');
  const rows = active.map(item => [item.title, String(item.mediaIds.length)]);
  return { count: rows.length, csv: tableExport([['Memory title', 'Photo count'], ...rows]) };
}

export function confirmedInventory(items: readonly Item[], reviewed: string) {
  const current = inventoryReport(items);
  if (current.csv !== reviewed) throw Error('Inventory changed. Review the CSV again.');
  return current.csv;
}
