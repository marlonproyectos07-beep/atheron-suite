# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 26/12/2026, manana (Bogota). Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Corte vigente: 01/01/2027 → `CIERRE-ath-hotels-sire-tra-001-2027-01-01.md`. Corte anterior: 31/12/2026 ~17:50 (ejecutado con aprobacion)
- PR #160 fusionada: `40dbfdb` (codigo probado `55ba774`, 591 pruebas sobre el resultado). Retorno: `checkpoint/main-2026-12-31-pre-160`.
- atheron1: delta una-reserva-un-registro INSTALADO (acciones 2018, 2019, 2021; vista 6869; botones 2051-2053; 2 campos).
  Huellas verificadas; respaldo en el repo y en el parametro `ath.respaldo.reserva_unica_2026_12_30`.
- Enlace 106: anotada la solicitud del 29/12 09:43 por booking. Vencido, sin respuesta; no se extendio ni reenvio.
- `x_tra_config_verified` = false; motivo en el parametro `ath.nota.x_tra_config_verified`. Emisor TRA apagado.
- Probado en Odoo: rechazo sobre enlace no vigente y sobre solicitud repetida. NO probado: "Generar enlace" en pedido
  hermano (omitido: 106 vencido), formulario entre pedidos, enlace automatico de reserva nueva, anotacion exitosa por
  boton, dos clics simultaneos.
- Pendiente: acomodacion (MinCIT), importe sin impuestos, motivo, autorizacion y salida del piloto, primer envio TRA.

## Corte vigente: 30/12/2026
- Paquete de aprobacion: `APROBACION-ath-hotels-sire-tra-001-2026-12-30.md` (matriz, delta, instalacion, reversion,
  primera transmision, pendientes). Guia de celular: `GUIA-RECEPCION-CELULAR.md`.
- PR #160, codigo probado `55ba774` (591 pruebas). Nada nuevo instalado ni activado. TRA apagado.
- Siguiente: decision de gerencia sobre fusionar e instalar; luego verificar huellas en produccion.
- Lo que sigue abajo es el corte del 26/12, solo como historico.

---

## Siguiente tarea ejecutable
1. Gerencia: concepto de los 110.000 (noche 18-19 y 45.000 sin identificar; hubo acompanante?).
2. Gerencia decide la propuesta del 22377 (abajo). No ejecutada.
3. 22332: el huesped respondio destino y dijo haber salido el 16/12; la reserva dice 15/12 y la noche del 15 las cinco
   habitaciones tenian reserva. Confirmar la fecha antes de cualquier movimiento SIRE. Nada escrito en Odoo.
4. Contadora: valor sin impuestos de A (405.000) y C (444.000). No se hallo consulta enviada ni respuesta reciente.
5. TRA bloqueado. A: el mensaje fue leido y no hay respuesta; NO reenviar. La ciudad de residencia consta en el chat;
   faltan procedencia, nacimiento, acompanante, consentimiento, valor sin impuestos y ficha.

## Operacion real 26/12 (manana)
- URGENTE: el titular del enlace del 22333 lo abrio a las 07:33, no quedo ninguna respuesta guardada y escribio que el
  formulario no deja ingresar datos. Causa sin determinar. HIPOTESIS: el bloque del huesped principal es obligatorio y
  quien escribe es el acompanante. No se probo con su enlace. No se logro abrir una copia aislada (menu de bases no
  visible). Pendiente: captura del huesped.
- Hoy no hay estancias directas. Candidato TRA: 22363 (Booking, 2 adultos, 26-27/12): tarifa 103.500 + IVA 19.665 =
  123.165. Falta motivo, datos de ambos, consentimiento, llegada y salida reales. Primeras directas: 30/12 y 02/01.

### Procedimiento TRA para una estancia
1. Antes de llegar: confirmar pedido unico en Odoo y desglose sin impuestos (contadora confirma que valor se reporta).
2. A la llegada: datos de cada huesped, motivo dicho por el huesped y autorizacion expresa. Mientras el formulario no
   este verificado, recepcion los toma con el documento a la vista y conserva la autorizacion escrita.
