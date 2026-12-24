# Flujos del backend

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión del código: 23 de diciembre de 2026.

Los diagramas describen las rutas principales. Las validaciones pueden interrumpir una operación antes de guardar datos. Los proveedores opcionales requieren configuración y comprobación en el destino real.

## 1. Inicio de sesión

```mermaid
sequenceDiagram
    actor Persona
    participant Web as Cliente web
    participant Auth as Rutas de autenticación
    participant DB as PostgreSQL
    Persona->>Web: Introduce sus credenciales
    Web->>Auth: Solicita inicio de sesión
    Auth->>DB: Consulta usuario y registra intento
    alt Credenciales válidas y segundo factor desactivado
        Auth->>DB: Guarda sesión de renovación
        Auth-->>Web: Token de acceso y cookie HttpOnly
    else Segundo factor requerido
        Auth-->>Web: Desafío pendiente
        Persona->>Web: Introduce código de verificación
        Web->>Auth: Confirma segundo factor
        Auth->>DB: Guarda sesión después de verificar
        Auth-->>Web: Token de acceso y cookie HttpOnly
    else Credenciales rechazadas
        Auth-->>Web: Error de autenticación
    end
```

El token de acceso se conserva en memoria. La autorización posterior consulta también el usuario vigente, su rol y la versión de sus credenciales. Los únicos roles definidos en el modelo son `admin` y `client`.

## 2. Renovación de sesión

```mermaid
sequenceDiagram
    participant Web as Cliente web
    participant API as API protegida
    participant Auth as Renovación de sesión
    participant DB as PostgreSQL
    Web->>API: Solicitud con acceso vencido
    API-->>Web: 401 elegible para renovación
    Web->>Auth: Renovar con cookie HttpOnly
    Auth->>DB: Validar y rotar registro en transacción
    alt Renovación válida
        Auth-->>Web: Nuevo acceso y cookie renovada
        Web->>API: Reintentar una vez
        API-->>Web: Resultado
    else Renovación rechazada
        Auth-->>Web: Sesión no válida
        Web->>Web: Limpiar sesión y solicitar ingreso
    end
```

El interceptor coordina las solicitudes que esperan una misma renovación. No reintenta indiscriminadamente todos los errores 401. Al iniciar la aplicación, el contexto de autenticación intenta renovar y después consulta la identidad actual.

## 3. Creación de un pedido

```mermaid
sequenceDiagram
    participant Web as Menú o QR
    participant Ruta as Ruta de pedidos
    participant Servicio as OrderService
    participant DB as PostgreSQL
    participant Avisos as Eventos y WhatsApp
    Web->>Ruta: Productos, cantidades y clave de idempotencia
    Ruta->>Ruta: Validar entrada y acceso opcional
    Ruta->>Servicio: Crear pedido
    Servicio->>DB: Iniciar transacción y coordinar turno
    Servicio->>DB: Consultar productos, mesa y precios vigentes
    alt Clave ya usada con el mismo contenido
        DB-->>Servicio: Pedido existente
        Servicio-->>Ruta: Repetición reconocida
        Ruta-->>Web: 200 sin duplicar avisos
    else Nueva operación válida
        Servicio->>DB: Guardar pedido y líneas con total calculado
        DB-->>Servicio: Confirmar transacción
        Servicio-->>Ruta: Pedido creado
        Ruta->>Avisos: Emitir evento e intentar notificación
        Ruta-->>Web: 201 y autorización limitada si es invitado
    else Misma clave con contenido diferente
        Servicio-->>Ruta: Conflicto
        Ruta-->>Web: 409
    end
```

El servidor verifica productos disponibles, cantidades, duplicados de líneas y condiciones de mesa o domicilio. Calcula precios, tarifa y total con los datos vigentes; no acepta el total del navegador como autoridad. El precio por línea queda registrado como valor histórico.

La clave de idempotencia es opcional en la API y el cliente la mantiene mientras resuelve un envío pendiente. Los eventos y WhatsApp ocurren después de guardar; su fallo no revierte el pedido y no existe una cola persistente para su reenvío.

## 4. Venta inmediata desde POS

```mermaid
sequenceDiagram
    actor Cajero
    participant POS
    participant API as Ruta y OrderService
    participant DB as PostgreSQL
    Cajero->>POS: Confirma venta y medio de pago
    POS->>API: Crear pedido con confirmPayment
    API->>API: Exigir administrador
    API->>DB: Transacción y bloqueo de coordinación de turno
    API->>DB: Consultar turno abierto y productos
    alt Turno abierto y cobro válido
        API->>DB: Guardar venta pagada y asociar turno de cobro
        API->>DB: Actualizar acumulados del turno
        DB-->>API: Confirmar
        API-->>POS: Venta registrada
    else Sin turno o datos incompatibles
        API-->>POS: Rechazar operación sin venta parcial
    end
```

La creación con cobro inmediato exige un turno abierto. Para efectivo se comprueba que lo recibido cubra el total. La confirmación manual no sustituye el flujo de Wompi.

`shiftId` representa el turno de creación; `collectionShiftId`, el de cobro. Al pagar un pedido ya existente, el servicio puede registrar el pago sin turno abierto y dejar la referencia de cobro vacía. Esa diferencia debe considerarse al conciliar caja.

