# Despliegue en produccion de #131 + #132 (09/12/2026, autorizado por Marlon a las 13:51)

## Codigo y paquetes
- #131 cabeza `b2b4bf9c4c3fed3c6d425d8fb67c8e5aec3f9f3a`; #132 cabeza `bda61ddb89d995210ac8bd1cabfaaefc3489da24`.
- Desde lo ensayado (`316fa1f`) hasta `bda61dd` NO cambio `src/sire-tra` (deltas, manifiesto, emisor): solo el tablero
  (`src/flow/flow-state.mjs`), su prueba y documentos. El paquete nuevo de copia difiere del ensayado solo en el tablero.
- La correccion del tablero se ejecuto tambien en la copia `atheron1-pruebas-20261209` antes de produccion: detecto
  TRA_RESULTADO_SIN_APLICAR (2 pedidos) y, a +3 h, TRA_RECLAMO_SIN_RESULTADO; dos lecturas iguales; 0 escrituras.
- Paquete de produccion: rama `ensayo/paquete-copia-2026-12-09` commit `8d6a8d894edb2048fe05936c6ffd8a451b27eb9e`,
  `paquete-produccion.js` sha256 `579ecf498892cd8a...` (comprobado en el navegador antes de ejecutar).

## Plan repetido en produccion (antes de escribir)
- A (importador): 1 cambio, accion `sa_map` id 2021; 0 bloqueos.
- B (fecha oficial): 19 cambios = 7 campos, calculo `x_date_gap` (campo 49321), acciones 2023 sa_reject, 2024 sa_arrive,
  2025 sa_depart, 2039 sa_fix_move, 2026 sa_claim, 2028 sa_sire_export, 2040 sa_amount_confirm; vistas 6871, 6861,
  6862, 6863; 0 bloqueos; 0 fichas que respaldar. Igual al plan de solo lectura de la manana.
- Conteos de control: sale.order 1618, x_guests_line 8, survey.user_input 45, account.move 5351, account.payment 2536;
  113 automatizaciones activas.

## Respaldo exacto
`respaldo-produccion-form-map-2026-12-09.json` (sha256 203a92d5c3d843a9..., 6579 bytes) y
`respaldo-produccion-movimiento-fecha-2026-12-09.json` (sha256 141c3ba8e791d124..., 24566 bytes): reconstruidos aqui
desde las bases del repositorio y los ids, y comprobados byte a byte contra el respaldo tomado en produccion (mismo
sha256). Sin datos personales.

## Aplicacion (una sola vez) y verificacion
- A aplicado (1) -> verificar ok. B aplicado (7 campos, respaldo 0, calculo, 7 acciones, 4 vistas) -> verificar ok
  (0 cambios, 0 bloqueos). Conteos y automatizaciones activas identicos al respaldo.
- Campos con su tipo (fechas `date`, precisiones `selection`, evidencia `char`); calculo depende de x_departure_date.
- Acciones con su nombre (2039 «Corregir llegada/salida»); vistas de formulario, lista y busqueda cargan y el
  formulario muestra «Fecha real ... sin hora» y «Evidencia del movimiento».
- Comprobacion sin escritura: «Registrar llegada real» sin fecha ni hora sobre la ficha 8 responde con el mensaje nuevo
  y no escribe (fecha de ultima escritura de la ficha sin cambio). 0 intentos de reporte en produccion.
- El comportamiento (fecha sin hora, zonas horarias, elegibilidad, simulador, reversion) se probo en la copia:
  `ensayo-131-132-copia-2026-12-09.md`.

## Fusiones (ramas conservadas)
- #131 -> main: commit de fusion `55f5a9c6ab11cce25acffdd077749f505786e1db` (cabeza fijada b2b4bf9).
- #132 redirigida a main y fusionada: `7b0a18dfbb39e9fafb93818c82d9bc08685ba85c` (cabeza fijada bda61dd).
- Checks: Vercel atheron-suite en verde; Vercel atheron-mobile-mcp-preview falla tambien en todos los commits recientes
  de main (preexistente, otro proyecto). `npm test` en main fusionado: 523/523.

## Sin cambios
TRA (3 variables en `no`, emisor sin ejecuciones), SIRE (sin cargas), «Aplicar intento registrado» (sigue apagada),
Smoobu->Odoo, pagos, impuestos y movimientos reales. Tablero apagado (`FLOW_BOARD_ENABLED` sin definir).

## Reversion disponible
`revertMoveDate(respaldo B)` y luego `revertFormMap(respaldo A)` (paquete de produccion, misma frase de aprobacion);
ensayada dos veces en la copia.
