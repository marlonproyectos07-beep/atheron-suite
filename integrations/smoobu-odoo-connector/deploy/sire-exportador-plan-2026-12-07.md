# Exportador SIRE segun la guia oficial: plan de despliegue (07/12/2026)

Estado: **preparado, sin aplicar**. No se cargo ningun archivo al portal SIRE ni se transmitio nada. TRA sin cambios
(las tres variables siguen en `no`). Repositorio publico: solo ids y codigos, ningun dato de huespedes.

## 1. Fuente
Guia del portal SIRE de Migracion Colombia, cuenta de la empresa 119520 (ciudad 25899), seccion "Pasos para reportar
la informacion mediante archivo", y el formulario web oficial, leidos el 06/12/2026 en solo lectura:
- TXT separado por tabuladores, sin encabezado, 13 columnas en este orden: codigo hotel, codigo ciudad, tipo de
  documento, numero, nacionalidad, primer apellido, segundo apellido, nombres, movimiento (E/S), fecha del movimiento
  (dd/mm/aaaa), procedencia, destino, fecha de nacimiento (dd/mm/aaaa);
- codigos solo numericos; apellidos y nombres solo letras; documento alfanumerico de hasta 20 caracteres;
- tipos de documento: pasaporte 3, cedula de extranjeria 5, carne diplomatico 46, documento extranjero 10, PPT 52;
  PEP 55 solo aparece en el formulario web;
- "Codigo API" del portal = Informacion Anticipada de Pasajeros (aerolineas). No aplica a hospedajes.

## 2. Estado de produccion leido el 06/12/2026 (solo lectura)
| Objeto | Valor actual |
|---|---|
| Accion 2028 "[SIRE/TRA] Generar archivo SIRE" | codigo de `main`, 2 780 caracteres, sha256 (16) `0ea6e929d0ac8c3f` |
| Establecimiento 1 (RNT-235267) | empresa 119520, ciudad 25899; movimiento, fecha y codificacion vacios; banderas en `false`; reportante vacio |
| Tipos de documento | 13, ninguno con codigo SIRE |
| Paises | 251, ninguno con codigo SIRE; los 250 del catalogo existen, XI no se mapea |

Con ese estado, `planSire` da **258 cambios y 0 bloqueos** (comprobado con el mismo paquete contra un Odoo simulado
con estos valores).

## 3. Cambios exactos (en este orden)
1. Accion 2028: codigo de `main` -> codigo de esta rama (valida E/S y dd/mm/aaaa, columnas numericas, letras, documento
   <= 20 y caracteres representables; codificacion estricta).
2. Establecimiento 1: `x_sire_move_in_code` = `E`, `x_sire_move_out_code` = `S`, `x_sire_date_format` = `%d/%m/%Y`,
   `x_sire_encoding` = `latin-1`.
3. `x_sire_code` de 5 tipos de documento: pasaporte (id 2) 3, cedula de extranjeria (id 9) 5, cedula extranjera
   (id 3) 10, PPT (id 13) 52, PEP (id 10) 55. La "tarjeta de extranjeria" (id 8) queda sin codigo: esa linea se detiene.
4. `x_sire_code` de 250 paises segun `sire-catalog.json` (p. ej. Colombia 169, Venezuela 850, Estados Unidos 249).
5. Al final: `x_sire_codes_verified` = true y `x_sire_export_enabled` = true.

No se tocan: reportante, titular del RNT, automatizaciones, fichas, reservas, TRA ni Smoobu -> Odoo.

## 4. Procedimiento (consola de atheron1, sesion de administrador)
1. `node scripts/sire-tra-prod-bundle.mjs` y comprobar el sha256 contra el del commit aprobado.
2. `const p = ATH_SIRE_TRA_PROD.bootProduction(window, 'si-aprobado-por-marlon')`; `await p.snapshot()`.
3. `await p.planSire(ATH_SIRE_TRA_PROD.SIRE_CATALOG)`: debe dar 258 cambios y 0 bloqueos. Si hay cualquier bloqueo, se
   detiene sin escribir.
4. Guardar `p.sireBackup()` en `deploy/` antes de aplicar.
5. `await p.applySire()`; `await p.verifySire()` debe dar `{ ok: true, changes: 0, blocked: [] }`.
6. Generar el archivo solo para el caso aprobado y revisarlo; **no cargarlo** sin una aprobacion aparte.

## 5. Reversion
`await p.revertSire(respaldo)`: solo actua si todo sigue en el objetivo; apaga primero las dos banderas y devuelve cada
valor del respaldo (accion, configuracion, 5 documentos y 250 paises). Si algo cambio despues del despliegue, se niega
sin escribir. Probado: deja produccion identica a la de antes.

## 6. Dudas de formato abiertas (no bloquean el despliegue)
- Codificacion: la guia no la fija. Se usa `latin-1`; un nombre con caracteres fuera de latin-1 detiene la linea en vez
  de alterarse. HIPOTESIS: el portal acepta latin-1 (o cp1252).
- PEP (55) solo aparece en el formulario web; si el cargue por archivo lo rechaza, esa linea se reporta por formulario.
- Apellidos con guion o apostrofo: la guia pide "solo letras"; la linea se detiene para que Recepcion la revise contra
  el documento. No se corrige el dato automaticamente.
- XI (Irlanda del Norte) no existe en la tabla SIRE; queda sin codigo.

## 7. Ensayo en copia aislada
Pendiente: la copia `atheron1-pruebas-20261125` ya no existe y crear otra requiere iniciar sesion en odoo.com. El
paquete de la copia (`scripts/sire-tra-bundle.mjs`) ya incluye `planSire`, `applySire`, `verifySire` y `revertSire`.
