# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 25/12/2026, 21:30 (Bogota). Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Siguiente tarea ejecutable
1. Gerencia: entrar a SIRE (sesion de la representante legal) y reportar el 22333 (entrada 18/12, salida 19/12 07:54).
   Va tarde.
2. Obtener el consentimiento del huesped del 22333 (enlace de registro) y confirmar habitacion; luego registrar
   llegada/salida y constancias en Odoo.
3. Respuestas pendientes: MinCIT (reunion, motivos), contadora (valor sin impuestos), PQRS 577825.

## PQRS Migracion: RADICADA 25/12 21:23
N. **577825**, "Anonimo/Peticion", categoria SIRE, estado Registrada; solucion estimada 19/01/2027. Se radico por el
acceso anonimo (sin cuenta); el texto identifica a ATHERON y pide respuesta al correo de la empresa. La constancia
(captura) se entrego a gerencia. El enlace de seguimiento no se publica aqui.

## Lote 3 EJECUTADO (autorizado 25/12)
Pedidos 22380 a 22389, en borrador, sin turnos, facturas, pagos ni correos. Contactos reutilizados: 22380, 22385 (y
22386/22387 comparten huesped). El 22380 se creo primero con total 1 (`x_precio_manual` es un valor, no un si/no);
el control lo detuvo y se corrigio a 182.070. Stay no verificada: Smoobu sin pago.

## 22333: evidencia suficiente, registro BLOQUEADO
WhatsApp del hotel: 18/12 18:13 el equipo confirma que ya subio; 19/12 07:54 el huesped avisa que salen. PPT coincide,
destino en ficha, sin intentos previos. "Validar datos" rechaza la ficha 33 por: habitacion y consentimiento. No se
marca consentimiento ni se escribe la fecha saltando el control.

## Alertas en Odoo (funcionan sin Claude ni ChatGPT)
- Accion 163 "[SIRE] Alertas de plazo y reporte pendiente", cada hora (ya existia).
- Accion 164 "[TRA] Alertas de reporte pendiente", cada hora (nueva; `tra-alertas-odoo-2026-12-25.py`). Ejecutada dos
  veces: 1 actividad (22317), sin duplicado ni correo. Reversion: desactivarla.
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

## TRA (25/12 21:25)
No hay otra estancia elegible: solo 22317 tiene salida real y su motivo no tiene equivalencia respaldada. Emisor sin
activar; no hay programacion que verificar.

## Respuestas (25/12 21:30)
Correo sin mensajes nuevos desde las 19:55. Huespedes 22332 y 22347 sin respuesta. No repetir mensajes.

## Autorizaciones
25/12: piloto, lotes 1 a 3, PQRS, llegada 22333 con evidencia. NO: facturar, confirmar, pagos, mensajes nuevos, activar TRA,
reenviar 22330.
