# SIRE/TRA: cierre técnico y pendientes externos (10/12/2026)

Estado para pasar a las propiedades de Booking y Airbnb.

- **Cierre técnico:** sí.
- **Aceptación oficial:** todavía no hay ninguna. No hubo ningún envío oficial, ni TRA ni SIRE.

## Instalado y verificado en producción (atheron1)

Main `2976eccb4384a27b91fd4be7759727fdcceb05f4` (PR #134). Detalle en `despliegue-212-produccion-2026-12-10.md`.

- **Importador del formulario** (#131) y **llegada/salida con fecha oficial y hora opcional** (#132): desplegados el 09/12.
- **Exportador SIRE** según la guía oficial: habilitado y con códigos verificados (establecimiento 1, hotel 119520, ciudad 25899).
- **«Aplicar intento registrado» (212):** activa desde el 10/12, 17:51 UTC. Un resultado solo cambia el estado de la ficha si es coherente:
  - por API, con un reclamo abierto del emisor y la respuesta del contrato;
  - a mano, con soporte real y referencia.
- **Guardia de la ficha** (214): activa. Los estados SIRE/TRA, el código TRA y las fechas aceptadas solo cambian registrando un resultado.
- **Reclamo TRA protegido** (`x_report_claim`). SIRE y TRA de una misma ficha no se bloquean entre sí, en ninguno de los dos órdenes (ensayo en `ensayo-y-propuesta-212-2026-12-10.md`).
- **Límite aceptado por Marlon:** el administrador (usuario 2) es también el usuario del emisor y puede imitarlo con un reclamo abierto. No es autenticación independiente.

## Qué es automático y qué es manual

| Paso | Hoy |
|---|---|
| Reserva Smoobu → pedido en Odoo | Automático (sincronización existente, sin cambios) |
| Enlace del formulario de registro | Se prepara automáticamente al confirmarse la reserva. El **envío al huésped es manual** |
| Formulario recibido → ficha | Automático (importador #131) |
| Validar ficha | Manual (Recepción) |
| Registrar llegada y salida reales | Manual, con evidencia si solo hay fecha |
| Importe pagado para TRA | Manual: borrador con archivo, que se confirma después de la salida |
| SIRE | **Manual**: Odoo genera el archivo; Recepción lo carga en el portal SIRE y registra el resultado con soporte |
| TRA | Emisor por API **apagado** (`TRA_EMITTER_ENABLED`, `TRA_ENABLED`, `TRA_AUTO_SEND` = no). Cuando se habilite: envío por estancia completa, sin reenvíos automáticos |
| Aplicar resultados a la ficha | Automático (212) |

## Única estancia real con ficha completa: pedido 22317 (huésped colombiana, 1 persona)

Comprobación sin envío del 10/12 con el código desplegado:

- `ready_to_send = false`, 1 pendiente.
- Bloqueos de la estancia: `ESTANCIA_SIN_SALIDA_REAL` e `IMPORTE_SIN_CONFIRMAR`.
- Ficha: `SIN_SALIDA_REAL`, `MOTIVO_EQUIVALENCIA_NO_VERIFICADA` (motivo declarado «Visita a familiares o amigos»), `CAMPO_motivo` y `CAMPO_check_out`.
- Puertas: `TRA_ENABLED_APAGADO` y `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA`. La comprobación también marca `SIN_TOKEN`, pero solo porque se ejecuta en el navegador sin acceso a los secretos. El secreto `TRA_TOKEN` **existe** en GitHub (verificado el 10/12 sin leer su valor).

**No sirve para SIRE**, porque es nacional. No hay ninguna otra estancia elegible: solo 2 formularios completados y el otro corresponde a una reserva cancelada. **No hay ningún extranjero** con datos y movimiento acreditados.

## Pendientes externos exactos

| # | Pendiente | Quién | Qué desbloquea |
|---|---|---|---|
| 1 | Salida real del pedido 22317. La nota de voz de la huésped del 09/12 a las 17:12 (8 s) ya está descargada en WhatsApp Business, pero no se pudo transcribir aquí. Hay que escucharla o aportar otra evidencia y registrar la salida con «Registrar salida real» (solo fecha si la hora no consta, con la evidencia escrita) | Marlon / Recepción | `SIN_SALIDA_REAL`; permite confirmar el importe |
| 2 | Consulta al contador (texto abajo): si los $60.000 de la reserva directa incluyen IVA del 19% o si el IVA no se cobró. TRA exige el valor **sin impuestos** | Contador | Confirmar el importe 2 |
| 3 | Constancia de que el importe cubre a todos los huéspedes de la estancia y fecha de corte no anterior a la salida | Marlon / Recepción | `IMPORTE_SIN_CONFIRMAR` |
| 4 | Valor oficial exacto del motivo «Visita a familiares o amigos» en la lista de la API | MinCIT. Seguimiento **enviado el 10/12/2026 a las 15:12** en el hilo existente; sin respuesta desde el 06/12 | `MOTIVO_EQUIVALENCIA_NO_VERIFICADA` |
| 5 | Verificar la configuración TRA del establecimiento: tipo de acomodación «Casa» y nombre «MARLON MAURICIO PARRA VILLARREAL» contra el RNT 235267 o el portal | Marlon con MinCIT | `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA` |
| 6 | Autorizar el primer envío oficial (`TRA_ENABLED=yes-real`, envío manual de un solo pedido). El token ya está guardado | Marlon | `TRA_ENABLED_APAGADO` |
| 7 | Primer caso SIRE: un huésped extranjero con formulario, llegada real y datos completos | Llegará con la operación | Primera carga oficial SIRE (archivo + portal) |
| 8 | Respuesta de MinCIT a la videoconferencia y a las preguntas abiertas | MinCIT | 4 y 5 |

## Consulta al contador (una sola, lista para enviar)

> Reserva directa del 07 al 08/12/2026, 1 noche, habitación 203 (MAGIA-203), Atheron Suite, Zipaquirá. Huésped residente colombiana.
>
> - Precio acordado y pagado: **$60.000** (transferencia del 05/12, pago PBC/2026/00737 en ATHERON S.A.S.).
> - El pedido está en Odoo sin impuesto y no se ha facturado.
> - ATHERON S.A.S. figura con régimen 48 (responsable de IVA).
> - El RNT 235267 está a nombre de la persona natural Marlon Parra.
>
> **Pregunta:** ¿quién presta y factura este alojamiento (ATHERON S.A.S. o el titular del RNT), y los $60.000 son
> (a) precio con IVA incluido (base $50.420,17 + IVA $9.579,83) o
> (b) un servicio no gravado para ese prestador (base $60.000, sin IVA)?
>
> Con la respuesta se confirma el valor «sin impuestos» que exige el Registro de Alojamiento (TRA) y se emite la factura de esta y las siguientes reservas directas.

## Para las propiedades de Booking y Airbnb

- El flujo de reserva → formulario → ficha → movimientos → SIRE/TRA no depende del canal: la reserva entra por Smoobu.
- Por cada propiedad nueva hace falta su establecimiento (RNT, códigos SIRE, configuración TRA verificada) y sus habitaciones.
- Los pendientes 4 a 6 son comunes a todas: se resuelven una vez.
