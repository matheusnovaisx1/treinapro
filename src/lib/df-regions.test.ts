import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DF_MAP } from './df-map';
import { DF_REGIONS } from './df-regions';

it('tem as mesmas regiões do banco, todas no mapa', () => {
  const sql = readFileSync('supabase/migrations/016_rank_regional.sql', 'utf8');
  const insert = sql.split('insert into rank_regions (id, name) values')[1].split(';')[0];
  const fromDb = Object.fromEntries([...insert.matchAll(/\((\d+), '([^']+)'\)/g)].map((m) => [m[1], m[2]]));
  expect(DF_REGIONS).toEqual(fromDb);
  expect(Object.keys(DF_MAP)).toEqual(Object.keys(DF_REGIONS));
});
