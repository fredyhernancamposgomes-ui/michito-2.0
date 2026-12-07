# AGENTS.md — Contexto del proyecto (handoff entre sesiones)

> **Este archivo es el punto de entrada.** Al empezar una sesión nueva, leelo primero.
> Mantenelo actualizado al final de cada avance: estado, decisiones y próximo paso.
> Última actualización: **2026-12-07**.

---

## 0. TL;DR (para no perder tiempo)

- El repo empezó como **Taller Salvaje**, un vertical slice cozy 2D top-down en **Godot 4.7**
  con automatización y oleadas (protagonista pato, arte placeholder por código).
- **Nuevo rumbo:** estamos definiendo **Michiguerra**, un juego de **acción-estrategia co-op
  con reino de michis** (gatos meme), para **Steam**, en **Godot 4.7**, **co-op en tiempo real 2–4**.
- Mucho del código actual **se reutiliza**: mundo/biomas, oleadas, día/noche, `MachineManager`
  a 10 Hz (producción del reino), enemigos y recolección. Lo nuevo real: **red (ENet)**,
  **habilidades de michi** y **lobby/reino compartido**.
- **Próximo paso:** Fase A — prototipo single-player con 1 michi héroe controlable + reino + 1 oleada.
- **Regla de oro:** NO empezar por la red. Primero el loop solo tiene que ser divertido.

---

## 1. Qué es el juego (definición cerrada v0.1)

| Campo | Valor |
|---|---|
| **Título provisional** | Michiguerra (o *Reino Michi*) |
| **Género** | Acción-estrategia co-op / defensa de reino con colonia automática |
| **Plataforma** | **Steam / PC** (Godot 4.7). Android después. Roblox = spin-off futuro. |
| **Jugadores** | 1–4, **co-op en tiempo real**, drop-in |
| **Cámara** | 2D top-down |
| **Tono** | Humor meme, tierno, caótico, clipable |
| **Sesión** | 10–20 min por asalto |
| **Precio** | Premium ~US$7–10 + demo gratis. **Sin pay-to-win.** |
| **Pitch** | Sos el rey de un reino de michis. Con amigos construyen, producen y defienden el reino de oleadas de bichos. |

### Loops
- **Micro (45 s):** mandás un michi a una misión → vuelve con botín (o no) → sube de nivel → "¿lo mando otra vez?"
- **Sesión (10–20 min):** entran al reino → recolectan / construyen / mejoran → llega una oleada → pelean juntos → cobran botín.
- **Meta:** desbloqueás michis → mejorás el castillo → subís de "rey" → misiones/biomas más duros.

### Co-op
- Cada jugador controla un **Michi Héroe** (del roster); la colonia NPC produce sola.
- **Servidor autoritativo** (el host manda). Cada cliente manda solo su héroe.
- Drop-in a mitad de partida; HP y enemigos escalan con la cantidad de jugadores.
- Roles (tanque/curador/control/DPS) obligan a coordinarse.

---

## 2. Documentos y datos clave

| Archivo | Qué contiene |
|---|---|
| `docs/GDD_MICHIGUERRA.md` | GDD completo: ficha, loops, co-op, arquitectura de red, fases, riesgos |
| `docs/ARTE_DIRECCION.md` | Estilo visual 2.5D (referencia: *Ash of Light*), receta técnica y prototipo visual |
| `scenes/visual_test.tscn` + `scripts/visual_test.gd` | **Prototipo visual aislado**: bosque 2.5D, agua, sombras, niebla y ciclo día/noche |
| `docs/visual_day.png` / `docs/visual_night.png` | Capturas del prototipo (día y noche) |
| `docs/MICHIS.md` | Roster de 16 michis: rol, habilidad, manía, secreto, diseño visual |
| `data/michis.json` | Los 16 michis como datos (mismo estilo que `enemies.json`) |
| `docs/DISENO.md` | Diseño original de *Taller Salvaje* (mundo, automatización) |
| `docs/DISENO_EXPLORACION.md` | Expansión de exploración original |
| `README.md` | Cómo correr el proyecto, controles, args de depuración, roadmap viejo |

