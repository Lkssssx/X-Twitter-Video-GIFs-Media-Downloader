# X Video GIFs Media Downloader

Extensión para **Firefox** (escritorio y Android) que te permite descargar los videos y GIFs de X (Twitter) en su calidad original, con un clic derecho.

> Haz clic derecho sobre cualquier video o GIF en X y elige **Download**.

## Características

- **Videos:** abre el MP4 original de mayor calidad en una pestaña nueva, listo para guardar con el reproductor nativo de Firefox (*Guardar video como…*).
- **GIFs:** X guarda los GIFs como MP4, así que la extensión los convierte a un `.gif` real y te lo muestra como imagen, para que lo guardes con *Guardar imagen como…*.
- **Menú contextual inteligente:** la opción "Download" solo aparece cuando haces clic derecho sobre un video o GIF.
- **Funciona con tweets citados:** identifica correctamente el video del tweet principal o del citado.
- **Compatible con Firefox para Android:** como allí no existe el menú contextual, la extensión muestra un botón sobre el video.
- **Sin cuentas ni claves de API.**

## Requisitos

| Plataforma | Versión mínima de Firefox |
|---|---|
| Escritorio | 140.0 |
| Android | 142.0 |

## Instalación

### Desde Firefox Add-ons

Próximamente. <!-- Reemplaza esta línea con el enlace a AMO cuando esté publicada -->

### Instalación temporal (para desarrollo o pruebas)

1. Clona o descarga este repositorio.
2. Abre Firefox y ve a `about:debugging#/runtime/this-firefox`.
3. Pulsa **Cargar complemento temporal…**
4. Selecciona el archivo `manifest.json` de la carpeta del proyecto.

La extensión temporal se elimina al cerrar Firefox.

## Uso

1. Entra a [x.com](https://x.com) y busca un tweet con video o GIF.
2. Haz clic derecho sobre el video.
3. Elige **Download**.
4. Se abrirá una pestaña nueva:
   - **Video:** guárdalo con clic derecho → *Guardar video como…* (o `Ctrl+S`).
   - **GIF:** espera a que termine la conversión y guárdalo con clic derecho → *Guardar imagen como…*.

## Cómo funciona

1. **Captura de la fuente principal.** Mientras navegas, el script de fondo lee (sin modificarlas) las respuestas de la API que X ya carga para mostrar los tweets. De ahí extrae las variantes MP4 de cada video y elige la de mayor bitrate.
2. **Detección del video.** Al hacer clic derecho, el content script identifica el video bajo el cursor y a qué tweet pertenece.
3. **Respaldo.** Si no se capturó el MP4 de ese video, se consulta la API pública de [FixTweet](https://github.com/FixTweet/FxTwitter) (`api.fxtwitter.com`) para obtenerlo.
4. **Descarga.** Los videos se abren directamente. Los GIFs se decodifican en la página `viewer.html`, fotograma a fotograma (25 FPS), y se codifican como GIF con [gifenc](https://github.com/mattdesl/gifenc).

## Permisos y privacidad

| Permiso | Para qué se usa |
|---|---|
| `menus` | Mostrar la opción "Download" en el menú contextual. |
| `webRequest` + `webRequestBlocking` | Leer las respuestas de la API de X para encontrar las URLs de los videos. |
| `x.com`, `twitter.com`, `mobile.twitter.com`, `api.x.com`, `api.twitter.com` | Ejecutar la extensión y leer los datos de los tweets. |
| `video.twimg.com` | Descargar el video o GIF original. |
| `api.fxtwitter.com` | Servicio de respaldo para localizar el MP4 de un tweet. |

- La extensión **no recopila, almacena ni envía** tus datos a ningún servidor propio.
- La única petición a un servicio externo es la de respaldo a FixTweet, y solo ocurre cuando no se pudo obtener el video desde el tráfico de X. En esa consulta se envía el ID del tweet.
- Todo el procesamiento de GIFs ocurre localmente en tu navegador.

## Limitaciones conocidas

- Algunos videos solo se ofrecen por *streaming* (sin MP4 directo), por ejemplo ciertos contenidos restringidos a cuentas Premium. En esos casos la extensión te avisará de que no puede descargarlos.
- Si cambia el formato de las respuestas de X, la detección puede dejar de funcionar hasta que se actualice la extensión.
- Los GIFs largos o de alta resolución pueden tardar unos segundos en convertirse.
- Si recibes un error, recarga la página de X (`F5`) e inténtalo de nuevo.

## Estructura del proyecto

```
├── manifest.json      # Configuración de la extensión (Manifest V3)
├── background.js      # Intercepta respuestas de X, menú contextual y descargas
├── resolver.js        # Extrae los MP4 de la API de X y consulta FixTweet como respaldo
├── content.js         # Detecta el video bajo el cursor y su tweet
├── viewer.html        # Página que muestra el GIF convertido
├── viewer.js          # Convierte el MP4 de un GIF en un archivo .gif
├── icons/             # Iconos de la extensión
└── vendor/
    ├── gifenc.esm.js  # Codificador de GIF
    └── GIFENC-LICENSE.md
```

## Compilar el paquete

Para generar el `.zip` que se sube a Firefox Add-ons, comprime el **contenido** de la carpeta (no la carpeta en sí), de modo que `manifest.json` quede en la raíz del zip:

```bash
zip -r -X x-media-downloader.zip manifest.json resolver.js background.js content.js viewer.html viewer.js icons vendor
```

> **Importante:** el ID de la extensión (`browser_specific_settings.gecko.id` en `manifest.json`) debe ser único y mantenerse igual en todas las versiones.

## Aviso legal

Este proyecto **no está afiliado, respaldado ni patrocinado por X Corp.** "X" y "Twitter" son marcas de sus respectivos propietarios.

Descarga únicamente contenido que tengas derecho a guardar. Respeta los derechos de autor de los creadores y los términos de servicio de X. El uso de esta herramienta es responsabilidad de quien la utiliza.

## Créditos

- [gifenc](https://github.com/mattdesl/gifenc) por Matt DesLauriers, licencia MIT.
- [FixTweet / FxTwitter](https://github.com/FixTweet/FxTwitter) como servicio de respaldo.

## Licencia

Elige y añade aquí la licencia de tu proyecto (por ejemplo, MIT) y agrega el archivo `LICENSE` al repositorio.
