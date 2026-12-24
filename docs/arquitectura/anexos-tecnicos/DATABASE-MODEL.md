# Modelo de datos

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión del esquema y del código: 23 de diciembre de 2026.

## 1. Alcance

PostgreSQL almacena trece modelos de aplicación definidos en Prisma. La tabla interna `_prisma_migrations` registra las migraciones y no es una entidad del negocio. Los importes monetarios utilizan `Decimal(14,2)`.

El diagrama presenta campos representativos y las relaciones físicas declaradas. Las referencias sin clave foránea se explican por separado para no atribuir al motor garantías que no tiene.

## 2. Diagrama de entidades y relaciones físicas

```mermaid
erDiagram
    User {
        string id PK
        string email UK
        string name
        Role role
        int tokenVersion
    }
    RefreshToken {
        string id PK
        string tokenHash UK
        string userId FK
        datetime expiresAt
        boolean revoked
    }
    LoginAttempt {
        string id PK
        string userId FK
        string email
        boolean success
    }
    MenuItem {
        string id PK
        string name
        decimal price
        boolean available
    }
    Order {
        string id PK
        string userId FK
        string tableId FK
        string shiftId FK
        decimal total
        OrderStatus status
        PaymentStatus paymentStatus
        datetime paidAt
    }
    OrderItem {
        string id PK
        string orderId FK
        string menuItemId FK
        int quantity
        decimal price
    }
    Table {
        string id PK
        int number UK
        int capacity
        Zone zone
    }
    Reservation {
        string id PK
        string userId FK
        string tableId FK
        datetime date
        string time
        int guests
        ReservationStatus status
    }
    Shift {
        string id PK
        string userId FK
        ShiftStatus status
        decimal openingCash
        decimal closingCash
        decimal totalSales
    }
    PaymentAttempt {
        string id PK
        string orderId FK
        string paymentId UK
        string status
    }
    User ||--o{ RefreshToken : sesiones
    User |o--o{ LoginAttempt : intentos
    User |o--o{ Order : pedidos
    User |o--o{ Reservation : reservas
    User ||--o{ Shift : turnos
    Table |o--o{ Order : atencion
    Table |o--o{ Reservation : asignacion
    Shift |o--o{ Order : creacion
    Order ||--o{ OrderItem : lineas
    MenuItem ||--o{ OrderItem : producto
    Order ||--o{ PaymentAttempt : intentos_de_pago
```

`|o` indica que el vínculo del registro dependiente puede estar vacío. Por ejemplo, un pedido de invitado no necesita usuario y un pedido de tienda no necesita mesa. Los campos marcados como únicos pueden ser opcionales en el esquema.

## 3. Referencias lógicas y registros independientes

```mermaid
flowchart LR
    Cobro[Order.collectionShiftId] -. referencia lógica .-> Turno[Shift.id]
    Reset[PasswordReset.userId] -. referencia lógica .-> Usuario[User.id]
    Audit[AuditLog.userId y resourceId] -. contexto de operación .-> Recursos[Usuario o recurso afectado]
    Evento[PaymentEvent.transactionId] -. identificador externo .-> Wompi[Transacción de Wompi]
    Intento[PaymentAttempt.paymentId] -. identificador externo .-> Wompi
```

| Modelo adicional | Propósito                                               | Consideración                                              |
| ---------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| `PasswordReset`  | Recuperación: identificador protegido, expiración y uso | `userId` es un escalar sin FK                              |
| `AuditLog`       | Actor, acción, recurso, detalles e IP                   | Las referencias a actor y recurso no tienen FK             |
| `PaymentEvent`   | Evento procesado, estado y necesidad de revisión        | La transacción es una referencia externa, sin FK al pedido |

`Order.collectionShiftId` también es un escalar indexado sin FK. No debe confundirse con `shiftId`, que sí declara relación a `Shift` y representa el turno de creación. La asociación de cobro es distinta de la asociación de origen.

## 4. Estados del pedido

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> preparing
    pending --> cancelled
    preparing --> ready
    preparing --> cancelled
    ready --> out_for_delivery
    ready --> delivered
    ready --> cancelled
    out_for_delivery --> delivered
    out_for_delivery --> cancelled
    delivered --> [*]
    cancelled --> [*]
```

El servicio comprueba estas transiciones. Repetir el mismo estado es admisible, pero no introduce un nuevo avance. Un pedido pagado no puede cancelarse como si no hubiera cobro: exige revisar la devolución. Estado de preparación y estado de pago son campos independientes.

## 5. Estados de pago

```mermaid
stateDiagram-v2
    [*] --> pending : pedido ordinario
    [*] --> paid : POS con cobro válido
    pending --> paid
    pending --> failed
    failed --> pending
    failed --> paid
    paid --> [*]
```

Un pago confirmado admite repeticiones compatibles y no puede sobrescribirse arbitrariamente. El diagrama no representa reembolsos, porque el modelo no incorpora un estado de devolución automática. `PaymentAttempt.status` y `PaymentEvent.status` son cadenas para el seguimiento del proveedor y no equivalen al enum `PaymentStatus` del pedido.

## 6. Integridad y eliminación

| Relación o restricción                           | Comportamiento                                       |
| ------------------------------------------------ | ---------------------------------------------------- |
| Usuario → sesiones e intentos de ingreso         | Eliminación en cascada                               |
| Usuario → pedidos y reservas                     | Se conserva la operación con usuario vacío           |
| Usuario → turnos                                 | Eliminación restringida si existen turnos vinculados |
| Mesa → pedidos y reservas                        | Se conserva la operación con mesa vacía              |
| Turno → pedidos de origen                        | Se conserva el pedido con turno de origen vacío      |
| Pedido → líneas e intentos de pago               | Eliminación en cascada                               |
| Producto → líneas de pedido                      | Eliminación restringida si tiene líneas asociadas    |
| `Shift_single_open`                              | Índice único parcial SQL para un solo turno abierto  |
| Idempotencia de pedido e identificadores de pago | Restricciones únicas en los campos correspondientes  |

La disponibilidad de una mesa y la coordinación entre caja y cobros requieren validaciones transaccionales de los servicios además del esquema. Las reglas de borrado de claves foráneas no constituyen una política de conservación de datos personales.

## 7. Fechas, importes e historia

`OrderItem.price` conserva el precio de la línea al crear el pedido; el total no se reconstruye usando el precio actual del menú. Los reportes de ventas pagadas utilizan `paymentStatus` y `paidAt`, con el día de negocio de Colombia. La caja utiliza la asociación del cobro al turno.

La migración de integridad no convierte pedidos históricos pendientes en pagados. Para registros que ya figuraban pagados, completar fecha y turno desde datos existentes es una aproximación técnica y no sustituye la conciliación de cobros históricos por el negocio.

Los índices y migraciones son parte del modelo operativo. Modificar únicamente `schema.prisma` no demuestra que el destino tenga esas restricciones aplicadas. Una copia de respaldo tampoco acredita recuperación hasta restaurarla y comprobarla en una instancia separada.

## Referencias de implementación

- [Esquema Prisma completo](../../../hostal-cofre/server/prisma/schema.prisma)
- [Migraciones](../../../hostal-cofre/server/prisma/migrations)
- [Servicio de pedidos](../../../hostal-cofre/server/src/services/order.service.ts)
- [Servicio de turnos](../../../hostal-cofre/server/src/services/shift.service.ts)
- [Servicio de reservas](../../../hostal-cofre/server/src/services/reservation.service.ts)
- [Flujos de operación](BACKEND-FLOWS.md)
