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

**Salida registrada el 10/12/2026 a las 16:27** (Bogotá) con la acción existente «Registrar salida real»:

- solo fecha, 08/12/2026, precisión `fecha`, sin hora;
- fuente: declaración escrita de Marlon como responsable del alojamiento (10/12, 16:24), guardada en la bitácora de la ficha y en una nota del pedido;
- no se duplicó ficha, pedido ni pago: sigue 1 ficha, 1 pedido y el pago PBC/2026/00737; 0 intentos y 0 reclamos;
- no se tocaron los demás datos de la ficha.

**Residencia y procedencia contrastadas (10/12, 16:36; nota interna en el pedido, sin cambios en la ficha):**

- El formulario pregunta la residencia y la «procedencia (última ciudad antes de llegar)». La residencia coincide con la ciudad que menciona la declaración de Marlon.
- En procedencia, la huésped escribió el país, no una ciudad. El texto original se conserva.
- La última ciudad antes de llegar sale de su propio mensaje del día de llegada.
- Las fuentes no se contradicen: la declaración indica el origen del viaje y el mensaje, el último tramo. Se mantienen los dos valores y queda resuelto.

Comprobación sin envío del 10/12, 16:30, con el código de main `2976ecc` (emisor y catálogo verificados por SHA-256):

- `ready_to_send = false`, 1 pendiente. La salida ya no bloquea (`check_out` correcto).
- Bloqueo de la estancia: `IMPORTE_SIN_CONFIRMAR`.
- Ficha: `MOTIVO_EQUIVALENCIA_NO_VERIFICADA` (motivo declarado «Visita a familiares o amigos») y `CAMPO_motivo`.
- Puertas: `TRA_ENABLED_APAGADO` y `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA`. La comprobación también marca `SIN_TOKEN`, pero solo porque se ejecuta en el navegador sin acceso a los secretos. El secreto `TRA_TOKEN` **existe** en GitHub (verificado el 10/12 sin leer su valor).

**No sirve para SIRE**, porque es nacional. No hay ninguna otra estancia elegible: solo 2 formularios completados y el otro corresponde a una reserva cancelada. **No hay ningún extranjero** con datos y movimiento acreditados.

## Pendientes externos exactos

| # | Pendiente | Quién | Qué desbloquea |
|---|---|---|---|
| 1 | ~~Salida real del pedido 22317~~ **Hecho el 10/12, 16:27**: fecha 08/12 sin hora, con la declaración de Marlon como fuente | — | — |
| 2 | Consulta al contador (texto abajo). El total pagado ($60.000) no es una declaración de exclusión de IVA, y ningún documento contable fija la base: el pedido no lleva impuesto, el pago no separa IVA y no hay factura. Odoo aplica tres criterios distintos en reservas directas. **Consulta enviada una sola vez el 10/12/2026 a las 16:51**, autorizada por Marlon, a la contadora pública que presentó la renta 2024 y 2025 de ATHERON. Sin documentos de identidad ni datos bancarios. Pide el tratamiento de este caso, el valor sin impuestos para TRA y cuál de los tres criterios aplicar y desde cuándo. Esperando respuesta. No se cambian impuestos, pagos ni importes hasta tenerla | Contadora | Valor sin impuestos del importe 2 y criterio de IVA de todas las reservas directas |
| 3 | Confirmar el importe 2 con «Confirmar importe pagado» cuando haya respuesta del contador: cubre a la única huésped (declarado por Marlon: pagó $60.000 en total) y fecha de corte no anterior al 08/12 | Recepción | `IMPORTE_SIN_CONFIRMAR` |
| 4 | Valor oficial exacto del motivo «Visita a familiares o amigos» en la lista de la API. No se usa «Trabajo» ni un valor supuesto | MinCIT. Seguimiento **enviado el 10/12/2026 a las 15:12** en el hilo existente; sin respuesta a las 16:30 | `MOTIVO_EQUIVALENCIA_NO_VERIFICADA` |
| 5 | Valor de tipo de acomodación para alquiler por habitación. «Casa» está respaldado para el tipo de establecimiento del RNT 235267, pero el manual Grupo 2 (4.11) solo lo trata para la vivienda completa. El portal PMS es solo de consulta y no muestra la lista | MinCIT (misma consulta) | `CONFIG_ESTABLECIMIENTO_NO_VERIFICADA` |
| 6 | ~~Autorizar el primer envío oficial~~ **Autorizado por Marlon el 10/12, 16:24**, condicionado a que pasen todos los controles. Pendiente de ejecución | Claude Code, cuando 2 a 5 estén resueltos | `TRA_ENABLED_APAGADO` |
| 7 | Primer caso SIRE: un huésped extranjero con formulario, llegada real y datos completos | Llegará con la operación | Primera carga oficial SIRE (archivo + portal) |
| 8 | Respuesta de MinCIT a la videoconferencia y a las preguntas abiertas | MinCIT | 4 y 5 |

## Consulta a la contadora (enviada el 10/12/2026, 16:51)

El correo enviado amplió este texto con los tres criterios encontrados en Odoo y con tres preguntas: el valor sin impuestos que se reporta en la TRA, cuál criterio corresponde y desde qué fecha. Texto base:

**Asunto:** ATHERON S.A.S. — Consulta de IVA de una reserva directa de Atheron Suite (07–08/12/2026)

