# SIRE: primera carga oficial (procedimiento para la proxima llegada de un extranjero)

## Estado al 07/12/2026
- **Exportador instalado** en produccion (PR #128; registro en `deploy/sire-exportador-produccion-2026-12-07.md`):
  la accion manual *Generar archivo SIRE* produce el TXT de la guia oficial. No transmite nada.
- **Primera carga aceptada por SIRE: pendiente.** Todavia no se ha generado ni cargado ningun archivo.
- No hay caso completo: en Odoo la unica ficha extranjera es de un pedido cancelado; en Smoobu, la unica reserva
  extranjera reciente (03851) no tiene destino, apellidos separados ni llegada acreditada, y las proximas llegadas con
  check-in en linea son de colombianos. 03851 no se completa por suposicion.

## Datos que Recepcion debe recoger (por cada huesped extranjero)
Contra el documento original, escritos exactamente como aparecen en el:
1. Tipo de documento: pasaporte, cedula de extranjeria, PPT o PEP.
2. Numero del documento (solo letras y numeros, maximo 20).
3. Nombres.
4. Primer apellido.
5. Segundo apellido, si tiene.
6. Nacionalidad.
7. Fecha de nacimiento.
8. Pais de procedencia (ultimo pais antes de llegar).
9. Pais del proximo destino.
10. Autorizacion de tratamiento de datos (casilla del formulario).
11. Hora real de llegada, cuando ocurra; despues, hora real de salida.

## Procedimiento
1. **Formulario**: el huesped (o Recepcion con el huesped) completa el enlace de registro de la reserva.
2. **Validar**: Recepcion compara cada dato con el documento y usa *Validar datos*. Si el documento trae guion,
   apostrofo u otro signo en el nombre o el numero, avisar a Administracion: el exportador detiene esa linea y no
   corrige el dato.
3. **Llegada**: con la reserva confirmada, escribir la *Hora real de llegada* y usar *Registrar llegada real*. La ficha
   queda en "SIRE entrada pendiente". Nunca se usa la hora prevista.
4. **Duplicados**: Administracion consulta en el portal SIRE, con el usuario de la empresa, que esa entrada no este ya
   reportada.
5. **Archivo**: Administracion selecciona la ficha y usa *Generar archivo SIRE*. Se revisa el TXT: 13 columnas por
   tabulador, movimiento E, fecha dd/mm/aaaa, codigos numericos, latin-1, CRLF. La ficha queda "en envio".
6. **Autorizacion**: solicitud unica a Marlon con pedido, tipo de movimiento, fecha y numero de registros.
7. **Carga** (solo con esa autorizacion): en el portal SIRE, con el usuario de la empresa; despues *Marcar cargado en
   portal SIRE* en la ficha. Al confirmar en *Consultar carga de informacion*, *Registrar resultado de reporte* >
   *Aceptado* con el PDF o la captura como evidencia. Solo entonces cuenta como primera carga aceptada.
8. **Salida**: al salir, *Registrar salida real* con la hora real y repetir los pasos 4 a 7 con movimiento S.

## Pendiente de documentacion
`SIRE-TRA-RECEPCION.md` todavia dice que el archivo TXT esta deshabilitado; desde el 07/12 esta habilitado. Se
corrige solo con autorizacion (modifica un archivo existente).
