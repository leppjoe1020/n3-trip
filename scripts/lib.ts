// 腳本共用：讀取擴充批次（Node 沒有 import.meta.glob，所以自己讀檔）
import { readFileSync, readdirSync } from 'node:fs';
import type { CardBatch } from '../src/data/types.ts';

export const BATCH_DIR = new URL('../src/data/batches/', import.meta.url);
export const readBatches = (): { file: string; data: CardBatch }[] =>
  readdirSync(BATCH_DIR).filter(f => f.endsWith('.json')).sort()
    .map(file => ({ file, data: JSON.parse(readFileSync(new URL(file, BATCH_DIR), 'utf8')) }));
