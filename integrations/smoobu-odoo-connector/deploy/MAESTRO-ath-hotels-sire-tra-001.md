# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 25/12/2026, 21:20 (Bogota). Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Siguiente tarea ejecutable
1. Gerencia: radicar la PQRS (`pqrs-migracion-sire-2026-12-25.md`) y anotar el radicado.
2. MinCIT: reunion del 18/12 no atendida; nueva fecha pedida (18/12 y 25/12), sin respuesta. Alli se pide la lista de
   valores de "motivo", tipo de acomodacion y ambiente de prueba.
3. SIRE 22333: gerencia confirma la llegada del 18/12; registrar movimientos, completar y reportar (va tarde).
4. Lote 3 (abajo): solo con autorizacion.

## Codigo
PR #145 a #148 en `main`. `tra-simulacion.yml`: comprobacion TRA de solo lectura (nunca envia).

## Cambios en produccion (atheron1), todos en borrador; reversion = cancelar, no borrar
| Bloque | Pedidos |
| --- | --- |
| Piloto | 22372 |
| Lote 1 | 22373, 22374, 22375 |
| Lote 2 | 22376 (110.000), 22377 (65.000), 22378 (50.000), 22379 (200.000) |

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

## Lote 3 PREPARADO, NO ejecutado (10 de Booking)
Sin pedido previo, sin cruce de habitacion (turno propio, Casa Completa manual y pedidos) al 25/12. Total = precio
Smoobu + IVA que Smoobu trae en el detalle, igual que hizo la sincronizacion en 22303.

| Reserva | Total |
| --- | --- |
| 7524 | 182.070 |
| 8789 | 91.035 |
| 1714 | 85.680 |
| 1842 | 117.810 |
| 2548 | 294.525 |
| 0353 | 123.165 |
| 0533 | 85.680 |
| 0534 | 160.650 |
| 3787 | 53.550 |
| 9392 | 149.940 |

Limite: Smoobu las marca sin pago y no consta que el huesped se haya presentado (revisar no-show en Booking).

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
| `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA` | gerencia |
| `TRA_ENABLED_APAGADO` (a proposito) | gerencia |

El bloqueo `SIN_TOKEN` es de la simulacion (no se le pasa); el secreto existe (GET 405 con token, 401 sin el: indicio
de autenticacion, no aceptacion). Ya implementado: reclamo de ficha contra doble envio, sin reintentos, parada al primer
fallo, incierto/rechazado exige revision en el portal, evidencia en "Intentos y evidencia".

Envio individual: variable `TRA_EMITTER_ENABLED=yes`, `TRA_ENABLED=yes-real`, workflow `tra-emitter` con
`order_id` y `send`. Comprobar en pms.mincit.gov.co "Mis Huespedes". Solo despues de un aceptado verificado:
`TRA_AUTO_SEND=yes`.

## Celular (Odoo > Registro SIRE/TRA). Revisada la configuracion; NO probado en un telefono
| Tarea | Donde |
| --- | --- |
| Pendientes y alertas | Huespedes (filtros: Por validar, Alojados, SIRE entrada/salida por reportar, TRA por reportar, Incierto o rechazado); Hoja guiada SIRE/TRA |
| Llegada / salida | Ficha: llenar fecha y hora, o solo fecha; accion "Registrar llegada/salida real" |
| Completar datos | Ficha; accion "Validar datos" |
| Constancias | Reportes SIRE externos (2 registros, numeros; sin PDF adjunto) e Intentos y evidencia |

No hay botones en la ficha: las operaciones estan en el menu de acciones.

## Respuestas (25/12 21:15)
MinCIT, contadora y Migracion: ninguna (Migracion: rebote). Huesped 22332: leido, sin respuesta. 22347: sin
respuesta. 22333: respondido. No repetir mensajes.

## Autorizaciones
25/12: piloto, lote 1, lote 2 (solo verificadas). NO: facturar, confirmar, pagos, mensajes nuevos, activar TRA,
reenviar 22330.
