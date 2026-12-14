# SyncPulse Frontend - PWA de puerta offline y panel de supervisor

[![CI](https://github.com/mrDesing502/syncPulse_frontend/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/mrDesing502/syncPulse_frontend/actions/workflows/ci.yml)

Frontend de **SyncPulse**, un sistema de check-in **offline-first** para congresos y carreras. Es una **PWA** con dos caras: la **puerta** (empareja el dispositivo, descarga el manifiesto, valida QR con la cámara sin conexión, guarda cada acceso en IndexedDB y sincroniza lotes al volver la red) y el **panel de supervisor** (estadísticas en vivo, gráfico de ingresos por minuto y resolución de conflictos). Está construido con **React 19, TypeScript y Vite**, y consume la API del backend.

> **Repositorios del proyecto**
>
> | Repositorio              | Descripción                                                            | Enlace                                            |
> | ------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------- |
> | **Backend**              | API Express, modelo de datos, contrato compartido, simulador y Postman | https://github.com/mrDesing502/syncpulse_backend  |
> | **Frontend** (este repo) | Aplicación web de puerta (PWA offline) y panel de supervisor           | https://github.com/mrDesing502/syncPulse_frontend |

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white)
![Git](https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)

---

## Tecnologías utilizadas

- **Lenguaje principal:** TypeScript 6 (módulos ES)
- **Entorno de ejecución:** Node.js 22 o superior
- **Interfaz:** React 19, React Router 8 y Tailwind CSS 4
- **Empaquetado:** Vite 8, con un service worker propio (`sw/`) para el modo offline
- **Almacenamiento local:** IndexedDB con Dexie
- **Lectura de QR:** `@zxing/browser`
- **Contrato compartido:** Zod, copiado desde el backend a `src/shared/` (`npm run sync:shared`)
- **Pruebas:** Vitest, Testing Library y `fake-indexeddb`; extremo a extremo con Playwright
- **Calidad de código:** ESLint (typescript-eslint) y Prettier
- **Integración continua:** GitHub Actions (`.github/workflows/ci.yml`)
- **Control de versiones:** Git y GitHub

---

# Cómo montar el proyecto

## Requisitos previos

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) (versión 22 o superior)
- El [backend de SyncPulse](https://github.com/mrDesing502/syncpulse_backend) en marcha en `http://localhost:3000` (requiere Docker para PostgreSQL)

## 1. Clonar el repositorio

```bash
git clone https://github.com/mrDesing502/syncPulse_frontend.git
cd syncPulse_frontend
```

## 2. Instalar las dependencias

```bash
npm install
```

## 3. Variables de entorno

Solo hay una, opcional (plantilla en `.env.example`; los `.env` no se versionan):

| Variable       | Para qué sirve                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | URL base de la API en producción. Vacía = mismo origen, que en desarrollo resuelve el proxy de Vite. El backend debe permitir ese origen con `WEB_ORIGIN`. |

## 4. Arrancar junto al backend

En el repositorio del backend: `npm run db:up`, `npm run db:migrate`, `npm run db:seed` y `npm run dev` (puerto 3000). Después, aquí:

```bash
npm run dev
```

Vite sirve la app (por defecto en `http://localhost:5173`) y redirige `/api` y `/health` a `http://localhost:3000`, así que no hace falta CORS en desarrollo.

## Comandos disponibles

| Comando               | Descripción                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`         | Servidor de desarrollo de Vite con el proxy al backend.                                                                                |
| `npm run build`       | Revisa los tipos (`tsc -b`) y genera `dist/`.                                                                                          |
| `npm run preview`     | Sirve el build generado.                                                                                                               |
| `npm run lint`        | ESLint y comprobación de formato con Prettier.                                                                                         |
| `npm run format`      | Formatea el proyecto con Prettier.                                                                                                     |
| `npm run typecheck`   | Revisa los tipos.                                                                                                                      |
| `npm test`            | Pruebas unitarias y de componentes con Vitest.                                                                                         |
| `npm run test:e2e`    | Pruebas Playwright contra el backend y el seed reales; arranca ambos servidores. **Vacía y vuelve a sembrar la BD local del backend.** |
| `npm run sync:shared` | Copia el contrato compartido de `../syncpulse/packages/shared/src` a `src/shared/` (otra ruta con `SYNCPULSE_BACKEND`).                |

---

# Estructura del proyecto

```text
syncPulse_frontend/
├── .github/workflows/ci.yml   # CI: lint, typecheck, tests y build
├── docs/PLAN.md               # Plan por fases y decisiones
├── e2e/                       # Pruebas Playwright
├── scripts/sync-shared.mjs    # Sincroniza el contrato compartido
├── src/
│   ├── gate/                  # Lógica de la puerta: Dexie, pareo, manifiesto, escaneo, veredicto y sync
│   ├── routes/                # Pantallas: Home, /puerta y /supervisor
│   ├── supervisor/            # Sesión, llamadas a la API, sondeo y gráfico
│   ├── api/                   # Cliente HTTP y estado de salud
│   ├── components/            # Layout e indicador de conexión
│   └── shared/                # Contrato del backend (generado, no editar)
└── sw/                        # Service worker y plugin de Vite
```

---

# Documentación del proyecto

## Rutas

| Ruta          | Qué hace                                                                          |
| ------------- | --------------------------------------------------------------------------------- |
| `/`           | Inicio                                                                            |
| `/puerta`     | Pareo del dispositivo, escaneo de QR sin conexión y sincronización de lotes       |
| `/supervisor` | Acceso con la clave de supervisor, estadísticas, ingresos por minuto y conflictos |

## Probar con los datos del seed

Con el backend sembrado (`npm run db:seed`): evento `evt-congreso-2026`, puertas `gate-a`, `gate-b` y `gate-c`, boletos `tkt-0001` a `tkt-0050` (`tkt-0050` revocado) y dispositivos con token `seed-token-dev-a/b/c`. Los QR válidos se obtienen con `npm run postman:env` en el backend. Para el panel de supervisor usa el `ADMIN_KEY` de tu `.env` del backend.

> **Nota:** los tokens del seed son públicos y solo sirven para desarrollo local.

## Seguridad

- **Token de dispositivo:** vive solo en IndexedDB; nunca en `localStorage` ni en la URL. Desparear lo borra junto con manifiesto, escaneos y lotes.
- **Clave de supervisor (`ADMIN_KEY`):** se guarda en `sessionStorage` (se pierde al cerrar la pestaña) y se envía como `Authorization: Bearer`.
- **Caché del service worker:** las peticiones a la API y a otros orígenes van directo a la red, sin caché.
- **Secretos:** no hay claves en el repositorio; `.env` está ignorado por Git.

## Convención de commits

Conventional Commits en español, con el formato `tipo: descripción` (`feat`, `fix`, `chore`, `test`, `docs`, `refactor`):

```text
feat: panel de supervisor con acceso y stats en vivo
docs: README con el formato de los repos del proyecto
```

## Cómo contribuir (Gitflow)

Ramas: `main` ← `dev` ← `feature/*`.

1. Crea una rama a partir de `dev` (nunca trabajes directo sobre `dev` ni `main`):

```bash
git switch dev && git pull
git switch -c feature/nueva-funcionalidad
```

2. Haz tus cambios y añade o actualiza las pruebas.
3. Verifica que todo pase:

```bash
npm run lint && npm run typecheck && npm test
```

4. Sube la rama y abre un Pull Request hacia `dev`. `dev` pasa a `main` por Pull Request.

## Autor

- **Nombre:** José Guillermo Rodríguez Samcam
- **Proyecto:** SyncPulse, check-in offline-first para eventos (Frontend)
