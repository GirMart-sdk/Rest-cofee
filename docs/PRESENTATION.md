# Coffee TH — presentación y redes

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

Preparación editorial: 21 de diciembre de 2026. Borrador local; no se ha publicado contenido en redes.

## Producto

Coffee TH reúne menú digital, pedidos por QR, reservas, POS, caja, turnos y reportes para restaurantes. Está diseñado para el computador del establecimiento y celulares en su red local.

Tecnologías: React, TypeScript, Express, Prisma y PostgreSQL. Incluye pruebas automatizadas y procedimientos de respaldo y recuperación.

## Material para preparar

- Portada y menú móvil.
- Pedido desde QR de mesa.
- Pedido recibido en administración y cobro en POS.
- Turno y reporte con datos ficticios coherentes.
- Arquitectura: navegadores → servidor → PostgreSQL; proveedores externos opcionales.

Las capturas actuales de `docs/screenshots/` son históricas y deben renovarse. Evita datos de clientes, paneles de credenciales y terminales con secretos.

## Video de 60–90 segundos

1. Presenta el problema: coordinar pedidos y cobros.
2. Muestra un pedido desde QR.
3. Recíbelo en administración y registra su atención.
4. Confirma el cobro y consulta el reporte.
5. Cierra con Coffee TH, tecnologías y estado de validación.

Graba en una instancia separada. No simules pagos reales ni presentes integraciones deshabilitadas como activas.

## Borrador para LinkedIn

> Presento Coffee TH, un sistema de gestión para restaurantes que he desarrollado para conectar la atención al cliente con la operación de caja.
>
> Reúne menú digital, pedidos por QR, reservas, punto de venta, turnos y reportes en una aplicación web diseñada para la red local del establecimiento.
>
> Lo construí con React, TypeScript, Node.js, Express, Prisma y PostgreSQL. Trabajé especialmente en diferenciar pedidos de cobros confirmados, proteger reintentos y preparar procedimientos de respaldo y recuperación.
>
> Actualmente estoy completando la validación operativa. Los pagos online, WhatsApp automático y correo dependen de configuración y pruebas adicionales.
>
> Comparto un recorrido del producto y seguiré documentando su evolución.
>
> #CoffeeTH #DesarrolloWeb #TypeScript #React #NodeJS

Personaliza la autoría si hubo colaboradores y añade un enlace real de portafolio o contacto. Actualiza el estado operativo solo con evidencia.

## Texto breve

> Coffee TH: menú digital, pedidos por QR, reservas, caja y reportes para restaurantes. Un recorrido de mi proyecto con React, TypeScript y PostgreSQL, actualmente en validación operativa.

## Alcance de las afirmaciones

Este material no acredita disponibilidad permanente, certificación de seguridad, resultados económicos, capacidad masiva, facturación electrónica, SaaS multicliente ni integración con WINMEN STORE. Consulta el [estado del proyecto](PROJECT-STATUS.md).
