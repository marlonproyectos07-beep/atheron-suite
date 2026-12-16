import { readFileSync, writeFileSync } from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const nodes = [
  ['Inicio manual', 'manualTrigger', 1, {}],
  ['Datos ficticios', 'code', 2, { jsCode: 'return [{json:' + read('example.json') + '}];' }],
  ['Cierre Hotels', 'code', 2, { jsCode: read('reconcile.js') + '\nreturn [{json: reconcile($input.first().json)}];\n' }],
];
const workflow = {
  name: 'ATH-AI-004 — Cierre Hotels de solo lectura',
  active: false, settings: { executionOrder: 'v1', timezone: 'America/Bogota' },
  nodes: nodes.map(([name, type, typeVersion, parameters], i) => ({
    id: 'ath-hotels-' + i, name, type: 'n8n-nodes-base.' + type, typeVersion,
    position: [260 + 250 * i, 240], parameters,
  })),
  connections: Object.fromEntries(nodes.slice(0, -1).map(([name], i) => [
    name, { main: [[{ node: nodes[i + 1][0], type: 'main', index: 0 }]] },
  ])),
};
writeFileSync(new URL('workflow.json', import.meta.url), JSON.stringify(workflow, null, 2) + '\n');
