# 212 «Aplicar intento registrado»: ensayo en copia y propuesta final (10/12/2026)

Rama `fix/aplicar-intento-2026-12-10`, PR #134 (borrador). Base: main `7b0a18dfbb39e9fafb93818c82d9bc08685ba85c`.

- Código probado: `2619cc0eef2bcfde4bde7a6a25cab639d4cbc935`.
- Paquetes de ese código (rama `ensayo/paquete-copia-2026-12-09`, commit `dcb7bb485921fcf496330c6f63c3df38c1034d83`):
  - copia: `3d42d149cf762075b212cd11106b0d92a6c6d48456bcc5db72b589b9ea71e430`
  - producción: `56d02e3793eba080c60f227ea2f6b92b4a7c75be9f6de18d2473f6849f6f4803`

**Nada desplegado en producción. La 212 sigue inactiva. TRA y SIRE sin envíos.**

## Delta exacto

| # | Objeto | Antes (producción, leído hoy) | Después |
|---|---|---|---|
| 1 | Modelo `x_report_claim` «Reclamo de envío TRA (técnico)» | no existe | 7 campos: x_name, ficha (obligatorio, restrict), sistema, ejecución, usuario (obligatorio, restrict), estado abierto/cerrado/sustituido, resultado que lo cierra |
| 2 | Permiso de `x_report_claim` | — | Usuario interno: solo lectura (1/0/0/0). Nadie crea, edita ni borra; el código de servidor usa sudo |
| 3 | `sa_apply_attempt` (2027), código | `1c29c950d929ceb5…` (1778 B) | `946cb5ff9c672a196c8c6680dcf106e5b8bc9dca4364d5589b89ee7fb8bd8779` (6883 B) |
| 4 | `sa_claim` (2026), código y grupos | `fb728166f9f4418b…` (772 B), sin grupo | `194e19b1cc70f9de08c64e53aeb3996bb03fb3978918767beedd534c92cb971d` (1016 B), grupo Administración/Ajustes |
| 5 | `sa_line_guard`, acción nueva | — | `945c8e18185ef1ba118656e7a72548196cb55bc0bef89f7374e28035c050f6c6` (3066 B) |
| 6 | `au_line_guard`, automatización nueva | — | **activa**: al crear o escribir; 6 campos de la ficha |
| — | 212 (`au_attempt`) | inactiva | inactiva: su activación es el paso 2 |

## Limitación 1: administrador y emisor

**Qué cambió.** Antes (bd29d54, probado en la copia), escribir en la ficha «en envío» + `FALSO@2` y registrar un resultado API bastaba: la ficha quedó **aceptada** con el código 910002.

Ahora un resultado API solo se aplica si se cumplen todas estas condiciones:

- existe un **registro de reclamo abierto** de esa ficha;
- ese registro lo creó la acción «Reclamar», que solo pueden ejecutar los administradores;
- tiene la misma ejecución y el mismo usuario que el intento;
- el usuario es administrador;
- la ficha está «en envío»;
- llega la respuesta del contrato: aceptado = 2xx con código numérico.

Al aplicar el resultado, el reclamo se cierra.

| # | Prueba en Odoo real (copia) | Resultado |
|---|---|---|
| I1 | Administrador escribe «en envío» + `FALSO@2` en la ficha | Rechazado por la guardia: no hay reclamo abierto |
| I1b | Administrador escribe `FALSO@2` y registra un resultado API | Rechazado |
| I2 | Administrador crea un registro de reclamo por RPC | Denegado por permiso |
| I3b / I3c | Administrador edita o borra un reclamo | Denegado por permiso |
| I4 | Resultado API con otra ejecución, o con HTTP 500 | Rechazados |
| N1 | Usuario interno NO administrador ejecuta «Reclamar» | Denegado (grupo) |
| N2 | No administrador registra un resultado API con la ejecución abierta de otro | Rechazado |
| N3 / N4 | No administrador crea o edita un reclamo | Denegado por permiso |
| I6 | **Residuo**: el administrador, con un reclamo abierto creado por «Reclamar», registra un resultado API | **Aceptado**. Repetirlo: rechazado |
| — | Formulario «Registrar resultado de reporte» | Ejecución y Estado HTTP son de solo lectura sin `force_save`: desde la interfaz no se rellenan |

