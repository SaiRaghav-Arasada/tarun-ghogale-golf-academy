import { readFileSync } from 'node:fs';

export const catalog = JSON.parse(readFileSync(new URL('../database/programs.json', import.meta.url), 'utf8'));

export async function programDetails(records, programs = catalog) {
  const overrides = await records.list('catalog', { limit: catalog.length });
  const lookup = new Map(overrides.map(program => [program.id, program]));
  return programs.map(program => ({ ...program, ...lookup.get(program.id) }));
}
