# Defecto en produccion: el texto escrito sale en blanco

**Estado: correccion preparada, NO aplicada. Requiere aprobacion de Marlon.**

## Evidencia (27/12/2026)

- Produccion (solo lectura, pagina publica): el color calculado de un campo de texto es `rgb(255,255,255)`.
- Copia neutralizada, sin los estilos del laboratorio: los campos tienen fondo transparente y letra blanca;
  lo escrito no se ve sobre la pagina blanca. Con la regla de `correccion-texto-blanco.xml`
  (inyectada solo en el navegador) se ve; al desactivarla vuelve a desaparecer.
- No esta confirmado que sea la causa de algun reporte de un huesped.

## Correccion minima propuesta

Una vista QWeb nueva heredada de `survey.layout`, clave `ath.survey_texto_visible`, con el contenido de
`correccion-texto-blanco.xml`. Solo cambia el color del texto escrito.

- Alcance: **todas** las encuestas publicas de Odoo (hereda el diseño comun).
- Reversion: desactivar o eliminar esa vista.
- Verificacion posterior: abrir sin sesion una pagina publica con campos y comprobar el color.
- Falta: probarla como vista guardada en una copia (hasta ahora solo en el navegador).
