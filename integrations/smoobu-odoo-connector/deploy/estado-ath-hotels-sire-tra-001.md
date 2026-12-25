# ATH-HOTELS-SIRE-TRA-001 — estado (2026-12-22)

Sin datos personales: los casos se citan por numero de pedido o identificador oficial.

## Codigo
- PR #137 fusionada: `05af75fe209710c49dc9fb5194e684a099e54cd7` (aceptacion SIRE externa y alertas).
- PR #138 (`2a0400d6aff90383201c61732b2f6a5ac6310000`): alerta de cobertura. PR #139 (`dd7f84bb5fc0d500fc8dfb2c2e49b21a53a35960`): lectura por tramos.
- Verificada en la ejecucion 51160868739: incidencia #140, 73 sin pedido (ventana 22/11 a 19/02; 60 terminadas, 21 sin precio, 12 en cola). Reversion: revertir ambas PR y cerrar la incidencia.

## Cambios en produccion (atheron1)
- `x_sire_external` + guarda (automatizacion 216), acciones 2028/2029, cron 163 (alertas cada hora). Ver `despliegue-sire-externo-alertas-2026-12-22.md`.
- 14 pedidos cancelados en Smoobu marcados y cancelados (22306 22304 22309 22320 22319 22321 22312 22273 22324 22322 22335 22341 22337 22342), verificados sin pagos, facturas ni reportes. Reversion: `action_draft` y vaciar `x_reservation_status` (los enlaces de registro quedaron revocados).
- 21 fichas en borrador (nacionalidad colombiana declarada, sin documentos) en 22185 22303 22270 22310 22311 22331 22328 22334.

## Alertas SIRE: 14
- Extranjeros (4 pedidos): 22332, 22333, 22338, 22347.
- Sin datos de check-in (10): 22301 22314 22302 22186 22329 22343 22340 22345 22313 22355.

## Movimientos con evidencia (pendientes de reporte)
| Pedido | Entrada | Salida real | Falta |
| --- | --- | --- | --- |
| 22332 | 14/12 evidenciada | no evidenciada | destino; contraste SIRE |
| 22333 | 18/12 (acceso entregado y aviso del grupo) | 19/12, aviso del huesped | tipo de documento SIRE de un huesped; destino; contraste SIRE |
| 22338 | no evidenciada | no evidenciada | confirmar llegada |
| 22347 | 20/12, aviso del huesped | 21/12, aviso del huesped | nacionalidad y documento |

## Oficial
- Unico caso reportado: pedido 22330, constancias 915084501 (entrada 13/12) y 915084566 (salida 14/12). No reenviar. PDF sin recuperar.
- SIRE: sin sesion; transmision manual o TXT. No hay API oficial identificada.
- TRA: apagado; ningun caso elegible; `x_tra_config_verified` falso.

## Reservas sin pedido (35 de 59 vigentes, llegada 1 al 22/12)
Causa: la sincronizacion mira desde hoy, crea 1 por ejecucion y maximo 3 al dia, con 2 a 4 ejecuciones reales al dia; hasta el 1/12 estuvo en sombra.

| Grupo | Cantidad | Que hacer |
| --- | --- | --- |
| Terminadas, directas, sin precio en Smoobu | 17 | gerencia registra el precio real; alta controlada |
| Terminadas, con total, registradas el dia de salida o despues | 12 | alta controlada |
| Terminadas, con total, registradas antes | 4 | alta controlada |
| Vigente en cola (con total) | 1 | entra sola |
| Vigente sin precio | 1 | registrar precio en Smoobu |

El motivo "sin precio" de las terminadas se infiere de la regla de la sincronizacion. No se cambiaron limites ni se importo en bloque.

## Siguiente accion exacta
1. Con sesion SIRE abierta por la titular: contrastar 22332, 22333, 22347 y reportar los movimientos evidenciados; guardar numeros en `x_sire_external` y bajar los PDF.
2. Confirmar llegada de 22338 y salida de 22332.
3. Gerencia: precios reales de las reservas sin precio de la incidencia #140 y decidir el alta controlada de las terminadas.

## Autorizaciones vigentes
Corregir, ensayar, desplegar con respaldo y fusionar PR de esta tarea; reportar movimientos reales completos. NO: pagos, suscripciones, mensajes a huespedes, los dos correos externos (MinCIT y contadora), ampliar limites de sincronizacion, reenviar el pedido 22330.

## Actualizacion 2026-12-25
- Fichas en borrador (ids 30-42): extranjeros y acompanantes en 22332, 22333, 22338 (con datos del check-in en linea, sin validar) y nacionalidad colombiana en 22315, 22368. Reversion: borrar esas fichas en borrador con autorizacion.
- Alertas SIRE: 19 (20 antes). Cierran 22315 y 22368. En 22332, 22333 y 22338 pasan a «Confirmar llegada»: la llegada no puede registrarse en la ficha mientras el pedido siga en borrador; la evidencia esta en la nota del pedido.
- 22344 cancelada en Smoobu y vigente en Odoo: pendiente de autorizacion para marcarla.
- Cobertura: 60 sin pedido; de las llegadas 1 al 22/12 siguen 35.
- Bloqueo de automatizacion: el TXT exige pedido confirmado, ficha validada (consentimiento), llegada registrada y pais de destino. La sincronizacion crea borradores y el check-in en linea no pide destino. Mientras tanto: formulario manual en SIRE.

## Actualizacion 25/12/2026 (tarde)
- HECHO: cancelado en Odoo el pedido 22344 (reserva cancelada en Smoobu; sin pagos, facturas ni movimientos). No se borro. Alertas: 18.
- HECHO: enviada una unica solicitud de datos, autorizada, al huesped del pedido 22347. Pendiente de respuesta.
- INSTALADO (solo llegada sin confirmar; sin excepcion de consentimiento): movimientos-sin-confirmar-2026-12-25.md.
- PLAN, sin ejecutar: plan-reservas-sin-pedido-2026-12-25.md.
- BLOQUEADO: portal SIRE sin sesion; no hay reportes ni constancias nuevas.
