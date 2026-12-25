# Reservas vigentes de Smoobu sin pedido en Odoo: plan (25/12/2026)

Estado: **PLAN**. Nada importado. Sin datos personales.

## Cifras (incidencia de cobertura #140, ventana 25/11 a 22/02)
- 60 sin pedido: 51 terminadas y 9 en cola.
- 21 sin precio, todas terminadas y directas. Smoobu no tiene importe en `price`, `priceDetails` ni `payment` (comprobado por API interna, solo lectura).
- 30 terminadas con precio en Smoobu.
- Las 9 en cola tienen precio.
- Nacionalidad: casi ninguna la trae. No se infiere por telefono ni idioma.

## Causa
La sincronizacion mira desde hoy, procesa 1 por corrida y 3 al dia, y no reintenta estancias terminadas. Sin precio no crea pedido.

## Plan
1. **En cola (9):** dejar que entren por la sincronizacion normal, sin ampliar limites. Revisar en 4 dias las que sigan fuera.
2. **Terminadas con precio (30):** primero una sola como prueba, en borrador, con `SMOOBU-<id>` y el precio de Smoobu. Antes: comprobar que no exista por referencia, turno o fecha y habitacion. Despues: comprobar que no se crearon turnos, facturas, pagos ni mensajes. Si es limpia, el resto en lotes revisados de 5.
3. **Terminadas sin precio (21):** no crear con 0 ni con precio de tarifa. Gerencia indica el valor realmente cobrado y su soporte, o quedan sin pedido y anotadas.
4. **Extranjeros:** el reporte SIRE no depende de este plan ni del precio; se carga en el portal con documento y fecha acreditados.

## No hacer
Importacion masiva, confirmar pedidos, cerrar alertas solo por crear un borrador.

## Efecto esperado
Cada pedido nuevo sin ficha abre su alerta SIRE. Es correcto.

## Pendiente de aprobacion
La prueba de una reserva (paso 2).

## Actualizacion 25/12 (tarde): clasificacion y mecanismo
- Alerta #140: 59 sin pedido (una entro sola): 8 en cola, 30 terminadas con precio, 21 terminadas sin precio.
- Las 30 con precio: 18 directas, 11 de Booking (todas con IVA aparte), 1 de Airbnb.
- `src/historic-recovery.mjs`: clasifica y propone UN pedido en borrador con bloqueos (vigencia, salida, precio, duplicado,
  habitacion, total de Booking). Es puro: no lee ni escribe. Booking usa ATH-DEV-137 (total del huesped sin impuesto de Odoo).
