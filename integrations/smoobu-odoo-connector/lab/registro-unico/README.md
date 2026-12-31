# Laboratorio: registro unico de huespedes

`aplicar-lab.cjs` rehace, en una copia neutralizada de Odoo, los cambios probados el 26/12/2026.
Solo corre en `atheron1-pruebas-<numeros>.odoo.com` con `database.is_neutralized`.
No despliega nada en produccion.

## Uso (consola del navegador, sesion ya iniciada en la copia)

1. Pegar el archivo completo.
2. `await lab.aislar()`, `await lab.aplicar()`, `await lab.crearEscenarios()`, `await lab.probarReintento()`.

## Que cambia

| Cambio | Estado |
|---|---|
| Letra y bordes oscuros en los campos | probado en laboratorio (copia anterior) |
| Arranque automatico (espera la carga y pulsa una vez) | probado; prueba A aprobada |
| Boton verde de enviar y de confirmar | probado |
| Titulos cortos y orden: primero los datos de la persona | probado |
| Pregunta "Segundo nombre"; se une a nombres al procesar | probado |
| Acompanantes en 3 columnas | probado |
| Titulo "Registro de huespedes" y texto de aviso mas corto | revisar el texto antes de produccion |
| `users_can_go_back = True` para poder corregir tras un rechazo | probado |
| Formulario B "Solo faltan 3 datos" | prototipo; no es copia exacta del anterior |

## Limites conocidos

- Con `users_can_go_back = True`, un envio parcial no exige en el servidor todas las obligatorias.
- Los enlaces creados antes de agregar "Segundo nombre" no muestran esa pregunta.
- No hay importacion automatica de Smoobu: los datos de la prueba B se cargan a mano y son ficticios.

## Diferencias con produccion (lectura del 27/12/2026)

- Encuesta 2: titulos y orden originales, `users_can_go_back = False`, sin vista ni arranque automatico.
- La letra de los campos se calcula en **blanco** en la pagina publica: el huesped puede no ver lo que escribe.
- Accion 2021 sin union del segundo nombre; el punto de insercion existe.