**Lo que el reclamo NO es.** El reclamo no es una autenticación independiente del emisor. El emisor usa claves API del usuario 2, que es el único usuario interno y el administrador.

Lo que sí garantiza: un resultado API corresponde a un reclamo hecho con la acción de reclamo, en la misma ejecución, por el mismo usuario y todavía abierto. Escribir campos ya no basta.

Lo que no puede distinguir: si ese usuario es el emisor o una persona que ejecuta a mano las dos llamadas del emisor («Reclamar» y registrar el resultado). Esas dos llamadas solo se pueden hacer por API o por consola, no desde la interfaz.

La capacidad del administrador para modificar el sistema (código, permisos, automatizaciones, grupos) es inevitable y queda fuera de cualquier regla. Por ejemplo, la copia mostró que un código de servidor con SAVEPOINT puede volcar valores ya rechazados.

**Evidencia exigida por cada vía.**

| Vía | Evidencia |
|---|---|
| API | Reclamo abierto (ejecución, usuario y hora del servidor), HTTP, código o error, fechas enviadas |
| Manual: aceptado | Archivo real (PDF/PNG/JPG por contenido, al menos ~1 KB), nombre del archivo, referencia (TRA: código numérico; SIRE: referencia de al menos 3 caracteres) y fechas iguales al movimiento real |
| Manual: rechazado o no recibido | Archivo real y referencia de la consulta en «Nota» (al menos 10 caracteres) |
| Todas | `create_uid` y `create_date` de Odoo, en un historial que no se puede editar ni borrar |

**Permisos efectivos.**

| Quién | Fichas | Intentos | Reclamos | «Reclamar» | Resultado API |
|---|---|---|---|---|---|
| Usuario interno | leer, escribir, crear y borrar (ACL actual); la guardia limita estados, código y fechas aceptadas | leer y crear | leer | no | no |
| Administrador (usuario 2 = emisor) | igual | leer y crear | leer | sí | sí, con su reclamo abierto |

**Para cerrar el residuo** haría falta un usuario técnico propio para el emisor, en un grupo exclusivo, sacando al usuario 2 de ese grupo. Un usuario interno más puede tener coste en la suscripción (pendiente de confirmar). Es una decisión aparte y no es necesaria para activar la 212 con TRA apagado.

## Limitación 2: reclamo SIRE/TRA

**Antes** (bd29d54, probado en la copia): reclamo TRA → archivo SIRE (que reescribe `x_claim_ref`) → resultado TRA aceptado **rechazado**. La ficha TRA quedaba «en envío» después de haber transmitido.

**Corrección.**

- El reclamo TRA es un registro propio y ya no toca `x_claim_ref`.
- `x_claim_ref` queda solo como marca del archivo SIRE.
- La guardia exige un reclamo abierto para TRA «en envío» y la marca de archivo para SIRE «en envío».

Ficha de extranjero con llegada y salida (SIRE entrada + TRA):

| Paso | Orden A: SIRE primero | Orden B: TRA primero |
|---|---|---|
| 1 | Archivo SIRE: SIRE en envío | Reclamo TRA: TRA en envío, reclamo B1 abierto |
| 2 | Reclamo TRA: TRA en envío; el archivo SIRE se conserva | Archivo SIRE con TRA en envío: SIRE en envío |
| 3 | TRA incierto (503); reclamo cerrado | **TRA aceptado** (antes se rechazaba); reclamo cerrado |
| 4 | Marcar cargado SIRE: enviado | Marcar cargado SIRE: enviado |
| 5 | SIRE aceptado con soporte; **TRA sigue incierto** | SIRE incierto (se conserva); TRA aceptado |
| 6 | Reclamar un TRA incierto: `[]` (no reenvía) | Otro archivo SIRE: «sin movimiento pendiente» (no duplica) |
| 7 | Otro archivo SIRE: «sin movimiento pendiente» | SIRE incierto → pendiente a mano: guardia |
| 8 | TRA «no recibido» con soporte, nuevo reclamo, aceptado | — |

## Alcance de la guardia

