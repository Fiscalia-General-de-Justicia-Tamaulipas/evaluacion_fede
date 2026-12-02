# Evaluación FEDE — FGJ Tamaulipas

Plataforma institucional de capacitación y evaluación para el curso **Delitos Electorales y su investigación en el contexto de los Procesos Electorales Locales**, Módulo 1.

## Stack
- FastAPI + SQLAlchemy + MySQL
- Vue 3 + TypeScript + Vue Router + Tailwind CSS 4 + Vite
- Tipografías Source Serif 4 (títulos) y Public Sans (texto) incluidas en el proyecto, sin CDN externo
- pnpm como gestor de paquetes del frontend (no se usa npm)
- Docker Compose

## Configuración

Crea un archivo `.env` en la raíz del proyecto a partir de `.env.example`:

```env
MYSQL_DATABASE=evaluacion_fede
MYSQL_USER=evaluacion
MYSQL_PASSWORD=<contraseña>
MYSQL_ROOT_PASSWORD=<contraseña-root>
DATABASE_URL=mysql+pymysql://evaluacion:<contraseña>@<host-mysql>:3306/evaluacion_fede?charset=utf8mb4
CORS_ORIGINS=http://localhost:5174
VITE_API_URL=http://localhost:8004/api
```

`VITE_API_URL` debe incluir el prefijo `/api`. `CORS_ORIGINS` debe incluir la URL desde la que se abre el frontend.

## Arranque con Docker

```bash
docker compose up --build
```

- Frontend: `http://localhost:5174`
- API: `http://localhost:8004/docs`

La imagen del frontend activa pnpm con Corepack e instala con `pnpm install --frozen-lockfile`, así que siempre usa las versiones exactas de `frontend/pnpm-lock.yaml`.

## Frontend sin Docker

Requiere Node.js 20.19 o superior (22.12 o superior recomendado).

```bash
corepack enable                 # activa pnpm (incluido con Node), en la versión fijada en package.json
cd frontend
pnpm install --frozen-lockfile  # instala exactamente lo del lockfile
VITE_API_URL=http://localhost:8004/api pnpm dev
```

Otros comandos:

```bash
pnpm typecheck   # verificación de tipos (vue-tsc)
pnpm build       # verificación de tipos + compilación a frontend/dist
pnpm preview     # sirve la compilación
```

Para agregar una dependencia: `pnpm add <paquete>@<versión exacta>`. `.npmrc` fija `save-exact=true`, así que nunca se guardan rangos.

## Estructura del frontend

```
frontend/src/
  data/catalog.ts        Catálogo de cursos y módulos: para publicar un curso solo se agrega una entrada aquí
  lib/api.ts             Cliente de la API (mismos endpoints que antes)
  lib/store.ts           Sesión del participante y avance (sessionStorage)
  router.ts              Rutas y protecciones (identificación, video completo)
  style.css              Tokens de identidad (grises, tipografía) y utilidades
  components/            Encabezado, barra móvil, reproductor, tarjetas…
  views/                 Inicio, Ingresar, Contenido temático, Módulos, Video, Evaluación, Registro
```

Los tokens están en el bloque `@theme` de `frontend/src/style.css`. El diseño es monocromático, en escala de grises:

| Token | Uso |
|---|---|
| `ink-50` … `ink-200` | Fondos suaves, líneas y bordes finos |
| `ink-300` … `ink-600` | Texto secundario, numeración, etiquetas (`ink-600` es el gris de los logotipos) |
| `ink-700` … `ink-950` | Texto principal, botones, bloques en carbón (portada, encabezados de curso, pie) |
| `paper` | Fondo blanco cálido de secciones alternas y documentos |
| `font-serif` / `font-sans` | Source Serif 4 para títulos y cifras; Public Sans para el texto |

No se usan colores de acento: el estado de un módulo se distingue por relleno (contorno → sólido), no por color. Así la plataforma no se asocia con ningún partido político.

Utilidades propias (en el mismo archivo): `btn-primary`, `btn-outline`, `btn-ghost`, `btn-light`, `btn-outline-light`, `card`, `kicker` (etiqueta en versalitas), `tag` (fundamento legal), `section-title`, `bg-hatch` (trama de los bloques oscuros) y `logo-invert`.

El escudo de los logotipos se usa como marca de agua (`components/SealMark.vue`). Para usar una foto institucional como portada del curso, colócala en `frontend/public/` y asígnala en `cover` dentro de `frontend/src/data/catalog.ts`; se muestra en escala de grises.

## Video
Reemplaza `frontend/public/curso-modulo1.mp4` por el video institucional real conservando el nombre, o cambia `video.src` del módulo en `frontend/src/data/catalog.ts`. Usa MP4 con H.264 + AAC para que se reproduzca en todos los navegadores, incluido iPhone.

## Funcionalidad
- Catálogo de cursos que escala de 1 a N cursos sin cambiar las vistas.
- Identificación del participante con nombre completo (sin contraseña: el backend no tiene autenticación).
- Reproductor propio: no permite adelantar más allá de lo visto, reanuda donde te quedaste, velocidad 1×–1.5×, pantalla completa, atajos de teclado y gestos táctiles.
- Evaluación bloqueada hasta terminar el video.
- Examen tipo slides con mapa de preguntas, atajos de teclado y confirmación antes de enviar.
- El avance sobrevive a una recarga de la página.
- Persistencia de evaluación y respuestas en MySQL, calificación automática y registro de inicio/fin.

## Producción
Para producción conviene servir `frontend/dist` detrás de Nginx con `try_files $uri /index.html;` (el frontend usa rutas del historial del navegador) y limitar CORS al dominio institucional. También se recomienda agregar autenticación administrativa y un panel de resultados.
