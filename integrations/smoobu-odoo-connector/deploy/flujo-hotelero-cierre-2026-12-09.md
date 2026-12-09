# Recorrido hotelero reserva -> reporte: estado real, maquina de estados y pendientes (09/12/2026)

Repositorio publico: solo ids, codigos y fuentes. Ningun dato de huespedes, documentos ni secretos.
Etiquetas: **A** desarrollo probado · **B** instalado en produccion · **C** primer envio oficial aceptado y consultado
en el portal · **D** automatizacion continua habilitada y comprobada.

## 1. Tramos y donde corren (sin portatil ni Chrome)
| Tramo | Ejecuta | Estado | Paso humano que queda |
|---|---|---|---|
| Reserva Smoobu -> pedido Odoo (referencia unica) | GitHub Actions `smoobu-odoo-sync-scheduled` | B en modo REAL: `SYNC_DESBLOQUEO=DESBLOQUEO-120` reconoce la ultima incidencia (#120), asi que el pestillo esta liberado; ejecuciones #116-#131 (01/12-09/12) en modo REAL, maximo 1 pedido borrador por ejecucion (`TOPE_POR_EJECUCION`). Corregido el 09/12: no esta en sombra | Recepcion revisa los avisos de conflicto de cada ejecucion |
| Enlace de registro por reserva | Automatizacion Odoo `au_invite` | B | Enviar el enlace (sin envio automatico autorizado) |
| Formulario -> fichas | Accion Odoo `sa_map` | B con defecto pais/ciudad; correccion **A** (PR #131) | - |
| Validacion | Accion Odoo `sa_validate` | B | Recepcion valida |
| Pago reportado / acreditado / conciliado | Odoo contabilidad | B (manual) | Finanzas registra con soporte bancario y concilia |
| Confirmacion y acceso | Manual | sin registro de "acceso entregado" | Gerencia/Recepcion (politica por aprobar) |
| Llegada / salida reales | Acciones Odoo `sa_arrive` / `sa_depart` | B exige hora; **fecha oficial con hora opcional: A** (esta rama) | Recepcion registra con evidencia |
| Tramo y excepciones con responsable | `src/flow/flow-state.mjs` + `flujo-tablero.yml` (solo lectura, apagado) | A | - |
| TRA (API PMS MinCIT) | GitHub Actions `tra-emitter` (cada hora) | A/B instalado, **apagado** (3 variables en `no`) | Ver seccion 3 |
| SIRE (Migracion) | Accion Odoo `sa_sire_export` (TXT segun guia) | B (exportador) | **Cargue manual del TXT en el portal** y constancia en Odoo |

Credenciales (sin exponerlas): `ODOO_API_KEY`, `SMOOBU_API_KEY/SECRET`, `TRA_TOKEN` como secretos de GitHub Actions;
SIRE con el usuario de la representante legal (no automatizable sin servicio oficial). Esta sesion no puede listar los
secretos (el proxy bloquea esa ruta): la existencia de `TRA_TOKEN` se comprueba en GitHub > Settings > Secrets.

## 2. Maquina de estados (A)
Estado **derivado** de hechos ya guardados en Odoo; no hay tabla nueva ni escritura: persistente por construccion,
idempotente y recuperable tras cualquier interrupcion. Tramos: RESERVA_RECIBIDA, PEDIDO_CREADO, CONTACTO_VERIFICADO,
ENLACE_PREPARADO, ENLACE_ENVIADO, FORMULARIO_RECIBIDO, DATOS_VALIDADOS, PAGO_ACREDITADO, RESERVA_CONFIRMADA,
ACCESO_ENTREGADO, LLEGADA_REAL, SALIDA_REAL, REPORTES_CERRADOS. Cada excepcion con responsable (Recepcion, Finanzas,
Contador, Gerencia, MinCIT, Migracion, Sistema). Interruptor de parada: `x_ath_state.x_emergency` (el mismo del frente
WhatsApp; no se crea otro). TRA: al check-out de toda la estancia; SIRE: por movimiento y solo extranjeros. Rechazado,
incierto o reclamo sin resultado -> revision, nunca reintento. Pruebas: `test/flow-state.test.mjs` (13 escenarios).

"Enlace enviado" y "acceso entregado" no tienen hoy registro en Odoo. Lo debe escribir quien envia (frente WhatsApp
24/7), para no duplicar mensajes ni crear otro disparador: queda como decision de diseno compartida.

## 3. TRA: dependencia externa y alternativa
- Dependencia: valor exacto de `motivo` (p. ej. "Visita a familiares o amigos") y `tipo_acomodacion` para una
  habitacion dentro de una casa turistica. Responsable: MinCIT. Correo del 06/12 sin respuesta al 09/12; seguimiento
  programado una sola vez el 10/12 09:40.
- Alternativa operativa: el portal PMS del RNT solo ofrece "Mis Huespedes" y "Generar token" (sin formulario manual),
  asi que no hay via manual equivalente desde esta cuenta. Mientras tanto: datos, fechas e importe completos y
  verificados en Odoo (la comprobacion sin envio queda en solo bloqueos MinCIT), y nada se declara reportado.
- El lanzamiento comercial de propiedades nuevas no depende de esto: la obligacion TRA de cada RNT se cumple al
  check-out, con su propio RNT y token.

## 4. SIRE: mecanismo disponible
Guia del portal (cuenta 119520, leida el 06/12): reporte por formulario web o por **archivo** (TXT de 13 columnas). El
"Codigo API" del portal es Informacion Anticipada de Pasajeros (aerolineas), no hospedaje. No hay servicio web
documentado para alojamientos: el TXT se genera y valida en Odoo y **se carga a mano**; luego Recepcion registra el
resultado con la constancia ("Registrar resultado de reporte", canal `archivo_sire`). No es automatico.

Solicitud tecnica a Migracion Colombia (borrador, para enviar desde la cuenta de la empresa si gerencia lo aprueba):
> Asunto: SIRE - consulta sobre servicio web para reporte de huespedes (empresa 119520)
> ATHERON S.A.S., establecimiento de alojamiento en Zipaquira, reporta huespedes extranjeros por SIRE con la cuenta de
> empresa 119520. Hoy usamos el cargue de archivo segun la guia del portal. Solicitamos informar si Migracion Colombia
> ofrece un servicio web o integracion oficial para que el software del establecimiento reporte entradas y salidas de
> huespedes, y en ese caso: documentacion tecnica, ambiente de pruebas, requisitos de habilitacion y autenticacion.
> Si no existe, agradecemos confirmarlo para mantener el cargue de archivo como mecanismo oficial.

## 5. Reutilizable para las tres propiedades nuevas (dos casas en Santa Marta, una en Zipaquira)
- Reutilizable sin cambios: codigo (conector, formulario, importador, fichas, movimientos, maquina de estados,
  emisor TRA, exportador SIRE), flujos de GitHub Actions y guias.
- Exige configuracion propia y verificada por propiedad: su propio registro `x_establishment` con su RNT (y titular),
  token TRA del RNT, tipo de acomodacion (casa completa), codigo de ciudad SIRE (Santa Marta no es 25899), recursos
  fisicos (`resource.resource`) y productos, unidades en Smoobu y canales. **No se copia** el RNT 235267, la
  titularidad, la cuenta SIRE ni la configuracion de Atheron Suite sin verificar que les corresponde.
