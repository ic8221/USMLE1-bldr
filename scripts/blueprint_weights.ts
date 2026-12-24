// Usage: npx tsx scripts/blueprint_weights.ts <path-to-nbme_bank/exams>
// Prints the share of items per normalized system / discipline / task type,
// then the item count per form, to check whether any form's mix really differs.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeDiscipline, normalizeSystem, normalizeTaskType } from '../src/utils/scoreModel';

const dir = process.argv[2];
const counts = { system: new Map<string, number>(), discipline: new Map<string, number>(), task: new Map<string, number>() };
const forms = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const perForm = new Map<string, number[]>();
let n = 0;
for (const [fi, f] of forms.entries()) {
  for (const q of JSON.parse(readFileSync(join(dir, f), 'utf8'))) {
    const t = q.tags ?? {};
    n++;
    const bump = (dim: string, m: Map<string, number>, k: string) => {
      m.set(k, (m.get(k) ?? 0) + 1);
      const row = perForm.get(`${dim}: ${k}`) ?? forms.map(() => 0);
      row[fi]++;
      perForm.set(`${dim}: ${k}`, row);
    };
    bump('system', counts.system, normalizeSystem(t.system));
    bump('discipline', counts.discipline, normalizeDiscipline(t.discipline));
    bump('task', counts.task, normalizeTaskType(t.task_type));
  }
}
for (const [k, m] of Object.entries(counts)) {
  console.log(`// ${k} (n=${n})`);
  for (const [name, c] of [...m].sort((a, b) => b[1] - a[1])) console.log(`  '${name}': ${(c / n).toFixed(4)},`);
}
console.log(`// items per form: ${forms.join(' ')}`);
for (const [name, row] of perForm) console.log(`// ${name.padEnd(48)}${row.map((x) => String(x).padStart(4)).join('')}`);
