# Taller Salvaje — Documento de diseño (v0.3)

## 1. Pitch

Un juego **2D top-down** donde explorás un mundo generado por biomas, recolectás
materiales, construís tu taller y **automatizás procesos** para fabricar armas,
herramientas y maquinaria, mientras defendés tu base de criaturas. Cooperativo
para 2–4 jugadores.

La fantasía central no es "ser el héroe": es **pasar de un hacha de piedra a una
planta de procesamiento que funciona sola**.

## 2. Pilares

1. **Construir se siente bien.** Cada máquina es visible, comprensible y se puede
   mejorar. Nada de cajas negras.
2. **El mundo da razones para salir.** Cada bioma aporta recursos distintos,
   ruinas y criaturas.
3. **Progresión legible.** El jugador siempre sabe qué le falta y por qué.
4. **Cooperar, no competir.** El multijugador es co-op; no hay PvP planeado.

## 3. Loop central

> Explorar → recolectar → craftear → construir/automatizar → defenderse → expandirse

La sesión ideal: salís 5 minutos, volvés con mineral, conectás una cinta y tu
fábrica produce algo nuevo sin que la toques.

## 4. Alcance por fases

| Fase | Contenido | Estado |
|---|---|---|
| **0** | Movimiento, chunks, mundo por biomas, clima, día/noche, recolección, inventario, 8 recetas, guardado | ✅ Hecho |
| **1** | Colocación de bloques, cofres, combate básico, 3 enemigos | 🟡 Parcial: construcción, cofres, combate, oleadas y jefe |
| **2** | Máquinas, cintas, energía, taladro → horno → ensambladora | 🟡 Parcial: cadena taladro → horno → cofre a ticks fijos |
| **3** | 3 biomas, jefes, moneda local, comerciantes, plantas de procesamiento | ⬜ |
| **4** | Co-op 2–4 jugadores | ⬜ |
| **5** | Contenido, balance, pulido, early access | ⬜ |

## 5. Sistemas

### 5.1 Mundo

- Chunks de 16×16 tiles con semilla determinista.
- Se cargan 3×3 alrededor del jugador; se liberan a 5×5.
- **Generación por capas de ruido** (`WorldGen`): elevación, temperatura,
  humedad, detalle, magia y ríos. Cada capa usa una semilla derivada.
- **12 biomas**: pradera, bosque, bosque otoñal, bosque de cerezos, pantano,
  desierto, tundra nevada, tierras altas, bosque de cristal, tierras de brasas,
  playa, agua y aguas profundas. Cada uno define paleta, decoración y especies.
- **El protagonista es un pato**: sprites propios de caminata y nado, sombra,
  balanceo e inclinación al moverse.
- **Física real**: árboles, rocas y máquinas son `StaticBody2D` sólidos (capa 2);
  el jugador (capa 1) choca con ellos y con los enemigos (capa 4). El agua no es
  un cuerpo físico: se consulta por ruido, frena al pato y activa ondas de nado.
- Mapa de calor: la temperatura se corrige por elevación (las cumbres son frías).
  La magia crea bolsas raras de cristal y brasas.
- Ríos y lagos por umbral de ruido; la playa aparece como franja entre agua y
  tierra. La zona de aparición (radio de 7 tiles) se fuerza a pradera.
- La vegetación se sortea por bioma y por chunk con un RNG derivado de la
  semilla, evitando agua y solapamientos.
- **Se guarda solo el delta**: recursos recolectados, bloques colocados, cofres.
  El terreno se regenera desde la semilla.
- "Infinito" técnico, pero el contenido se limita a biomas: un mundo infinito con
  contenido infinito no es viable para un equipo chico.

### 5.1.1 Clima, hora y atmósfera

- **Clima dinámico** elegido según el bioma cada 40–90 s: lluvia, tormenta, nieve,
  niebla, pétalos, hojas, luciérnagas, polvo, ceniza y destellos.
- Las partículas se dibujan alrededor de la cámara; no existen fuera de pantalla.
- **Ciclo día/noche** de 8 minutos: `CanvasModulate` tiñe la escena y el jugador
  enciende una luz cálida de noche.
