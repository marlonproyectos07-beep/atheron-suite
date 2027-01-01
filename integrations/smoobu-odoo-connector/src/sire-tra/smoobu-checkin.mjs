/**
 * Lector del "Online check-in" de Smoobu (descarga de texto por reserva) y
 * propuesta de campos para las fichas x_guests_line.
 *
 * NO ESCRIBE NADA. Devuelve una propuesta que se revisa antes de aplicarla:
 *  - solo rellena campos vacíos; lo distinto se informa como diferencia;
 *  - solo cruza fichas por número de documento;
 *  - nunca propone próximo destino, llegada, salida ni consentimiento
 *    (Smoobu no los entrega).
 */

const CLAVES = {
  'first name': 'nombres',
  'last name': 'apellidos',
  'date of birth': 'nacimiento',
  nationality: 'nacionalidad',
  'reason for visit': 'motivo',
  city: 'ciudad',
  country: 'pais',
  'document type': 'tipoDocumento',
  'document number': 'documento',
  'ciudad y país de procedencia': 'procedencia',
};

const limpio = (v) => String(v ?? '').trim();

/** DD/MM/AAAA -> AAAA-MM-DD; cualquier otra cosa (o fecha imposible) -> ''. */
export function fechaIso(v) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(limpio(v));
  if (!m) return '';
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : '';
}

/** Cada "First Name" abre un huésped. El primero es el principal. */
export function parseCheckinText(texto) {
  const huespedes = [];
  for (const linea of String(texto ?? '').split(/\r?\n/)) {
    const i = linea.indexOf(':');
    if (i < 0) continue;
    const clave = CLAVES[linea.slice(0, i).trim().toLowerCase()];
    if (!clave) continue;
    if (clave === 'nombres') huespedes.push({ principal: huespedes.length === 0 });
    const h = huespedes.at(-1);
    if (h) h[clave] = limpio(linea.slice(i + 1));
  }
  return huespedes;
}

export const documentoNormal = (v) => limpio(v).toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * Campos de texto y fecha que se pueden rellenar sin interpretar. Los que son
 * relaciones (país, nacionalidad, tipo de documento) salen aparte, con el texto
 * original, para resolverlos contra Odoo.
 */
export function camposDe(h) {
  const vals = {};
  const resolver = {};
  const revisar = [];
  const pon = (k, v) => { if (v) vals[k] = v; };

  pon('x_given_names', h.nombres);
  // Smoobu entrega un solo campo de apellidos: con dos o más palabras no se
  // puede saber dónde se parte (o si es un apellido compuesto).
  if (h.apellidos && !/\s/.test(h.apellidos)) pon('x_surname_1', h.apellidos);
  else if (h.apellidos) revisar.push('APELLIDOS_SIN_SEPARAR');
  pon('x_identity_number', h.documento);
  pon('x_residence_text', h.ciudad);
  pon('x_origin_text', h.procedencia);
  pon('x_travel_reason', h.motivo);
  const nac = fechaIso(h.nacimiento);
  pon('x_birth_date', nac);
  if (h.nacimiento && !nac) revisar.push('FECHA_NACIMIENTO_ILEGIBLE');

  if (h.pais) resolver.x_residence_country_id = h.pais;
  if (h.nacionalidad) resolver.x_nationality = h.nacionalidad;
  if (/^passport$/i.test(h.tipoDocumento ?? '')) resolver.x_doc_type_id = h.tipoDocumento;
  else if (h.tipoDocumento) revisar.push('TIPO_DOCUMENTO_AMBIGUO');

  return { vals, resolver, revisar };
}

const vacio = (v) => v === undefined || v === null || v === false || limpio(v) === '';
const comparable = (k, v) => (k === 'x_identity_number' ? documentoNormal(v) : limpio(v).toLowerCase());

/**
 * @param huespedes salida de parseCheckinText
 * @param fichas lectura de x_guests_line de ESA reserva
 */
export function proponer(huespedes, fichas) {
  const out = { completar: [], diferencias: [], sinFicha: [], fichasSinCheckin: [], ambiguos: [] };
  const usadas = new Set();
  huespedes.forEach((h, indice) => {
    const doc = documentoNormal(h.documento);
    const iguales = doc ? fichas.filter((f) => documentoNormal(f.x_identity_number) === doc) : [];
    const repetido = doc && huespedes.filter((o) => documentoNormal(o.documento) === doc).length > 1;
    if (iguales.length > 1 || repetido) {
      iguales.forEach((f) => usadas.add(f.id));
      out.ambiguos.push(indice);
      return;
    }
    const campos = camposDe(h);
    if (!iguales.length) {
      // Sin documento o sin coincidencia: lo decide una persona, no se crea sola.
      out.sinFicha.push({ indice, ...campos });
      return;
    }
    const ficha = iguales[0];
    usadas.add(ficha.id);
    const vals = {};
    for (const [k, v] of Object.entries(campos.vals)) {
      if (vacio(ficha[k])) vals[k] = v;
      else if (comparable(k, ficha[k]) !== comparable(k, v)) out.diferencias.push({ id: ficha.id, campo: k });
    }
    // Las relaciones solo se ofrecen si el campo está vacío.
    const resolver = Object.fromEntries(Object.entries(campos.resolver).filter(([k]) => vacio(ficha[k])));
    out.completar.push({ id: ficha.id, indice, vals, resolver, revisar: campos.revisar });
  });
  out.fichasSinCheckin = fichas.filter((f) => !usadas.has(f.id)).map((f) => f.id);
  return out;
}
