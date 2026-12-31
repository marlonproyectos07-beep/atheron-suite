# Registro unico: propuesta de despliegue y transicion

**Estado: propuesta. Nada aplicado en produccion ni en Smoobu.**

## Formulario que queda
"Registro de huéspedes": encuesta NUEVA de Odoo, una por reserva, una sola pantalla, titular y hasta 21 acompañantes.

- Por persona: nombres, apellidos, documento, fecha de nacimiento, ¿colombiano? (pais solo si no).
- Del viaje: ciudad de residencia y de procedencia, motivo, hora prevista (opcional), autorizacion.
- Solo con extranjeros: pais de procedencia y pais de destino ("Todavia no" permitido).
- Ya no se pide: pais de residencia ni ciudad de destino (ningun reporte los usa).
- Llegada prevista: `sale.order.x_eta_declared`. Llegada y salida reales: solo Recepcion.
- Formulario B: solo contingencia para registros antiguos, con autorizacion de envio.

## Antes de enviar
1. Odoo no prepara enlace si hay tantas fichas completas como personas en la reserva (probado).
2. Recepcion revisa en Smoobu si el huesped ya hizo check-in (Smoobu no entrega esos datos por API).

## Transicion
1. **Odoo** (con aprobacion): respaldo; vista de texto visible; campo de hora prevista; encuesta nueva;
   parche de "Procesar formulario" y de "Preparar enlace"; apuntar `survey_registro` a la nueva.
2. **Piloto:** Recepcion envia a mano el mensaje de Odoo en reservas nuevas (cada envio autorizado).
   En las reservas del piloto hay que evitar el correo automatico de Smoobu o el huesped recibira dos.
3. **Automatizar (por construir):** el conector guarda el enlace de cada reserva como marcador propio en Smoobu
   (`POST /api/custom-placeholders`, tipo reserva) y la plantilla usa ese marcador.
4. **Solo despues de verificarlo:** en la plantilla "Registro de huéspedes" (201, 202, 203, 301, 302; envio inmediato)
   cambiar `[onlineCheckInLink]` por el marcador y programarla unos dias antes de la llegada; desactivar
   "Recordatorio automático — Registro pendiente" (302). Ese es el envio duplicado que se retira.

## Reversion
- Odoo: volver a apuntar `survey_registro` a la encuesta anterior (no se toca). El parche del procesamiento
  lee ambas encuestas, asi que se deja para no perder enlaces ya emitidos.
- Smoobu: restaurar `[onlineCheckInLink]`, "Send immediately" y el recordatorio.

## Falta antes de produccion
- Script de despliegue con respaldo y reversion (los de laboratorio se niegan a correr en produccion).
- Actualizar el manifiesto y la version del formulario (`FORM_VERSION`).
- Mostrar la hora prevista a Recepcion.
- Probar el marcador de Smoobu (incluida la autenticacion del conector).
- Revision legal del aviso y autorizacion (Ley 1581); se conservo el texto actual.
- Prueba en celular del formulario unico.

## Limites
- SIRE exige pais de destino: si el huesped no lo sabe, Recepcion debe confirmarlo antes de reportar.
- Tras un envio aceptado el huesped no puede editar; corrige Recepcion.
- Si la reserva no dice cuantas personas son, Odoo prepara el enlace igualmente.
