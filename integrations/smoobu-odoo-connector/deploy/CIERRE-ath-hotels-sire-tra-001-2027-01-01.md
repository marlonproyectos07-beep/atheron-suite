# ATH-HOTELS-SIRE-TRA-001 · Informe de cierre — 01/01/2027

**La operación no está completa ni es automática de punta a punta.** Hay cero casos TRA elegibles, SIRE se carga a mano
y existen dos formularios de registro que pueden pedir lo mismo dos veces.

## Matriz de funciones

| Función | Implementada | Instalada | Probada en Odoo | Activa | Aceptación oficial |
|---|---|---|---|---|---|
| Reservas Smoobu → Odoo (cada 2 h, GitHub Actions) | sí | sí | sí | sí | no aplica |
| Control de cobertura y conciliación diaria | sí | sí | sí | sí | no aplica |
| Enlace de registro automático en Odoo | sí | sí | sí (1 reserva real de 1 habitación) | sí (solo genera, no envía) | no aplica |
| Un solo enlace por reserva Booking de varias habitaciones | sí | sí | no (sin casos reales nuevos) | sí | no aplica |
| Reparto del formulario entre habitaciones | sí | sí | no | sí | no aplica |
| Igual para venta directa, Airbnb y grupo | sí | **no** | no (plan de instalación sin bloqueos) | no | no aplica |
| "Anotar solicitud enviada" | sí | sí | anotación y rechazo de la segunda; no por botón en pantalla | manual | no aplica |
| Envío automático del enlace por Smoobu | laboratorio | no | no | no | no aplica |
| Registro en línea propio de Smoobu | de Smoobu | activo | datos recibidos en 1 reserva hoy | **sí, envía su enlace solo** | no aplica |
| Fichas, validación, llegada y salida | sí | sí | sí | manual | no aplica |
| Alertas SIRE y TRA | sí | sí | sí (tareas programadas sin fallos) | sí | no aplica |
| SIRE: archivo y constancia | sí | sí | sí | manual | 1 caso (constancias 915084501 y 915084566; no reenviar) |
| TRA: emisor, intentos, inciertos | sí | en GitHub | simulador en copia | **apagado** | ninguna |

## A. Terminado
- #160 en `main` (40dbfdb) e instalada; Vercel del sitio: correcto. El fallo de `atheron-mobile-mcp-preview` es anterior.
- Enlace 107 generado solo para la llegada de hoy (pedido 22392).
- Rama: hermanos sin referencia Booking, acción "por Airbnb", y envío de laboratorio que anota antes de enviar, exige las
  cuatro fuentes revisadas y no envía si Smoobu ya mandó su registro. Pruebas en verde.

## B. Funcionamiento real
- Con el portátil apagado: sincronización, cobertura, conciliación (GitHub) y tareas programadas de Odoo; el mensaje de
  registro de Smoobu.
- Requiere persona: revisar fuentes, fichas, validar, llegada y salida, cargar SIRE, revisar el portal TRA.
- Smoobu, WhatsApp y Booking no los lee Odoo.

## C. Primera aceptación
- **TRA: ninguna y ningún caso elegible.** La única estancia con salida (22317) tiene motivo sin equivalencia respaldada
  (solo "Trabajo") e importe sin confirmar. No se sustituye el motivo.
- **SIRE:** 1 caso aceptado. Quedan 6 fichas extranjeras sin llegada ni salida y 35 alertas abiertas (34 vencidas);
  31 son "Falta ficha o nacionalidad". Puede haber extranjeros sin reportar: hay que contrastarlos.

## Hallazgo: dos formularios
Smoobu tiene el registro en línea activo, pide casi todos los campos de SIRE/TRA y lo envía solo. En la llegada de hoy
los dos huéspedes lo completaron la víspera. Odoo generó además el enlace 107: **enviarlo sería pedirlo dos veces.**
El de Smoobu no recoge la autorización de datos que sí tiene el de Odoo, y su motivo es texto libre.

Recomendación: Smoobu como único formulario al huésped y Odoo como registro oficial. Falta construir el paso de esos
datos a Odoo (hoy es copia asistida; no se ha verificado si la API de Smoobu los entrega).

## D. Aprobación (nada de esto está hecho)
| # | Cambio | SHA o registro | Efecto | Comprobación | Reversión |
|---|---|---|---|---|---|
| 1 | Instalar hermanos sin referencia y botón Airbnb | rama `claude/lab-registro-unico`, `delta-hermanos-directos-2027-01-01.mjs` (841e6e9) | 6 acciones modificadas y 1 nueva; no envía | repetir plan: 0 cambios; anotaciones existentes intactas | `revertHermanos` con el respaldo en `ath.respaldo.hermanos_directos_2027_01_01` |
| 2 | Crear 2 fichas en borrador del pedido 22392 con lo que dieron en Smoobu | pedido 22392 | sin validar, sin consentimiento, sin llegada | 2 fichas, sin duplicados | archivarlas |
| 3 | Después de 1: anotar en el enlace 107 "pedido por Airbnb" (31/12 23:23) | invitación 107 | impide anotar otra solicitud | campo y nota en el pedido | vaciar los dos campos |
| 4 | Fusionar la rama a `main` | PR nueva desde la rama | código y documentos; no instala ni envía | 'main' igual a la rama probada | revertir la fusión |

Aparte, sin aprobar todavía: contacto a huéspedes (ninguno propuesto) y transmisión TRA (no hay caso).

## E. Bloqueos externos
- MinCIT: no ha respondido la lista exacta de motivos ni la acomodación por habitación (seguimiento del 25/12).
- Migración: PQRS 577825 "Incompleta" (28/12); pide una nueva con Cámara de Comercio menor de 30 días, documento del
  representante legal, usuario y capturas. No encontré canal oficial documentado de transmisión automática.
- Impuestos: falta la respuesta contable sobre el importe sin impuestos.

## F. Recepción, desde el celular
1. Antes de pedir datos: en Smoobu abra la reserva → *Online check-in details*; revise también WhatsApp y Booking.
2. Si ya están: **no envíe otro enlace**; páselos a la ficha en Odoo.
3. Confirme la hora real de llegada y de salida; no use la prevista.
4. Extranjeros: cargar en SIRE la entrada y la salida, y guardar la constancia.
5. TRA incierto o rechazado: avisar a Marlon; no reenviar.

Piloto (03998 y 04000): fichas en borrador, sin autorización marcada ni salida registrada. El 30/12 14:05 el huésped
escribió que estaban en el hotel para recoger: Recepción debe confirmar la hora real de salida. Notas de voz sin escuchar.
