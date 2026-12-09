# Propuesta de despliegue en produccion: PR #131 + PR #132 (09/12/2026)

Estado: **PROPUESTA, no aplicada.** Separada de las escrituras del caso Gloria (datos), que van aparte.

## Commits exactos
- #131 `b2b4bf9c4c3fed3c6d425d8fb67c8e5aec3f9f3a` importador: pais/departamento/ciudad y gentilicios.
- #132 `1db13c42575f641e69f14777631e284c10e7a212` fecha oficial con hora opcional, maquina de estados, tablero.
- #132 `f46554d1dda4a9146b1db614339565320fb00679` y `316fa1f2a1032a21e5eafdb716ed6721779130d7` solo paquete de copia.
- Base: `main` `2f09812daf3b292820df4e699275baf3f1cf2be9`.

## Plan en produccion, solo lectura (09/12, cliente sin escritura)
- Importador (`planFormMap`): 1 cambio (codigo de `sa_map`), 0 bloqueos (codigo actual = base de main).
- Fecha oficial (`planMoveDate`): 19 cambios = 7 campos + 1 calculo + 7 acciones + 4 vistas; 0 bloqueos (sin
  deriva en acciones, vistas ni calculo); respaldo de fechas: 0 fichas (ninguna tiene hora de llegada/salida).
- El paquete de copia se nego a arrancar en produccion (`BROWSER_TARGET_NOT_TEST_COPY`).

## Orden de aplicacion (una sola sesion de administrador)
1. Respaldo de configuracion (`snapshot`) y conteos de pedidos, fichas, enlaces, asientos y pagos.
2. `planFormMap` -> guardar `formMapBackup()` -> `applyFormMap` -> `verifyFormMap` (ok).
3. `planMoveDate` -> guardar `moveDateBackup()` -> `applyMoveDate` -> `verifyMoveDate` (ok, 0 cambios, 0 respaldo).
4. Comprobar conteos iguales y automatizaciones activas iguales al respaldo.
5. Despues, y solo despues, fusionar #131 y #132 en `main` (el emisor TRA y el tablero leen los campos nuevos).
Los respaldos (`backup`) son JSON sin datos personales: codigo, vistas y calculo anteriores con sus ids.

## Efectos
- Formularios NUEVOS: pais, ciudad y nacionalidad sin intercambios; ambiguos quedan vacios con nota. No reprocesa
  formularios ya recibidos ni toca fichas existentes (la ficha 8 se corrige aparte).
- Llegada/salida: fecha real obligatoria; hora si esta acreditada; si no, "Solo fecha" con evidencia obligatoria.
  TRA, SIRE, importe TRA y discrepancia de fechas usan la fecha oficial. Boton renombrado "Corregir llegada/salida".
- No cambia: reservas, pagos, contabilidad, sincronizacion Smoobu->Odoo (variables y pestillo), automatizaciones,
  variables TRA (siguen en `no`), catalogos, SIRE (sin cargas), WhatsApp. No crea disparadores.
- Tras fusionar: `flujo-tablero.yml` queda APAGADO (`FLOW_BOARD_ENABLED` sin definir) y es de solo lectura.

## Reversion
- `revertMoveDate(respaldo)`: devuelve 7 acciones, 4 vistas y el calculo; los 7 campos y sus datos se conservan
  (el codigo anterior no los usa). `revertFormMap(respaldo)`: devuelve el codigo anterior de `sa_map`.
- Orden inverso al de aplicacion. Cada reversion exige que el estado actual sea exactamente el objetivo.

## Ensayo en copia aislada
Pendiente de evidencia: ver el informe de ensayo de esta fecha cuando exista. Sin ensayo verde no se aplica.
