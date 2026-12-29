import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const workflow = JSON.parse(read('workflow.json'));
const execute = new Function('$input', workflow.nodes[2].parameters.jsCode);
const example = () => JSON.parse(read('example.json'));
const run = input => execute({ first: () => ({ json: input }) })[0].json;

test('exportación inactiva con datos ficticios y propuesta de anticipo', () => {
  assert.equal(workflow.active, false);
  assert.equal(workflow.settings.timezone, 'America/Bogota');
  assert.equal(workflow.nodes[2].parameters.jsCode, read('reconcile.js') + '\nreturn [{json: reconcile($input.first().json)}];\n');
  const input = new Function(workflow.nodes[1].parameters.jsCode)()[0].json;
  const { movements: [row], counts, balances } = run(input);
  assert.equal(row.reservationId, 'SIM-R1');
  assert.equal(row.remaining, 30000000);
  assert.equal(row.evidence.length, 2);
  assert.equal(counts.proposals, 1);
  assert.deepEqual(balances, []);
});

test('alerta repetida y soporte con referencia bancaria común', () => {
  const input = example();
  const [row] = input.evidence;
  input.evidence.push(row, { ...row, id: 'WA-1', source: 'comprobante', reference: 'SIM-WA' });
  const report = run(input);
  assert.equal(report.movements.length, 1);
  assert.equal(report.movements[0].evidence.length, 3);
  assert.deepEqual(run(input), report);
});

test('dos reservas posibles con el mismo importe', () => {
  const input = example();
  input.reservations.push({ ...input.reservations[0], id: 'SIM-R2' });
  const report = run(input);
  assert.equal(report.counts.proposals, 0);
  assert.deepEqual(report.movements[0].candidateIds, ['SIM-R1', 'SIM-R2']);
  assert.equal(report.questions[0].number, 1);
});

test('el importe solo no identifica al huésped', () => {
  const input = example();
  delete input.evidence[0].payer;
  assert.equal(run(input).movements[0].status, 'reserva_por_confirmar');
});

test('registro existente conserva referencia de Odoo', () => {
  const input = example();
  input.odoo.push({ ...input.evidence[0], reference: 'SIM-ODOO', state: 'posted' });
  const report = run(input);
  assert.equal(report.counts.alreadyPosted, 1);
  assert.equal(report.movements[0].odooReference, 'SIM-ODOO');
});

test('fuente caída conserva evidencia y evita propuesta', () => {
  const input = example();
  input.sources.odoo = 'caida';
  const report = run(input);
  assert.equal(report.counts.proposals, 0);
  assert.equal(report.movements[0].odoo, 'sin_verificar');
  assert.equal(report.movements[0].evidence[0].reference, 'SIM-GMAIL-1');
});

test('comprobante aislado y alerta sin referencia quedan pendientes', () => {
  const input = example();
  delete input.evidence[0].bankRef;
  input.evidence.push({ ...input.evidence[0], id: 'WA-2', source: 'comprobante' });
  assert.deepEqual(run(input).movements.map(row => row.status), ['falta_referencia', 'solo_soporte']);
});

test('el corte respeta Bogotá y solo informa saldos de extracto', () => {
  const input = example();
  input.asOf = '2026-12-17T02:00:00Z';
  input.balances = [
    { source: 'alerta', amount: 100, asOf: input.asOf, reference: 'A' },
    { source: 'extracto', account: 'SIM-CTA', amount: 300, asOf: input.asOf, reference: 'E' },
  ];
  const report = run(input);
  assert.equal(report.day, '2026-12-16');
  assert.deepEqual(report.balances.map(row => row.reference), ['E']);
});

test('varios abonos a una reserva requieren aplicación conjunta', () => {
  const input = example();
  input.evidence.push({ ...input.evidence[0], id: 'SIM-2', bankRef: 'SIM-BANCO-2' });
  const report = run(input);
  assert.equal(report.counts.proposals, 0);
  assert.equal(report.questions.length, 1);
  assert.ok(report.movements.every(row => row.status === 'abonos_por_aplicar' && row.remaining === undefined));
});
