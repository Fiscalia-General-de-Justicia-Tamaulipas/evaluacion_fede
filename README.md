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
SECRET_KEY=<valor-aleatorio-de-al-menos-32-caracteres>
CORS_ORIGINS=http://localhost:5174
VITE_API_URL=http://localhost:8004/api
```

Genera un valor distinto para `SECRET_KEY` en cada entorno; la API no inicia si falta:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

`VITE_API_URL` debe incluir el prefijo `/api`. `CORS_ORIGINS` debe incluir la URL desde la que se abre el frontend.

> **Si la página se abre desde otra computadora**, `localhost` no sirve. El navegador de quien visita la página es el que llama a la API, y para él `localhost` es su propio equipo. Usa la IP o el dominio del servidor:
> `VITE_API_URL=http://<ip-del-servidor>:8004/api` y `CORS_ORIGINS=http://<ip-del-servidor>:5174`.
> Sin backend, el sitio se navega, pero la evaluación no carga: las preguntas vienen de `GET /api/questions`. Para comprobar que la API responde, abre `http://<ip-del-servidor>:8004/api/health`; debe devolver `{"status":"ok"}`.

## Arranque con Docker

```bash
docker compose --profile local up --build
```

El perfil `local` inicia MySQL en Docker para desarrollo. En producción no actives ese perfil: configura `DATABASE_URL` con la instancia MySQL remota.

En instalaciones existentes, aplica las migraciones y carga el catálogo de estados y municipios (idempotente):

```bash
docker compose exec api alembic upgrade head
docker compose exec api python -m app.seed_locations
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
  views/                 Inicio, Cursos, Ingresar, Contenido temático, Módulos, Video, Evaluación, Registro
```

Los tokens están en el bloque `@theme` de `frontend/src/style.css` y siguen el manual de identidad de la FGJ:

| Manual | Valor | Token | Uso |
|---|---|---|---|
| Gris puro 80 % | `#575756` | `fgj-80` = `ink-900` | Franja superior, portadas de curso, botones, barras de avance, pie |
| Gris puro 60 % | `#878787` | `fgj-60` = `ink-400` | Íconos, numerales, detalles (es el gris del logotipo) |
| Gris puro 20 % | `#dadada` | `fgj-20` = `ink-200` | Líneas y bordes |

Los demás pasos de `ink-*` son intermedios para que el texto cumpla el contraste WCAG AA. `#878787` sobre blanco da 3.6:1, así que el texto pequeño usa `ink-500` (`#737373`) o más oscuro. Títulos: Source Serif 4. Texto: Public Sans.

El fondo de triángulos del manual está en `frontend/public/facetas-claras.svg` (para bloques en gris 80 %) y `facetas-grises.svg` (para fondos claros), con las utilidades `bg-facets` y `bg-facets-gray`. No hay colores de acento: el estado de un módulo se distingue por relleno, no por color.

Otras utilidades: `btn-primary`, `btn-outline`, `btn-ghost`, `btn-light`, `btn-outline-light`, `card`, `kicker`, `tag`, `section-title` y `logo-invert`. El escudo de los logotipos se usa como marca de agua (`components/SealMark.vue`).

### Uno o varios cursos

Todo se genera desde `frontend/src/data/catalog.ts`; agregar un curso no requiere tocar las vistas.

| Cursos | Qué cambia |
|---|---|
| 1 | El menú lleva directo a «Contenido temático» y «Módulos». La portada muestra la ficha del curso y el inicio su temario completo. |
| 2 | El menú cambia a «Inicio · Cursos». Los cursos se muestran como fichas amplias. |
| 3 o más | El inicio muestra los 3 primeros en cuadrícula, la «Oferta vigente» y «Áreas de formación», y enlaza al catálogo `/cursos`. |
| 4 o más | El catálogo agrega búsqueda (sin distinguir acentos); el filtro por área aparece en cuanto hay 2 áreas. |

Para usar una foto como portada de un curso, colócala en `frontend/public/` y asígnala en `cover`; se muestra en escala de grises.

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

## Encuesta de satisfacción

Al acreditar todos los módulos de un curso se abre la encuesta (`/curso/<curso>/encuesta`), y la descarga de la constancia se habilita hasta enviarla. Los reactivos están en `frontend/src/data/survey.ts`.

Por ahora es solo frontend: la respuesta se guarda en el navegador y no llega al servidor. Para conectarla hay que exponer `GET /api/surveys/status` y `POST /api/surveys`, exigir la encuesta en `POST /api/certificates/generate` y definir `VITE_SURVEY_API=true`. El contrato y los pasos están en el encabezado de `frontend/src/lib/survey.ts`.

## Correo: verificación y recuperación de contraseña

El backend envía el código de verificación de registro (6 dígitos, vence en 10 minutos) y el enlace de recuperación de contraseña con la API institucional de correo:

```env
MAIL_HOST=https://api-correos.fgjtam.gob.mx/api/v1/send-email
MAIL_FROM_ADDRESS=notificaciones@fgjtam.gob.mx
MAIL_JWT=<token-vigente-de-la-API-de-correo>
FRONTEND_URL=http://localhost:5174
PASSWORD_RESET_EXPIRE_MINUTES=30
```

La cuenta no puede iniciar sesión hasta confirmar el código.

## Panel de administración

Las cuentas con acceso administrativo ven el panel en `/admin` (usuarios, evaluaciones, estadísticas y bitácora). La configuración del primer administrador y los permisos están en [`backend/docs/admin-console.md`](backend/docs/admin-console.md).

## Producción
Para producción conviene servir `frontend/dist` detrás de Nginx con `try_files $uri /index.html;` (el frontend usa rutas del historial del navegador) y limitar CORS al dominio institucional. También se recomienda agregar autenticación administrativa y un panel de resultados.
