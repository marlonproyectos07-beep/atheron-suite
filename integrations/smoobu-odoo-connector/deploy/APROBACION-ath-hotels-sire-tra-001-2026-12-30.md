# ATH-HOTELS-SIRE-TRA-001 · Propuesta para aprobación (30/12/2026, corregida)

Sin datos personales ni secretos. PR #160. **SHA de código probado: `55ba774575616824ff4dec3b012fd261303785c1`** (591 pruebas, también sobre el resultado
de fusionar con `main`). **Nada está instalado ni activado.** La aprobación debe nombrar ese SHA.

## 1. Verificación TRA del establecimiento: el estado dice más de lo que hay

| Qué | Dato |
|---|---|
| Valor actual | `x_establishment` 1: `x_tra_config_verified = true`, acomodación `Casa`, modo `api` |
| Cuándo y quién | 25/12 ~22:47 Bogotá, usuario de Marlon (sesión de trabajo); documentado en el commit `6657f1d` (PR #154) |
| Fuente | Certificado RNT 235267 (expedido 18/03/2026, vence 31/03/2027): «Viviendas turísticas - Casa turística» |
| Sí respalda | Que el tipo inscrito es casa turística (manual Grupo 2, 4.11, para quien toma toda la casa) |
| No respalda | Qué enviar al alquilar **por habitación**; no hubo confirmación de MinCIT ni un envío aceptado |

El campo se llama «TRA: configuración verificada **con MinCIT**». Con ese alcance, no hay respaldo.
**Corrección preparada (sin aplicar):** `x_tra_config_verified`: `true` → `false`. Efecto: el emisor añade el bloqueo
`CONFIG_ESTABLECIMIENTO_NO_VERIFICADA` a todo envío real; no cambia fichas, avisos ni SIRE. Reversión: volver a `true`.

## 2. Código que entra con la fusión

| Archivo | Qué es | ¿Se ejecuta solo? |
|---|---|---|
| `src/sire-tra/tra-emitter.mjs` (modificado) | emisor TRA | solo vía `tra-emitter.yml`, omitido mientras `TRA_EMITTER_ENABLED` no sea `yes` (50 de 50 últimas ejecuciones omitidas) |
| `src/sire-tra/delta-reserva-unica-2026-12-30.mjs` | instalador/reversión de B | no |
| `src/sire-tra/conciliacion.mjs` | conciliación a mano | no |
| `deploy/registro-unico-prod.cjs` | instalador del formulario (usado el 28/12) | no |
| `lab/registro-unico/aplicar-lab.cjs`, `formulario-unico.cjs`, `entrega-enlace.mjs`, `correccion-texto-blanco.xml` | laboratorio | no |
| 5 archivos `test/*.test.mjs` | pruebas | con `npm test` |
| `deploy/respaldo*`, `*.md` | datos y documentos | no |

- Emisor: acepta un pedido en borrador solo si todas las fichas tienen evidencia de movimiento; cancelado nunca; guarda
  una huella SHA-256 de lo enviado.
- `e0a1685..b2aaa24` cambió solo dos `.md`. Después, el punto de respaldo exigió cambiar código: `e0a1685..55ba774`
  toca la reversión del instalador (conserva el respaldo), sus pruebas y añade la copia de producción. El SHA vigente es
  `55ba774`; lo posterior son solo documentos.
- Ningún flujo de GitHub de `main` corre con un push. Vercel puede volver a publicar el sitio; la fusión solo toca
  `integrations/`. La vista previa `atheron-mobile-mcp-preview` falla también en `main` (anterior a esta PR).

## 3. Respaldo independiente

- `deploy/respaldo/reserva-unica-2026-12-30/`: las 3 acciones y la vista, **idénticas byte a byte a atheron1** (SHA-256
  completo comprobado el 30/12; `manifest.json` trae ids y huellas). Hay además un .zip entregado a Marlon.
- El instalador guarda otra copia en `ath.respaldo.reserva_unica_2026_12_30`. Al revertir ya **no se borra**: se renombra
  a `...revertido.<marca>`.
- Antes de instalar se vuelve a comparar; si algo difiere, no se instala.

## 4. Aprobaciones separadas

### A. Fusión de código
Fusionar #160 en `main` en el SHA de la punta revisada. Efecto: el código queda en `main`; no toca Odoo ni activa nada.
Comprobación: punta fusionada = la aprobada, pruebas en `main`, emisor sigue omitido. Reversión: revertir el commit de fusión.

### B. Instalación en atheron1
| Objeto | Antes | Después |
|---|---|---|
| `sa_invite` (2018) | 6912ed870847 | 09e16303d430 |
| `sa_invite_auto` (2019) | b682e6aabff3 | a3f8f5a3eefa |
| `sa_map` (2021) | eca8b5a316a4 | c5cce10abf01 |
| vista `view_invite_list` (6869) | d2b505aa4591 | 1261da964c2e |
| acciones «Anotar solicitud enviada» WhatsApp / Booking / correo | no existen | dde2ac99b1ae / f26bba2ba761 / 98b2d97e10c8 |
| `survey.user_input` | — | `x_ath_requested_at`, `x_ath_requested_via` |

**Efectos inmediatos sobre invitaciones**
- Las existentes, sus enlaces y las fichas no cambian al instalar. El enlace 106 sigue vigente hasta el 30/12 23:59.
- «Generar enlace» se rechaza en un pedido cuya reserva ya tiene enlace en otro pedido (p. ej. 04000).
- En reservas nuevas de varias habitaciones hay un solo enlace; los otros pedidos quedan en la lista con «Misma reserva que…».
- Un formulario enviado completa las fichas de los pedidos hermanos en vez de duplicarlas.
- Si se cancela el pedido que tiene el enlace, el hermano lo recibe cuando cambie o con «Generar enlace».

**Comprobación sin efectos (solo lectura):** huellas «Después»; campos y 3 acciones presentes; `planReserva` sin cambios ni
bloqueos; mismo número de enlaces y fichas; la copia en el parámetro existe. Odoo valida la sintaxis y las operaciones
permitidas de `safe_eval` al guardar cada acción: si fallan, no guarda.

**Ejecución controlada (incluida en B; debe terminar en error y Odoo deshace la transacción):**
1. «Anotar por WhatsApp» sobre el enlace revocado 65 → «Solo se anota sobre un enlace vigente». Prueba que la acción
   corre en `safe_eval`. No escribe.
2. «Generar enlace» sobre 04000 → «la misma reserva ya tiene enlace en COT/2026/03998». Ambos pedidos tienen la misma
   referencia Booking (comprobado). Si no rechazara, crearía un enlace (sin enviarlo): se revoca y se revierte B.

**No verificable sin escribir:** la anotación exitosa (se verá en la próxima solicitud real), el formulario entre
pedidos (en el próximo envío real), el enlace automático de una reserva nueva y dos clics simultáneos. No se crearán
datos ficticios.

**Reversión:** `revertReserva` con la copia del parámetro o con la del repositorio: restaura 3 acciones y vista y retira
las 3 nuevas; los 2 campos quedan. Fichas completadas por un formulario mientras tanto no se deshacen.

### C. Anotación histórica en el enlace 106 (requiere B)
| Campo | Actual | Propuesto | Fuente |
|---|---|---|---|
| `x_ath_requested_at` | (no existe / vacío) | `2026-12-29 14:43:00` UTC (09:43 Bogotá) | solicitud entregada por Booking |
| `x_ath_requested_via` | (no existe / vacío) | `booking` | la misma |

Hubo además solicitudes el 28/12 (Booking) y el 29/12 15:18 (WhatsApp); el campo guarda una y basta para bloquear.
Comprobación: leer los dos campos; luego «Anotar por WhatsApp» sobre 106 → «Ya se pidió el registro…», sin escribir
nada. Si aceptara, se restauran los dos campos (la nota interna quedaría en el pedido). Reversión: vaciar ambos.

### D. Fuera de esta aprobación
Primera transmisión TRA y envío programado. Requisitos: fichas validadas y autorizadas, llegada y salida reales, importe
sin impuestos con evidencia, motivo con equivalencia (hoy solo «Trabajo») y acomodación resuelta. Ejecución manual con
`order_id` sin `send`, revisar, una sola con `send`, confirmar en «Mis Huéspedes». No se reenvía un resultado incierto.

## 5. Anotar solicitudes es un control asistido

Odoo **no lee WhatsApp ni Booking**, y el botón no envía ni impide enviar. Solo recuerda lo que Recepción anota.
Si se omite: no queda rastro, el botón aceptará después como si fuera la primera vez y el mismo enlace se puede copiar y
reenviar. Lo único que sigue protegido es que no se genera un segundo enlace para la reserva. Ejemplo real: el piloto
recibió tres solicitudes y Odoo no tiene ninguna anotada. Una anotación equivocada solo la corrige un administrador.

## 6. Instalación
`planReserva` → comparar huellas → `applyReserva` (respaldo, campos, código, acciones, vista). Ante deriva, fallo o huella
distinta: parar y revertir. No se ensayó en copia de Odoo (las del 27/12 ya no existen y crear otra requiere autorización).

## 7. Pruebas y límites

Cubierto: reserva nueva/modificada, dos habitaciones sin duplicar, solicitud única entre canales, conciliación
(recibido / comprobado / contradictorio / faltante / canal no revisado), incompletos, llegada y salida, extranjeros,
cancelación y no-show, aceptado/rechazado/incierto, repetición y concurrencia, timeout, cambios tras aceptación,
reversión. Límites: la protección de solicitudes depende de que Recepción anote el envío; Odoo no lee WhatsApp ni
Booking; la conciliación se alimenta a mano; los audios no se escucharon; la extensión de Booking pide sesión.

## 8. Piloto (COT/2026/03998 + 04000), leído el 30/12 ~09:40

Cuatro fichas (sin duplicados), ninguna validada ni autorizada. Llegada con evidencia escrita, sin registrar. Sin
evidencia de salida. Residencia y procedencia constan en las cuatro.

| Ficha | Falta |
|---|---|
| 04000 titular (45) | autorización |
| 04000 acompañante (46) | autorización, motivo |
| 03998 titular (47) | autorización, nacimiento, motivo, habitación; confirmar nacionalidad (inferida del «cc») |
| 03998 acompañante (48) | autorización, tipo de documento, nacionalidad, nacimiento, motivo, habitación |
| Las 4 | salida real |

El motivo anotado («Turismo») no tiene equivalencia oficial para TRA. No hay importe confirmado.

## 9. Pendientes externos

**MinCIT** (sin respuesta al correo del 25/12). Borrador, sin enviar:
> Asunto: Reiteración – valores exactos de motivo y tipo de acomodación (API TRA, RNT 235267)
> Respetados señores: reiteramos nuestra consulta del 25/12/2026. Agradecemos la lista exacta de valores que acepta la
> API para `motivo` y `tipo_acomodacion`, y confirmar el valor para una casa turística alquilada por habitación o
> completa. No enviaremos valores supuestos. Cordialmente, Atheron Suite.

**Contaduría** (valor sin impuestos). Borrador, sin enviar:
> Para reportar la TRA necesitamos el valor total del alojamiento sin impuestos. Por favor indique si nuestras estancias
> causan IVA (y en qué casos no), y cómo tratar comisión del canal, descuentos, saldo pendiente y varias habitaciones.
> No pedir factura no demuestra que no haya IVA.

**Migración** (PQRS 577825, respondida el 28/12 como «Incompleta»): pide radicar de nuevo con el trámite, cámara de
comercio de menos de 30 días, documento del representante legal y de quien maneja la plataforma, pantallazos si hay
error y la ciudad de registro. Solo hace falta si se quiere insistir en una integración; el flujo asistido no depende.
