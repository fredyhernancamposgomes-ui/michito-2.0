# Taller Salvaje — Definición de exploración, estructuras y mazmorras (v0.1)

> Documento de definición previo a implementar. No es código todavía.
> Objetivo: que el mundo deje de ser “pradera con cosas” y pase a ser un lugar
> con **lugares memorables** que den ganas de entrar, riesgos que den miedo y
> recompensas que cambien cómo jugás.

---

## Estado de implementación (primer corte)

Ya está en el juego:

- **Relieve por niveles 0–3** en `world_gen.gd` (ruido `mountain` + `slope`),
  con `height_at()` y `is_ramp_at()`.
- **Acantilados con colisión** (capa 2, grupo `cliffs`) y **rampas** dibujadas con
  escalones. Las cotas 2–3 se tiñen de roca y reciben motas y neveros.
- **Generador de estructuras data-driven** (`structure_gen.gd` +
  `data/structures.json`) con plantillas, muros sólidos y entrada.
- **Mina abandonada y ruinas antiguas**. Las estructuras “garantizadas” se ubican
  al iniciar en el chunk de tierra más cercano al spawn, con separación entre sí.
- **Silueta de mina**: montículo de tierra y roca, vigas de madera, riel, farol y
  vagoneta. La etiqueta solo aparece de cerca y junto a la entrada.
- **Argumentos de depuración**: `--mine`, `--ruin`, `--mountain`.
- **58 chequeos** de humo, incluidos altura, acantilados y estructuras.

Pendiente del primer corte: interior de la mina (oscuridad, vetas, derrumbes,
topo minero) y la Mazmorra de raíces. Las estructuras actuales son fachadas
exteriores; todavía no tienen interiores ni recompensas.

---

## 0. Qué encontré en la investigación

Estos son los patrones que más se repiten en análisis de jugadores y diseño:

1. **Curiosidad con información incompleta.** La exploración funciona cuando el
   juego muestra una silueta, una luz o una entrada y **no** explica todo. El
   jugador completa el misterio con su imaginación.
   - Core Keeper se describe como un juego que “gamifica el misterio”: siempre
     hay una rareza o un secreto a la vista que te saca de la zona segura.
2. **Riesgo y recompensa reales.** Si no podés perder nada, la tensión muere.
   Si no hay recompensa que valga, el riesgo solo castiga. Ambos lados tienen
   que sentirse verdaderos.
3. **Recompensa con identidad, no +5%.** Los jugadores recuerdan un plano, una
   montura, un arma con nombre o una llave; no “12 de hierro”.
4. **Reconocimiento y utilidad.** Explorar divierte cuando después notás que una
   ruta conecta dos lugares, que una torre revela el mapa o que una mina
   desbloquea una receta. Explorar tiene que **servir** para algo.
5. **Maestría.** Enemigos con ataques legibles y patrones aprendibles generan
   más satisfacción que enemigos con mucha vida.
6. **El grid de crafteo de Minecraft gusta por su lógica visual**, pero puede
   volverse molesto si te obliga a memorizar. La solución estándar es
   **grid + libro de recetas**.
7. **Jefes/estructuras como columna vertebral.** En Core Keeper los Titanes
   ordenan el mapa: cada región nueva está bloqueada por algo concreto. Eso
   convierte un mundo abierto en una progresión con hitos.

### Conclusión de diseño

No necesitamos “más mapa”. Necesitamos **pocos lugares, muy distintos entre sí,
visibles desde lejos, con una promesa clara y un peligro propio**.

---

## 1. Pilares de la expansión

1. **Se ve raro desde lejos → quiero ir.**
   Cada estructura tiene una silueta o un color que se reconoce antes de llegar.
2. **Entrar cuesta, salir cuesta.**
   Las mazmorras y minas son expediciones: llevás lo justo, administrás luz y
   vida, y decidís cuándo volver.
3. **Cada lugar cuenta una historia sin texto.**
   Un campamento abandonado, una mina derrumbada, un altar roto. El jugador
   deduce qué pasó.
4. **Recompensa única.**
   Planos, recetas, monturas, mejoras de taller, llaves, rarezas con nombre.
