import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { BASE_DEDUP } from '../src/sire-tra/delta-form-dedup-base-2026-12-26.mjs';

const u = createRequire(import.meta.url)('../lab/registro-unico/formulario-unico.cjs');
const spec = u.especificacion();
const porClave = Object.fromEntries(spec.map((q) => [q.key, q]));

test('claves unicas y condiciones que apuntan a preguntas anteriores', () => {
  const vistas = new Set();
  for (const q of spec) {
    for (const [k, a] of q.when || []) { assert.ok(vistas.has(k), q.key + ' depende de ' + k); assert.ok(porClave[k].answers.includes(a)); }
    assert.ok(!vistas.has(q.key));
    vistas.add(q.key);
  }
});

test('destino solo para grupos con extranjeros y nunca obligatorio si no lo sabe', () => {
  assert.equal(porClave.p_dest_known.when.length, 22);
  assert.deepEqual(porClave.p_dest_country.when, [['p_dest_known', 'Sí']]);
  assert.ok(!porClave.p_dest && !porClave.p_res_country);
});

test('el parche del procesamiento es estable y falla sin anclas', () => {
  const uno = u.parchearProceso(BASE_DEDUP);
  assert.match(uno, /is_co/);
  assert.equal(u.parchearProceso(uno), uno);
  assert.throws(() => u.parchearProceso('x = 1'));
});

test('no prepara enlace solo si estan completas todas las personas', () => {
  const uno = u.parchearInvitacion('def prepare():\n' + u.ANCLA_HECHO + '    x = 1\n');
  assert.match(uno, /x_num_adults \+ order\.x_num_children\) or 99/);
  assert.equal(u.parchearInvitacion(uno), uno);
});
