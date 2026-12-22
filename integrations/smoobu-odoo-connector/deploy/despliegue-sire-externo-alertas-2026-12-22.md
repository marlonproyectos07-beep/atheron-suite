# Despliegue 22/12/2026: aceptacion SIRE externa y alertas (PR #137)

## Ensayo
Odoo 19 Community real y aislado (no es copia de la base de produccion: estructura, sin datos), con el modulo
SIRE/TRA instalado desde el manifiesto. Todas las comprobaciones en verde: constancia y confirmacion obligatorias,
duplicados, fechas congeladas, permisos (interno sin borrar; portal sin leer ni crear), pedido sin cambios, sin
intentos del emisor, alertas y reversion. No hubo copia Odoo Online: las anteriores habian expirado y el portal no
ofrecia "Duplicar".

## Produccion (atheron1)
- Plan sin deriva; acciones 2028 y 2029 respaldadas y parchadas; automatizacion 216; modelo x_sire_external.
- Lukas (COT/2026/03982): registros 1 y 2, confirmaciones 915084501 y 915084566; pedido en borrador, 0 intentos.
  La imagen guardada es la captura del detalle en el portal; falta incorporar el PDF oficial.
- Alertas: ir.cron 163, cada hora, desde 2026-12-01 (parametros ath_sire.alert_since y ath_sire.alert_user_id).

## Plazo
Resolucion 2357 de 2020, art. 6 (tabla de hoteles y hospedajes): el mismo dia del registro de entrada o entrega de la
habitacion, de 00:00 a 24:00. Fuente: https://normograma.supersalud.gov.co/compilacion/docs/resolucion_uaemc_2357_2020.htm
Para la salida se aplica el mismo dia como criterio de operacion.

## Que es automatico y que no
Automatico: alertas y cierre de alertas; bloqueo de un segundo reporte desde Odoo.
Manual: transmitir a SIRE, consultar el resultado, guardar la constancia. TRA apagado.

## Reversion
- Alertas: desactivar la accion planificada 163 (o revertAlerts).
- Registro: revertExternal(odoo, respaldo). El respaldo quedo en localStorage `ath_backup_sire_externo` del navegador
  de Marlon; el mismo codigo anterior es el de PY_SIRE_EXPORT y PY_SIRE_MARK del manifiesto en el commit 2976ecc.
