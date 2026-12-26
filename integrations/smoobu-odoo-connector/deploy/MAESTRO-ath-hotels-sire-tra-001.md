# ATH-HOTELS-SIRE-TRA-001 — documento maestro de continuidad

Corte: 26/12/2026, 00:05 (Bogota), cierre de jornada. Sin datos personales, contraseñas ni tokens. Los casos se citan por pedido de Odoo.
Actualizar este archivo al cerrar cada bloque; el historico queda en `estado-ath-hotels-sire-tra-001.md`.

## Siguiente tarea ejecutable (26/12)
1. Gerencia responde sobre el candidato A: llego alguien mas desde el 16/12 y confirma salida el 19/12.
2. Con su visto bueno, enviar al candidato A UNA solicitud (texto abajo) para fecha de nacimiento, procedencia y consentimiento.
3. Contadora: valor sin impuestos de A (405.000 pagados) y de C (444.000 pagados).
4. Con ficha validada y valor confirmado: un solo envio TRA y comprobarlo en Mis Huespedes. Emisor apagado hasta entonces.
5. Prueba movil (guia en Claude Docs: "Guia de prueba movil SIRE/TRA").
No repetir: busqueda WhatsApp "trabajo" de diciembre, ni el ensayo del formulario.

## Candidatos TRA con motivo de trabajo (diciembre; fuentes: WhatsApp, Odoo, alertas Bancolombia)
Ninguno cumple todo. No se envio nada ni se creo ningun registro.

| | A: pedido 22377 | B: huesped del 19/12 | C: grupo del 11-13/12 (sin pedido) |
|---|---|---|---|
| Motivo escrito por el huesped | "Trabajo" | "Trabajo" | "Trabajo en evento" |
| Alojamiento | Suite 301 | Hotel aliado: EXCLUIDO (no es del RNT) | cotizado 201 y 202 |
| Estancia | 14/12 a 19/12 segun chat (Odoo solo 14-15) | 19-20/12 | 11/12 a 13/12; llegada a Zipaquira dicha en chat |
| Pagado | 405.000 (65+65+165+110) | no aplica | 444.000 (222+222), igual a lo cotizado |
| Falta | acompanante (pregunto precio para 2 el 16/12), nacimiento, procedencia, consentimiento, valor sin impuestos, ficha | - | cotizado 6 personas y hay datos de 5, pedido, fichas, consentimiento, confirmar alojamiento, valor sin impuestos |

Solicitud preparada para A (NO enviada): "Hola, le saluda Atheron Suite. Para completar el registro obligatorio de su estadia
de diciembre necesitamos: fecha de nacimiento, ciudad de la que venia al llegar, si alguien mas se hospedo con usted y en
que noches, y su autorizacion para el tratamiento de datos (le enviamos el enlace). Gracias."

Aparte: el pedido 22377 refleja 1 noche y 65.000; hay 405.000 recibidos. Conciliar sin registrar pagos duplicados.

## Formulario sin duplicados: PROBADO en Odoo real aislado (25/12 23:40)
Copia `atheron1-pruebas-20261226` neutralizada (sin correo, WhatsApp, pagos ni webhooks; vence sola). Codigo de la accion
2021 igual al de produccion. Huesped ficticio con 2 fichas parciales, formulario enviado por la ruta publica: ambas
quedaron completas (recibido); 0 huespedes, pedidos, contactos, pagos, asientos, correos, intentos TRA ni reportes SIRE
nuevos. El enlace real del 22333 no se uso.

## Pendientes conservados
Respuesta MinCIT; valor sin impuestos (contadora); PQRS Migracion 577825; consentimiento del 22333 (enlace vence 31/12);
extranjeros 22332 y 22338; reservas historicas.

