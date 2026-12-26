# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 25/12/2026, noche (Bogota). Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Siguiente tarea ejecutable
1. La titular ingresa a SIRE (pestaña de login abierta). Consultar duplicados y cargar 22333: ficha 33 tiene
   documento, nacionalidad, nacimiento, nombres, procedencia y destino; entrada 18/12 y salida 19/12 07:54 estan
   evidenciadas pero no registradas en la ficha. No reenviar 22330.
2. Bajar constancias, guardar numeros en `x_sire_external`, conciliar.
3. Si gerencia autoriza: lote 2 de recuperacion.

## Codigo
- `main`: PR #145 (recuperacion pura) y #146 (este documento).
- `claude/tra-precheck`: diagnostico TRA (presencia del token y autenticacion con GET).

## Cambios en produccion (atheron1)
- 22372: piloto (74.970, borrador).
- Lote 1: 22373 (100.000), 22374 (85.000), 22375 (60.000), borradores, sin impuesto. 22373 y 22374 crearon contacto;
  22375 reutiliza uno existente (mismo telefono). Efectos comprobados uno a uno: 0 turnos, facturas, pagos, correos.
  Reversion: cancelar los pedidos (no borrar).
- Ficha 33 (22333): tipo de documento, destino y nota con evidencia. Sigue en borrador.

## Pruebas
- Conector 558/558; subconjunto TRA 109/109.
- TRA: GET a /one/ y /two/: sin token 401, token invalido 401, secreto real 405. El token autentica; no se envio nada.
- Aceptado oficialmente: solo 22330 (SIRE 915084501 y 915084566). TRA: ningun envio.

## Comunicaciones (no repetir)
| Destino | Fecha | Estado |
| --- | --- | --- |
| Migracion, servicio.ciudadano@ (integracion autorizada) | 25/12 | enviado; sin acuse. No figura como canal PQRSDF |
| MinCIT (reunion, motivos, tipo_acomodacion) | 25/12 | enviado |
| Contadora (incluye base sin impuestos para TRA) | 10/12 | sin respuesta |
| Huesped 22332 | 25/12 19:15 | enviado, sin respuesta |
| Huesped 22333 | 25/12 19:15 | respondido |
| Huesped 22347 | 25/12 13:13 | leido, sin respuesta |

Si Migracion no acusa recibo, radicar por el formulario PQRSDF oficial.

## TRA
- Candidato: 22317. Faltan motivo aceptado por la API (el real es visita familiar; no sustituir), valor pagado sin
  impuestos con soporte y `x_tra_config_verified` (gerencia). Ningun principal declara "Trabajo".
- `tra-catalog.json` solo respalda ese motivo. Envio a la salida; emisor, habilitacion y automatico apagados.

## Recuperacion (26 pendientes de las 30)
Correccion: 5 de los 7 "choques" eran falsos (el ensayo contaba el bloqueo automatico de Casa Completa).
Ocupacion real = turnos del rol de la habitacion y turnos propios (sin `x_bloqueo_ref`) del rol 69.

| Grupo | Reservas (4 digitos) | Suma Smoobu |
| --- | --- | --- |
| Lote 2, directas | 7756, 3233, 9154, 3937, 7796, 7188 | 865.000 |
| Booking (impuesto pendiente) | 7524, 1714, 1842, 8789, 0533, 0534, 3787, 9392, 2548, 0353 | 1.129.500 |
| Airbnb | 7857 | 109.600 |
| Nombre incompleto (gerencia o WhatsApp) | 2829, 2834, 9156, 9157, 4102, 7814 | - |
| Precio por confirmar | 1976 | 540.000 |
| Choque real | 6968, 9446 | - |

- 6968: se cruza con 22182 en la 302 la noche del 15/11; ademas 55.000 por 16 noches.
- 9446: el borrador 22303 ocupa la 202, pero en Smoobu esa reserva esta hoy en la 203. Corregir 22303 antes.
- 1210 (ya creada) figura en Smoobu como no pagada. El precio de Smoobu no prueba pago.
- 21 sin precio: conciliacion aparte.

## Automatizacion y celular
- Funciona: alertas cada hora, guarda de duplicados SIRE, cobertura de reservas; app "Registro SIRE/TRA" en Odoo.
- Falta: integracion SIRE (respuesta de Migracion), consentimiento en check-in en linea, motivos TRA, vista movil y
  resumen diario.

## Autorizaciones (25/12 19:53)
Enviar solicitud a Migracion; lote 1 sin 1976 ni conflictos; TRA en `claude/tra-precheck` sin activar emisor.
NO: facturar, confirmar, pagos, mensajes, reenviar 22330, inventar datos. Lote 2 sin autorizar.

## Bloqueos
Sesion SIRE; respuestas de Migracion, MinCIT, contadora y huespedes 22332 y 22347.
