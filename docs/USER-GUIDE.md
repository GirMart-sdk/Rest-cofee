# Coffee TH — guía de uso

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

Actualizada el 21 de diciembre de 2026. Las opciones disponibles dependen de permisos y configuración.

## Antes de empezar

Servidor y PostgreSQL deben estar disponibles. En la instalación local, conecta computador y celulares a la misma red privada y abre la dirección del servidor. Los QR deben apuntar a ella: `localhost` en un celular apunta al propio celular.

## Cliente

1. Abre el menú o escanea el QR de mesa.
2. Selecciona productos disponibles y cantidades.
3. Revisa carrito, tipo de pedido y datos. El domicilio depende de las zonas configuradas.
4. Confirma una vez y espera el resultado. Si hay una interrupción, comprueba el pedido antes de recrearlo.
5. Para reservar, elige fecha, hora y comensales; la aceptación depende de disponibilidad y capacidad.

Un pedido guardado no significa que está pagado. Wompi, si está habilitado, depende de confirmación del proveedor. Abrir WhatsApp no demuestra el envío de un mensaje.

## Administración y caja

1. Inicia sesión con una cuenta autorizada y comprueba el turno.
2. Revisa menú, disponibilidad y mesas antes de atender.
3. Consulta pedidos y actualiza su estado según la atención real.
4. Utiliza POS para registrar venta y cobro; comprueba efectivo o soporte del pago.
5. Cobra los pedidos pendientes desde la función correspondiente.
6. Al cerrar turno, contrasta cobros y dinero recibido; revisa diferencias.

Los reportes distinguen creación y cobro. Los pagos sin turno abierto requieren conciliación y no alteran turnos cerrados. Cancelar pedidos pagados requiere revisar la devolución.

## Incidencias

### Recuperar el acceso administrador desde el servidor

Si olvidaste la clave de la cuenta administradora, ejecuta `npm run admin:reset-password` desde la raíz en tu PowerShell local. El asistente solicita la nueva clave dos veces con entrada protegida: al menos 12 caracteres, mayúscula, minúscula, número y símbolo. Es una clave de Coffee TH, independiente de PostgreSQL.

El comando utiliza la conexión privada del servidor, comprueba que la cuenta sea administradora y actualiza el hash de contraseña. Revoca sesiones y enlaces de recuperación anteriores, retira los intentos fallidos de esa cuenta y deja un registro de auditoría. No desactiva el segundo factor. La contraseña no se guarda en archivos ni se incluye en argumentos de procesos.

El correo predeterminado corresponde a la cuenta existente `admin@hostalcofee.com`. Para otra cuenta administradora, utiliza `./deploy/reset-admin-password.ps1 -Email CORREO_REAL` desde la raíz.

- Si un celular no conecta: comprobar Wi-Fi, aislamiento de invitados, dirección y servidor.
- Si falta confirmar un pago: consultar estado antes de reintentar.
- Si no llega correo o WhatsApp: confirmar la integración con el responsable.
- Si falla servicio o base: avisar al responsable; no restaurar una copia antigua sobre ventas nuevas.

Consulta la [guía local](../deploy/LOCAL.md). La API está en `/api/docs` y requiere autenticación administrativa en producción.
