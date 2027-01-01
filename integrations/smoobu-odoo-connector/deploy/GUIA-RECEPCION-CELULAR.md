# Recepción desde el celular (SIRE / TRA)

App de Odoo → menú **Registro SIRE/TRA**. Estado al 31/12/2026.


> **01/01/2027:** Smoobu envía solo su propio registro en línea. Antes de enviar el enlace de Odoo, abra la reserva en
> Smoobu → *Online check-in details*. Si el huésped ya lo llenó o ya recibió ese mensaje, no le pida nada otra vez.

## Qué está instalado y qué no
| Función | Estado |
|---|---|
| Enlace de registro, fichas, *Validar datos*, llegada y salida, *Generar archivo SIRE*, *Marcar cargado*, *Registrar resultado de reporte*, avisos | Instalado |
| Un solo enlace por reserva de varias habitaciones; no duplicar fichas entre ellas; *Anotar solicitud enviada* | Instalado el 31/12; aún sin uso real: confirme en la primera reserva |
| Envío automático a TRA | Apagado |
| Envío automático a SIRE | No existe un canal autorizado y verificado: la carga es **manual** |

## Autorización de datos
- **Quién la da y dónde queda:** el huésped principal, al marcar «Sí, autorizo» en el formulario, para quienes registra.
  Odoo guarda la marca, fecha y hora, versión del aviso y copia de las respuestas. Los campos no se pueden editar en la
  ficha.
- **Recepción no la marca ni la deduce** de un mensaje, una foto de cédula o un «sí esos son los datos».
- Si el huésped autoriza por otro medio (papel, chat), conserve el soporte y avise a gerencia: hoy Odoo no tiene dónde
  registrarlo y la ficha queda sin validar.

## Pasos
1. **Antes de pedir datos:** mire las fichas de todos los pedidos de la reserva, WhatsApp, Booking y Smoobu. No pida lo
   que ya está.
2. **Si falta algo:** un solo enlace por reserva. En *Enlaces de registro*, pulse *Acciones → Anotar solicitud enviada por…* **antes** de enviar:
   si Odoo dice que ya se pidió, no envíe. Odoo no detecta mensajes que nadie anotó: no lee
   WhatsApp ni Booking, y el botón no envía ni impide enviar. Si se le olvidó anotar, anótelo apenas lo recuerde.
3. **Fichas** (*Por validar*): habitación física, documento, nombres, nacionalidad, nacimiento, residencia,
   procedencia y motivo dicho por el huésped. **Validar datos**.
4. **Llegada** y **salida:** solo cuando ocurran, con hora o fecha real y evidencia. Enviar claves no prueba la llegada.
5. **SIRE (extranjeros):** *Generar archivo SIRE* → la persona autorizada lo carga en el portal → *Marcar cargado* →
   *Registrar resultado de reporte* con la constancia. Generar el archivo no es reportar.

## TRA con resultado incierto o rechazado
**Responsable: Marlon** (titular del RNT y del portal). Recepción solo le avisa. **Nadie reenvía.**
1. Entrar a pms.mincit.gov.co → *Mis Huéspedes*, con las fechas de la estancia. La respuesta oficial remite allí, pero
   **nunca se ha comprobado con un registro enviado por API**.
2. Si aparece el principal y cada acompañante (documento y fechas): adjuntar captura como *Aceptado*.
3. Si **no** aparece: eso no prueba que no llegó. Abrir caso en el Centro de Incidentes TRA
   (gestion.mincit.gov.co/siat) y dejar la ficha como está hasta tener respuesta escrita.
4. Solo con esa respuesta como soporte: *Comprobado: no recibido* (vuelve a pendiente).
5. Si aparece duplicado o errado: no se modifica; se pide el borrado por correo desde el buzón del RNT.
