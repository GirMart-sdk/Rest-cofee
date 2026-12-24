# Coffee TH — comprobación operativa del 22 de diciembre de 2026

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Informe](https://img.shields.io/static/v1?label=Tipo&message=Informe&color=7c3aed)
<!-- coffee-th:badges:end -->

Fecha en Colombia. Se verificó este equipo y su base configurada; el responsable todavía debe confirmar si es el servidor definitivo del restaurante. No se instalaron servicios ni se cambió la red, la configuración privada o los datos operativos.

## Recuperación comprobada

Se ejecutó `node hostal-cofre/server/scripts/verify-backup-restore.mjs` (disponible también como `npm run backup:verify`). El proceso:

1. Leyó la base operativa dentro de una transacción de solo lectura con snapshot consistente.
2. Creó un respaldo PostgreSQL custom y su suma SHA-256; validó el catálogo.
3. Inicializó un clúster nuevo con contraseña aleatoria, escucha exclusiva en `127.0.0.1:55441` y base vacía `coffee_th_restore_check`.
4. Ejecutó `deploy/restore-db.ps1` con un archivo de conexión exclusivo del destino aislado.
5. Comparó los conteos de las **14 tablas públicas**, incluido el historial de migraciones: todos coincidieron con el mismo snapshot del respaldo.
6. Cerró conexiones, detuvo el clúster y eliminó los archivos temporales de conexión y contraseña.

Resultado: **aprobado**, con `clusterStopped: true`. Evidencia privada en `.local/restore-check/2026-12-23T04-59-02-857Z/result.json`. El nombre usa UTC; la prueba terminó el 22 de diciembre a las 23:59 de Colombia. El respaldo y el clúster restaurado permanecen en ese directorio con permisos restringidos a la cuenta ejecutora, SYSTEM y administradores. Contienen datos reales: no publicarlos ni usarlos para demostraciones.

Un primer intento quedó esperando por handles heredados del lanzador PostgreSQL en Windows. Se detuvieron exclusivamente ese lanzador y su clúster de ensayo; se corrigió el manejo de salida y la repetición completa aprobó. La base operativa no fue destino de restauración.

Esta comprobación valida restauración completa y conteos, sin certificar igualdad de cada valor, copia en otro disco, ejecución programada ni jornada funcional.

## Diagnóstico del equipo

| Comprobación                         | Resultado observado                                                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run doctor`, antes y después    | PostgreSQL disponible y tablas principales encontradas                                                                        |
| `npm run prod:check`                 | 0 errores bloqueantes; faltan NIT, dirección, teléfono, correo, horarios, proveedor de correo y segunda ubicación de respaldo |
| Servicio `postgresql-D`              | Activo, inicio Manual, cuenta LocalSystem                                                                                     |
| Servicio `postgresql-x64-18`         | Detenido y deshabilitado; no se inició                                                                                        |
| Servicio de aplicación `HostalCofee` | No encontrado                                                                                                                 |
| NSSM en PATH                         | No encontrado                                                                                                                 |
| Tareas con nombre Coffee/Cofee/Cofre | No encontradas                                                                                                                |
| Wi-Fi                                | IP `192.168.1.5`, perfil Público                                                                                              |
| Regla `HostalCofee-LAN`              | No encontrada                                                                                                                 |
| Zona horaria Windows                 | SA Pacific Standard Time                                                                                                      |

La ausencia de la regla prevista no demuestra por sí sola que todo acceso esté bloqueado: no se probó desde un celular. Tampoco se comprobó una reserva DHCP en el router.

## Pendientes que requieren información o participación

- Confirmar el servidor definitivo y la ubicación secundaria real de respaldo.
- Proporcionar datos del negocio y confirmar los textos de privacidad y términos.
- Configurar red privada y reserva IP, instalar servicio y programar tareas en el destino confirmado.
- Comprobar acceso con celulares y arranque tras reinicio coordinado de Windows.
- Validar una jornada completa y la conciliación de caja con el responsable del negocio; las simulaciones deben usar datos ficticios en otra instancia.
- Completar capturas, video y contacto para presentación. Las integraciones externas conservan su estado opcional pendiente.
