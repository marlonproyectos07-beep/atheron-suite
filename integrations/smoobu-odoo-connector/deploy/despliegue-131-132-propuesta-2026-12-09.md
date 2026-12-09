# Propuesta de despliegue en produccion: PR #131 + PR #132 (09/12/2026)

Estado: **PROPUESTA, no aplicada.** Separada de las correcciones de datos del huesped del pedido 22317 (ya aplicadas aparte, con autorizacion).
Ensayo completo en copia aislada: `deploy/ensayo-131-132-copia-2026-12-09.md` (todo en verde, reversion probada).

## Commits exactos (base `main` 2f09812daf3b292820df4e699275baf3f1cf2be9)
- #131 `b2b4bf9c4c3fed3c6d425d8fb67c8e5aec3f9f3a`: importador (pais/departamento/ciudad y gentilicios).
- #132 `1db13c42575f641e69f14777631e284c10e7a212`: fecha oficial con hora opcional, maquina de estados, tablero.
- #132 `f46554d1dda4a9146b1db614339565320fb00679`, `316fa1f2a1032a21e5eafdb716ed6721779130d7`: solo paquete de copia.
- #132 `06d0a70e9242da7b0e279ea63bc2d92712e4c216`: documentos.
- #132 (este commit): tablero detecta resultado TRA no aplicado y reclamo colgado; informe del ensayo.
Lo que se escribe en Odoo sale del mismo codigo ensayado (`delta-form-map-2026-12-08.mjs`, `delta-movimiento-fecha-2026-12-09.mjs`):
el commit de tablero no cambia ninguna accion, vista ni campo de Odoo.

## Objetos afectados en produccion
A. #131: codigo de la accion `sa_map` (id 2021) «[SIRE/TRA] Procesar formulario recibido».
B. #132: 7 campos nuevos en `x_guests_line` (x_arrival_date, x_departure_date, x_arrival_precision,
   x_departure_precision, x_arrival_date_input, x_departure_date_input, x_movement_evidence); calculo de
   `x_date_gap`; acciones sa_reject, sa_arrive, sa_depart, sa_fix_move (nombre «Corregir llegada/salida»), sa_claim,
   sa_sire_export, sa_amount_confirm; vistas view_guest_form, view_guest_list, view_guest_search, view_sire_sheet.
Plan de solo lectura en produccion (09/12): A 1 cambio, B 19 cambios, **0 bloqueos**, 0 fichas que respaldar.

## Orden (una sola sesion de administrador; cada paso se detiene si el anterior no da verde)
1. Respaldo de configuracion y conteos (pedidos, fichas, enlaces, asientos, pagos, automatizaciones activas).
2. A: plan -> guardar respaldo -> aplicar -> verificar. 3. B: plan -> guardar respaldo -> aplicar -> verificar.
4. Conteos y automatizaciones activas iguales al respaldo. 5. Solo despues, fusionar #131 y luego #132 en `main`.
Los respaldos son JSON sin datos personales (codigo, vistas y calculo anteriores con sus ids) y se guardan en deploy/.

## Efectos
- Formularios NUEVOS sin intercambio de pais/ciudad; dudas quedan vacias con nota y el texto original se conserva.
  No reprocesa formularios recibidos ni toca fichas existentes.
- Llegada/salida: fecha real obligatoria; hora si esta acreditada; si no, «Solo fecha» con evidencia obligatoria.
  TRA, SIRE, importe y discrepancia usan la fecha oficial. Nunca se escribe una hora supuesta.
- No cambia: reservas, pagos, contabilidad, Smoobu->Odoo, automatizaciones, variables TRA (siguen en `no`),
  catalogos, SIRE (sin cargas), WhatsApp. No crea disparadores. El tablero queda apagado tras la fusion.

## Reversion
B: `revertMoveDate(respaldo)` (acciones, vistas y calculo exactos; campos y datos se conservan). A: `revertFormMap`.
Orden inverso. Ensayada dos veces en la copia. Tras revertir B, las llegadas registradas solo con fecha no las ve el
codigo anterior: quedan sin reportar (lado seguro) hasta volver a aplicar B.

## Fuera de este despliegue (hallazgo del ensayo, decision aparte)
C. La automatizacion «[SIRE/TRA] Aplicar intento registrado» (id 212) esta APAGADA en produccion: los resultados que se
registren (TRA o constancia SIRE) no pasan a la ficha, que queda «en envio» (no se reenvia, pero no se cierra).
Activarla no envia nada por si misma; es requisito antes de la primera constancia SIRE o del primer envio TRA.
Reversion: volver a desactivarla.