- La HUD muestra bioma, clima y hora. Para depurar: `--seed`, `--at`, `--time`,
  `--weather`, `--shot` y `--test` (ver README).

### 5.2 Recolección y herramientas

- Recursos con dureza, herramienta recomendada y drops.
- Herramientas: hacha, pico, pala, martillo, llave inglesa, armas.
- La herramienta correcta acelera; la mano siempre sirve como fallback.
- **Sin durabilidad al principio.** Es fricción sin diversión; se evalúa después.

### 5.3 Crafteo

- Datos en JSON: items, recursos, recetas.
- Estaciones: mano → banco de trabajo → forja → ensambladora.
- Recetas con costo y tiempo; las máquinas las procesan solas.
- Desbloqueos por investigación en fase 3 (opcional).

**Implementado:** ocho recetas en `data/recipes.json` (hacha y pico de piedra,
espada y pala de piedra, antorcha, linterna de cristal, hacha y pico de lingote).
El banco de trabajo es una tarjeta por receta con icono, costo, estado de
materiales y botón “Crear”; las armas y herramientas entran a la hotbar y
modifican `attack_power()`.

### 5.4 Base y construcción

- Grilla de 16 px; muros, pisos, puertas, cofres, antorchas, máquinas.
- Rotación, demolición y reparación.
- Las estructuras pueden recibir daño de criaturas.

**Implementado en el vertical slice:** modo construcción con tecla `B`, fantasma
que sigue el mouse, validación (agua, recursos, otra máquina, distancia) y costo
descontado del inventario. Hay tres construibles: taladro, horno y cofre.

### 5.5 Automatización (el corazón del juego)

- Simulación a **ticks fijos de 10 Hz**, separada del render.
- Máquinas con puertos de entrada/salida; cintas, brazos y tuberías.
- Cadena energética: manual → carbón → vapor → eléctrica.
- Cada máquina tiene receta, tiempo, buffer y estado visible.
- Cuellos de botella legibles: la cinta se llena, el horno no da abasto.
- **Grilla, no física libre.** Es más predecible, más barato y mejor para online.

**Implementado en el vertical slice:** `MachineManager` simula a 10 Hz con
`advance(segundos)`, lo que permite tests deterministas y `--sim`. El taladro
produce mineral, el horno consume 3 minerales y produce 1 lingote, y el cofre
almacena. Las máquinas se transfieren automáticamente cuando están a ≤ 34 px.
Cada máquina tiene buffers de entrada/salida, capacidad, progreso visible y se
serializa al guardado. Todavía no hay cintas ni energía.

### 5.6 Combate y criaturas

- Cuerpo a cuerpo y a distancia; stamina y esquiva simple.
- Enemigos por bioma y por "ruido/contaminación" de la base: automatizar atrae
  problemas.
- Jefes que gatean biomas o tecnología.
- Monturas en fase 3 (referencia: Ash of Light), con almacenamiento y velocidad.

**Implementado en el vertical slice:** el jugador tiene 100 de vida, ataca con
clic izquierdo o `F` (daño según herramienta), recibe daño con invulnerabilidad
breve y al morir reaparece en el taller. `WaveManager` genera oleadas al anochecer
(2 + día brutos, con tope de 9) y un jefe cada tres noches. Al amanecer los
enemigos se retiran y se marca el objetivo de noche sobrevivida. El jefe suelta
un núcleo y completa el objetivo final.

### 5.7 Economía y moneda local

- Moneda del juego: **chatarra**. Sin dinero real, sin blockchain, sin cripto.
- Comerciantes con stock y precios que reaccionan a la oferta/demanda local.
- En single-player la economía es del jugador; en co-op manda el servidor.
- La moneda sirve para saltar grind, no para comprar poder infinito.

### 5.8 Online

- Co-op 2–4 jugadores; el host es la autoridad (o servidor dedicado después).
- **Arquitectura preparada desde el día 1, implementación en fase 4.**
- Cliente: input + predicción visual. Servidor: simulación, inventario, mundo.
- Tick fijo y comandos idempotentes; nunca confiar en el cliente.
- Riesgos: latencia, guardado compartido, griefing, migración de host.

