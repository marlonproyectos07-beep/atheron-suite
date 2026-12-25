# Registrar llegadas acreditadas sin confirmar el pedido (25/12/2026)

Estado: **INSTALADO en atheron1**. Codigo: `src/sire-tra/delta-sire-movimiento-borrador-2026-12-25.mjs`.

## Alcance exacto
Una sola accion de servidor, "Registrar llegada real" (id 2024): admite pedidos en borrador o enviados solo con evidencia
escrita. Cancelado y no-show siguen bloqueados. Sin campos, vistas ni automatizaciones nuevas.

## Ensayo en copia con modulo hotelero (atheron1-pruebas-20261225, neutralizada)
Sin evidencia: rechaza. Con evidencia: cambia solo la ficha y se crea una nota interna. Pedido, turnos, tareas, correos,
facturas, pagos, calendario, entregas, productos y recursos sin cambios. No se hallo un modelo iCal propio; la copia tiene
apagadas las integraciones externas y las tareas programadas, asi que la publicacion iCal no se pudo ejercitar. Para el
ensayo se preparo una ficha de prueba con documento, habitacion y consentimiento solo en la copia.

## Reversion
Huella del codigo anterior `e243adba06bc6d49`, del nuevo `2306c221cfa959a0`. Respaldo en el navegador de administracion
(`localStorage ath_backup_sa_arrive_2512`) y en el repositorio (accion `sa_arrive` de `manifest.mjs` con sus deltas).

## Limite
"Validar datos" sigue exigiendo consentimiento. Sin el, la ficha no llega a "validado" y no se registra la llegada en Odoo.

## Punto juridico pendiente (sin conclusion)
Ley 1581/2012 (https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981): art. 9 exige autorizacion salvo
excepciones; art. 10 a) exceptua la informacion requerida por entidad publica en ejercicio de sus funciones; art. 12 regula
el deber de informar al pedirla. Falta que un asesor defina si la excepcion cubre al hotel al recoger, guardar y reportar, y
que aviso debe dar. No se activo ninguna base legal automatica.

## Reserva piloto preparada, sin crear en produccion
SM*...6805. En la copia: un pedido borrador, una linea, un contacto, mensajes internos y una invitacion de registro sin
enviar; sin turnos, tareas, correos, facturas ni pagos.