3. Registrar llegada real y validar la ficha. A la salida: registrar salida real.
4. Precheck de solo lectura. Si no hay bloqueos: un solo envio manual (`tra-emitter`, `order_id` + `send`).
5. Aceptado solo si aparece en "Mis Huespedes" de pms.mincit.gov.co; guardar codigo y constancia.

## Sincronizacion Smoobu y ampliaciones
- La clave es el ID de reserva de Smoobu (`SMOOBU-<id>`). La programada corre en modo real y solo CREA borradores.
- Ampliacion como reserva nueva: genera otro pedido aparte; no se une a la estancia.
- Cambio de fecha en la misma reserva: con estancia iniciada queda BLOQUEADO (ESTANCIA_INICIADA, TARIFA_DISTINTA si cambia
  el total); futura y con igual total, requiere aprobacion. Nunca se aplica sola. Simulado con el planificador y datos
  ficticios, sin Odoo. Por lo mismo, un ajuste manual del 22377 no lo revierte la sincronizacion.

## Preview movil
- Falla en 5 de 5 ramas/PR sin `integrations/atheron-mobile-api` y compila en la que la tiene (#117). El registro de Vercel
  requiere sesion: causa exacta aun sin leer.

## Novedades 26/12 (solo lectura)
- MinCIT: correo del 25/12 sobre motivo y tipo de acomodacion, sin respuesta.
- Migracion: PQRS 577825 abierta, solucion estimada 19/01/2027 (ficha que estaba abierta, sin recargar). El correo del
  25/12 al buzon de atencion al ciudadano fue RECHAZADO (550 5.4.1); la via vigente es la PQRS.
- 22333: enlace sin diligenciar (registro 103), vence 31/12.
- Cartera (grupo), 14 al 23/12: sin anotacion de los pagos de A.

## Propuesta para el 22377 (NO ejecutada)
1. Mantener borrador y no facturarlo nunca: las noches 14 a 18 ya estan en VENT/0675.
2. Con autorizacion: salida 19/12 y nota que remita a VENT/0675, sin crear asientos. Riesgo: el conector puede
   reescribirlo desde Smoobu (la reserva de origen es de una noche).
3. No recuperar como pedidos nuevos las otras cuatro reservas de una noche de Smoobu: duplicarian la estancia.
4. 110.000: comprobante del 19/12 08:03. Entra con la importacion del extracto (Odoo llega hasta el 17/12), no a mano.
5. Factura interna VENT por 110.000 solo con concepto confirmado y autorizacion, conciliada con esa linea.

## Operacion movil y preview
- `atheron-mobile-mcp-preview` falla en todos los commits de main revisados (14). Compila bien en la rama de ATH-MOBILE-002
  (PR #117, borrador), la unica revisada que contiene `integrations/atheron-mobile-api`. Causa probable (HIPOTESIS: no se
  pudo leer el registro de Vercel, pide sesion): el proyecto intenta construir esa carpeta en commits que no la tienen.
- No afecta la operacion SIRE/TRA desde el celular, que usa la app de Odoo. Tampoco afecta `atheron-suite`.
- Coordinacion con ATH-AI-004 (PR #136, borrador): es el cierre de solo lectura y aun no tiene destino movil.
  ATH-MOBILE-002 es consulta de ocupacion. No crear una tercera solucion: SIRE/TRA se opera en Odoo.

## A: auditoria del pedido 22377 (solo lectura)
- Causa de "una noche": Smoobu tiene CINCO reservas directas de una noche en la 301 (14-15, 15-16, 16-17, 17-18 y 18-19/12).
  La recuperacion historica (lote 2) creo el pedido a partir de una sola (la del 14-15): borrador, 65.000, sin factura.
- Ya existe la factura interna VENT/0675 (17/12, pagada, 295.000, sin pedido asociado): noches 14 a 18, un adicional
  acordado y un descuento. Cuadra con 65.000 + 65.000 (pagos) + 165.000 (linea bancaria conciliada).
- Faltan en Odoo: la noche 18-19 y el pago de 110.000 del 19/12 (alerta bancaria y comprobante en WhatsApp).
  Total 295.000 + 110.000 = 405.000. La linea de VENT/0675 sobre la noche 17-18 dice "salida 18/12"; la salida fue el 19.
- La propuesta vigente esta arriba.

## C: grupo del 11-13/12 (verificado en chat, sin pedido)
- Llego: mensajes de llegada el 11/12 por la manana e instrucciones de ingreso; salida el 13/12.
- Habitaciones: se cotizaron 201 y 202. El 11/12 se acordo entregar UNA ese dia y la otra al dia siguiente; el 12/12 se
  aviso que ambas quedaban listas. El chat no dice cual se uso la primera noche ni cuantos durmieron en cada una.
- Personas: el 12/12 piden transporte para 6; hay datos de 5.
- Smoobu: la lista del 11-13/12 no muestra reserva a nombre del titular en 201/202; el calendario muestra bloqueos manuales
  (el revisado, sin titulo ni nota).
- Soportes: 222.000 el 10/12 y 222.000 el 12/12 en extracto de Odoo, ambos SIN conciliar; no hay factura por 444.000 ni
  222.000. No se creo pedido.

## Candidatos TRA con motivo de trabajo (diciembre)
Ninguno cumple todo. No se envio nada a TRA ni se calculo ningun impuesto.
- A (pedido 22377, principal): motivo "Trabajo", 14-19/12, 405.000. Faltan acompanante, nacimiento, procedencia,
  consentimiento (el enlace aun no se ha generado), valor sin impuestos y ficha.
- B (19-20/12): EXCLUIDO, se alojo en hotel aliado (fuera del RNT).
- C (grupo 11-13/12): motivo "Trabajo en evento", 444.000. Faltan sexto huesped, pedido, fichas, consentimiento,
  reparto por habitacion y valor sin impuestos.

## Formulario sin duplicados: PROBADO en Odoo real aislado (25/12, antes de las 23:30)
Copia `atheron1-pruebas-20261226` neutralizada (sin correo, WhatsApp, pagos ni webhooks; vence sola). Codigo de la accion
2021 igual al de produccion. Huesped ficticio con 2 fichas parciales, formulario enviado por la ruta publica: ambas
quedaron completas (recibido); 0 huespedes, pedidos, contactos, pagos, asientos, correos, intentos TRA ni reportes SIRE
nuevos. El enlace real del 22333 no se uso.

## Pendientes conservados
Respuesta MinCIT; valor sin impuestos (contadora); PQRS Migracion 577825; consentimiento del 22333 (enlace vence 31/12);
extranjeros 22332 y 22338; reservas historicas.

## Corte 23:00: duplicacion corregida, accion 164 y Casa
- Formulario (PR #153): DESPLEGADO en la accion 2021. Antes de escribir, el codigo en produccion coincidia con la base;
  despues se releyo y coincide con el nuevo. Completa la ficha existente, no toca llegadas ni fichas validadas y no
  genera reportes SIRE. PROBADO solo en entorno aislado (ORM simulado, 565/565), no con un envio real en Odoo.
  Reversion: `delta-form-dedup-base-2026-12-26.mjs`.
- Accion 164: ejecutada sola por programacion a las 22:26:48, 0 fallos, siguiente 23:24:55; 1 actividad (22317), sin
  duplicado.
- "Casa": el certificado RNT 235267 (expedido 18/03/2026, vence 31/03/2027) dice "Viviendas turisticas - Casa
  turistica". Coincide. `x_tra_config_verified` marcado en Odoo (reversion: desmarcar). El manual Grupo 2 no enumera
  las opciones del desplegable; la habitacion va en `numero_habitacion`.
- `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA` queda resuelto; siguen los otros tres bloqueos. No se envio ningun reporte TRA.

## Enlace 22333 ENVIADO 25/12 22:07 (WhatsApp, entregado)
El enlace anterior habia vencido el 19/12: se genero uno nuevo (registro 103, vence 31/12) y se comprobo que abre como
visitante. Al responder: verificar que no se sobrescribieron ni duplicaron las fichas; el consentimiento queda con su
fecha real. No reenviar el mensaje.

## Extranjeros pendientes (segun fichas de Odoo)
22332 (2 fichas, 14-15/12) y 22338 (1 ficha, 19-20/12): borrador, sin movimientos registrados. 22246 esta cancelado.
Las reservas sin ficha no estan clasificadas por nacionalidad.

## PQRS Migracion: RADICADA 25/12 21:23
N. **577825**, "Anonimo/Peticion", categoria SIRE, estado Registrada; solucion estimada 19/01/2027. Se radico por el
acceso anonimo (sin cuenta); el texto identifica a ATHERON y pide respuesta al correo de la empresa. La constancia
(captura) se entrego a gerencia. El enlace de seguimiento no se publica aqui.

## Lote 3 EJECUTADO (autorizado 25/12)
Pedidos 22380 a 22389, en borrador, sin turnos, facturas, pagos ni correos. Contactos reutilizados: 22380, 22385 (y
22386/22387 comparten huesped). El 22380 se creo primero con total 1 (`x_precio_manual` es un valor, no un si/no);
el control lo detuvo y se corrigio a 182.070. Stay no verificada: Smoobu sin pago.

## 22333: SIRE REPORTADO 25/12 (fuera de plazo); ficha de Odoo pendiente
- Entrada 18/12: constancia **915123397** (1 valido, 0 invalidos). Salida 19/12: constancia **915123408** (igual).
  Antes del envio, Consultar Extranjeros no tenia registros de ese documento. NO REENVIAR.
- Guardadas en Odoo (Reportes SIRE externos, ids 4 y 3) con captura como soporte.
- Las fichas 32 y 33 siguen en borrador, sin consentimiento ni estado SIRE propio; "Validar datos" sigue exigiendo
  habitacion y consentimiento. No se salto el control.
- Constancias comprobadas contra los registros 3 y 4 (25/12). Enlace: ver seccion propia.

## Alertas en Odoo (funcionan sin Claude ni ChatGPT)
- Accion 163 "[SIRE] Alertas de plazo y reporte pendiente", cada hora (ya existia).
- Accion 164 "[TRA] Alertas de reporte pendiente", cada hora (nueva; `tra-alertas-odoo-2026-12-25.py`). Ejecutada dos
  veces: 1 actividad (22317), sin duplicado ni correo. Reversion: desactivarla.
  Verificada 25/12: activa, cada 1 hora, 0 fallos, ultima 21:24, siguiente 22:24; aviso solo como actividad al usuario
  de gerencia. Ejecucion programada comprobada 22:26.
- En el celular: actividades (icono del reloj) de Odoo. NO probado en telefono.

## Codigo
PR #145 a #149 en `main`. `tra-simulacion.yml`: comprobacion TRA de solo lectura.

## Cambios en produccion (atheron1), todos en borrador; reversion = cancelar, no borrar
| Bloque | Pedidos |
| --- | --- |
| Piloto | 22372 |
| Lote 1 | 22373, 22374, 22375 |
| Lote 2 | 22376 (110.000), 22377 (65.000), 22378 (50.000), 22379 (200.000) |
| Lote 3 | 22380 a 22389 (total 1.344.105) |

- Comprobado uno a uno: 0 turnos, facturas, pagos, correos.
- Respaldo lote 2: 22376 pagado en Smoobu; 22377 pagado en Smoobu y pago en Odoo; 22378 recibo de efectivo
  PEFHS/2026/00526; 22379 pagado en Smoobu (AUDITADO abajo).
- 22377 y 22378 ya tienen dinero registrado en Odoo: conciliar, no registrar otro pago.
- Ficha 33 (22333): documento y destino. Sigue en borrador.

## Pedido 22303 (habitacion): sin modificar
Odoo (creado por la sincronizacion el 03/12) tiene 202; Smoobu hoy dice 203. El 08/12 se cargo en Smoobu otra
estancia en la 202 para el 04-06/12. HIPOTESIS: la reserva se movio para hacerle sitio. El chat del huesped no
menciona habitacion. Falta que gerencia confirme cual uso; si fue 203, corregir 22303 y liberar 9446.

## Auditoria 22379 (25/12 21:10): importe respaldado
Smoobu 163437188: 1 noche (07-08/12), 301, directa, 4 adultos, 200.000. Su nota registra pago completo por QR verificado
contra la alerta bancaria del 07/12. Sin impuesto discriminado. Pendiente: pago no registrado en Odoo (conciliar) y
0 fichas de huesped para 4 personas. 22376-22379: borrador, 1 pedido por referencia, 0 turnos, facturas y fichas.

## Recuperacion: resto
| Grupo | Reservas (4 digitos) |
| --- | --- |
| Directas sin respaldo de pago (retenidas) | 3233, 7796 |
| Airbnb con cargos de cancelacion: NO crear, verificar en Airbnb | 7857 |
| Nombre incompleto | 2829, 2834, 9156, 9157, 4102, 7814 |
| Precio por confirmar | 1976 |
| Habitacion | 6968 (cruce con 22182 y 16 noches por 55.000), 9446 |

Nombres: Smoobu no tiene mas datos. Los contactos parecidos de Odoo NO se asignan sin confirmacion. 21 sin precio: aparte.

## TRA: primer reporte real (pedido 22317, unico pendiente con salida real)
Simulacion del 25/12 (solo lectura). Listos: identificacion, nombres, residencia, procedencia, habitacion,
acompanantes, fechas, tipo de acomodacion, establecimiento y RNT. Bloqueos:

| Bloqueo | Depende de |
| --- | --- |
| `MOTIVO_EQUIVALENCIA_NO_VERIFICADA` (no sustituir el declarado) | MinCIT |
| `IMPORTE_SIN_CONFIRMAR` (valor sin impuestos) | contadora |
| `TRA_ENABLED_APAGADO` (a proposito) | gerencia |

El bloqueo `SIN_TOKEN` es de la simulacion (no se le pasa); el secreto existe (GET 405 con token, 401 sin el: indicio
de autenticacion, no aceptacion). Ya implementado: reclamo de ficha contra doble envio, sin reintentos, parada al primer
fallo, incierto/rechazado exige revision en el portal, evidencia en "Intentos y evidencia".

Envio individual: variable `TRA_EMITTER_ENABLED=yes`, `TRA_ENABLED=yes-real`, workflow `tra-emitter` con
`order_id` y `send`. Comprobar en pms.mincit.gov.co "Mis Huespedes". Solo despues de un aceptado verificado:
`TRA_AUTO_SEND=yes`.

## Celular: app Odoo > Registro SIRE/TRA (configuracion revisada; NO probado en telefono)
| Tarea | Pasos |
| --- | --- |
| 1. Pendientes | Huespedes > filtros: Por validar, Validados sin llegada, Alojados, SIRE entrada/salida por reportar, TRA por reportar |
| 2. Llegada real | Abrir ficha validada > "Hora real de llegada (a registrar)" o "Fecha real de llegada sin hora" + "Evidencia del movimiento" > guardar > Acciones (engranaje) > "[SIRE/TRA] Registrar llegada real" |
| 3. Salida | Igual con los campos de salida > "[SIRE/TRA] Registrar salida real" |
| 4. Completar datos | Abrir ficha, editar, guardar > Acciones > "[SIRE/TRA] Validar datos" (el aviso dice que falta) |
| 5. Alertas y constancias | Icono del reloj (actividades); menus Reportes SIRE externos e Intentos y evidencia |

## TRA (25/12 22:15)
Sin respuesta del MinCIT al seguimiento de las 19:35. El secreto del token no se puede leer: que corresponde al RNT
solo quedara demostrado cuando el primer reporte aparezca en Mis Huespedes.
No hay otra estancia elegible: solo 22317 tiene salida real y su motivo no tiene equivalencia respaldada. Emisor sin
activar; no hay programacion que verificar.

## Respuestas (25/12 21:30)
Correo sin mensajes nuevos desde las 19:55. Huespedes 22332 y 22347 sin respuesta. No repetir mensajes.

## Autorizaciones
25/12: piloto, lotes 1 a 3, PQRS, llegada 22333 con evidencia. NO: facturar, confirmar, pagos, mensajes nuevos, activar TRA,
reenviar 22330 ni 22333. Enlace del 22333: enviado.
