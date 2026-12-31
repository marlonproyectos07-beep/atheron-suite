import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { SERVER_ACTIONS } from '../src/sire-tra/manifest.mjs';

const require = createRequire(import.meta.url);
const prod = require('../deploy/registro-unico-prod.cjs');
const lab = require('../lab/registro-unico/aplicar-lab.cjs');
const unico = require('../lab/registro-unico/formulario-unico.cjs');
const actual = SERVER_ACTIONS.find((a) => a.xmlid === 'sa_map').code;

test('el respaldo coincide con el codigo leido en produccion', () => {
  assert.equal(actual.length, prod.BASE.sa_map.largo);
  assert.equal(createHash('sha256').update(actual).digest('hex').slice(0, 16), prod.BASE.sa_map.sha);
});

test('el codigo objetivo es Python valido y estable', () => {
  const nuevo = prod.codigoObjetivo(actual, lab, unico);
  execFileSync('python3', ['-c', 'import sys; compile(sys.stdin.read(), "sa_map", "exec")'], { input: nuevo });
  assert.match(nuevo, /registro-unico v1/);
  assert.match(nuevo, /p_given2/);
});

test('la vista solo actua sobre la encuesta nueva', () => {
  const v = prod.vista(9, 100, lab);
  assert.match(v, /<t t-if="survey and survey\.id == 9"><style>/);
  assert.ok(v.endsWith('</t></xpath></data>'));
});