5. **Riesgo legible.**
   El jugador puede anticipar el peligro: oscuridad, enemigos, humo, agua, ruido.
6. **Sesiones cortas.**
   Una expedición debe durar 5–15 minutos y poder abandonarse sin perder todo.

---

## 2. El mapa: de pradera plana a mundo con relieve

### 2.1 Montañas

Hoy el terreno es plano. Para que las montañas se sientan, propongo **altura por
niveles** (no 3D):

- Cada tile tiene `altura` de 0 a 3.
- Un cambio de altura de 1 nivel genera un **acantilado** que bloquea el paso.
- Se sube solo por **rampas, escaleras, puentes o senderos** marcados.
- La cámara y el Y-sort no cambian: el relieve se dibuja con paredes de roca,
  sombras y bordes.
- Las cumbres tienen nieve, viento y recursos raros.
- Las laderas tienen cuevas con entradas visibles.

**Por qué niveles y no colinas suaves:** son baratos, legibles, funcionan con el
grid de 16 px y permiten mazmorras verticales sin motor 3D.

### 2.2 Regiones y “frontera”

El mundo se organiza en anillos de dificultad alrededor del spawn:

| Anillo | Distancia | Contenido | Riesgo |
|---|---|---|---|
| Hogar | 0–2 chunks | pradera, taller, tutorial | nulo |
| Frontera | 2–6 chunks | minas pequeñas, ruinas, campamentos | bajo |
| Salvaje | 6–14 chunks | mazmorras, montañas, packs | medio |
| Profundo | 14+ chunks | ciudades en ruinas, jefes, rarezas | alto |

Esto permite que el jugador siempre sepa si “está listo” para lo que sigue.

### 2.3 Catálogo de estructuras (primer objetivo: 8)

Cada estructura debe tener: **silueta propia, entrada clara, 1 mecánica, 1
enemigo característico y 1 recompensa que no se consigue en otro lado.**

| Estructura | Dónde | Mecánica | Enemigo | Recompensa |
|---|---|---|---|---|
| **Mina abandonada** | laderas y pradera | oscuridad, vetas, derrumbes | topo minero, murciélagos | mineral, gemas, plano de taladro |
| **Mazmorra de raíces** | bosque | puertas con llave, sala de guardia | guardián de raíces | llave, arma única |
| **Templo de cristal** | bosque de cristal | espejos/luz, pisos frágiles | espectro de cristal | receta de linterna mayor |
| **Torre del vigía** | tierras altas | vertical, subida por pisos | arquero cuervo | revela mapa y atalajos |
| **Aldea en ruinas** | cualquier bioma | NPC, comercio, refugio | saqueadores | recetas, montura |
| **Guarida de bestias** | pantano/otoño | arena con packs | alfa de manada | trofeo, material raro |
| **Taller antiguo** | profundo | puzzle de máquinas | autómata | plano de automatización |
| **Arena del Devorador** | profundo | jefe de 3 fases | Devorador | núcleo, fin de la cadena |

### 2.4 Generación: plantillas + gramática de salas

No conviene generar mazmorras 100% por ruido. Propuesta:

- Cada estructura es un **“sello” (stamp)** de plantillas JSON.
- Las plantillas son salas dibujadas a mano, ensambladas por reglas:
  entrada → pasillo → 2–4 salas → sala de recompensa → atajo de salida.
- Reglas duras:
  - Siempre hay salida y nunca hay softlock.
  - La llave siempre está antes de la puerta que abre.
  - La recompensa se ve antes de poder agarrarla (promesa visual).
  - Hay un secreto opcional por mazmorra.
- El sello elige un ancla válida según bioma, altura y anillo de dificultad.
- Todo es determinista con la semilla: misma semilla, mismo mundo.

**Ventaja:** control de calidad y sorpresa a la vez. El diseñador hace 10 salas
buenas y el sistema arma 100 combinaciones coherentes.

---

## 3. Minas

La mina es la estructura **económica** del juego.

