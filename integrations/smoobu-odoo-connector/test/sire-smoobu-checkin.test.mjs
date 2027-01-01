import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCheckinText, camposDe, proponer, fechaIso } from '../src/sire-tra/smoobu-checkin.mjs';

// Datos ficticios; misma forma que la descarga de Smoobu.
const TEXTO = `Accommodation: 000
Arrival: 01.02.2030
Departure: 02.02.2030

First Name: Ana
Last Name: Prueba
Gender: Female
Date of birth: 05/03/1990
Nationality: Testland
Reason for visit: Ocio
Number of additional guests: 1
City: Ciudad Uno
Country: Testland
Document Type: Passport
Document number: AB 123-456
Ciudad y país de procedencia: Ciudad Dos

First Name: Luis
Last Name: De Ejemplo Doble
Gender: Male
Date of birth: 31/02/1991
Nationality: Testland
City: Ciudad Uno
Country: Testland
Document Type: ID / License
Document number: 999
Ciudad y país de procedencia: Ciudad Dos
`;

test('separa huéspedes y marca al principal', () => {
  const h = parseCheckinText(TEXTO);
  assert.equal(h.length, 2);
  assert.deepEqual(h.map((x) => x.principal), [true, false]);
  assert.equal(h[1].motivo, undefined);
});

test('no parte apellidos, no inventa tipo de documento ni fecha imposible', () => {
  const c = camposDe(parseCheckinText(TEXTO)[1]);
  assert.equal(c.vals.x_surname_1, undefined);
  assert.equal(c.vals.x_birth_date, undefined);
  assert.equal(c.resolver.x_doc_type_id, undefined);
  assert.deepEqual(c.revisar, ['APELLIDOS_SIN_SEPARAR', 'FECHA_NACIMIENTO_ILEGIBLE', 'TIPO_DOCUMENTO_AMBIGUO']);
  assert.equal(fechaIso('05/03/1990'), '1990-03-05');
});

test('solo rellena vacíos, informa diferencias y nunca propone destino ni movimientos', () => {
  const r = proponer(parseCheckinText(TEXTO), [
    { id: 1, x_identity_number: 'ab123456', x_residence_text: false, x_origin_text: 'Otra', x_nationality: [1, 'Testland'] },
    { id: 2, x_identity_number: '777' },
  ]);
  assert.equal(r.completar.length, 1);
  const c = r.completar[0];
  assert.equal(c.vals.x_residence_text, 'Ciudad Uno');
  assert.equal(c.vals.x_origin_text, undefined);
  assert.equal(c.vals.x_identity_number, undefined);
  assert.equal(c.resolver.x_nationality, undefined);
  assert.deepEqual(r.diferencias, [{ id: 1, campo: 'x_origin_text' }]);
  assert.deepEqual(r.sinFicha.map((x) => x.indice), [1]);
  assert.deepEqual(r.fichasSinCheckin, [2]);
  const todas = JSON.stringify(r);
  assert.doesNotMatch(todas, /x_destination|x_arriv|x_depart|x_consent/);
});

test('documento repetido queda para revisión', () => {
  const r = proponer(parseCheckinText(TEXTO), [
    { id: 1, x_identity_number: 'AB123456' }, { id: 2, x_identity_number: 'AB-123456' },
  ]);
  assert.deepEqual(r.ambiguos, [0]);
  assert.equal(r.completar.length, 0);
});

test('texto vacío o ajeno no produce huéspedes', () => {
  assert.deepEqual(parseCheckinText(''), []);
  assert.deepEqual(parseCheckinText('<html>503</html>'), []);
});
