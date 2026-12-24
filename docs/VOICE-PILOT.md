# Coffee TH — piloto de voz en desarrollo

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Piloto aislado](https://img.shields.io/static/v1?label=Tipo&message=Piloto%20aislado&color=b45309)
<!-- coffee-th:badges:end -->

## Iniciar

Desde la raíz:

```powershell
npm run dev:voice
```

Abre **http://127.0.0.1:3312/login**. Las credenciales de prueba se generan en `.local/voice-pilot/access.txt`, fuera de Git. Después entra a **http://127.0.0.1:3312/admin/asistente** o usa «Piloto de voz» en el menú administrativo.

El iniciador usa los binarios PostgreSQL existentes en `D:/PostgreSQL/bin`. Si están en otro lugar, define `COFFEE_PG_BIN`. La primera ejecución inicializa un clúster propio, aplica las migraciones y crea un administrador, cinco productos y seis mesas ficticias. Las siguientes conservan los registros del piloto.

| Entorno             | Aplicación             | PostgreSQL             | Base                           |
| ------------------- | ---------------------- | ---------------------- | ------------------------------ |
| Piloto de voz       | `127.0.0.1:3312`       | `127.0.0.1:55440`      | `coffee_th_voice_test`         |
| Operación existente | Configuración habitual | Configuración habitual | No se utiliza para este piloto |

El clúster se guarda en `.local/voice-pilot/postgres`. El perfil privado es `hostal-cofre/server/.env.voice-pilot`. No se copia la base operativa, no se cambia su `.env` ni se utilizan credenciales de WINMEN. El servidor se niega a activar la función fuera del destino aislado, de desarrollo y loopback. Pagos, correo y WhatsApp externos permanecen desactivados.

El piloto usa la cookie `coffee_th_voice_refresh`, separada de la sesión operativa. El almacenamiento local y la caché del navegador también quedan separados por el puerto 3312.

## Primera prueba

1. Inicia sesión con la cuenta del archivo local y entra al asistente.
2. Pulsa «Muestra el menú» y después «Interpretar y revisar».
3. Escribe o dicta: «Agrega dos cafés americanos y un desayuno tradicional a la mesa cuatro».
4. Revisa mesa, cantidades y total. Antes de confirmar no se crea ningún pedido.
5. Pulsa «Confirmar en base de pruebas». El pedido queda pendiente de pago y aparece en «Ver pedidos de prueba».
6. Para reservar: «Reserva la mesa dos mañana a las 19:00 para dos personas». Completa nombre y teléfono ficticios en el formulario; interpreta otra vez y confirma el resumen.
7. Prueba un producto ambiguo («un café»), una mesa inexistente, una cantidad excesiva y una reserva solapada. El sistema debe pedir precisión o rechazar la operación.

Los campos adicionales prevalecen sobre el texto. Editarlos o cambiar el comando invalida el borrador. Los borradores caducan a los 10 minutos, pertenecen a la cuenta que los creó y se pierden al reiniciar el servidor. Los registros confirmados permanecen en la base de pruebas.

El piloto no recibe órdenes para pagar, devolver dinero, cancelar o borrar registros. Tampoco confirma por voz: la escritura exige el botón de confirmación.

## Micrófono y entrada escrita

Con el modelo local preparado, la pantalla graba mediante `MediaRecorder` y transcribe en el servidor del piloto con Whisper base, CPU e int8. Autoriza el micrófono, pulsa «Dictar comando», habla y pulsa «Detener». La grabación se detiene automáticamente a los 20 segundos. Espera la transcripción y revisa el texto antes de interpretarlo. El audio se procesa en memoria; la aplicación no lo guarda ni lo envía a un proveedor externo.

La preparación inicial requiere Python con `faster-whisper` y acceso a Internet para descargar el modelo público. En este equipo ya quedó preparado. Para otra instalación compatible:

```powershell
npm run pilot:speech:setup
npm run dev:voice
```

El modelo se guarda en `.local/voice-pilot/speech-model`. La transcripción posterior funciona sin una clave API y carga el modelo localmente. La primera transcripción puede tardar mientras carga el modelo. El endpoint exige autenticación de administrador y solo está disponible dentro del piloto aislado.

Si el modelo no está preparado, se ofrece `SpeechRecognition` del navegador. Ese servicio puede enviar audio a su proveedor y fallar por conectividad; la pantalla distingue ambos modos en el consentimiento. La entrada escrita también está disponible. No se han verificado físicamente micrófono, ruido ni precisión con la voz del usuario.

Este perfil solo es accesible desde el computador local. Probar micrófonos desde celulares requiere preparar HTTPS y un acceso de red específico en otra etapa. [Referencia del navegador](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition).

## Comandos locales e IA

El valor inicial `VOICE_PILOT_PROVIDER=local` interpreta plantillas en español. No es un modelo de lenguaje ni una conversación libre. Sirve para probar la captura, el resumen, las validaciones y el registro sin una clave de IA.

Para habilitar interpretación de lenguaje libre, configura en `.env.voice-pilot` y reinicia el piloto:

```dotenv
VOICE_PILOT_PROVIDER=openai
OPENAI_API_KEY=TU_CLAVE_PRIVADA
OPENAI_MODEL=MODELO_COMPATIBLE_DISPONIBLE_EN_TU_CUENTA
```

El servidor llama a Responses con salida estructurada, valida el resultado con Zod y vuelve a aplicar las reglas del restaurante. Solo envía al proveedor el comando y los nombres del catálogo ficticio; la clave permanece en el servidor. Ese uso requiere Internet y facturación API propia. No se ha verificado una llamada real a OpenAI porque no se configuró una clave. Los errores y rechazos no crean registros. [Documentación de salida estructurada](https://developers.openai.com/api/docs/guides/structured-outputs).

## Detener y reiniciar

Ctrl+C detiene la aplicación iniciada en esa terminal. Para detener también PostgreSQL del piloto:

```powershell
npm run pilot:stop
```

No borres la carpeta del clúster para reiniciar la aplicación. Los datos se conservan. Los cambios de React utilizan HMR; los cambios de servidor requieren reiniciar `npm run dev:voice`.

## Verificaciones

Si la interfaz aparece sin distribución, comprueba el CSS con `npm run test:styles`. Tailwind resuelve las rutas de contenido respecto a su propio archivo (`content.relative=true`), para que el arranque desde `server/` encuentre las clases del cliente. Esta comprobación también se ejecuta en CI. Se verificó la respuesta CSS del piloto con utilidades de posición, flex, visibilidad y diseño responsive.

Resultados del 21 de diciembre de 2026:

- Servidor: batería completa de **237 pruebas aprobadas**. Cobertura de sentencias: **85,57 %**, superior al umbral existente del 80 %.
- Cliente: **320 pruebas funcionales** en la batería general; después se validaron **22 pruebas del módulo de voz**, que incluyen tres casos nuevos. Son 323 casos distintos comprobados entre ambas tandas.
- La primera medición completa del cliente quedó en 89,90 % de ramas. Al añadir los tres casos y combinar los mapas de cobertura del mismo código de aplicación mediante `@vitest/istanbul-lib-coverage`, el resultado es **95,90 % de sentencias, 90,45 % de ramas, 94,37 % de funciones y 96,98 % de líneas**. Se conservaron los umbrales. El resumen combinado está en `.local/voice-pilot/client-combined-summary.json`; la ejecución focalizada dejó su reporte en `hostal-cofre/client/coverage-voice-check/`.
- Compilación y lint aprobados. La comprobación HTTP verificó el entorno, los permisos, la cookie exclusiva, los borradores y registros sin duplicados.
- No se usaron micrófonos físicos ni una clave real de OpenAI en estas verificaciones.
- Transcripción local: 29 pruebas del cliente y 23 del servidor aprobadas en la comprobación focalizada. La prueba HTTP con voz sintética en español, WAV y WebM/Opus, transcribió «Agrega dos cafés americanos a la mesa 4» y preparó un borrador de $9.000, sin confirmarlo. Silencio y contenido inválido fueron rechazados. Esta comprobación no sustituye la prueba con el micrófono físico.

- Pruebas de interpretación: cantidades, acentos, día colombiano, exclusión de cobros y acciones destructivas, cantidades ausentes, límites y proveedor opcional.
- Pruebas de interfaz: alternativa escrita, confirmación separada, invalidación del borrador y entorno desactivado.
- Con el piloto activo, `npm run pilot:test` realiza una comprobación HTTP de permisos, propietario del borrador, confirmaciones repetidas, pedidos pendientes, datos faltantes, reservas, capacidad y solapamientos. Retira solo los registros ficticios que crea.

### Revisión de la interfaz en navegador

Ejecuta `npm run pilot:test:ui`. Si el piloto está apagado, el comando prepara e inicia su PostgreSQL y su aplicación, espera la comprobación de salud y después abre un navegador de pruebas independiente. Si ya existe un piloto listo, lo utiliza. Rechaza otro servidor en el puerto 3312 antes de enviar credenciales; un piloto de una versión anterior debe reiniciarse si todavía no publica la marca `voicePilot` en salud.

Restaura una sesión de administrador del piloto y recorre dashboard, POS, pedidos, mesas, menú, turnos, reportes, reservas, pagos, auditoría y páginas públicas. Comprueba consultas, borradores e invalidación al editar; no confirma pedidos ni reservas desde esta prueba de interfaz. Al terminar detiene únicamente la aplicación que haya iniciado para la prueba. Un piloto que ya estuviera abierto permanece activo. PostgreSQL y los registros ficticios se conservan; utiliza `npm run pilot:stop` para detener el clúster. Para abrir el sistema y usarlo manualmente, ejecuta `npm run dev:voice`.

Si la preparación falla, consulta `.local/voice-pilot/ui-review/startup.log`. Un error `ECONNREFUSED 127.0.0.1:3312` de la versión anterior indicaba que se había ejecutado la revisión con el piloto apagado.

En Windows utiliza Edge instalado. Puedes elegir otro canal mediante `PLAYWRIGHT_CHANNEL` o, en otros sistemas, instalar el Chromium de Playwright. Las capturas de escritorio y móvil y el reporte JSON quedan en `.local/voice-pilot/ui-review/`, excluidos del repositorio.

Para comprobar también `MediaRecorder` → transcripción local → borrador con audio ficticio, configura antes `PILOT_TEST_AUDIO` con la ruta absoluta de un WAV sintético que diga «Agrega dos cafés americanos a la mesa cuatro». El navegador usa un dispositivo simulado; no toma control del micrófono físico. Sin esa variable, la prueba informa que no comprobó la captura de audio.

La revisión completa posterior del 21 de diciembre aprobó **247 pruebas del servidor, 330 del cliente en 37 archivos y 16 E2E** generales en Edge. Las E2E utilizaron una base nueva terminada en `_test`, dentro del clúster aislado 55440. Incluyeron pedido QR, reserva persistida, sesión restaurada y venta de caja con cierre sin diferencia. También se verificó en navegador el flujo de voz con audio sintético, resumen de $9.000 y ausencia de errores JavaScript y API 5xx durante el recorrido. Esta ejecución completa no midió nuevamente cobertura. El cliente pasó con `--pool=threads --maxWorkers=1`.

Las pruebas de servidor utilizan otra base de ensayo dentro del clúster 55440; no se deben ejecutar contra el PostgreSQL operativo. Esta entrega no acredita conversación libre real, reconocimiento físico, exactitud comercial, pagos autónomos ni funcionamiento en producción.
