# Registrar movimientos acreditados sin confirmar el pedido (25/12/2026)

Estado: **ENSAYADO en laboratorio (Odoo 19 Community). NO desplegado.**
Codigo: `src/sire-tra/delta-sire-deber-legal-2026-12-25.mjs`.

## Oficial frente a control propio
| Exigencia actual | Origen |
|---|---|
| Reportar el mismo dia del ingreso | Oficial: Res. 2357/2020 art. 6 |
| Columnas del archivo, incluido destino | Oficial: guia del portal SIRE |
| Pedido confirmado para registrar llegada | Propio |
| Consentimiento para validar datos | Propio. Ley 1581/2012 art. 10 a) exceptua la informacion requerida por entidad publica en ejercicio de sus funciones; aplicarlo al hotel que recoge y reporta es una interpretacion que debe confirmar gerencia o su asesor |
| Precio o pago | No se exige en las fichas. Solo afecta a la sincronizacion, que no crea pedido sin precio |

## Cambio
- Llegada: admite borrador o enviado solo con evidencia escrita. Cancelado y no-show bloqueados.
- Validacion: extranjero sin consentimiento solo con «Base legal del tratamiento» escrita. No marca consentimiento.

## Ensayo
Antes del parche rechaza; sin base legal rechaza; con base valida y `x_consent` queda falso; en borrador sin evidencia rechaza;
con evidencia registra llegada y salida sin cambiar estado, importe, facturas ni calendario del pedido; nacionales y cancelados
siguen bloqueados; la reversion restaura el codigo. El laboratorio no tiene el modulo de hotel: la disponibilidad real se debe
comprobar al desplegar.

## Riesgo
Las lineas validadas asi tambien quedarian validadas para TRA (hoy apagado).

## Despliegue y reversion
`planDuty` -> guardar `plan.backup` -> `applyDuty`. Reversion: `revertDuty(backup)`.
