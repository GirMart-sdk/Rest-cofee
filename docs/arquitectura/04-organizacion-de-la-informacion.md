# 04. Organización de la información

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

## Un registro central para relacionar la operación

Coffee TH conserva la información de las cuentas, el menú, los pedidos, las reservas y la caja. Estos registros se relacionan para que una consulta del negocio tenga contexto: qué se pidió, a qué mesa correspondía y cuándo se cobró, por ejemplo.

## Cuatro grupos para entender los datos

| Grupo              | Información que reúne                | Para qué sirve                                          |
| ------------------ | ------------------------------------ | ------------------------------------------------------- |
| Personas y accesos | Cuentas y permisos                   | Diferenciar el uso del cliente y la administración      |
| Atención           | Productos, mesas, pedidos y reservas | Organizar lo que el cliente solicita y su atención      |
| Cobros y caja      | Pagos, turnos y cierres              | Relacionar el dinero registrado con el momento de cobro |
| Control y consulta | Historial, acciones y reportes       | Revisar lo ocurrido y contrastar resultados             |

## Las relaciones que más importan

Un pedido contiene productos y cantidades. Puede corresponder a una mesa, un cliente con cuenta o una atención sin registro de usuario. Su preparación y su pago se consultan por separado.

La reserva relaciona una fecha, una hora y un grupo de personas con la atención prevista. Cuando tiene una mesa asignada, esa relación permite revisar la capacidad y los cruces de horario.

## Conservación y recuperación

Los registros operativos se conservan en la base de datos del sistema central. Cerrar una pantalla o reiniciar el navegador no elimina un pedido ya guardado. La continuidad del servicio depende también del equipo, la red y los procedimientos de respaldo de la instalación.

Una copia de respaldo debe poder recuperarse. Por eso, el procedimiento de operación contempla comprobar una restauración en un entorno separado antes de confiar en ella para una recuperación real.

Volver al [índice de esta carpeta](README.md).
