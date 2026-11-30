<div align="center">

# 🏺 La Pirámide de los Números

**Plataformas, persecución y cálculo mental en una pirámide egipcia, con estética de MS-DOS de los 90.**

Activá una operación, calculá de cabeza y corré hasta la palanca con el resultado…
mientras una momia sube por la escalera más cercana.

![Phaser 3](https://img.shields.io/badge/Phaser-3.90-8a4baf)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![Vite](https://img.shields.io/badge/Vite-5-646cff)
![Tests](https://img.shields.io/badge/tests-84%20pasando-2ea44f)
![Sin backend](https://img.shields.io/badge/sitio-100%25%20estático-d4a017)

<img src="docs/capturas/jugando.gif" alt="Partida en curso: el faraón escapa de una momia" width="640">

</div>

## Capturas

| | |
|:---:|:---:|
| <img src="docs/capturas/menu.png" width="400"><br>**Menú principal** | <img src="docs/capturas/persecucion.png" width="400"><br>**Operación activa y momia al acecho** |
| <img src="docs/capturas/cetro.png" width="400"><br>**¡Apareció el cetro de Isis!** | <img src="docs/capturas/experto.png" width="400"><br>**Dificultad Experto: fracciones, potencias y raíces** |
| <img src="docs/capturas/depuracion.png" width="400"><br>**Modo depuración (F2): grafo y rutas A\* de tres momias** | <img src="docs/capturas/infinito.png" width="400"><br>**Modo infinito con semilla reproducible** |

## De qué se trata

Un pequeño faraón recorre las cámaras de una pirámide, acciona palancas con
operaciones matemáticas, corre hasta la palanca con el resultado correcto y
escapa de las momias que lo persiguen en tiempo real. El juego **nunca se
detiene** mientras pensás.

Inspirado en los juegos educativos argentinos de los 90. Todo el arte, la
música, los sonidos y los niveles son originales y se generan desde el código
del proyecto: no hay recursos externos.

## Requisitos

- Node.js 18 o superior y npm.
- Chrome o Firefox actualizados.

## Instalación y ejecución

```bash
npm install          # instala dependencias
npm run dev          # servidor de desarrollo en http://localhost:5173
npm test             # pruebas automatizadas (Vitest)
npm run build        # verifica tipos y genera el sitio estático en dist/
npm run preview      # sirve dist/ localmente para probar la versión final
```

## Despliegue

`npm run build` genera la carpeta `dist/`: es un sitio 100 % estático (HTML, JS
y un favicon), sin backend, bases de datos ni APIs. Las rutas son relativas
(`base: './'`), así que funciona en cualquier subcarpeta:

- **GitHub Pages**: publicar el contenido de `dist/` (por ejemplo en la rama
  `gh-pages` o con la acción oficial de Pages).
- **Netlify / Vercel / Cloudflare Pages**: comando de build `npm run build`,
  carpeta de publicación `dist`.
- **Servidor propio**: copiar `dist/` a cualquier servidor web (Apache, Nginx…).

El progreso, la configuración y los récords se guardan en `localStorage`.

## Cómo se juega

1. Acércate a una palanca de **operación** (placa azul) y pulsa **Espacio**.
2. Calcula el resultado mentalmente. El juego no se detiene: las momias siguen
   moviéndose.
3. Ve hasta la palanca de **resultado** (placa roja) correcta y pulsa **Espacio**.
4. Si es correcta, ambas palancas quedan resueltas (verde). Si es incorrecta,
   pierdes 50 puntos y las momias se enfurecen unos segundos.
5. Al resolver todo aparece el **cetro de Isis**. Recógelo para abrir la puerta
   y escapa por ella.

Solo puede haber una operación activa; activar otra la reemplaza, y volver a
accionar la activa la desactiva. Si una momia te toca pierdes una vida, pero
las operaciones ya resueltas se conservan.

### Controles

| Tecla | Acción |
|---|---|
| ← → / A D | Caminar |
| ↑ ↓ / W S | Subir y bajar escaleras |
| Espacio | Accionar palanca |
| Esc | Pausa |
| R | Reiniciar nivel |
| M | Sonido sí/no |
| F | Pantalla completa |
| F2 | Modo depuración |

No hay saltos: el recorrido depende de escaleras y de huecos en el suelo, por
los que se cae al piso inferior (las momias también).

## Contenido

- **Campaña de 20 cámaras** diseñadas a mano en cuatro zonas: Entrada de la
  pirámide (1-5), Cámaras funerarias (6-10), Catacumbas (11-15, dos momias,
  pasadizos estrechos) y Templo de Isis (16-20, hasta tres momias).
- **Modo infinito** con cámaras procedurales validadas antes de jugar. La
  semilla se puede escribir para repetir exactamente las mismas cámaras.
- **Cuatro dificultades matemáticas**, independientes de la campaña:
  - *Fácil*: sumas y restas con números pequeños y resultados positivos.
  - *Intermedia*: multiplicaciones, divisiones exactas, sumas y restas mayores.
  - *Difícil*: operaciones combinadas, paréntesis, negativos, potencias y raíces.
  - *Experto*: fracciones, varios términos, jerarquía, potencias y raíces combinadas.
- Récords locales por modo y dificultad, con iniciales estilo arcade.
- Música chiptune original con escala de sabor egipcio (se acelera cuando una
  momia se acerca) y efectos sintetizados con Web Audio. Los volúmenes de
  música y efectos se ajustan por separado.

## Arquitectura

```
src/
  config/balance.ts        Parámetros de balance centralizados (velocidades, puntos, tiempos…)
  core/                    Lógica pura, sin Phaser (probada con Vitest)
    math/                  Fracciones exactas, árbol de expresiones, parser propio (sin eval) y generador
    level/                 Formato y carga de niveles, validador, generador procedural, campaña
    nav/                   Grafo de navegación, BFS y A*
    physics/mover.ts       Movimiento en grilla (caminar, escaleras, caídas) y colisiones con el escenario
    ai/mummyBrain.ts       IA de las momias: A* con recálculo periódico y penalización de rutas compartidas
    gameplay/              Sistema de palancas y sesión (vidas, puntuación, victoria/derrota)
    persistence/           Guardado en localStorage (configuración, progreso, récords)
  game/                    Capa Phaser
    scenes/                Boot, Menú, Juego, Selección de nivel, Infinito, Récords, Instrucciones,
                           Configuración, Fin de partida, Victoria
    entities/              Faraón, momias y palancas (vista)
    gfx/                   Pixel art original y fuente pixelada definidos en código
    audio/                 Efectos y música sintetizados
    render/                Dibujo de las cámaras y capas
    ui/                    HUD, menús, transiciones, ingreso de iniciales
    debug/                 Superposición de depuración (F2)
  levels/level01..20.json  Niveles de la campaña
tests/                     Pruebas automatizadas
```

### Formato de nivel (JSON)

```json
{
  "id": 1,
  "name": "La Entrada",
  "zone": "Entrada de la pirámide",
  "width": 40,
  "height": 28,
  "enemies": { "count": 1, "speed": 0.62, "spawnDelay": 16, "spawnStagger": 6 },
  "operations": 3,
  "parTime": 160,
  "map": ["########################################", "..."]
}
```

- `enemies.count`: momias simultáneas. `speed`: velocidad relativa a la del
  jugador. `spawnDelay`: segundos antes de la primera aparición.
  `spawnStagger`: segundos entre apariciones.
- `operations`: cantidad de operaciones; debe coincidir con las palancas `O` y `R`.
- `parTime`: tiempo objetivo para el bono de velocidad.
- Leyenda del mapa (40×28 casillas de 16 px):

| Símbolo | Significado |
|---|---|
| `#` | Bloque de piedra |
| `H` | Escalera |
| `.` | Vacío |
| `P` | Inicio del jugador |
| `M` | Sarcófago (aparición de momias) |
| `O` | Palanca de operación |
| `R` | Palanca de resultado |
| `S` | Cetro de Isis |
| `E` | Puerta de salida |
| `T` `C` `$` `~` | Decoración: antorcha, columna, tesoro, cartucho |

Las operaciones se generan al azar en cada intento y se asignan a las palancas
de modo que ningún resultado quede junto a su operación. Cada nivel se valida
en las pruebas: bordes cerrados, objetos sobre suelo firme, todo alcanzable, sin
zonas sin retorno, momias lejos del jugador, rutas alternativas y espacio para
las placas.

## Pruebas y depuración

`npm test` ejecuta más de 80 pruebas sobre:

- corrección de las operaciones, unicidad de resultados y reinterpretación del
  texto mostrado con un parser propio;
- correspondencia entre operaciones y resultados;
- navegabilidad de los 20 niveles y validación de las cámaras procedurales;
- BFS, A* y movimiento;
- persecución simulada de las momias en todos los niveles;
- estados de palancas, condiciones de victoria y derrota;
- persistencia (incluidos datos corruptos).

El **modo depuración** (F2, desactivado por defecto) muestra el grafo de
navegación (verde: caminar, azul: escaleras, naranja: caídas), las rutas
calculadas por cada momia, las cajas de colisión, los FPS y el estado de las
entidades.
