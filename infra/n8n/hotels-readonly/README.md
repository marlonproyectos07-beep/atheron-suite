# ATH-AI-004 · Cierre Hotels de solo lectura

Importa `workflow.json` como flujo inactivo y ejecútalo manualmente. El
nodo «Cierre Hotels» entrega movimientos, preguntas numeradas y saldos
respaldados por extracto. El caso ficticio propone un anticipo de COP
200.000 para la 301, con COP 300.000 de saldo.

```sh
node build.mjs
node --test test.mjs
```

El código se prueba localmente ejecutando el JavaScript exportado del
nodo Code. La importación y ejecución en una instancia n8n requieren
verificación aparte.

## Contrato para conectar las fuentes

`example.json` muestra el lote normalizado de entrada. Usa importes en
centavos COP, fecha efectiva local y referencias de soporte opacas.
Indica por fuente si la consulta terminó con `ok`, falló o carece de
acceso. Los pagos previos de una reserva excluyen el abono analizado.
Para un lote con varios abonos inéditos de una misma reserva, el flujo deja una pregunta sobre su aplicación conjunta y omite los saldos individuales.

- Gmail: adaptar el analizador del PR 119. Los avisos sin referencia
  bancaria quedan pendientes. Completar esa referencia con el extracto
  mediante un cruce verificable, sin inventarla a partir del importe.
- Smoobu: reutilizar las lecturas del conector existente en main;
  identificar solo reservas activas de Hotels y confirmar tarifa.
- Odoo: consultar registros y candidatos por cuenta y referencia con
  permisos de lectura. Mantener sus referencias en la salida.
- Cartera: probar por separado el acceso al grupo real. Un comprobante
  con la misma cuenta y referencia se incorpora como evidencia. Si
  falta esa identidad, queda como soporte pendiente de vincular.
- Banco: incorporar saldos con cuenta, fecha y hora, y referencia de
  extracto. Un total de alertas jamás se interpreta como saldo.

La deduplicación opera dentro de cada lote y reejecutar el mismo lote
devuelve el mismo informe. Antes de programar la ejecución, definir
las ventanas de lectura y el almacenamiento del historial si se va a
consolidar entre lotes. El flujo exportado carece de credenciales,
programación, envíos y nodos de escritura. El informe se puede revisar
en el resultado de la ejecución; su entrega móvil requiere conectar
un destino autenticado.