- Entrada visible en la ladera o un pozo con vagoneta.
- 2–4 niveles hacia abajo, cada uno más oscuro y más rico.
- **Luz como recurso:** sin antorcha/linterna la visión se reduce y aparecen
  enemigos de oscuridad. La linterna consume aceite o cristal.
- **Vetas de mineral** con dureza distinta; el pico correcto acelera.
- **Riesgos:** derrumbes telegrafiados (crujido + polvo), bolsas de gas que
  explotan si las golpeás, agua que inunda un pasillo y frena al pato.
- **Atajos:** vagonetas o escaleras que conectan niveles; se desbloquean al
  llegar, no al entrar.
- **Recompensa:** mineral, gemas, planos de máquinas y mejoras de pico.
- **Salida segura:** una cuerda de emergencia que te devuelve a la entrada con
  lo recogido, pero perdés el progreso de la expedición.

### Decisión de riesgo

Propongo **“mochila de expedición”**: si morís, no perdés todo el inventario;
perdés la mochila de lo recolectado en esa expedición y queda tirada en el lugar.
Podés volver a buscarla. Es tensión real sin castigo destructivo.

---

## 4. Mazmorras

La mazmorra es la estructura **de progresión** del juego.

- Tema por bioma; no son “minas con enemigos”.
- Estructura: entrada → puzzle/combate → mini-boss → recompensa → atajo.
- **Una mecánica nueva por mazmorra** (llaves, luz, espejos, pisos, arena).
- Enemigos colocados a mano por sala, no spam aleatorio.
- **Mini-boss con patrón de 2–3 ataques telegrafiados.**
- Recompensa garantizada: plano, arma con nombre, llave de región o montura.
- Primera vez: recompensa grande. Repetible: materiales raros y variantes.
- **Mapa local** que se revela al explorar, para que el jugador no se pierda.

### Regla de oro

Una mazmorra se termina en 5–10 minutos y se recuerda por **una sala**, no por
su longitud. Si una sala no aporta tensión, historia o decisión, se corta.

---

## 5. Criaturas y packs

### 5.1 Roles, no bolsas de vida

Cada enemigo debe tener una **función** clara:

| Rol | Comportamiento | Ejemplo |
|---|---|---|
| Perseguidor | corre en línea recta | bruto |
| Rodeador | flanquea y corta retirada | sabueso de raíces |
| A distancia | dispara y retrocede | arquero cuervo |
| Cargador | telegrafía y embiste | jabalí de cristal |
| Divididor | se parte al morir | limo de esporas |
| Cavador | aparece bajo tierra | topo minero |
| Soporte | cura o buffa al pack | chamán de musgo |
| Tanque | lento, mucho HP, rompe muros | gólem de taller |

### 5.2 Packs

- Grupos de 3–6 con un **alfa** visible (más grande, color distinto).
- Comportamiento de manada: uno atrae, otros flanquean; si matás al alfa, el
  resto huye o se desordena.
- **No** aparecen packs dentro de la zona hogar.
- Los packs patrullan rutas entre estructuras, así el mapa se siente vivo.
- Señales de aviso: huellas, sonido, polvo, ojos en la oscuridad.

### 5.3 Enemigos únicos por estructura

Cada estructura tiene un **guardián con mecánica propia**, no solo más vida:
- Topo minero: se entierra y reaparece bajo tus pies.
- Espectro de cristal: se divide en reflejos; solo uno es real.
- Arquero cuervo: dispara desde altura y huye si te acercás.
- Autómata: copia la última máquina que construiste.

### 5.4 Bestiario

Cada criatura descubierta se registra en un **bestiario** con su debilidad y su
drop. Da colección, memoria y una razón más para explorar.

---

## 6. Crafteo tipo Minecraft (grid 3×3)

### Qué copiamos conceptualmente

- **Grid 3×3** en mesa de trabajo y **2×2** en inventario.
- Las recetas tienen **forma**: un hacha se ve como un hacha.
- Ingredientes en posiciones relativas; se permiten recetas sin forma.
- Arrastrar y soltar, con fantasmas de ingredientes.

### Qué agrega nuestro juego para que no sea molesto

