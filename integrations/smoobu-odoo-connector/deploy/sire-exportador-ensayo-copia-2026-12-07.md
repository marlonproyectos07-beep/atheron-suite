# Ensayo del exportador SIRE en copia neutralizada (07/12/2026)

Autorizado por Marlon el 07/12/2026 (05:26 Bogota): ensayo de la PR #128, cabeza `50a645d`, en una copia nueva y
aislada. Sin despliegue en produccion ni fusion. Repositorio publico: solo ids, codigos y datos sinteticos.
TRA sin cambios; nada cargado al portal SIRE.

## 1. Copia
- `atheron1-pruebas-20261207`, creada desde atheron1 > Mi suscripcion > Duplicar, con "Para pruebas" marcado. Sin costo
  mostrado; nada contratado. Inicio de sesion hecho por Marlon.
- `database.is_neutralized = true`; vence `2026-12-08 14:29:09` UTC (09:29 Bogota), motivo `trial`.

## 2. Aislamiento (`checkIsolation`, antes de escribir)
- Estado inicial 6/8: fallaban A3 (webhooks entrantes: automatizaciones 51, 52, 63) y A5 (WhatsApp: cuentas 1, 2, 5, 6, 7),
  igual que en las copias anteriores.
- Medidas solo en la copia (PROCEDIMIENTO-COPIA-PRUEBAS.md §3): esas cuentas y automatizaciones desactivadas; cron 48
  apagado (estaba activo).
- Resultado **8/8**. Correo saliente: un solo servidor `invalid`. Crons activos: solo 1 (auto-vacuum) y 4 (aviso de
  publicacion). 3 672 correos en cola copiados de produccion, sin servidor real ni cron que los envie. 0 SMS en cola.

## 3. Codigo
- PR #128 y rama remota en `50a645dcc1e0408a0c3a606e25b5b7f31d0c3b7e`; arbol limpio de ese commit: 497/497.
- Paquete de la copia armado en la pagina con los archivos del commit leidos de raw.githubusercontent.com:
  169 744 bytes, sha256 `ddceefff45c46c24dd2309cd0a1e56b0adf07e42adab987de2f54a1c5c5fe109`, igual al local.
- Paquete de produccion del mismo commit (local): 147 092 bytes, sha256
  `56cf3cad1ca847a2c0770dfccca0265bf933a7264d71b92d1c295d781e2d2fff`.

## 4. Resultado
| Paso | Resultado |
|---|---|
| Estado inicial | identico a produccion: accion 2028 sha256 (16) `0ea6e929d0ac8c3f`, 2 780 caracteres; establecimiento 1 con 119520/25899 y lo demas vacio; 0 documentos y 0 paises con codigo |
| `planSire` | **258 cambios, 0 bloqueos** (accion 1, configuracion 1, documentos 5, paises 250, banderas 1); respaldo 13 790 bytes, sha256 `e05d4738c86a882af65c10ea4b311870181d3780eaec39829e91f10563d3734c` |
| `applySire` | aplicado; banderas como ultima escritura |
| `verifySire` | `{ ok: true, changes: 0, blocked: [] }`; accion 2028 = codigo objetivo (sha256 (16) `7105162cd5ba80c8`, 3 964 caracteres); automatizaciones identicas; cron 48 apagado; aislamiento 8/8 |
| Muestra de codigos | CO 169, VE 850, US 249, NL 573, ES 245, XI sin codigo; pasaporte 3, cedula de extranjeria 5, cedula extranjera 10, PPT 52, PEP 55 |

## 5. Exportacion con huespedes sinteticos (fichas 8 a 16 de la copia)
- 6 fichas invalidas en un mismo lote: **archivo no generado**, 0 adjuntos, estados sin cambio. Motivos, uno por ficha:
  nombre con digito (columna 8), documento con guion (columna 4), letra fuera de latin-1 (columna 8), documento de 22
  caracteres (columna 4), tarjeta de extranjeria sin codigo (falta columna 3), nacionalidad colombiana (no es extranjero).
- 3 fichas validas (pasaporte VE entrada, cedula de extranjeria NL salida sin segundo apellido, PPT VE entrada):
  - `SIRE_RNT-235267_AAAAMMDD_HHMMSS.txt`, text/plain, **264 bytes**, sha256 (16) `b68fa73dceb7a688`, **identico byte a
    byte** al archivo calculado aparte con Python;
  - 3 filas de 13 columnas, tabuladores, CRLF tambien al final, sin BOM, segundo apellido vacio conservado;
  - fechas en zona Bogota: llegada 08/12 01:30 UTC -> `07/12/2026`; salida 08/12 16:00 UTC -> `08/12/2026`;
  - latin-1: N con tilde `D1`, E con tilde `C9`, I con tilde `CD`, A con tilde `C1`; ninguna secuencia UTF-8;
  - fichas pasan a `en_envio` con `x_claim_ref = archivo-sire`; repetir la exportacion se niega ("sin movimiento SIRE
    pendiente") y no crea otro archivo.

## 6. Reversion
- `revertSire(respaldo)`: 35 s; acciones devueltas: establecimiento y accion; 250 paises y 5 documentos.
- Huella completa (accion, establecimiento, documentos, paises, automatizaciones) **identica** a la tomada antes del
  despliegue; `planSire` vuelve a dar 258/0; el exportador vuelve a negarse ("Exportador SIRE deshabilitado").

## 7. Produccion (solo lectura, despues del ensayo)
Sin cambios: accion 2028 sha256 (16) `0ea6e929d0ac8c3f` (ultima escritura 18/11/2026), banderas en `false`, 0 paises con
codigo, 7 fichas. Ninguna automatizacion activa sobre `res.country`, `l10n_latam.identification.type`,
`x_establishment`, `ir.actions.server` ni `x_guests_line`.

Datos sinteticos que quedan en la copia (vence sola): fichas 8 a 16 y un adjunto TXT.
