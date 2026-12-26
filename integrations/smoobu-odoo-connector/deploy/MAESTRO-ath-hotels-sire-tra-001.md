# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 25/12/2026, 20:45 (Bogota). Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Siguiente tarea ejecutable
1. Radicar en Migracion por https://apps.migracioncolombia.gov.co/pqrs ("Primera vez" crea cuenta: lo hace gerencia).
   El correo a servicio.ciudadano@ fue RECHAZADO (550 5.4.1): no cuenta como enviado. Texto en
   `flujo-hotelero-cierre-2026-12-09.md`, seccion 4.
2. Con la sesion SIRE de la titular: duplicados y carga de 22333 (entrada 18/12, salida 19/12 07:54; aun no
   registradas en la ficha). No reenviar 22330.
3. Gerencia: habitacion real de 22303; nombres; respaldo de precio de 3233, 7796 y 1976.

## Codigo
PR #145, #146 y #147 en `main`.

## Cambios en produccion (atheron1), todos en borrador; reversion = cancelar, no borrar
| Bloque | Pedidos |
| --- | --- |
| Piloto | 22372 |
| Lote 1 | 22373, 22374, 22375 |
| Lote 2 | 22376 (110.000), 22377 (65.000), 22378 (50.000), 22379 (200.000) |

- Comprobado uno a uno: 0 turnos, facturas, pagos, correos.
- Respaldo lote 2: 22376 pagado en Smoobu; 22377 pagado en Smoobu y pago en Odoo; 22378 recibo de efectivo
  PEFHS/2026/00526; 22379 pagado en Smoobu (valor alto para una noche: confirmar).
- 22377 y 22378 ya tienen dinero registrado en Odoo: conciliar, no registrar otro pago.
- Ficha 33 (22333): documento y destino. Sigue en borrador.

## Pedido 22303 (habitacion): sin modificar
Odoo (creado por la sincronizacion el 03/12) tiene 202; Smoobu hoy dice 203. El 08/12 se cargo en Smoobu otra
estancia en la 202 para el 04-06/12. HIPOTESIS: la reserva se movio para hacerle sitio. El chat del huesped no
menciona habitacion. Falta que gerencia confirme cual uso; si fue 203, corregir 22303 y liberar 9446.

## Recuperacion: 22 pendientes
| Grupo | Reservas (4 digitos) |
| --- | --- |
| Directas sin respaldo de pago | 3233, 7796 |
| Booking (impuesto pendiente) | 7524, 1714, 1842, 8789, 0533, 0534, 3787, 9392, 2548, 0353 |
| Airbnb | 7857 |
| Nombre incompleto | 2829, 2834, 9156, 9157, 4102, 7814 |
| Precio por confirmar | 1976 |
| Habitacion | 6968 (cruce con 22182 y 16 noches por 55.000), 9446 |

Nombres: Smoobu no tiene mas datos (sin ficha de huesped ni check-in en linea). Hay contactos parecidos en Odoo, que
NO se asignan sin confirmacion. 21 sin precio: aparte.

## TRA: primer reporte real (pedido 22317)
| Requisito | Estado |
| --- | --- |
| Ficha validada, consentimiento, origen | cumple |
| Entrada 07/12 y salida 08/12 | cumple |
| Token | HTTP 405 con token y 401 sin el: indicio de autenticacion, no aceptacion |
| Motivo aceptado por la API | FALTA (MinCIT); no sustituir el declarado |
| Valor sin impuestos confirmado | FALTA (contadora); registro en borrador |
| Tipo de acomodacion y `x_tra_config_verified` | FALTA (MinCIT / gerencia) |
| Emisor y variables | apagados |

Aceptado oficialmente en TRA: nada. En SIRE: solo 22330 (915084501, 915084566).

## Respuestas (25/12 20:45)
MinCIT, contadora y Migracion: ninguna (Migracion: rebote). Huesped 22332: leido, sin respuesta. 22347: sin
respuesta. 22333: respondido. No repetir mensajes.

## Autorizaciones
25/12: piloto, lote 1, lote 2 (solo verificadas). NO: facturar, confirmar, pagos, mensajes nuevos, activar TRA,
reenviar 22330.
