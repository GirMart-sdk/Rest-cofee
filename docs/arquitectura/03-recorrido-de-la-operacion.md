# 03. Recorrido de la operación

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

## De la apertura al cierre

| Momento            | Qué sucede                                                           |
| ------------------ | -------------------------------------------------------------------- |
| Abrir turno        | El responsable registra el inicio de caja y el efectivo inicial      |
| Recibir el pedido  | El cliente o el personal confirma productos y cantidades             |
| Preparar y atender | El personal actualiza el avance del pedido                           |
| Registrar el cobro | El sistema conserva el pago y su momento de confirmación             |
| Cerrar caja        | El responsable declara el efectivo y revisa la diferencia del cierre |
| Revisar reportes   | El negocio contrasta los cobros registrados con su operación         |

## Pedido recibido y pago confirmado

Un pedido indica lo que el cliente solicitó. Un cobro confirmado indica que el pago quedó registrado. Crear un pedido no lo convierte automáticamente en una venta cobrada.

En el punto de venta, el administrador puede registrar el pedido y su cobro en una misma operación. En un pago online, la confirmación proviene del proveedor. Regresar a la página después de pagar no sustituye esa confirmación.

El turno en el que se recibe un pedido puede ser diferente del turno en el que se cobra. Los reportes utilizan la información del cobro para conservar esta distinción.

## Las reservas siguen su propio recorrido

Una reserva organiza una visita futura; no es un pedido ni un pago. Cuando se asigna una mesa, el sistema revisa el horario, la capacidad y los conflictos con otras reservas. El establecimiento gestiona después su confirmación y atención.

## Lo que sigue siendo responsabilidad del negocio

El personal confirma la atención, registra los medios de pago que correspondan y contrasta el cierre con el efectivo real. La herramienta conserva y organiza la operación; la revisión del negocio completa el control de caja.

Continúa con [la organización de la información](04-organizacion-de-la-informacion.md).
