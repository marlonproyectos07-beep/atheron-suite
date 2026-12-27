import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const lab = createRequire(import.meta.url)('../lab/registro-unico/aplicar-lab.cjs');

test('solo corre en copias de pruebas, nunca en produccion', () => {
  assert.ok(lab.HOST_PERMITIDO.test('atheron1-pruebas-20261228.odoo.com'));
  assert.ok(!lab.HOST_PERMITIDO.test('atheron1.odoo.com'));
  assert.ok(!lab.HOST_PERMITIDO.test('atheron1-pruebas-1.odoo.com.example.com'));
});

test('letra oscura y boton final verde', () => {
  const css = lab.estilos(28);
  assert.match(css, /\.form-control[^{]*\{color:#111!important/);
  assert.match(css, /\.modal-footer \.btn-primary\{background:#0a6b3d/);
});

test('la vista escapa XML y el arranque es JavaScript valido', () => {
  const arch = lab.arquitectura(28);
  assert.ok(!/&(?!amp;|lt;|gt;)/.test(arch));
  assert.doesNotThrow(() => new Function(lab.ARRANQUE));
  assert.match(lab.ARRANQUE, /!b\.disabled/);
});

test('segundo nombre: se une una sola vez y falla si no hay ancla', () => {
  const base = 'x = 1\n' + lab.ANCLA + '\n';
  const uno = lab.unirSegundoNombre(base);
  assert.match(uno, /p_given2/);
  assert.equal(lab.unirSegundoNombre(uno), uno);
  assert.throws(() => lab.unirSegundoNombre('x = 1\n'));
});

test('el primer nombre va antes que el documento', () => {
  const orden = Object.fromEntries(lab.PLAN_A.map(([k, s]) => [k, s]));
  assert.ok(orden.p_given < orden.p_given2 && orden.p_given2 < orden.p_surname1 && orden.p_surname2 < orden.p_doc_type);
});
