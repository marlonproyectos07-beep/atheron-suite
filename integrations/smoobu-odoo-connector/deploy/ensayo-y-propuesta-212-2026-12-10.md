# 212 «Aplicar intento registrado»: ensayo en copia y propuesta de despliegue (10/12/2026)

Rama `fix/aplicar-intento-2026-12-10`, PR #134 (borrador). Base: main `7b0a18d`.

- Código: `34364b6`.
- Paquetes (rama `ensayo/paquete-copia-2026-12-09`, commit `3d97a5a`):
  - copia: `cf374bdf69a46ffd…`
  - producción: `9a8ee975aa43f716…`

**Nada se ha desplegado en producción. La 212 sigue inactiva.**

## Fallo reproducido en Odoo real (copia `atheron1-pruebas-20261210`, con el código de main y la 212 activa)

| Caso | Resultado con main |
|---|---|
| Principal en envío + intento creado a mano con canal «API TRA», código tecleado `999`, sin ejecución ni HTTP | **aceptado**, código 999 |
| Acompañante en incierto + intento a mano con canal «API TRA», solo fechas | **aceptado** |

## Código nuevo

| Acción | sha256 (16) | Longitud |
|---|---|---|
| `sa_apply_attempt` (2027) | `8645f016e8f4e0b8` | 6473 |
| `sa_claim` (2026) | `82667a99009dfb56` | 914 |
| `sa_line_guard` (nueva) | `a60eddfb6b8b7cca` | 2708 |

Base en producción, verificada hoy por lectura:

- `sa_apply_attempt`: `1c29c950d929ceb5` (1778)
- `sa_claim`: `fb728166f9f4418b` (772)

## Ensayo en copia (aislamiento 8/8 antes, durante y después)

| # | Caso | Esperado | Obtenido |
|---|---|---|---|
| A2 | API a mano sin ejecución, código 999 | rechazar | rechazado: sin reclamo vigente |
| A3 | API con ejecución correcta y HTTP 500 | rechazar | rechazado: exige 2xx y código |
| A4 | Emisor: aceptado 201, código 900001 | aceptar | aceptado; código y fechas copiados |
| A5 | Repetir el mismo aceptado | rechazar | Transición no permitida aceptado→aceptado |
| A6b | Emisor: incierto HTTP_503 | incierto | incierto |
| A7 | **Fallo del 09/12**: API a mano, incierto→aceptado solo con fechas | rechazar | rechazado: sin reclamo vigente |
| A8 | Manual con TXT llamado `.pdf` | rechazar | rechazado: soporte |
| A9 | Manual con PDF real sin código | rechazar | rechazado: código numérico |
| A10 | Manual con PDF real, código y fechas | aceptar | aceptado (acompañante; el código queda en el intento) |
| B1b | Emisor: rechazado 401 | rechazado | rechazado (TRA_AUTH_REJECTED) |
| B1c | Reclamar un rechazado | no reclama | `[]` |
| B2 | «No recibido» manual sin archivo | rechazar | rechazado: soporte |
| B2b | «No recibido» manual con PNG y nota | pendiente | pendiente |
| B3b | Emisor: error previo | pendiente | pendiente |
| B4b | Aceptado con el código de otro huésped | rechazar | rechazado |
| B4c | Aceptado con salida distinta | rechazar | rechazado: fechas |
| B4d | Aceptado correcto | aceptar | aceptado 900003 |
| B5b | Error previo TRA a mano | rechazar | rechazado: solo el emisor |
| B5c | API con ejecución de otro reclamo | rechazar | rechazado |
| B5d | Canal archivo SIRE para TRA | rechazar | rechazado |
| C1 | «Marcar cargado en portal SIRE» (acción real) | enviado | enviado |
| C2 | SIRE aceptado manual con fecha distinta | rechazar | rechazado |
| C3 | SIRE aceptado manual correcto | aceptar | aceptado |
| D1–D5, D7, D8 | Administrador por RPC: poner aceptado, cambiar código o fecha aceptada, reabrir un aceptado, «no aplica», crear ficha aceptada, aceptado→enviado | rechazar | rechazados por la guardia |
| D6 | Administrador: «en envío»→«pendiente» sin resultado (podría causar un reenvío) | rechazar | **permitido en la 1.ª versión** → corregido en `34364b6` (G2, G5) |
| G2 | Soltar un reclamo a mano | rechazar | rechazado |
| G3 | Emisor: error previo | pendiente | pendiente |
| G5 | Soltar un reclamo con un error previo de otro ciclo | rechazar | rechazado |
| G6–G11 | Ciclo completo: aceptado; acompañante incierto → no recibido con soporte → nuevo reclamo → aceptado | — | correcto |
| G13 | SIRE enviado→pendiente a mano | rechazar | rechazado |
| F1–F3 | Editar o borrar un intento, o borrar una ficha con intentos | rechazar | rechazados (ACL y restricción) |
| N1–N3 | Usuario interno NO administrador: poner aceptado o código; reclamo propio + resultado API falsificado | rechazar | guardia y «solo el emisor (administrador)» |
| N5 | No administrador: editar o borrar un intento | rechazar | rechazados |
| N6–N7 | No administrador: TXT rechazado; resolución manual con PDF y código | rechazar / aceptar | correcto |
| L10 | Flujo normal con guardia: confirmar reserva, registrar llegada (solo fecha) y salida | sin error | correcto: estados pendientes según extranjero |

