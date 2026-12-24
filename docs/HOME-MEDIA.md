# Foto o video en la portada

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

La sección anterior (`AboutSection`) ya presenta el menú y sus funciones. El bloque posterior queda reservado para una foto o un video propio, sin repetir esa explicación ni mostrar la biografía ficticia del chef.

La configuración está al comienzo de `hostal-cofre/client/src/pages/HomePage.tsx`. Con `presentationMedia = null`, el bloque no aparece ni reserva espacio.

## Mostrar una foto

Guarda una foto que tengas derecho a publicar en `hostal-cofre/client/public/images/presentacion.webp` y configura:

```tsx
const presentationMedia: PresentationMedia | null = {
  type: "image",
  src: "/images/presentacion.webp",
  alt: "Descripción real de lo que muestra la fotografía",
  caption: "Texto opcional al pie de la foto",
};
```

La imagen se muestra completa, sin el recorte fijo de la foto anterior. Puedes usar también JPG o PNG, ajustando el nombre y la extensión.

## Mostrar un video

Guarda el archivo en `hostal-cofre/client/public/videos/presentacion.mp4` y configura:

```tsx
const presentationMedia: PresentationMedia | null = {
  type: "video",
  src: "/videos/presentacion.mp4",
  label: "Recorrido del sistema de menús",
  poster: "/images/portada-video.webp",
  captionsSrc: "/videos/presentacion.es.vtt",
  caption: "Texto opcional al pie del video",
};
```

`poster`, `captionsSrc` y `caption` son opcionales; usa únicamente rutas a archivos que hayas añadido. Si hay voz o información sonora relevante, proporciona subtítulos WebVTT mediante `captionsSrc`. El video tiene controles, no se reproduce automáticamente y su descarga no comienza antes de la reproducción si el navegador respeta `preload="none"`.

Usa recursos locales para evitar incrustaciones externas. En una grabación del sistema utiliza una instancia con datos ficticios y revisa que no aparezcan clientes ni credenciales. El cambio de contenido requiere recompilar la interfaz con `npm run build --prefix hostal-cofre/client`; esta opción se configura en código, no es un cargador de archivos del panel administrativo.
