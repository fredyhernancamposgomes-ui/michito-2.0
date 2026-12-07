# Michiguerra — Documento de diseño (GDD v0.1)

## 1. Ficha

| Campo | Valor |
|---|---|
| **Título provisional** | Michiguerra (o *Reino Michi*) |
| **Género** | Acción-estrategia co-op / defensa de reino con colonia automática |
| **Plataforma** | **Steam / PC** (Godot 4.7), export a Android después |
| **Jugadores** | 1–4, co-op en tiempo real, drop-in |
| **Cámara** | 2D top-down |
| **Tono** | Humor meme, tierno, caótico, clipable |
| **Sesión** | 10–20 min por asalto |
| **Precio** | Premium (~US$7–10) + demo gratis. Sin pay-to-win. |
| **Pitch** | Sos el rey de un reino de michis. Con tus amigos construyen, producen y defienden el reino de oleadas de bichos. |

## 2. Pilares

1. **Co-op caótico y divertido.** El juego está hecho para reírse con amigos, no para competir.
2. **La colonia trabaja sola.** Los michis NPC producen y recolectan; el jugador decide y pelea.
3. **Cada michi es único.** Nombre, manía y secreto propio → apego y clips.
4. **Loop corto y legible.** 45 s por misión, 10–20 min por partida.

## 3. Loops

### Micro (45 s)
> Mandás un michi a una misión → vuelve con botín (o no) → sube de nivel → **"¿lo mando otra vez?"**

### Sesión (10–20 min)
> Los jugadores entran al reino → recolectan / construyen / mejoran → llega una oleada → pelean juntos → cobran botín → guardan.

### Meta (progresión)
> Desbloqueás michis nuevos → mejorás el castillo → subís de "rey" → desbloqueás misiones y biomas más duros.

## 4. Co-op: qué hace cada jugador

En tiempo real, cada jugador **controla un Michi Héroe** (uno del roster). El reino (NPC) hace el trabajo pesado.

| Jugador | Hace |
|---|---|
| Todos | Se mueven, atacan, recolectan a mano, reviven aliados |
| Todos | Colocan/mejoran estructuras (con permiso del host o libre) |
| Según su héroe | Usa la habilidad del michi (grito, giro, curación, escudo…) |
| Uno (host) | Pausa, configuración, guardado |

- **Drop-in:** un amigo entra a mitad de partida y aparece en el castillo.
- **Escalado:** HP y cantidad de enemigos suben con la cantidad de jugadores.
- **Roles:** tanque / curador / control / DPS → obliga a coordinarse (y a gritarse).

## 5. El reino (producción automática)

Reutiliza el sistema actual de **máquinas a ticks fijos de 10 Hz**:

- **Taladro → horno → cofre** ya existe; se reskinnea como **mina de pescado → cocina → despensa**.
- La producción corre **en el servidor** (autoritativo).
- Los michis NPC transportan y producen solos.
- El jugador gasta recursos en: más michis, muros, torres, mejoras.

## 6. Michis

Roster completo en [`MICHIS.md`](MICHIS.md) y datos en [`../data/michis.json`](../data/michis.json).
Regla de apego: cada michi tiene **nombre generado + una manía visible + un stat secreto**.

## 7. Arquitectura multijugador (Godot 4)

**Modelo:** servidor autoritativo (uno de los jugadores es host).

- `ENetMultiplayerPeer` para conectar (IP directa en MVP; lobby de Steam después).
- **El servidor manda:** recursos, reino, máquinas, enemigos, oleadas.
- **Cada cliente manda solo su héroe:** input → `MultiplayerSynchronizer`.
- Spawn de jugadores/enemigos con `MultiplayerSpawner`.
- `MachineManager.advance()` corre **solo en el servidor**; los clientes reciben estado.
- Sin física compartida pesada: colisiones de enemigos autoritativas en servidor.
- Guardado: solo el host guarda (`user://savegame.json`).

### Regla de oro
> Si algo puede desincronizarse, lo decide el servidor. El cliente **nunca** es la verdad.

## 8. Qué se reutiliza del proyecto actual

| Ya existe | Se convierte en |
|---|---|
| Mundo por chunks y biomas | El mundo del reino |
| Ciclo día/noche + oleadas | Los asaltos nocturnos |
| `MachineManager` (10 Hz) | Producción del reino |
| `enemy.gd` / `wave_manager.gd` | Bichos y oleadas co-op |
| Recolección + inventario | Igual (ahora compartido) |
| `art.gd` (placeholder) | Michis placeholder → arte real después |
| Jugador pato | Michi Héroe |

**Lo nuevo de verdad:** red (ENet), habilidades de michi, reino compartido y lobby.

## 9. Alcance por fases

| Fase | Contenido | Estado |
|---|---|---|
| **A — Núcleo solo** | 1 jugador, 1 michi héroe, reino, oleadas, 3 michis | ⬜ |
| **B — Co-op 2–4** | ENet, host autoritativo, drop-in, escalado | ⬜ |
| **C — Meta** | Colección de michis, mejoras de castillo, misiones | ⬜ |
| **D — Steam** | Demo, wishlist, Next Fest, export | ⬜ |
| **E — Futuro** | Guerras asíncronas, Android, Roblox spin-off | 💤 |

> **Importante:** no empezar por la red. Primero que el loop solo sea divertido;
> si no engancha solo, en co-op tampoco. La red multiplica diversión, no la crea.

## 10. Monetización (Steam)

- **Demo gratis** con el primer bioma y 3 michis.
- **Premium** ~US$7–10, sin loot boxes ni pay-to-win.
- **Cosméticos** opcionales (sombreros de michi) si el juego pega.
- **Marketing:** clips verticales del caos co-op + tarjeta compartible del reino.

## 11. Riesgos

| Riesgo | Mitigación |
|---|---|
| Co-op en tiempo real es difícil | Servidor autoritativo simple, empezar con IP directa, no MMO |
| Scope creep (reinos, MMO, Roblox) | Fases cerradas; nada de MMO |
| Los memes envejecen | Diseños originales, no copias; el humor va por arquetipo |
| Arte placeholder aburre en clips | Priorizar "juice" (sonido, partículas) antes que arte fino |

## 12. Próximos pasos

- [ ] Validar nombre y tono.
- [ ] Prototipo Fase A: 1 michi héroe controlable + reino + 1 oleada.
- [ ] Probar el loop de 45 s: ¿da ganas de mandar otra misión?
- [ ] Recién después: montar ENet y probar co-op de 2.
