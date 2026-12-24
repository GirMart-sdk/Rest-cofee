# Arquitectura del backend

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión del código: 23 de diciembre de 2026.

## 1. Organización del sistema

El backend es una aplicación modular de TypeScript sobre Node.js y Express. Un proceso HTTP atiende la API, mantiene las conexiones de eventos y, en producción, entrega los archivos compilados del cliente React. PostgreSQL conserva los datos mediante Prisma. Los módulos comparten proceso y base de datos.

```mermaid
flowchart LR
    Cliente[Cliente: menú y pedidos] --> Web[Aplicación React]
    Personal[Personal: POS y administración] --> Web
    Web -->|HTTP /api| Backend[Node.js y Express]
    Backend -->|Prisma| DB[(PostgreSQL)]
    Backend --> W[Wompi opcional]
    Backend --> M[WhatsApp opcional]
    Backend --> E[Correo opcional]
    Backend -->|SSE| Web
```

`NODE_ENV` distingue desarrollo, pruebas y producción. `APP_MODE` diferencia el funcionamiento local del público. Son decisiones independientes: ejecutar en producción no demuestra que exista publicación en Internet.

## 2. Componentes y responsabilidades

```mermaid
flowchart TB
    Entrada[index.ts: composición del servidor] --> Middleware[Middleware transversal]
    Middleware --> Rutas[Rutas: entrada HTTP y autorización]
    Rutas --> Servicios[Servicios: reglas de operación]
    Rutas --> Prisma[Cliente Prisma compartido]
    Servicios --> Prisma
    Servicios --> Proveedores[Adaptadores de servicios externos]
    Prisma --> Base[(PostgreSQL)]
    Rutas --> Eventos[Eventos SSE en memoria]
```

| Ubicación en `server/src` | Función                                                          |
| ------------------------- | ---------------------------------------------------------------- |
| `index.ts`                | Arranque, middleware, rutas, cliente web y cierre del proceso    |
| `routes/`                 | Validación de entradas, permisos y respuestas HTTP               |
| `services/`               | Pedidos, reservas, turnos, menú, mesas, reportes e integraciones |
| `middleware/`             | Sesión, origen permitido, límites, auditoría y errores           |
| `config/` y `utils/`      | Configuración y funciones compartidas                            |
| `db.ts`                   | Instancia compartida de Prisma                                   |

Las rutas cumplen también la función de controladores. Algunas acceden directamente a Prisma, especialmente autenticación y pagos. No existe una capa independiente de repositorios aplicada a todos los módulos.

## 3. Recorrido de una solicitud

```mermaid
flowchart TD
    HTTP[Solicitud HTTP] --> CORS[CORS en desarrollo]
    CORS --> Contexto[JSON numérico, identificador y registro]
    Contexto --> Seguridad[Helmet y validación del origen]
    Seguridad --> Limites[Límites de solicitudes]
    Limites --> Cuerpo[JSON hasta 32 KB y saneamiento]
    Cuerpo --> Ruta[Ruta y permisos de la operación]
    Ruta --> Trabajo[Servicio o consulta con Prisma]
    Trabajo --> Respuesta[Respuesta JSON]
    Ruta -->|Error| Error[Manejador central de errores]
    Trabajo -->|Error| Error
```

En producción se sirven también los archivos de `client/dist`. Las rutas API desconocidas devuelven un error JSON antes de la resolución del cliente web. En desarrollo puede utilizarse Vite integrado o un servidor Vite separado con proxy a la API.

El formato habitual de respuesta incluye `success` y `data`; listados pueden añadir paginación. Salud y flujos SSE tienen formatos propios. Los importes de Prisma se serializan para el consumidor JSON.

## 4. Diagrama de clases de servicios

El diagrama resume clases reales y métodos públicos representativos. Los servicios utilizan métodos estáticos; las flechas expresan dependencia, no herencia. Las funciones de correo, auditoría y mensajería no se presentan como clases inexistentes.

```mermaid
classDiagram
    class MenuService {
        +getAll()
        +getById(id)
        +create(data)
        +update(id, data)
        +delete(id)
    }
    class OrderService {
        +create(data)
        +createFromTable(data)
        +getActiveOrdersByTable(number)
        +updateStatus(id, status)
        +applyPayment()
        +updatePayment()
    }
    class ReservationService {
        +create(data)
        +validateSchedule(date, time)
        +assertTableAvailable()
        +updateStatus(id, status)
    }
    class ShiftService {
        +getCurrent()
        +open(data)
        +close(id, closingCash, notes)
        +getShiftSummary(id)
    }
    class TableService {
        +getAll()
        +getActive()
        +getByNumber(number)
        +create(data)
        +update(id, data)
        +delete(id)
    }
    class ReportService {
        +getDailyReport(date)
        +getWeeklySummary()
    }
    class DeliveryService {
        +getZones()
        +getZoneFee(zone)
    }
    class VoicePilotService {
        +plan()
        +confirm(owner, id)
    }
    class PrismaClient
    OrderService ..> DeliveryService : consulta tarifas
    OrderService ..> PrismaClient
    MenuService ..> PrismaClient
    ReservationService ..> PrismaClient
    ShiftService ..> PrismaClient
    TableService ..> PrismaClient
    ReportService ..> PrismaClient
    VoicePilotService ..> PrismaClient
    VoicePilotService ..> OrderService
    VoicePilotService ..> ReservationService
```

## 5. Consistencia y acceso

Las operaciones críticas utilizan transacciones. Pedidos y turnos coordinan sus cambios mediante funciones compartidas de bloqueo; una restricción SQL permite un solo turno abierto. Las reservas de mesa bloquean la fila correspondiente antes de comprobar cruces de horario.

El cliente envía referencias y cantidades; el servidor consulta disponibilidad y calcula precios. El precio de cada línea queda guardado en el pedido. La clave de idempotencia permite reconocer reintentos de creación sin duplicar la venta.

Los roles persistidos son `admin` y `client`. Los permisos se verifican en el backend contra la sesión y el usuario vigente. Un visitante puede acceder a su pedido mediante una autorización limitada a ese pedido. Ocultar botones en la interfaz no reemplaza estos controles.

## 6. Operación y límites

`/api/live` comprueba que el proceso responde. `/api/health` consulta PostgreSQL y puede devolver 503. Las métricas son locales al proceso; los límites de solicitudes, conexiones SSE y borradores de voz también utilizan memoria y se reinician con él.

La limpieza de credenciales temporales se ejecuta al arrancar y cada seis horas. El cierre por señal detiene el trabajador de voz, temporizadores y eventos, cierra HTTP y desconecta Prisma, con un plazo máximo de diez segundos.

Los registros de auditoría complementan la trazabilidad, pero su escritura no es una garantía transaccional para todas las operaciones. Las notificaciones posteriores a un pedido no forman una cola persistente y su fallo no revierte la venta.

## Referencias de implementación

- [Entrada del servidor](../../../hostal-cofre/server/src/index.ts)
- [Servicios](../../../hostal-cofre/server/src/services)
- [Esquema Prisma](../../../hostal-cofre/server/prisma/schema.prisma)
- [Conexiones](BACKEND-CONNECTIONS.md), [flujos](BACKEND-FLOWS.md) y [modelo de datos](DATABASE-MODEL.md)