## 6. Arquitectura técnica

- **Godot 4.7** + GDScript.
- `GameData` (autoload): items, recursos, recetas, máquinas, enemigos y objetivos
  desde JSON.
- `GameState` (autoload): inventario, deltas del mundo, progreso, máquinas,
  vida, selección y save/load versionado.
- `WorldGen`: ruido y biomas, sin nodos ni estado de escena.
- `WorldChunk`: dibuja suelo por subceldas + decoración, sin entidades.
- `Weather` y `DayNight`: presentación; `DayNight` además emite señales de
  amanecer/anochecer que usa `WaveManager`.
- `Machine` / `MachineManager`: datos, buffers y simulación a ticks fijos.
- `Enemy` / `WaveManager`: IA, combate, botín y oleadas.
- `Objectives`: cadena de objetivos data-driven; se actualiza con señales.
- Chunks deterministas + deltas persistidos.
- Simulación por ticks para máquinas; `_process` solo para lo visual.
- Guardado v2 (`SAVE_VERSION`) con inventario, mundo, máquinas, progreso, vida,
  día y hora.
- **UI con iconos**: estado (mochila, vida, acceso rápido), hotbar de 9 ranuras,
  avisos contextuales, objetivos y panel de ayuda F1. La mochila se abre con el
  icono o con Tab/I y muestra 20 slots con iconos, cantidades y tooltips. El
  banco de trabajo y la barra de construcción usan el mismo lenguaje visual.
  El teclado (C, B, Tab, F1, Esc) queda como atajo, no como requisito.
- Test de humo automatizado: **49 chequeos** (mundo, biomas, agua y nado,
  especies, 10 climas, día/noche, física, construcción, cadena de producción,
  combate, jefe, objetivos, recetas y paneles de UI). El modo `--test` arranca
  siempre fresco para que sea determinista.
- Test de humo determinista: `--test` ignora la partida guardada y limpia las
  máquinas antes de construir, así el resultado no depende de sesiones previas.

## 6.1 Licencia y referencias

El proyecto se publica bajo **MIT**. Las mecánicas se reimplementaron en GDScript
a partir del estudio de Core Keeper, Necesse y Graveyard Keeper; no se copió
código ni assets. Los repos open source (Mindustry, Cataclysm-DDA, Shattered
Pixel Dungeon, Stendhal) se usaron solo como referencia de diseño y datos, sin
portar código, para no contaminar la licencia. Detalle en
[`../THIRD_PARTY.md`](../THIRD_PARTY.md).

## 7. Stack open source

| Uso | Herramienta |
|---|---|
| Motor | Godot 4.7 (MIT) |
| Sprites | LibreSprite / Krita (Aseprite es pago) |
| Mapas | Tiled / LDtk |
| Audio | Audacity, LMMS, jsfxr |
| Control de versiones | Git + GitHub/GitLab |
| Online (fase 4) | Multiplayer de Godot o Nakama |

## 8. Arte y audio

- Pixel art base de 16×16, paleta limitada y coherente.
- La atmósfera cozy sale de **iluminación, niebla, paleta y animación**, no de
  tener más sprites.
- Reutilizar tiles y variar por composición.
- El arte es el cuello de botella silencioso: presupuestarlo como una tarea más.

## 9. Riesgos y no-objetivos

**Riesgos:** scope creep, arte, balance de la automatización, online y
persistencia. Mitigación: fases, prototipos descartables y tests.

**No-objetivos por ahora:** MMO, PvP, mundo con contenido infinito real, móvil,
_early access_ antes de que el loop sea divertido.

## 10. Criterios de éxito del prototipo

- Un jugador nuevo entiende los controles en menos de 2 minutos.
- La primera máquina automática produce algo sola y da satisfacción.
- Sesión de 20 minutos sin bugs críticos.
- Guardar, cerrar y cargar conserva inventario y mundo.
