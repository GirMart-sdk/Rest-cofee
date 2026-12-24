# 01. Visión general

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

## Una misma operación, distintas formas de participar

Coffee TH conecta la atención del cliente con el trabajo del restaurante. El cliente puede consultar el menú, realizar un pedido o solicitar una reserva. El personal recibe esa información y gestiona la preparación, los cobros y la caja desde la administración.

El backend es el motor que organiza estas acciones: comprueba las solicitudes, aplica las reglas del negocio y conserva sus resultados. La pantalla del celular o del computador es la forma de interactuar con ese motor.

## Las partes del sistema

| Parte                   | Su función en el negocio                                              |
| ----------------------- | --------------------------------------------------------------------- |
| Atención al cliente     | Presentar el menú, recibir pedidos y facilitar solicitudes de reserva |
| Gestión de la operación | Organizar pedidos, mesas y estados de preparación                     |
| Caja y cobros           | Registrar pagos, abrir turnos y realizar cierres                      |
| Información del negocio | Conservar registros y elaborar reportes de los cobros                 |

## Dos experiencias sobre una misma información

El cliente utiliza las funciones de atención disponibles. El administrador accede a las funciones de gestión que requieren permisos. Esto permite que la operación se coordine sin ofrecer a un visitante las herramientas de caja o de administración.

Continúa con [las conexiones del sistema](02-conexiones-del-sistema.md).