> Buen día. Necesitamos su concepto sobre una reserva directa de Atheron Suite:
>
> - Habitación 203, 1 noche, del 07 al 08/12/2026.
> - Huésped persona natural residente en Colombia.
> - Precio acordado y pagado: **$60.000**, por transferencia del 05/12. El pago está registrado en ATHERON S.A.S. (PBC/2026/00737).
> - El pedido está en Odoo sin impuesto y todavía no se ha facturado.
> - ATHERON S.A.S. figura con régimen 48 (responsable de IVA).
> - En Odoo las reservas directas se han facturado con criterios distintos: con IVA incluido (FAC1048, nov-2026), con IVA sumado (VENT/0660) y sin impuesto (varias VENT de oct-2026).
> - El RNT 235267 del establecimiento está a nombre de la persona natural Marlon Mauricio Parra Villarreal.
>
> 1. ¿Quién es el prestador que debe facturar este alojamiento: ATHERON S.A.S. o el titular del RNT?
> 2. Si es ATHERON S.A.S., ¿los $60.000 se toman como precio con IVA incluido (base $50.420,17 + IVA 19 % $9.579,83) o como base a la que se suma el 19 % ($11.400)?
> 3. Si es el titular del RNT, ¿es responsable de IVA por este servicio?
>
> Con su respuesta confirmamos el valor sin impuestos que exige la Tarjeta de Registro de Alojamiento (TRA) y emitimos la factura de esta reserva. Usaremos el mismo criterio en las siguientes reservas directas.

## Procedimiento de primera aceptación oficial

No se declara aceptación oficial sin la evidencia del paso de verificación. La operación no es automática completa: los pasos marcados «manual» siguen siendo manuales.

### TRA (API PMS del MinCIT), un solo pedido

1. **Requisitos del pedido:**
   - ficha validada;
   - llegada y salida reales registradas;
   - importe confirmado con evidencia: sin impuestos, cubre a todos los huéspedes, fecha de corte no anterior a la salida;
   - motivo con equivalencia oficial en `tra-catalog.json` (`reasons`);
   - establecimiento con configuración TRA verificada y RNT.
2. **Comprobación sin envío:** workflow «tra-emitter», ejecución manual con `order_id` y sin envío. Debe salir `ready_data = true` y solo las puertas de activación pendientes.
3. **Autorización escrita de Marlon** con: pedido, llegada y salida, importe y destinatario (API TRA del MinCIT, RNT 235267).
4. **Activación puntual:**
   - `TRA_EMITTER_ENABLED=yes` y `TRA_ENABLED=yes-real`;
   - `TRA_AUTO_SEND` sigue en `no`;
   - el token ya está en el secreto `TRA_TOKEN`.
5. **Envío manual de ese pedido** (workflow con `order_id` y envío). El emisor reclama, envía el principal y luego los acompañantes. Registra cada resultado y la 212 lo aplica. No hay reenvíos automáticos.
6. **Verificación:**
   - en Odoo: intento aceptado con código numérico, ficha TRA aceptada con código y fechas, reclamo cerrado;
   - en el portal TRA: el registro aparece. Se guarda la captura o el PDF como evidencia.
7. **Si el resultado es incierto o rechazado:**
   - consultar el portal;
   - registrar «aceptado» manual con código y archivo, o «Comprobado: no recibido» con archivo y nota;
   - un nuevo envío solo con otra autorización.
8. **Después** (decidido por Marlon el 10/12, 16:24): con la aceptación comprobada en el portal y aplicada a la ficha, activar el envío programado (`TRA_AUTO_SEND=yes`). Solo envía estancias que pasen todos los controles. Mantiene la protección contra duplicados (reclamo, nunca reenvía un principal aceptado) y no reintenta resultados inciertos. Si la aceptación no se comprueba, `TRA_ENABLED` vuelve a `no`.

### SIRE (Migración Colombia), carga manual por archivo

1. **Requisitos:** huésped extranjero con formulario, ficha validada y llegada real registrada (SIRE entrada pendiente). El establecimiento ya tiene los códigos SIRE verificados (hotel 119520, ciudad 25899).
2. **Generar el archivo SIRE** (Hoja guiada SIRE). La ficha pasa a «en envío».
3. **Cargar el archivo en el portal SIRE** con el usuario SIRE de la empresa. Es **manual**: no hay API.
4. **«Marcar cargado en portal SIRE»:** la ficha pasa a «enviado».
5. **Verificación:** consultar en el portal que el reporte quedó registrado y guardar el soporte (PDF/PNG). Después, «Registrar resultado de reporte» con:
   - SIRE entrada, portal, aceptado;
   - referencia de la consulta;
   - check-in reportado = llegada real;
   - el archivo de soporte.
   
   La ficha pasa a «aceptado».
6. **Repetir para SIRE salida** después de registrar la salida real.

## Para las propiedades de Booking y Airbnb

- El flujo de reserva → formulario → ficha → movimientos → SIRE/TRA no depende del canal: la reserva entra por Smoobu.
- Por cada propiedad nueva hace falta su establecimiento (RNT, códigos SIRE, configuración TRA verificada) y sus habitaciones.
- Los pendientes 4 a 6 son comunes a todas: se resuelven una vez.
- **Pendientes externos, separados del trabajo de Booking y Airbnb** (no lo frenan):
  - **Contadora:** respuesta a la consulta de IVA del 10/12, 16:51.
  - **MinCIT:** valor del motivo y tipo de acomodación por habitación (seguimiento del 10/12, 15:12).
  - **Primer extranjero real:** necesario para la primera carga SIRE.
- **Autorizaciones de Marlon vigentes** (10/12, 16:24 y 16:50): primer envío TRA y envío programado, condicionados a que se resuelvan los bloqueos y se compruebe la aceptación.
- El criterio de IVA del pendiente 2 también fija el importe TRA de las demás reservas. En Booking y Airbnb el importe sale de la liquidación del canal, pero el IVA por canal sigue siendo decisión de la contadora (`SINCRONIZACION.md`, punto 1).
- Ningún envío TRA es automático hasta que la primera aceptación esté comprobada y el envío programado se haya activado y verificado.