- **Libro de recetas** al costado: buscás, ves el patrón y un clic lo rellena.
- **“Ya lo sabés”**: las recetas descubiertas quedan guardadas.
- **Auto-colocación** desde el inventario contiguo.
- **Vista previa del resultado** en el slot de salida.
- El grid no reemplaza al banco actual: lo mejora. El banco pasa a tener
  2×2 (mano) y 3×3 (mesa).

### Opinión

El grid solo es divertido si **descubrir** es parte del juego. Si todas las
recetas ya están listadas, el grid es solo un paso extra. Mi recomendación:
**grid + libro de recetas + descubrimiento por planos encontrados en el mundo**.
Así el grid aporta identidad y el libro evita la frustración.

### Implementación data-driven

```json
{
  "id": "hacha_piedra",
  "shape": ["PP", "PW", " W"],
  "key": { "P": "piedra", "W": "madera" },
  "out": "hacha_piedra",
  "amount": 1
}
```

- Normalizar el grid recortando bordes.
- Comparar con espejo opcional.
- Tags de ingrediente (`cualquier_madera`) para variantes.
- Las recetas actuales por costo se migran a `shapeless`.

---

## 7. Qué atrapa al jugador (bucles concretos)

1. **“Una sala más”.** Desde la entrada se ve una luz, un cofre o una puerta.
2. **Mapa parcial.** Los lugares visitados quedan marcados; los no visitados son
   un signo de pregunta.
3. **Tensión y alivio.** Mina oscura → campamento seguro → recompensa.
4. **Pérdida posible.** La mochila de expedición hace que volver con el botín
   se sienta como una victoria.
5. **Recompensa con nombre.** “Pico del Topo”, “Llave de raíz”, “Montura de
   cristal”. No “mineral +12”.
6. **Maestría.** Ataques telegrafiados que podés esquivar con práctica.
7. **Sorpresa controlada.** 1 secreto por estructura y 1 evento raro por región.
8. **Colección.** Bestiario, planos y monturas.
9. **Utilidad.** Una torre revela el mapa; una mina desbloquea una máquina; una
   aldea abre una ruta.
10. **Ritmo.** Nada de caminar 3 minutos vacíos: entre estructuras hay recursos,
    ruinas chicas y packs, pero el mapa no se llena de basura.

---

## 8. Alcance recomendado (para no ahogarnos)

### Fase A — “El mundo se siente mundo” (primero)
- Altura por niveles + acantilados + rampas.
- Bioma montaña con nieve, viento y cuevas.
- 3 estructuras: mina abandonada, torre del vigía, campamento de saqueadores.
- 1 mazmorra completa: Mazmorra de raíces.
- 4 criaturas nuevas con rol claro + 1 pack.
- Marcadores de mapa y brújula hacia lo no explorado.

### Fase B — “Expediciones”
- Minas de 3 niveles con luz, gas y derrumbes.
- Mochila de expedición y recuperación.
- 2 mazmorras más (cristal y taller).
- Bestiario y planos.
- Grid de crafteo 3×3 + libro de recetas.

### Fase C — “Salvaje”
- Aldea, monturas, ciudad en ruinas.
- Jefes de región y arena del Devorador.
- Eventos de packs entre estructuras.

### Fuera de alcance por ahora
- 3D / HD-2D (se evalúa en laboratorio aparte).
- Mundo infinito con contenido infinito.
- Multijugador antes de que el loop sea divertido.

---

## 9. Métricas de que funciona

- El jugador entra a su primera mina en menos de 10 minutos.
- Puede describir una estructura por su silueta o su mecánica.
- Vuelve de una expedición con algo que no tenía y quiere usarlo ya.
- Evita una zona por miedo, no por aburrimiento.
- Recuerda el nombre de al menos un enemigo o un objeto único.
- El test automático sigue verde y el mundo es determinista por semilla.

---

## 10. Decisiones cerradas

1. **Relieve:** altura por niveles 0–3 con acantilados que bloquean y rampas,
   escaleras o puentes para subir. ✅