## Corte 23:00: duplicacion corregida, accion 164 y Casa
- Formulario (PR #153): DESPLEGADO en la accion 2021. Antes de escribir, el codigo en produccion coincidia con la base;
  despues se releyo y coincide con el nuevo. Completa la ficha existente, no toca llegadas ni fichas validadas y no
  genera reportes SIRE. PROBADO solo en entorno aislado (ORM simulado, 565/565), no con un envio real en Odoo.
  Reversion: `delta-form-dedup-base-2026-12-26.mjs`.
- Accion 164: ejecutada sola por programacion a las 22:26:48, 0 fallos, siguiente 23:24:55; 1 actividad (22317), sin
  duplicado.
- "Casa": el certificado RNT 235267 (expedido 18/03/2026, vence 31/03/2027) dice "Viviendas turisticas - Casa
  turistica". Coincide. `x_tra_config_verified` marcado en Odoo (reversion: desmarcar). El manual Grupo 2 no enumera
  las opciones del desplegable; la habitacion va en `numero_habitacion`.
- `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA` queda resuelto; siguen los otros tres bloqueos. No se envio ningun reporte TRA.

## Enlace 22333 ENVIADO 25/12 22:07 (WhatsApp, entregado)
El enlace anterior habia vencido el 19/12: se genero uno nuevo (registro 103, vence 31/12) y se comprobo que abre como
visitante. Al responder: verificar que no se sobrescribieron ni duplicaron las fichas; el consentimiento queda con su
fecha real. No reenviar el mensaje.

## Extranjeros pendientes (segun fichas de Odoo)
22332 (2 fichas, 14-15/12) y 22338 (1 ficha, 19-20/12): borrador, sin movimientos registrados. 22246 esta cancelado.
Las reservas sin ficha no estan clasificadas por nacionalidad.

## PQRS Migracion: RADICADA 25/12 21:23
N. **577825**, "Anonimo/Peticion", categoria SIRE, estado Registrada; solucion estimada 19/01/2027. Se radico por el
acceso anonimo (sin cuenta); el texto identifica a ATHERON y pide respuesta al correo de la empresa. La constancia
(captura) se entrego a gerencia. El enlace de seguimiento no se publica aqui.

## Lote 3 EJECUTADO (autorizado 25/12)
Pedidos 22380 a 22389, en borrador, sin turnos, facturas, pagos ni correos. Contactos reutilizados: 22380, 22385 (y
22386/22387 comparten huesped). El 22380 se creo primero con total 1 (`x_precio_manual` es un valor, no un si/no);
el control lo detuvo y se corrigio a 182.070. Stay no verificada: Smoobu sin pago.

## 22333: SIRE REPORTADO 25/12 (fuera de plazo); ficha de Odoo pendiente
- Entrada 18/12: constancia **915123397** (1 valido, 0 invalidos). Salida 19/12: constancia **915123408** (igual).
  Antes del envio, Consultar Extranjeros no tenia registros de ese documento. NO REENVIAR.
- Guardadas en Odoo (Reportes SIRE externos, ids 4 y 3) con captura como soporte.
- Las fichas 32 y 33 siguen en borrador, sin consentimiento ni estado SIRE propio; "Validar datos" sigue exigiendo
  habitacion y consentimiento. No se salto el control.
- Constancias comprobadas contra los registros 3 y 4 (25/12). Enlace: ver seccion propia.

## Alertas en Odoo (funcionan sin Claude ni ChatGPT)
- Accion 163 "[SIRE] Alertas de plazo y reporte pendiente", cada hora (ya existia).
- Accion 164 "[TRA] Alertas de reporte pendiente", cada hora (nueva; `tra-alertas-odoo-2026-12-25.py`). Ejecutada dos
  veces: 1 actividad (22317), sin duplicado ni correo. Reversion: desactivarla.
  Verificada 25/12: activa, cada 1 hora, 0 fallos, ultima 21:24, siguiente 22:24; aviso solo como actividad al usuario
  de gerencia. Ejecucion programada comprobada 22:26.
- En el celular: actividades (icono del reloj) de Odoo. NO probado en telefono.

## Codigo
PR #145 a #149 en `main`. `tra-simulacion.yml`: comprobacion TRA de solo lectura.

## Cambios en produccion (atheron1), todos en borrador; reversion = cancelar, no borrar
| Bloque | Pedidos |
| --- | --- |
| Piloto | 22372 |
| Lote 1 | 22373, 22374, 22375 |
| Lote 2 | 22376 (110.000), 22377 (65.000), 22378 (50.000), 22379 (200.000) |
| Lote 3 | 22380 a 22389 (total 1.344.105) |

- Comprobado uno a uno: 0 turnos, facturas, pagos, correos.
- Respaldo lote 2: 22376 pagado en Smoobu; 22377 pagado en Smoobu y pago en Odoo; 22378 recibo de efectivo
  PEFHS/2026/00526; 22379 pagado en Smoobu (AUDITADO abajo).
- 22377 y 22378 ya tienen dinero registrado en Odoo: conciliar, no registrar otro pago.
- Ficha 33 (22333): documento y destino. Sigue en borrador.

## Pedido 22303 (habitacion): sin modificar
Odoo (creado por la sincronizacion el 03/12) tiene 202; Smoobu hoy dice 203. El 08/12 se cargo en Smoobu otra
estancia en la 202 para el 04-06/12. HIPOTESIS: la reserva se movio para hacerle sitio. El chat del huesped no
menciona habitacion. Falta que gerencia confirme cual uso; si fue 203, corregir 22303 y liberar 9446.

## Auditoria 22379 (25/12 21:10): importe respaldado
Smoobu 163437188: 1 noche (07-08/12), 301, directa, 4 adultos, 200.000. Su nota registra pago completo por QR verificado
contra la alerta bancaria del 07/12. Sin impuesto discriminado. Pendiente: pago no registrado en Odoo (conciliar) y
0 fichas de huesped para 4 personas. 22376-22379: borrador, 1 pedido por referencia, 0 turnos, facturas y fichas.

## Recuperacion: resto
| Grupo | Reservas (4 digitos) |
| --- | --- |
| Directas sin respaldo de pago (retenidas) | 3233, 7796 |
| Airbnb con cargos de cancelacion: NO crear, verificar en Airbnb | 7857 |
| Nombre incompleto | 2829, 2834, 9156, 9157, 4102, 7814 |
| Precio por confirmar | 1976 |
| Habitacion | 6968 (cruce con 22182 y 16 noches por 55.000), 9446 |

Nombres: Smoobu no tiene mas datos. Los contactos parecidos de Odoo NO se asignan sin confirmacion. 21 sin precio: aparte.

## TRA: primer reporte real (pedido 22317, unico pendiente con salida real)
Simulacion del 25/12 (solo lectura). Listos: identificacion, nombres, residencia, procedencia, habitacion,
acompanantes, fechas, tipo de acomodacion, establecimiento y RNT. Bloqueos:

| Bloqueo | Depende de |
| --- | --- |
| `MOTIVO_EQUIVALENCIA_NO_VERIFICADA` (no sustituir el declarado) | MinCIT |
| `IMPORTE_SIN_CONFIRMAR` (valor sin impuestos) | contadora |
| `TRA_ENABLED_APAGADO` (a proposito) | gerencia |

El bloqueo `SIN_TOKEN` es de la simulacion (no se le pasa); el secreto existe (GET 405 con token, 401 sin el: indicio
de autenticacion, no aceptacion). Ya implementado: reclamo de ficha contra doble envio, sin reintentos, parada al primer
fallo, incierto/rechazado exige revision en el portal, evidencia en "Intentos y evidencia".

Envio individual: variable `TRA_EMITTER_ENABLED=yes`, `TRA_ENABLED=yes-real`, workflow `tra-emitter` con
`order_id` y `send`. Comprobar en pms.mincit.gov.co "Mis Huespedes". Solo despues de un aceptado verificado:
`TRA_AUTO_SEND=yes`.

## Celular: app Odoo > Registro SIRE/TRA (configuracion revisada; NO probado en telefono)
| Tarea | Pasos |
| --- | --- |
| 1. Pendientes | Huespedes > filtros: Por validar, Validados sin llegada, Alojados, SIRE entrada/salida por reportar, TRA por reportar |
| 2. Llegada real | Abrir ficha validada > "Hora real de llegada (a registrar)" o "Fecha real de llegada sin hora" + "Evidencia del movimiento" > guardar > Acciones (engranaje) > "[SIRE/TRA] Registrar llegada real" |
| 3. Salida | Igual con los campos de salida > "[SIRE/TRA] Registrar salida real" |
| 4. Completar datos | Abrir ficha, editar, guardar > Acciones > "[SIRE/TRA] Validar datos" (el aviso dice que falta) |
| 5. Alertas y constancias | Icono del reloj (actividades); menus Reportes SIRE externos e Intentos y evidencia |

## TRA (25/12 22:15)
Sin respuesta del MinCIT al seguimiento de las 19:35. El secreto del token no se puede leer: que corresponde al RNT
solo quedara demostrado cuando el primer reporte aparezca en Mis Huespedes.
No hay otra estancia elegible: solo 22317 tiene salida real y su motivo no tiene equivalencia respaldada. Emisor sin
activar; no hay programacion que verificar.

## Respuestas (25/12 21:30)
Correo sin mensajes nuevos desde las 19:55. Huespedes 22332 y 22347 sin respuesta. No repetir mensajes.

## Autorizaciones
25/12: piloto, lotes 1 a 3, PQRS, llegada 22333 con evidencia. NO: facturar, confirmar, pagos, mensajes nuevos, activar TRA,
reenviar 22330 ni 22333. Enlace del 22333: enviado.
