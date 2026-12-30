# ATH-HOTELS-SIRE-TRA-001 · Paquete para aprobación (30/12/2026)

Sin datos personales ni secretos. SHA de código probado: `e0a1685c9e0d77c0cd945e3e0e2ecb3beb1af61f` (PR #160).
590 pruebas locales con datos ficticios. **Nada de este paquete está instalado ni activado.**

## 1. Base real (producción leída el 30/12; huella = SHA-256, 12 caracteres)

| Función | Código | Instalada | Activa | Evidencia | Pendiente |
|---|---|---|---|---|---|
| 17 acciones SIRE/TRA | repo + deltas | sí | sí | las 17 huellas coinciden | — |
| Llegada en borrador con evidencia (#143) | delta movimiento-borrador | sí | sí | `sa_arrive` 2306c221cfa9 | — |
| Excepción de consentimiento por base legal (#143) | rama aparte | **no** | no | `sa_validate` sin cambios | decisión legal |
| Formulario único (#160) | lab + instalador | sí | solo piloto | `sa_map` eca8b5a316a4 | asignación general no activada |
| Automatizaciones 210-214 y 216 | manifiesto | sí | sí | registros activos | — |
| Alertas SIRE (163) y TRA (164) | deltas | sí | sí | 0 fallos hoy; 42 avisos, 0 repetidos | — |
| Establecimiento | configuración | sí | modo `api`, verificada, "Casa" | registro en Odoo | — |
| Emisor TRA | repo (GitHub Actions) | en `main` | **no** | ejecuciones programadas omitidas | requisitos del primer envío |
| Envío SIRE | exportador TXT | sí | manual | 4 registros de cargas externas | no hay canal automático verificado |
| Una reserva = un registro | **nuevo** | **no** | no | pruebas locales | aprobación A |

## 2. Delta frente a producción

| Objeto | Antes | Después |
|---|---|---|
| `sa_invite` | 6912ed870847 | 09e16303d430 |
| `sa_invite_auto` | b682e6aabff3 | a3f8f5a3eefa |
| `sa_map` | eca8b5a316a4 | c5cce10abf01 |
| 3 acciones "Anotar solicitud enviada por WhatsApp / Booking / correo" | no existen | dde2ac99b1ae / f26bba2ba761 / 98b2d97e10c8 (con bloqueo de fila) |
| `survey.user_input` | — | campos `x_ath_requested_at`, `x_ath_requested_via` |
| Vista `view_invite_list` | — | dos columnas opcionales |

Emisor (entra con la fusión, sigue apagado): acepta un pedido en borrador **solo** si todas las fichas tienen evidencia
de movimiento (misma regla que la llegada); cancelado nunca; guarda una huella SHA-256 del contenido enviado.

## 3. Instalación (delta `src/sire-tra/delta-reserva-unica-2026-12-30.mjs`)

1. **Deriva:** `planReserva` (solo lectura). Exigir `blocked: []` y las huellas "Antes".
2. **Respaldo:** `applyReserva` guarda el código y la vista previos en el parámetro de Odoo
   `ath.respaldo.reserva_unica_2026_12_30` antes de escribir.
3. **Orden:** campos, código, acciones nuevas, vista.
4. **Parar** si: hay deriva, falla cualquier escritura o una huella "Después" no coincide. En ese caso, revertir.
5. **Verificar:** `planReserva` sin cambios; huellas "Después"; número de enlaces y fichas igual que antes.
6. **Anotar lo ya pedido al piloto** (si no, Odoo permitiría pedirlo otra vez): en el enlace 106,
   `x_ath_requested_at = 2026-12-29 14:43:00` (UTC; 09:43 Bogotá) y `x_ath_requested_via = booking`.
7. **Reversión:** `revertReserva(odoo, respaldo)` restaura código y vista y retira las 3 acciones y el respaldo usado (sirve también con el respaldo leído del parámetro); los 2 campos quedan.

No se ensayó en una copia de Odoo: las del 27/12 ya no existen y crear otra requiere autorización. El ensayo es local: Python real de las acciones sobre un ORM
mínimo, y instalación/reversión sobre un Odoo falso. Riesgo: una diferencia de `safe_eval` solo se vería al ejecutar;
la preparación automática del enlace atrapa sus errores y no bloquea la reserva.

**Activaciones (separadas de instalar):** las 3 acciones y la regla de un solo enlace rigen al instalarse. Instalar no
asigna el formulario a nadie, no envía mensajes y no enciende TRA.

## 4. Primera transmisión TRA supervisada (no autorizada todavía)

Condiciones: una estancia con todas las fichas validadas, llegada y salida reales, importe sin impuestos confirmado con
evidencia, motivo con equivalencia oficial (hoy solo «Trabajo») y puertas abiertas.
Pasos: ejecución manual con `order_id` **sin** `send` → revisar → una ejecución con `send` → confirmar en
«Mis Huéspedes» → guardar código. Si queda incierto, no reenviar. No existe ambiente de pruebas oficial.

## 5. Pruebas y límites

Cubierto: reserva nueva/modificada, dos habitaciones sin duplicar, solicitud única entre canales, conciliación
(recibido / comprobado / contradictorio / faltante / canal no revisado), incompletos, llegada y salida, extranjeros,
cancelación y no-show, aceptado/rechazado/incierto, repetición y concurrencia, timeout, cambios tras aceptación,
reversión. Límites: la protección de solicitudes depende de que Recepción anote el envío; Odoo no lee WhatsApp ni
Booking; la conciliación se alimenta a mano; los audios no se escucharon; la extensión de Booking pide sesión.

## 6. Piloto (COT/2026/03998 + 04000), leído el 30/12 ~09:40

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

## 7. Pendientes externos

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