Otras comprobaciones:

- Correos: `mail.mail` 5299 → 5299.
- Mensajes en fichas o intentos: 0.
- Reenvíos: ninguno. El emisor solo reclama fichas en «pendiente», y una ficha solo vuelve a «pendiente» con un error previo del emisor o con «no recibido» con soporte.
- Reversión probada dos veces: la 212 queda apagada, los códigos vuelven a la base exacta (`fb728166…`, `1c29c950…`) y la guardia queda apagada sin borrar nada. Tras revertir, el nuevo plan propone `action, action, activate_guard`.

Incidente de método (solo en la copia): la primera prueba de permisos con una acción temporal y SAVEPOINT volcó a la base, tras el ROLLBACK, valores que la guardia ya había rechazado. Afectó a las fichas ficticias 16 y 20. Se repitió con el orden correcto (flush antes del ROLLBACK) sobre fichas nuevas y todo quedó deshecho. Esto confirma que un **administrador con código de servidor** puede saltarse cualquier regla.

## Producción hoy (solo lectura)

- Intentos: **0**. La 212 procesa solo intentos nuevos (al crearlos), así que al activarla **no procesaría nada**.
- Fichas: 8. Solo 1 tiene TRA pendiente: tiene llegada y no tiene salida ni intentos. SIRE: no aplica o vacío.
- Sin reclamos, sin códigos TRA y sin fechas aceptadas.
- `database.is_neutralized` no existe, así que el simulador queda rechazado.
- La 212 (id 212) está inactiva. No existe ninguna guardia con ese nombre.
- Plan: 4 cambios (`action`, `action`, `create_action`, `create_automation`) y 0 bloqueos.
- Respaldo: `deploy/respaldo-produccion-intento-2026-12-10.json`. Su núcleo (acciones, guardia y 212) coincide con lo leído hoy en producción: sha256 `80937d4d…`.
- Las 7 claves API pertenecen al usuario 2 (administrador), que es el único usuario interno.
- ACL de `x_guests_line`: Usuario interno con leer, escribir, crear y borrar.

## Propuesta (dos pasos, cada uno con su aprobación)

**Paso 1: delta.** En la pestaña de producción:

1. Cargar `paquete-produccion-intento.js` y comprobar su sha `9a8ee975…`.
2. `bootProduction(window, 'si-aprobado-por-marlon')`.
3. `snapshot()`, luego `inventoryAttempts()` y luego `planAttempt()`. Se espera 4 cambios y 0 bloqueos.
4. `attemptBackup()`: comparar con el respaldo del repositorio.
5. `applyAttempt()`.
6. `verifyAttempt()`: se espera `ok`, los hashes de la tabla, la guardia activa (`on_create_or_write`, 6 campos) y la 212 aún inactiva.
7. Comprobar que no cambian los recuentos (reservas, fichas, formularios, asientos, pagos). Las automatizaciones activas pasarían de 113 (recuento del 09/12; `snapshot()` lo vuelve a contar) a 114.

**Paso 2: activar la 212.** Ejecutar `activateAttempt()`, que exige `verifyAttempt` correcto en esa sesión. Con 0 intentos pendientes no procesa nada.

**Reversión.** `revertAttempt(respaldo)`:

- apaga primero la 212, para que el código anterior nunca vuelva a aplicar resultados;
- devuelve el código exacto;
- apaga la guardia.

No borra nada.

**Efecto en el trabajo diario.** Al registrar un resultado (formulario «Registrar resultado de reporte» o «Marcar cargado en portal SIRE»), el estado de la ficha cambia solo si el resultado es coherente. Si no lo es, Odoo muestra el motivo y no guarda nada.

## Riesgos residuales

1. El administrador (usuario 2) es también el usuario del emisor. Puede imitarlo por RPC o con código de servidor. Mitigación: historial inmutable (quién, cuándo, ejecución). Separar al emisor en un usuario técnico propio sería un cambio aparte.
2. `x_claim_ref` es compartido por SIRE y TRA. Un archivo SIRE generado en los mismos segundos que un envío TRA haría fallar el registro del resultado TRA. La ficha queda «en envío», no hay reenvío y se resuelve a mano con soporte.
3. Referencia SIRE: **HIPÓTESIS** sobre lo que muestra el portal. Se exigen al menos 3 caracteres en «Identificador oficial».
4. La guardia no protege los campos de movimiento (fechas de llegada y salida) ni «Principal» frente a escrituras directas por RPC. «Corregir llegada/salida» ya bloquea las fechas una vez reportadas.
5. La guardia también corre al crear fichas (formulario recibido). Se probó la creación directa, no un formulario real.
