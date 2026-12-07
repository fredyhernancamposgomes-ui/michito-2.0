# Herramientas del proyecto

Instaladas y verificadas el 2026-12-05.

## CLI (las usa el agente)

| Programa | Versión | Para qué |
|---|---|---|
| Python | 3.12.10 | Scripts, datos, automatización |
| pip + Pillow | 13.0.0 | Procesar imágenes desde Python |
| jsonschema | 4.26.0 | Validar recetas/ítems |
| gdtoolkit | 4.5.0 | `gdformat` y `gdlint` para GDScript |
| ImageMagick | 7.1.2-36 | Spritesheets, resize, placeholders |
| FFmpeg | 9.1 | Audio OGG, recortes, normalización |
| 7-Zip | 26.06 | Abrir APK/XAPK/ZIP |
| Git LFS | 3.8.1 | Arte y audio versionado |
| GitHub CLI | 2.106.1 | Repos, releases, issues |
| Godot | 4.7.2 | Motor del juego |

## GUI

| Programa | Versión | Para qué |
|---|---|---|
| Tiled | 1.12.2 | Mapas por tiles |
| Krita | 5.3.5 | Dibujo |
| Audacity | 4.0.2 | Edición de audio |
| LMMS | 1.2.2 | Música |
| VS Code | — | Editor de apoyo |

## `bin/`

`bin/` está agregado al PATH de usuario.

| Archivo | Para qué |
|---|---|
| `godot.cmd` | Godot en modo consola/headless |
| `godot-editor.cmd` | Abrir el editor de Godot |

## Uso rápido

```powershell
godot --headless --path "C:\videjuegos proyecto" -- --test
python -m pip list
magick -version
```

> Si `python` sigue abriendo Microsoft Store, cerrá y volvé a abrir la terminal
> (el PATH nuevo se carga al iniciar sesión). El Python real está en
> `C:\Users\carlos\AppData\Local\Programs\Python\Python312\python.exe`.

## Scripts

| Script | Para qué |
|---|---|
| `instalar-winget.ps1` | Instala los programas con winget |
| `clonar-referencias.ps1` | Clona los juegos open source |
| `descargar-builds.ps1` | Baja builds jugables |

## Logs

- `instalar-winget.log`
- `clonar-referencias.log`
- `descargar-builds.log`