- **Campos:** TRA, SIRE entrada, SIRE salida, código TRA, fechas aceptadas por TRA. Se comprueban al crear y al escribir.
- **Reglas:**
  - cada estado reportado (enviado, aceptado, rechazado, incierto) debe ser el del último resultado registrado;
  - salir de «en envío» o de un estado reportado exige un resultado registrado en la misma transacción;
  - «pendiente» o «en envío» solo después de «error previo» o «no recibido»;
  - nunca de un estado abierto o reportado a vacío o «no aplica»;
  - TRA «en envío» exige un reclamo abierto; SIRE «en envío» exige el archivo generado;
  - código y fechas aceptadas iguales a las del resultado aceptado.
- **Flujos verificados con la guardia activa:** confirmar reserva, registrar llegada y salida solo con fecha, archivo SIRE, Marcar cargado, Reclamar, todos los resultados.
- **Correos:** `mail.mail` 5299 → 5299. Mensajes en fichas, intentos o reclamos: 0.

**Limitaciones restantes:**

1. El residuo del usuario compartido (arriba).
2. La modificación del sistema por el administrador.
3. Fechas de llegada y salida, «Principal» y estado de datos no están protegidos contra RPC.
4. **HIPÓTESIS:** qué referencia muestra el portal SIRE.
5. La creación de fichas desde un formulario real no se probó; sí la creación directa.
6. **Entre el paso 1 y el paso 2**, un resultado registrado (por ejemplo «Marcar cargado en portal SIRE») no se aplica porque la 212 sigue inactiva. Con la guardia activa, esa ficha bloquearía después cambios de estado, por ejemplo al registrar la salida. Hay que hacer el paso 2 en la misma sesión que el paso 1, o no registrar resultados entre ambos.

## Respaldo y reversión

- **Respaldo:** `deploy/respaldo-produccion-intento-2026-12-10.json`. Contiene el código y los grupos exactos de 2027 y 2026, la guardia inexistente y la 212 inactiva. Su núcleo coincide con lo leído hoy en producción: sha256 `faa9382848e4499edc2f98c0bceb3c2af27a3b74f901e6e0b03508283d662913`.
- **Reversión** (`revertAttempt`), en este orden:
  1. apaga la 212;
  2. devuelve el código y los grupos exactos;
  3. apaga la guardia.
  
  No borra nada: modelo, reclamos, intentos y fichas se conservan.
- **Probado en la copia:**
  - aplicación interrumpida (Odoo exigió `restrict` en el many2one obligatorio) y reanudada por el plan;
  - aplicación y reversión dos veces, con los hashes de la base y los grupos vacíos restaurados.

## Inventario de producción (solo lectura, 10/12 ~12:30)

- Intentos: **0**. La 212 solo procesa intentos nuevos, así que al activarla procesaría 0.
- Fichas: 1 con TRA pendiente (llegada, sin salida, sin intentos). Ninguna en envío ni reportada. Sin marcas `x_claim_ref`, sin códigos TRA, sin fechas aceptadas. El modelo de reclamos aún no existe.
- Automatizaciones activas: 113. La 212 está inactiva. Base no neutralizada, así que el simulador queda rechazado.
- Usuarios internos: 1 (usuario 2, administrador y dueño de las claves API).
- Plan: 6 cambios (`create_model, create_acl, action, action, create_action, create_automation`), 0 bloqueos.

## Efectos por separado

**Paso 1: instalar el delta.** Pasos en producción:

1. `bootProduction`.
2. `snapshot`, luego `inventoryAttempts`, luego `planAttempt` (6 cambios, 0 bloqueos).
3. `attemptBackup`: comparar con el respaldo del repositorio.
4. `applyAttempt`.
5. `verifyAttempt`: hashes de la tabla, guardia activa, 212 inactiva; automatizaciones activas 114.

Qué cambia en el trabajo diario:

- La guardia actúa desde ese momento sobre fichas nuevas y sobre cambios de estado.
- El código nuevo de «Aplicar intento» no se ejecuta hasta el paso 2.
- «Reclamar» solo actúa cuando corre el emisor, que está apagado.

**Paso 2: activar la 212** (`activateAttempt`, exige el paso 1 verificado en esa sesión):

- Cada intento nuevo se aplica, o se rechaza con un motivo sin guardar nada.
- Con 0 intentos pendientes, no procesa nada al activarse.
- Con TRA apagado, solo entran registros manuales.
