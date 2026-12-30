# Registro único instalado en producción — 2026-12-28

## Instalado
- Campo `sale.order.x_eta_declared`.
- Encuesta nueva (id 3), 207 preguntas, módulo `__ath_unico__`.
- Vista `ath.registro_unico`, limitada a la encuesta 3.
- `sa_map` (id 2021) parcheado. SHA-256 (16): 316a376e3d001fca -> eca8b5a316a41f68.

## Sin cambios
`survey_registro` sigue en la encuesta 2; `sa_invite_auto`, Smoobu, SIRE y TRA.

## Probado (datos ficticios)
Pedido 22391: apertura anónima, texto visible, condicionales, rechazo y corrección, 2 fichas, sin fecha de llegada ni factura.
Después: pedido cancelado, fichas 43 y 44 en `rechazado`, contacto archivado.
No probado en producción: un envío del formulario anterior tras el parche (los cambios dependen de claves exclusivas del nuevo).

## Piloto
Pedido 22346: invitación 106 (encuesta 3) con mensaje preparado; invitación 65 revocada. NO enviado.

## Reversión
1. Cargar los tres scripts y ejecutar `registroProd(lab, unico).revertir()` (desactiva vista y encuesta, revoca invitaciones nuevas).
2. Invitación 65: `x_ath_state='invitado'`, `deadline='2026-12-31 04:59:00'`.
3. Si hace falta, restaurar `sa_map.code` desde `registro-unico-respaldo-produccion-2026-12-28.json`.
El campo y la encuesta inactiva pueden quedarse.

Nota: la extensión del navegador corta llamadas largas; comprobar el estado antes de repetir un paso.

## Envío del piloto (28/12, 12:03 en adelante): NO enviado
- La reserva sigue vigente y sin mensajes programados.
- El chat de Booking ya contiene desde el 10/11 un enlace de registro de Smoobu: hay enlace equivalente.
- Smoobu no muestra datos de check-in completado (no confirmado de forma concluyente).
- La reserva de Booking tiene dos habitaciones: pedidos 22346 (invitación 106) y 22348 (invitación 67).
- Límite detectado: "un formulario por reserva" no cubre todavía reservas de varias habitaciones.

## Reemplazo autorizado (28/12, 12:20): NO enviado
- El enlace anterior sí tiene respuestas: check-in de Smoobu de la habitación 302 con 2 de 4 personas (declara 3 acompañantes).
- El de la habitación 201 no muestra datos.
- La invitación 106 guarda todas las fichas en el pedido 22346: no reparte entre dos habitaciones.
- La invitación 67 es de Odoo (encuesta 2, pedido 22348), sin abrir. No es el enlace de Smoobu.
- Sin revocaciones ni cambios; solo una nota interna en ambos pedidos.

## Piloto enviado (29/12 09:43)
- 2 fichas en borrador en el pedido 22348 (ids 45 y 46), fuente `contingencia_smoobu`, sin tipo de documento ni consentimiento, sin validar.
- Invitación 67 (Odoo, sin respuestas) revocada. El enlace de Smoobu sigue activo.
- Enlace de la invitación 106 enviado una sola vez por el chat de la reserva en Smoobu. Entrega en Booking sin verificar (extranet sin sesión).
- Pendiente: recibir el formulario y comprobar que no duplique las fichas 45/46; habitaciones sin asignar; sin SIRE/TRA ni llegada registrada.
- Reversión adicional: invitación 67 -> `x_ath_state='invitado'`, `deadline='2026-12-31 04:59:00'`. Las fichas no se borran; marcarlas `rechazado` si sobran.
- Limitación: el instrumento de tecleo de la extensión pierde caracteres en Smoobu; fijar el valor del campo y verificarlo antes de enviar.

## Cruce con WhatsApp (29/12 ~15:18)

- Fuentes cruzadas: chat de WhatsApp del titular, check-in de Smoobu y Odoo. En Booking no se revisó de nuevo; la entrega del mensaje de las 09:43 la verificó ChatGPT.
- 4 de 4 huespedes con ficha en borrador, ninguna validada y sin duplicados por numero de documento.
- 2 de 4 con datos completos; a los otros 2 les falta ciudad de residencia (y a uno el tipo de documento; al principal de su pedido, el motivo).
- Enviado un unico WhatsApp pidiendo solo esos datos. No reenviar.
- Pendiente para las 4: autorizacion de datos, habitacion, llegada y salida reales.
- No se transmitio SIRE ni TRA.

## Auditoria previa a contacto (29/12 ~17:25)

- El titular respondio por WhatsApp (15:30) con la residencia de los dos huespedes incompletos. No se envio otro mensaje.
- Chat de Booking (visto desde Smoobu): sin respuesta posterior a las 09:43. Sin mensajes programados en las dos reservas. La extranet de Booking pide inicio de sesion y no se reviso.
- Fichas: 4 en borrador, 0 validadas. La accion oficial de validacion rechaza las dos completas solo por falta de consentimiento.
- Habitacion asignada a las dos fichas declaradas en el check-in de Smoobu.
- Bloqueos TRA: autorizacion de datos, datos de documento de dos huespedes, motivo de un principal, pedidos en borrador (la llegada real exige pedido confirmado).
- No se transmitio SIRE ni TRA.

## Revision del 30/12 (~08:30)

- Llegada acreditada el 29/12: el huesped escribio "Ya llegamos" en el chat de Booking a las 17:46. Sin salida acreditada. Sin mensajes nuevos.
- Evidencia guardada en las 4 fichas. Llegada no registrada: las fichas siguen sin validar.
- CORRECCION del 29/12: la accion productiva "Registrar llegada real" SI admite pedidos en borrador con evidencia escrita (parte del ajuste #143 instalada). No hace falta confirmar pedidos.
- La excepcion de consentimiento de #143 (campo de base legal) no esta instalada, y solo aplicaba a extranjeros.
- Bloqueo exacto: validar exige autorizacion de datos a todos; a dos huespedes les falta ademas fecha de nacimiento, nacionalidad (uno) y tipo de documento (uno), y habitacion.
- No se transmitio SIRE ni TRA. No se escribio al huesped.
