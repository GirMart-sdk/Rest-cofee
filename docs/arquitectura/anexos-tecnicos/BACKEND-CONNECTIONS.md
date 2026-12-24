# Conexiones del backend

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión del código: 23 de diciembre de 2026.

## 1. Red local y publicación

Los celulares utilizan el navegador para conectarse al servidor de Coffee TH. PostgreSQL es un servicio interno del equipo o de la infraestructura elegida; los dispositivos de los clientes no necesitan conectarse directamente a su puerto.

```mermaid
flowchart TB
    subgraph Local[Funcionamiento en red privada]
        Celular[Celular conectado a Wi-Fi] --> Servidor[Equipo central: HTTP de Coffee TH]
        POS[Navegador del personal] --> Servidor
        Servidor --> DB[(PostgreSQL interno)]
    end
    subgraph Publico[Publicación opcional en Internet]
        Internet[Navegador externo] -->|HTTPS| Proxy[Proxy inverso y certificado]
        Proxy --> App[HTTP interno de Coffee TH]
        App --> Datos[(PostgreSQL privado)]
    end
```

| Conexión                       | Uso y condición                                          |
| ------------------------------ | -------------------------------------------------------- |
| Navegador → `/api`             | Solicitudes de menú, sesión y operaciones                |
| Navegador → eventos de pedidos | Canal SSE autorizado para administración                 |
| Servidor → PostgreSQL          | Cadena de conexión `DATABASE_URL`                        |
| Vite → backend                 | Proxy de desarrollo; normalmente 5173 → 3001             |
| Proxy inverso → backend        | Publicación HTTPS cuando se configura un destino público |

El puerto HTTP predeterminado es 3001. El puerto habitual de PostgreSQL es 5432, sujeto a la cadena configurada. En producción, Express sirve el cliente compilado. Tener una plantilla de proxy o de servicio Windows no prueba su instalación en el equipo final.

El acceso desde celulares requiere dirección estable del equipo, red privada y reglas de firewall verificadas. La dirección usada por el QR debe ser alcanzable desde esos dispositivos. `localhost` en un teléfono apunta al propio teléfono.

## 2. Comunicación entre cliente y API

El cliente utiliza Axios con base `/api`. El token de acceso se mantiene en memoria y se adjunta como Bearer. La renovación emplea una cookie HttpOnly con `withCredentials`; no necesita exponer esa cookie a JavaScript.

La cookie de renovación se llama `hostal_refresh`, usa `SameSite=Lax` y ruta `/api/auth`. Su duración predeterminada es siete días y el atributo Secure depende de la configuración HTTPS. Las rutas comprueban además el origen permitido. El modo público de producción exige un origen HTTPS configurado.

Los pedidos de invitados usan `X-Order-Token` para operaciones autorizadas sobre un pedido concreto. `Idempotency-Key` permite reconocer un reintento de creación: repetir contenido devuelve el pedido existente; cambiarlo con la misma clave produce conflicto.

El cliente administrativo recibe cambios mediante `fetch` y un flujo SSE, para poder enviar el encabezado Bearer. El canal no utiliza un intermediario de mensajes ni almacena eventos para reproducirlos después.

## 3. Proveedores opcionales

```mermaid
flowchart LR
    Web[Navegador] --> API[Backend Coffee TH]
    API -->|Crear enlace de pago| Checkout[Checkout alojado de Wompi]
    Web -->|Abrir enlace| Checkout
    Wompi[API de Wompi] -->|Webhook público HTTPS| API
    API -->|Consultar transacción| Wompi
    API -->|Graph API| Meta[WhatsApp de Meta]
    API -->|Enviar recuperación| Resend[Resend]
    API --> DB[(PostgreSQL)]
    Web -->|Apertura manual independiente| Manual[Enlace wa.me]
```

| Servicio            | Conexión                                       | Alcance real                                                 |
| ------------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| Wompi               | API de producción o sandbox y checkout alojado | Requiere activación, credenciales y validación de aceptación |
| WhatsApp automático | Graph API con versión y número configurados    | Requiere credenciales y recepción comprobada                 |
| WhatsApp manual     | Enlace `wa.me` abierto por el navegador        | Abrir el enlace no acredita envío ni recepción               |
| Correo              | `https://api.resend.com/emails`                | Requiere proveedor, remitente y recuperación verificados     |

El regreso del navegador desde el checkout no acredita el pago. El webhook valida el evento, consulta al proveedor y actualiza los registros del sistema. Casos inconsistentes quedan para revisión; no existe devolución automática por esa vía.

Los proveedores se llaman con límites de tiempo. Una falla en WhatsApp posterior a la creación del pedido no elimina el pedido. La configuración pública informa disponibilidad de funciones; las credenciales permanecen en el servidor.

## 4. Voz en entorno aislado

El piloto de voz requiere activación explícita y está limitado a desarrollo en la interfaz local, con su base de pruebas en `127.0.0.1:55440/coffee_th_voice_test`. El lanzador utiliza el puerto 3312. No representa una integración activa de producción.

La transcripción local se comunica con un trabajador Python mediante entrada y salida estándar. La interpretación usa reglas locales por defecto; la alternativa OpenAI utiliza la API Responses si está configurada. La función de reconocimiento que pueda proporcionar el navegador es una vía distinta y depende de su proveedor.

## 5. Supervisión y despliegue

Los puntos `/api/live` y `/api/health` separan disponibilidad del proceso y acceso a datos. `/api/metrics` requiere administración; la documentación API también queda restringida en producción.

NSSM puede envolver el proceso Node como servicio de Windows. Los scripts de instalación, monitor y respaldo deben comprobarse con la cuenta real que los ejecutará y tras reiniciar el equipo. Las copias de PostgreSQL requieren una segunda ubicación y una restauración comprobada en un entorno separado.

## Referencias de implementación

- [Servidor y rutas](../../../hostal-cofre/server/src)
- [Cliente API](../../../hostal-cofre/client/src/services/api.ts)
- [Herramientas de despliegue](../../../deploy)
- [Flujos de integración](BACKEND-FLOWS.md)
