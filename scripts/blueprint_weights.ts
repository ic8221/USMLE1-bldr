// Usage: npx tsx scripts/blueprint_weights.ts <path-to-nbme_bank/exams>
// Prints the share of items per normalized system / discipline / task type.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeDiscipline, normalizeSystem, normalizeTaskType } from '../src/utils/scoreModel';

const dir = process.argv[2];
const counts = { system: new Map<string, number>(), discipline: new Map<string, number>(), task: new Map<string, number>() };
let n = 0;
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  for (const q of JSON.parse(readFileSync(join(dir, f), 'utf8'))) {
    const t = q.tags ?? {};
    n++;
    const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
    bump(counts.system, normalizeSystem(t.system));
    bump(counts.discipline, normalizeDiscipline(t.discipline));
    bump(counts.task, normalizeTaskType(t.task_type));
  }
}
for (const [k, m] of Object.entries(counts)) {
  console.log(`// ${k} (n=${n})`);
  for (const [name, c] of [...m].sort((a, b) => b[1] - a[1])) console.log(`  '${name}': ${(c / n).toFixed(4)},`);
}
