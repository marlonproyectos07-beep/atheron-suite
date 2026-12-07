# Despliegue del exportador SIRE en produccion (07/12/2026)

Autorizado por Marlon el 07/12/2026 a las 05:44 (Bogota): delta SIRE de la PR #128, commit `50a645d`, exactamente como
se ensayo (`sire-exportador-ensayo-copia-2026-12-07.md`). Sin fusion de la PR, sin archivos generados ni cargados al
portal SIRE, sin fichas sinteticas en produccion. TRA y Smoobu -> Odoo sin cambios. Repositorio publico: solo ids y
codigos.

## 1. Condiciones verificadas antes de escribir
- PR #128 (borrador, sin fusionar), rama remota y arbol limpio en `50a645dcc1e0408a0c3a606e25b5b7f31d0c3b7e`;
  `npm test` en ese arbol: 497/497.
- Paquete de produccion armado en la pagina de atheron1 con los archivos del commit leidos de raw.githubusercontent.com:
  147 092 bytes, sha256 `56cf3cad1ca847a2c0770dfccca0265bf933a7264d71b92d1c295d781e2d2fff`, igual al local.
- `planSire` contra produccion: **258 cambios, 0 bloqueos** (accion 1, configuracion 1, documentos 5, paises 250,
  banderas 1). Firma de los cambios sha256 (16) `d0ae1c275df91c50` y respaldo sin la marca de hora `524ca6280c1a6a0b`:
  **identicos al ensayo** en la copia.

## 2. Respaldo y conteos de control
- `snapshot()` 10:45:10 UTC: 62 788 bytes, sha256 (16) `b6aeae419feb8272`; 141 campos propios, 113 automatizaciones
  activas, 365 xmlid.
- Respaldo exacto de lo reemplazado: `sire-delta-respaldo-produccion-2026-12-07.json`, 13 790 bytes, sha256
  `9edae12b0aa8d517b793dbc7bc72454824172a70346e8d0df6d2fa2a2096bb90` (comprobado completo en la pagina). Contiene el
  codigo anterior de la accion 2028 y los valores anteriores (vacios) del establecimiento 1, de 5 tipos de documento y de
  250 paises. Ningun dato de huespedes.
- Conteos antes: `sale.order` 1613, `x_guests_line` 7, `survey.user_input` 40, `account.move` 5349, `account.payment`
  2535, `x_report_attempt` 0, `x_tra_amount` 0, `ir.attachment` 6137, `mail.activity` 3599, `planning.slot` 647;
  adjuntos SIRE 0; las 7 fichas sin estado SIRE.

## 3. Aplicacion (una sola vez, 10:46 UTC, 43,3 s)
`applySire`: 258 escrituras, en este orden: accion 2028, configuracion, 5 documentos, 250 paises y, al final, las dos
banderas.

## 4. Verificacion
| Control | Resultado |
|---|---|
| `verifySire` | `{ ok: true, changes: 0, blocked: [] }` |
| Accion 2028 | codigo objetivo, sha256 (16) `7105162cd5ba80c8`, 3 964 caracteres; tipo codigo; accion manual en el menu Accion de "Guests Line" |
| Establecimiento 1 | 119520 / 25899, `E` / `S`, `%d/%m/%Y`, `latin-1`; `x_sire_codes_verified` y `x_sire_export_enabled` = true; reportante vacio |
| Documentos | pasaporte (2) 3, cedula de extranjeria (9) 5, cedula extranjera (3) 10, PPT (13) 52, PEP (10) 55 |
| Paises | 250 con codigo (CO 169, VE 850, US 249, NL 573, ES 245); XI sin codigo |
| Conteos de control | identicos a los de antes (reservas, pagos, contabilidad, fichas, formularios, actividades, planificacion, adjuntos) |
| Fichas | estados SIRE sin cambio; 0 archivos SIRE generados |
| Automatizaciones activas | 113, identicas (id, nombre, modelo y fecha de escritura) |
| Uso de la accion 2028 | 0 automatizaciones y 0 crons la ejecutan: solo se lanza a mano |
| TRA | modo del establecimiento y `x_tra_config_verified` = false sin cambio; `TRA_ENABLED`, `TRA_EMITTER_ENABLED` y `TRA_AUTO_SEND` = `no` en GitHub |

## 5. Que permiten las banderas
Las dos banderas solo habilitan la accion manual "[SIRE/TRA] Generar archivo SIRE": un administrador selecciona fichas
de extranjeros con un movimiento pendiente y obtiene el TXT como adjunto del establecimiento; esas fichas quedan "en
envio" para no duplicarse. No transmiten nada: la carga al portal sigue siendo manual con el usuario SIRE de la empresa y
despues se registra con "Marcar cargado en portal SIRE".

## 6. Reversion (no usada)
`revertSire(respaldo)` con el archivo de la seccion 2: solo actua si todo sigue en el objetivo; apaga primero las
banderas y devuelve accion, configuracion, documentos y paises. Ensayada en la copia: estado identico al anterior.

## 7. Pendiente para la primera carga oficial
- Un huesped extranjero con datos completos (documento, apellidos y nombres separados, nacionalidad, procedencia,
  destino, nacimiento) y su movimiento real acreditado por Recepcion. La reserva 03851 no esta completa (falta destino,
  separacion de apellidos y llegada acreditada) y no se completa por suposicion.
- Comprobar en el portal SIRE, con la sesion de la empresa, que ese movimiento no este ya reportado.
- Autorizacion especifica de Marlon para generar el archivo y cargarlo.
- Fusion de la PR #128: decision aparte.
