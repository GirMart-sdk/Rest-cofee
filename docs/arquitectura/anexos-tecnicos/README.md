# Anexos técnicos de Coffee TH

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

Documentación de la estructura interna del sistema, revisada contra el código el 23 de diciembre de 2026.

| Documento                                           | Contenido                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [Arquitectura del backend](BACKEND-ARCHITECTURE.md) | Componentes, capas, procesamiento de solicitudes y diagrama de clases de servicios |
| [Conexiones del backend](BACKEND-CONNECTIONS.md)    | Navegador, servidor, base de datos y proveedores opcionales                        |
| [Flujos del backend](BACKEND-FLOWS.md)              | Secuencias de sesión, pedidos, cobros, reservas, eventos y voz                     |
| [Modelo de datos](DATABASE-MODEL.md)                | Entidades, relaciones, referencias lógicas y estados                               |

Los diagramas están integrados en los documentos como bloques Mermaid editables. Se visualizan en un lector compatible, como GitHub o una vista previa de Markdown con soporte Mermaid. No se mantienen copias exportadas ni una carpeta de capturas.

El [informe general](../README.md) y su PDF conservan la presentación resumida para clientes. Estos anexos sirven para mantenimiento y entrega técnica. Describen el código; no certifican que un servicio esté instalado o validado en un destino real.