### Roster de michis (resumen)
Comunes: **Don Refunfuño** (Grumpy, tanque), **Pusheencito** (Pusheen, curador), **Panadero** (Bread cat, producción).
Raros: **Teclitas** (Keyboard Cat, soporte), **Estirón** (Longcat, tanque), **Del Techo** (Ceiling Cat, explorador), **Ensaladita** (Smudge, control), **Bongó** (Bongo Cat, soporte), **¿Eh?** (Huh cat, control).
Épicos: **Ñam** (Nyan Cat, velocidad), **Licenciado Miau** (Business Cat, economía), **Pop** (Pop Cat, tirador), **Giró** (Oiiaiooo, AoE), **Chillido** (screaming cat, control).
Legendario: **Floppa** (Big Floppa, heavy). Mítico: **Bingus** (especial).

> **Nota legal:** los michis son **homenajes originales** (nombre/diseño propios), inspirados en
> el arquetipo del meme. No copiar el personaje real (varios gatos meme tienen dueño/registro).

---

## 3. Principios de diseño (basados en investigación)

Lo que hace que un juego sea **amado y jugado** (GDC, papers de recompensas, estudios de game feel 2024,
casos virales de indie 2025):

1. **Dopamina = anticipación**, no el premio. Cuidar el "¿qué va a pasar?".
2. **Recompensa variable engancha, pero la recompensa por habilidad es la que hace volver.**
   Nada de casinos: el éxito debe depender de lo que hizo el jugador.
3. **Curiosidad** es el mayor predictor de tiempo jugado → dejar secretos/preguntas abiertas.
4. **Loop de ~1 min, todo en el centro de la pantalla** (clave para clips verticales/TikTok).
5. **Decisiones con consecuencias visibles** (el público ama ver elegir mal).
6. **Apego a criaturas** = cada michi único (nombre + manía + stat secreto).
7. **Juice/game feel**: feedback multimodal en cada acción, pero proporcionado (no saturar).
8. **Evitar**: pay-to-win, aleatorio puro, castigo por no jugar, UI recargada.

### Fórmula de apego (regla de oro)
Cada michi desde el minuto uno: **nombre generado + una manía visible + un stat secreto**.

---

## 4. Estado del repo (qué existe hoy)

- Godot 4.7, proyecto `Taller Salvaje`: mundo por chunks/biomas, clima, día/noche,
  recolección, crafteo (8 recetas), construcción (taladro/horno/cofre), combate,
  oleadas + jefe, objetivos, guardado `user://savegame.json`, HUD.
- `MachineManager` simula a **10 Hz** con `advance(segundos)` (determinista, testeable).
- Test de humo de 58 chequeos: `test.bat` (o `godot --headless --path . -- --test`).
- Correr: doble clic en `run.bat`, o F5 en Godot, o `herramientas\bin\godot.cmd --path .`.

### Cómo se reutiliza
| Ya existe | Se convierte en |
|---|---|
| Mundo por chunks y biomas | El mundo del reino |
| Ciclo día/noche + oleadas | Los asaltos nocturnos |
| `MachineManager` (10 Hz) | Producción del reino (servidor) |
| `enemy.gd` / `wave_manager.gd` | Bichos y oleadas co-op |
| Recolección + inventario | Igual (ahora compartido) |
| `art.gd` (placeholder) | Michis placeholder → arte real después |
| Jugador pato | Michi Héroe |

---

## 5. Arquitectura multijugador (plan)

- **Modelo:** servidor autoritativo (uno de los jugadores es host).
- `ENetMultiplayerPeer` (IP directa en MVP; lobby de Steam después).
- **Servidor manda:** recursos, reino, máquinas, enemigos, oleadas. **Cliente manda solo su héroe**
  (input → `MultiplayerSynchronizer`).