2. **Muerte:** mochila de expedición recuperable; no se pierde el equipo base. ✅
3. **Crafteo:** grid 3×3 + libro de recetas + descubrimiento por planos. ✅
4. **Tono:** cozy con peligro; minas oscuras y criaturas intimidantes sin gore. ✅
5. **Primer corte:** montaña + mina abandonada + una mazmorra completa. ✅

---

## 11. Plan técnico del primer corte

Objetivo: validar la sensación de exploración con el menor código posible, sin
romper el vertical slice actual ni la licencia MIT.

### 11.1 Altura y montañas

- `WorldGen` suma una capa `height` (0–3) derivada de elevación + ruido suave.
- El tile guarda `height`; `WorldChunk` dibuja borde de acantilado y sombra.
- Colisión: un tile con `height` mayor al del jugador bloquea salvo que sea
  rampa. Las rampas se detectan por vecindad.
- El pato puede nadar en agua de altura 0; el agua de altura mayor es cascada.
- `world.is_walkable(pos)` centraliza la consulta para jugador y enemigos.

### 11.2 Estructuras por plantillas

- Nuevo `scripts/structure_gen.gd` + `data/structures.json`.
- Cada estructura declara: bioma, altura mínima, anillo, tamaño, plantilla.
- Plantillas como matrices de caracteres:

```
#########
#...E...#
#..###..#
#..C.K..#
#########
```

  `#` muro, `.` piso, `E` entrada, `C` cofre, `K` llave, `M` mini-boss.
- `StructureGen` coloca sellos deterministas en chunks válidos y registra
  entradas en un índice para el mapa.
- Las estructuras se persisten como “visitadas/limpiadas” en el guardado.

### 11.3 Mina abandonada

- Estructura de 2 niveles conectados por escalera.
- Oscuridad local con luz de antorcha/linterna.
- Vetas de mineral con dureza; 1 derrumbe telegrafiado; 1 bolsa de gas.
- Enemigo: topo minero (cavador) + 2 murciélagos (rodeadores).
- Recompensa: plano de taladro mejorado + gema.

### 11.4 Mazmorra de raíces

- 4 salas: entrada, guardia, puzzle de llave, mini-boss.
- Puerta cerrada con llave que suelta el guardia.
- Mini-boss: guardián de raíces con 2 ataques telegrafiados (golpe y enredo).
- Recompensa: arma única “Hacha de raíz” + llave de región.
- Atajo de salida que se abre al terminar.

### 11.5 Mochila de expedición

- `GameState` separa `inventory` (base) de `expedition_loot`.
- Al entrar a una mina/mazmorra se abre la mochila de expedición.
- Al morir, se crea un `loot_bag` en el mundo con el contenido y la posición.
- Al volver, se recupera; si el jugador muere otra vez antes, se pierde.
- El HUD muestra “Mochila de expedición: N objetos”.

### 11.6 Crafteo 3×3

- `CraftingGrid` como control de UI con 9 slots + salida.
- `RecipeBook` con buscador y patrón; un clic rellena el grid.
- `GameData` acepta recetas con `shape` y `key`; las actuales pasan a
  `shapeless` para no romper nada.
- El banco actual se conserva como acceso rápido; la mesa 3×3 agrega
  descubrimiento.

### 11.7 Criterios de aceptación del corte

- Se ve una montaña con acantilados y una rampa transitable.
- La entrada de la mina y la mazmorra se reconocen a distancia.
- Se puede completar la mina y la mazmorra en 5–15 minutos.
- Morir deja una mochila recuperable en el mundo.
- El grid 3×3 fabrica al menos las 8 recetas actuales.
- El test de humo sigue verde y se agregan chequeos de altura, estructura,
  mochila y grid.
- Nada de assets ni código copiado; todo MIT.

---

## 12. Orden de implementación sugerido

1. Altura + acantilados + `is_walkable` (sin estructuras todavía).
2. `StructureGen` con una plantilla de prueba y entrada visible.
3. Mina abandonada completa.
4. Mazmorra de raíces completa.
5. Mochila de expedición y muerte.
6. Topo minero, murciélagos y guardián de raíces.
7. Grid 3×3 + libro de recetas.
8. Mapa local, marcadores y brújula.
9. Tests y capturas.

