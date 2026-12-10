# Despliegue en producción: 212 endurecida + guardia (10/12/2026)

- **Autorización:** Marlon, 10/12/2026 12:48 (Bogotá). Delta de la PR #134 y activación de la 212 en la misma sesión. Acepta el residuo del usuario compartido: el administrador, que es también el emisor (usuario 2), puede imitar al emisor con un reclamo abierto. Esto no es autenticación independiente.
- **Contenido:**
  - código `2619cc0eef2bcfde4bde7a6a25cab639d4cbc935`, el ensayado;
  - cabeza de la PR `22719884c987b0a391659efac8c53f82060fe86b`. Difiere solo en `deploy/` (documentación y respaldo).
- **Paquete:** `paquete-produccion-intento.js` (rama `ensayo/paquete-copia-2026-12-09`, commit `dcb7bb485921fcf496330c6f63c3df38c1034d83`). sha256 `56d02e3793eba080c60f227ea2f6b92b4a7c75be9f6de18d2473f6849f6f4803`, idéntico al reconstruido desde la cabeza.
- **Sesión:** navegador «Browser 1», administrador de `atheron1.odoo.com`. Inicio 17:50:29 UTC y fin 17:51:00 UTC.

## Antes (solo lectura, misma sesión)

- Recuentos: sale.order 1620, x_guests_line 8, survey.user_input 47, account.move 5352, account.payment 2536. Automatizaciones activas: 113.
- Intentos: 0. Fichas con TRA pendiente: 1. Nada en envío ni reportado. Sin códigos TRA. El modelo de reclamos no existía.
- La 212 estaba inactiva. Base no neutralizada.
- Plan: `create_model, create_acl, action, action, create_action, create_automation`, 0 bloqueos.
- Respaldo de la sesión: núcleo sha256 `faa9382848e4499edc2f98c0bceb3c2af27a3b74f901e6e0b03508283d662913`. Es igual a `deploy/respaldo-produccion-intento-2026-12-10.json`.

## Aplicado (una sola vez)

1. Modelo `x_report_claim` (ir.model 2536): `x_name` adoptado más 6 campos creados. Permiso 2097: Usuario interno, solo lectura.
2. `sa_apply_attempt` (2027): código `946cb5ff9c672a19…`.
3. `sa_claim` (2026): código `194e19b1cc70f9de…`, grupo 4 (Administración/Ajustes).
4. `sa_line_guard` (2044): código `945c8e18185ef1ba…`.
5. `au_line_guard` (214): activa, al crear o escribir, 6 campos.
6. `verifyAttempt`: correcto (0 cambios, 0 bloqueos).
7. `activateAttempt`: la 212 queda **activa**.

## Verificado después

| Comprobación | Resultado |
|---|---|
| Código y grupos de 2026, 2027 y 2044 | Hashes iguales a los ensayados; solo «Reclamar» con grupo; ninguna vinculada a menús |
| Campos de reclamos | Ficha y usuario obligatorios con `restrict`; sistema, ejecución y estado obligatorios |
| Automatizaciones | 212 activa (al crear un intento → 2027). 214 activa (al crear o escribir la ficha → 2044, 6 campos). Activas: 113 → 115. Cron 48 activo, como antes |
| Recuentos de negocio | Sin cambios (1620 / 8 / 47 / 5352 / 2536) |
| Correos y mensajes | mail.mail 5299 → 5299. Mensajes en fichas, intentos o reclamos 0 → 0 |
| Fichas | Las 8 sin cambios (`write_date` igual). Todas coherentes con la guardia (sin intentos, sin estados reportados) |
| Intentos y reclamos | 0 y 0: nada procesado al activar |

**No se hizo ninguna prueba de escritura en producción:** la prueba de rechazo de la guardia fue denegada y no se repitió por otra vía. El comportamiento quedó demostrado en la copia `atheron1-pruebas-20261210`, clonada de producción hoy, con los mismos ids (2026, 2027, 2044, 214, 212).

En `deploy/ensayo-y-propuesta-212-2026-12-10.md` están:

- SIRE y TRA funcionando de forma independiente en los dos órdenes;
- la falsificación por campos rechazada;
- los permisos de administrador y de no administrador;
- la reversión probada dos veces.

## Reversión

En la consola de producción, con el mismo paquete:

1. `bootProduction(window, 'si-aprobado-por-marlon')`.
2. `revertAttempt(<respaldo>)`, con el respaldo de `deploy/respaldo-produccion-intento-2026-12-10.json`.

Hace, en este orden:

1. apaga la 212;
2. devuelve el código exacto de 2027 y 2026 y deja 2026 sin grupo;
3. apaga la guardia 214.

No borra el modelo de reclamos, sus registros, intentos ni fichas.

## Checks de la PR

- `npm test`: 542/542 en la cabeza.
- Vercel `atheron-suite`: correcto.
- Vercel `atheron-mobile-mcp-preview`: falla igual en main `7b0a18d`. Es un fallo previo de otro proyecto, ajeno a este cambio.