- Spawn con `MultiplayerSpawner`. `MachineManager.advance()` corre **solo en servidor**.
- Guardado: solo el host.
- **Regla:** si algo puede desincronizarse, lo decide el servidor. El cliente nunca es la verdad.

---

## 6. Fases / roadmap

| Fase | Contenido | Estado |
|---|---|---|
| **A — Núcleo solo** | 1 jugador, 1 michi héroe, reino, oleadas, 3 michis | ⬜ Siguiente |
| **B — Co-op 2–4** | ENet, host autoritativo, drop-in, escalado | ⬜ |
| **C — Meta** | Colección de michis, mejoras de castillo, misiones | ⬜ |
| **D — Steam** | Demo, wishlist, Next Fest, export | ⬜ |
| **E — Futuro** | Guerras asíncronas, Android, Roblox spin-off | 💤 |

---

## 7. Registro de decisiones (append-only)

- **2026-12-07** — Se eligió **Steam + Godot** como plataforma principal (reusa el proyecto).
- **2026-12-07** — Multijugador elegido: **co-op en tiempo real 2–4** (no asíncrono, aunque se
  puede sumar después como guerras entre reinos).
- **2026-12-07** — Se descartó empezar en Roblox (requiere rebuild total en Luau/Studio).
- **2026-12-07** — Tema elegido: **michis memes** (no gusanos). Diseños originales inspirados.
- **2026-12-07** — Se crearon `docs/GDD_MICHIGUERRA.md`, `docs/MICHIS.md`, `data/michis.json`, `AGENTS.md`.
- **2026-12-07** — Dirección de arte definida: **2.5D top-down painterly** (ref. *Ash of Light*),
  sin pixelar. Se prioriza luz + sombras 2D + atmósfera. Creado `docs/ARTE_DIRECCION.md`.
- **2026-12-07** — Creado el **prototipo visual** `scenes/visual_test.tscn` (pasto y agua con shader,
  pinos con sombra 2D, mina, niebla, rayos, viñeta, michi caminable y **ciclo día/noche**).
  Capturas en `docs/visual_day.png` y `docs/visual_night.png`. Es aislado: NO toca el juego.
  Correr: `godot --path . scenes/visual_test.tscn -- --shot --time=0.42 --out=res://docs/visual_day.png`
  (0.42 = día, 0.90 = noche). En vivo: WASD mueve, 1 = día, 2 = noche.

---

## 8. Próximo paso (retomar acá)

**Paso 0 (EN CURSO) — Prototipo visual del terreno:**
- [x] Escena `scenes/visual_test.tscn` con bosque 2.5D: pasto y agua con shader,
      pinos con sombra + Y-sort, mina, niebla, rayos, viñeta y **ciclo día/noche**.
- [x] Capturas día/noche (`docs/visual_day.png`, `docs/visual_night.png`).
- [ ] **Feedback del usuario** sobre el look y decidir qué pulir (mina, árboles, agua, paleta).
- [ ] Reemplazar arte placeholder por sprites pintados (pack/comisión) cuando el look convenza.
- [ ] Llevar el sistema visual al mundo real (no solo la pantalla de prueba).

**Después — Fase A — prototipo single-player:**
1. Convertir el jugador pato en un **Michi Héroe** controlable (placeholder).
2. Darle **1 habilidad** (sugerido: *Giró* → giro AoE, puro clip).
3. Dejar el reino produciendo con `MachineManager` + una **oleada**.
4. Probar el loop de 45 s: ¿da ganas de mandar otra misión?
5. **Recién después** montar ENet y probar co-op de 2.

### Preguntas abiertas / pendientes de decidir
- Nombre final del juego (Michiguerra vs Reino Michi vs otro).
- ¿El jugador es siempre un michi héroe, o también puede "ser el rey" y no pelear?
- ¿Se mantiene *Taller Salvaje* como juego aparte o se transforma del todo en *Michiguerra*?