El cierre de turno coordina los cambios con los cobros, calcula acumulados, registra efectivo contado y diferencia, y cambia el estado a cerrado. Los informes diarios se basan en ventas pagadas y su fecha de pago, con día de negocio de Colombia.

## 5. Confirmación de pago Wompi

```mermaid
sequenceDiagram
    participant Web as Navegador
    participant API as Rutas de pagos
    participant W as Wompi
    participant DB as PostgreSQL
    Web->>API: Solicitar pago de un pedido autorizado
    API->>DB: Crear o reutilizar intento pendiente
    API-->>Web: URL de checkout con referencia e importe
    Web->>W: Abrir checkout y realizar pago
    W->>API: Webhook de actualización
    API->>API: Validar evento y entorno
    API->>W: Consultar estado autorizado de la transacción
    W-->>API: Estado, referencia, moneda e importe
    API->>DB: Transacción, deduplicación y validación de pedido
    alt Confirmación consistente
        API->>DB: Actualizar intento, pago y evento procesado
        API-->>W: Confirmar recepción
    else Caso que requiere revisión
        API->>DB: Registrar evento y motivo de revisión
        API-->>W: Confirmar tratamiento del evento
    end
    Web->>API: Consultar estado del pedido
    API-->>Web: Estado guardado en la base de datos
```

El retorno desde el checkout no marca la venta como pagada. Se contrastan referencia, importe, moneda y estado consultado al proveedor. Los eventos repetidos se reconocen para evitar una segunda aplicación del pago. Los fallos transitorios pueden generar una respuesta de error que permita el reintento del proveedor.

Pagos incompatibles, pedidos cancelados y otras inconsistencias pueden requerir revisión. El flujo no ejecuta reembolsos automáticos. La representación resume esas alternativas; el resultado concreto depende de la validación que falle.

## 6. Reserva de mesa

```mermaid
sequenceDiagram
    participant Web as Formulario de reserva
    participant API as Ruta de reservas
    participant Servicio as ReservationService
    participant DB as PostgreSQL
    Web->>API: Fecha, hora, personas y mesa opcional
    API->>Servicio: Validar y crear
    Servicio->>Servicio: Revisar fecha futura y horario
    Servicio->>DB: Iniciar transacción
    opt Mesa asignada
        Servicio->>DB: Bloquear fila de mesa
        Servicio->>DB: Comprobar capacidad y cruces de horario
    end
    Servicio->>DB: Guardar reserva
    DB-->>Servicio: Confirmar
    Servicio-->>API: Reserva creada
    API-->>Web: Confirmación de registro
```

Se usa una ventana de ocupación de dos horas para comprobar cruces de una mesa. Una reserva sin mesa no bloquea por sí misma la capacidad de una mesa concreta. Consultar el listado de mesas no equivale a reservar disponibilidad. Los cambios administrativos a un estado no cancelado vuelven a comprobar conflictos.

## 7. Actualizaciones administrativas por SSE

```mermaid
sequenceDiagram
    participant Panel as Panel administrativo
    participant SSE as Canal de eventos
    participant DB as PostgreSQL
    participant Ruta as Operaciones del sistema
    Panel->>SSE: Conectar con Bearer mediante fetch
    SSE->>DB: Comprobar administrador vigente
    SSE-->>Panel: hello
    Ruta->>SSE: Pedido creado o actualizado, o pago actualizado
    SSE-->>Panel: Evento para actualizar vista
    loop Cada 30 segundos
        SSE->>DB: Verificar rol y versión de sesión
        SSE-->>Panel: ping si continúa autorizado
    end
    SSE-->>Panel: Cierre al alcanzar duración máxima
    Panel->>SSE: Reconectar con espera progresiva
```

El proceso admite hasta veinte conexiones. Cada flujo dura como máximo cinco minutos y el cliente reintenta con espera progresiva de hasta treinta segundos. No hay historial persistente del canal; un reinicio corta las conexiones y obliga a reconectar y consultar el estado vigente.

## 8. Piloto de asistencia por voz

```mermaid
flowchart TD
    Admin[Administrador en instancia aislada] --> Entrada[Texto o audio]
    Entrada -->|Audio| Worker[Trabajador local de transcripción]
    Entrada -->|Texto| Plan[Interpretar intención y contexto]
    Worker --> Plan
    Plan --> Consulta[Consulta o solicitud de aclaración]
    Plan --> Borrador[Borrador de pedido o reserva]
    Borrador --> Confirmar[Confirmación explícita del mismo usuario]
    Confirmar --> Validar[Revalidar disponibilidad y precios]
    Validar --> Servicio[OrderService o ReservationService]
    Servicio --> DB[(PostgreSQL de pruebas)]
    Servicio --> Auditoria[Registro de auditoría]
```

Los borradores viven en memoria durante diez minutos y pertenecen a quien los creó. El piloto exige entorno de desarrollo aislado y no realiza cobros. La confirmación llama a los servicios de negocio; no recorre la ruta pública de pedidos y no debe suponerse que emita sus notificaciones o eventos SSE.

## Referencias de implementación

- [Rutas del servidor](../../../hostal-cofre/server/src/routes)
- [Servicios de negocio](../../../hostal-cofre/server/src/services)
- [Cliente API](../../../hostal-cofre/client/src/services/api.ts)
- [Arquitectura](BACKEND-ARCHITECTURE.md) y [modelo de datos](DATABASE-MODEL.md)
