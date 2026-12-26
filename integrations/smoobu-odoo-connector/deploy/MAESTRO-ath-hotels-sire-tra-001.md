# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 25/12/2026, noche (Bogota). Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Siguiente tarea ejecutable
1. Con sesion SIRE abierta por la titular: consultar lo ya reportado y cargar los movimientos con datos completos.
   Empezar por 22333 (extranjero: entrada 18/12, salida 19/12 07:54, PPT, destino Bucaramanga). No reenviar 22330.
   Antes de cargar: falta pasar la evidencia a la ficha (llegada/salida) sin inventar horas ni consentimiento.
2. Bajar constancias, guardar numeros en `x_sire_external`, conciliar.
3. Si gerencia autoriza: lote 1 de recuperacion.

## Ultimo codigo
- `main`: PR #145 (recuperacion historica, pura, con pruebas). Antes: #137, #138, #139, #141 a #144.
- Rama `claude/tra-precheck` (sin fusionar, sin PR): flujo de diagnostico que solo informa presencia de secretos.

## Cambios en produccion (atheron1) de este corte
- Piloto: pedido 22372 (COT/2026/04024), borrador, 74.970 sin impuesto de Odoo; desglose en nota
  (base 63.000, IVA informado 11.970, total 74.970, comision 9.450). Creo 1 contacto y 1 pedido; 0 turnos,
  facturas, pagos, correos. Reversion: cancelar el pedido (no borrar).
- Ficha 33 (pedido 22333): tipo de documento PPT, destino Bucaramanga, nota con evidencia. Sigue en borrador.
  Reversion: vaciar esos tres campos.
- Cambios anteriores: ver `estado-ath-hotels-sire-tra-001.md`.

## Pruebas y evidencias
- Suite del conector: 558/558 antes de fusionar la PR #145.
- TRA (ejecucion 51869215920): TRA_TOKEN presente; emisor, habilitacion y automatico apagados; el portal responde
  HTTP 200. No prueba autenticacion ni envio.
- Oficial aceptado: solo pedido 22330, SIRE 915084501 (entrada) y 915084566 (salida). TRA: ningun envio.

## Comunicaciones (no repetir)
| Destino | Fecha | Estado |
| --- | --- | --- |
| Huesped 22332 (destino y salida) | 25/12 19:15 | enviado, sin respuesta |
| Huesped 22333 (documento y destino) | 25/12 19:15 | respondido |
| Huesped 22347 (nacionalidad y documento) | 25/12 13:13 | sin respuesta |
| MinCIT (reunion, motivos, tipo_acomodacion) | 25/12 | enviado |
| Contadora (incluye base sin impuestos para TRA) | 10/12 | sin respuesta; no se repitio |
| Migracion (integracion autorizada) | — | borrador en Gmail SIN enviar |

## TRA
- Candidato del primer envio individual: pedido 22317. Faltan: valor de motivo aceptado por la API (el real es de
  visita familiar; no sustituirlo), valor pagado sin impuestos con soporte, y `x_tra_config_verified` (gerencia).
- El envio es a la salida. Envio masivo apagado.

## Recuperacion de reservas terminadas con precio (29 restantes)
Ensayo de solo lectura 25/12: 29 halladas en Smoobu, 0 duplicados por referencia. 7 excluidas por choque de habitacion
(ultimos 4 digitos y llegada): 6968 11/15, 2548 11/30, 7796 12/01, 9446 12/04 (pedido 22303), 7188 12/07,
7814 12/09, 0353 12/11. Revisar si son la misma estancia, un bloqueo o un doble registro.

| Lote | Reservas (4 digitos) | Canal | Suma Smoobu |
| --- | --- | --- | --- |
| 1 | 3874, 1976, 1210, 2794, 2829 | directo | 835.000 |
| 2 | 2834, 7756, 3233, 9154, 9156 | directo | 395.000 |
| 3 | 9157, 3937, 4102 | directo | 155.000 |
| 4 y 5 | 7524, 1714, 1842, 8789, 0533, 0534, 3787, 9392 | Booking | 778.500 |
| 5 | 7857 | Airbnb | 109.600 |

- Antes del lote 1: confirmar 1976 (540.000 por 2 noches, fuera de lo habitual). El precio de Smoobu no prueba pago.
- Efecto por pedido: 1 pedido en borrador y hasta 1 contacto; abre su alerta SIRE (sin ficha).
- Booking y Airbnb: impuesto pendiente de la contadora.
- Aparte: las reservas terminadas sin precio (21) quedan pendientes de conciliacion.

## Automatizacion
- Hecho: alertas cada hora, guarda de duplicados de SIRE externo, cobertura de reservas.
- Falta: confirmacion de Migracion sobre integracion (hoy manual); destino y consentimiento en el check-in en linea;
  valores TRA; supervision desde el celular (app de Odoo; falta disenar la vista y el resumen diario).

## Autorizaciones recibidas (25/12 19:07)
Piloto en borrador; mensajes a MinCIT, 22332, 22333 y contadora; consultar y reportar SIRE con datos verificados;
preparar TRA; preparar lotes. NO: confirmar, facturar, pagos, ejecutar lotes sin autorizacion, envio TRA masivo,
reenviar 22330, inventar datos, eludir controles de acceso.

## Bloqueos
Sesion SIRE; datos de 22332 y 22347; respuestas de MinCIT y contadora.
