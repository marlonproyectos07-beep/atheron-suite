# Entrega del enlace unico por Smoobu (laboratorio)

**Ensayado contra un Smoobu simulado. No se ha llamado a la API real ni se ha cambiado Smoobu.**

## Mecanismo elegido
`entrega-enlace.mjs`: unos dias antes de la llegada, envia el enlace por el chat de la reserva solo si el registro
esta pendiente (`POST /api/reservations/{id}/messages/send-message-to-guest`). Antes lee el historial
(`GET /api/reservations/{id}/messages`) y no reenvia si el enlace ya esta. Asi "si ya esta completo, no se envia nada".

Probado: un solo envio; omite completas, canceladas, lejanas y sin enlace; si la respuesta falla despues de enviar,
la siguiente pasada no duplica; la firma HMAC del POST se verifica en el simulador.

## Alternativa descartada
Marcador propio por reserva (`POST /api/custom-placeholders`) en la plantilla: la plantilla sale aunque el registro
este completo, y con envio inmediato el enlace podria no existir todavia.

## Sin verificar en Smoobu real (segun docs.smoobu.com)
- Por que canales entrega el mensaje y si Airbnb o Booking bloquean el enlace.
- Que el historial devuelva el texto enviado tal cual (de eso depende no duplicar).
- Que las credenciales actuales del conector permitan escribir.

## Falta
Leer de Odoo el enlace y su estado, decidir cada cuanto corre y que hacer con reservas del mismo dia
(entran en la ventana en la siguiente pasada). Activarlo es un envio automatico a huespedes: requiere aprobacion.
