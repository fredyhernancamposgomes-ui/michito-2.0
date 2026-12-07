# Dirección de arte — Michiguerra (v0.1)

> **Referencias del usuario (2026-12-07):**
> 1. Bosque oscuro top-down con niebla y rayos de luz → **atmósfera** (pero es pixel art).
> 2. *Ash of Light* → **objetivo visual**: top-down pintado, agua con reflejos, luz cálida, sensación 3D.
>
> **Estilo elegido: 2.5D top-down painterly** (2D con iluminación y profundidad, **sin pixelar**).

## 1. Norte visual

- **Top-down cenital**, cámara fija (o leve zoom).
- **Terreno suave y pintado**, bordes difusos, sin dientes de pixel.
- **Luz cálida + sombras reales** que dan volumen.
- **Agua viva**: reflejos, movimiento, espuma en orillas.
- **Profundidad**: árboles/rocas tapan a los personajes (Y-sort) y proyectan sombra.
- **Atmósfera**: niebla, rayos de sol, viñeta suave, glow sutil.
- **Paleta**: verdes profundos, tierras cálidas, agua verdosa-azulada. Cálido y cozy, no oscuro.

## 2. Lo que NO hacemos

- ❌ Pixel art con filtro nearest (el usuario pidió "no tan pixeleado").
- ❌ Tiles duros con bordes de cuadrícula visibles.
- ❌ 3D real (no hace falta; rompe el pipeline 2D).
- ❌ Saturación excesiva de efectos (el estudio de 2024 muestra que el juice excesivo resta).

## 3. Receta técnica en Godot 4

| Efecto | Cómo |
|---|---|
| Volumen/profundidad | `PointLight2D` + `LightOccluder2D` en árboles y rocas |
| Superficie con relieve | `CanvasTexture` con **normal map** en pasto y agua |
| Profundidad de personajes | `y_sort_enabled` en el nodo de mundo |
| Agua | Shader 2D: normals en scroll + espuma en borde + brillo especular |
| Terreno suave | `TileMapLayer` con autotile/Wang + variación aleatoria + bordes suaves |
| Atmósfera | `GPUParticles2D` de niebla + quads aditivos para rayos de luz |
| Post-proceso | `WorldEnvironment` con glow/bloom sutil + `CanvasModulate` para tintes |
| Nitidez | Base 1920×1080, texturas 256–512 px, filtro **linear** |

### Regla de oro
> El **sistema de luz + atmósfera** hace el 80% del efecto visual con poco arte.
> Prioricemos eso antes que asset packs gigantes.

## 4. Pipeline de assets (realista)

1. **Pasto / tierra / agua** → shaders procedurales (barato, lindo, sin arte manual).
2. **Árboles, rocas, minas, props** → sprites pintados (comisión o pack con normal maps).
3. **Michis y héroe** → sprites simples pero expresivos (la personalidad vende más que el detalle).
4. **UI** → limpia, contraste alto, iconos legibles (clave para clips).

> Si es solo: empezar con **1 bioma demo** (bosque) que se vea como la referencia,
> y recién después escalar a los demás biomas.

## 5. Prototipo visual propuesto (primera entrega)

Una sola escena `scenes/visual_test.tscn` con:
- [ ] Pasto con shader + variación y bordes suaves.
- [ ] Un río con shader de agua (reflejo + espuma).
- [ ] 6–10 pinos con sombra (LightOccluder2D) y Y-sort.
- [ ] Entrada de mina + rocas.
- [ ] Niebla + 2 rayos de luz + viñeta.
- [ ] Un michi placeholder caminando detrás/de frente a los árboles (para ver la profundidad).
- [ ] Captura `--shot` para comparar contra la referencia.

**Meta del prototipo:** que una sola pantalla se vea "como la referencia 2" y se pueda
filmar en vertical. Si esa pantalla convence, el resto es repetir el sistema.

## 6. Pendientes de decidir

- ¿Arte propio/comisionado o pack comprado con normal maps?
- ¿Cámara fija o con zoom/paneo?
- ¿Estilo día (Ash of Light) o noche (referencia 1) como base? (sugerido: día, con ciclo).
