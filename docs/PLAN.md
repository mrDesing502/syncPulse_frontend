# SyncPulse Frontend — Plan

## Objetivo

Web de SyncPulse (check-in offline-first): una **puerta** (PWA móvil/tablet) que parea, descarga el manifiesto, valida QR **sin red**, encola y sincroniza lotes idempotentes; y un **panel de supervisor** con estadísticas en vivo y resolución de conflictos. Backend: `mrDesing502/syncpulse_backend` (local en `../syncpulse`). Primera entrega: todo en local contra `http://localhost:3000`; despliegue público después.

## Decisiones

- **Contrato compartido**: copia sincronizada. `npm run sync:shared` copia `../syncpulse/packages/shared/src` → `src/shared/` con cabecera «generado, no editar» y `src/shared/VERSION` (commit del backend). Nunca se editan a mano.
- **Stack**: Vite 8 + React 19 + TypeScript estricto (mismas flags que el backend) + Tailwind v4 + React Router + Dexie + Zod 4 + Vitest/Testing Library + Playwright.
- **Conexión**: dev → proxy de Vite `/api` y `/health` → `http://localhost:3000` (sin CORS). Prod → `VITE_API_URL` + `WEB_ORIGIN` en el backend.
- **Fuente de verdad = servidor**: el veredicto local solo decide dejar pasar; el resultado del servidor se muestra en la barra de estado.
- **Secretos**: token de dispositivo solo en IndexedDB; `ADMIN_KEY` solo en `sessionStorage`; nada en `localStorage` ni en la URL.
- **Sin CI en GitHub**: lint, typecheck, test y build se ejecutan en local antes de cada PR.
- **Gitflow**: `main` ← `dev` ← `feature/*`; commits `tipo: descripción` en español, sin atribución a herramientas.

## Endpoints usados

| Pantalla                                            | Endpoint                                                                          | Auth                        |
| --------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------- |
| Pareo                                               | `POST /api/v1/devices/pair`                                                       | `pairingKey` en el cuerpo   |
| Manifiesto (al parear, al volver la red, cada 60 s) | `GET /api/v1/events/:id/manifest?since=`                                          | Bearer token de dispositivo |
| Sync                                                | `POST /api/v1/sync/scans` + `Idempotency-Key = batchId`                           | Bearer token                |
| Stats (sondeo 5 s)                                  | `GET /api/v1/events/:id/stats`                                                    | Bearer `ADMIN_KEY`          |
| Conflictos                                          | `GET /api/v1/events/:id/conflicts?status=` · `POST /api/v1/conflicts/:id/resolve` | Bearer `ADMIN_KEY`          |
| Estado                                              | `GET /health`                                                                     | —                           |

## Fases

### Fase 1 — Base (`feature/base`)

- [x] `git init`, ramas `main` y `dev`; `.gitignore` (node_modules, dist, .env*, CLAUDE.md)
- [x] Vite 8 + React 19 + TS estricto + Tailwind v4; `tsconfig` con `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`
- [x] ESLint flat (typescript-eslint strictTypeChecked + react-hooks) + Prettier; scripts `dev`, `build`, `typecheck`, `lint`, `format`, `test`
- [x] `npm run sync:shared` (script Node) + primera copia de `src/shared` + test que importa sus esquemas
- [x] Proxy Vite `/api` y `/health` → `http://localhost:3000`; `.env.example` con `VITE_API_URL`
- [x] Cliente API `src/api/client.ts`: fetch + parseo Zod + `ApiError` tipado (status, código, `retryAfter`) + tests con fetch simulado
- [x] Rutas `/`, `/puerta`, `/supervisor` (React Router) con layout oscuro mínimo e indicador de `/health`
- [x] Vitest (jsdom) + Testing Library; CI de GitHub Actions (lint, typecheck, test, build) — retirado en Fase 5

### Fase 2 — Puerta offline (`feature/puerta`)

- [x] Dexie `src/gate/db.ts`: `device`, `tickets`, `scans` (`pending|sending|synced`), `batches` (cuerpo exacto) + tests con `fake-indexeddb`
- [x] Pareo (URL base, `pairingKey`, `eventId`, `gateId`, nombre) y «desparear»
- [x] Manifiesto incremental con `since=cursor`
- [x] `verdict.ts` puro: `OK | YA_ESCANEADO | REVOCADO | QR_INVALIDO | OTRA_ZONA | DESCONOCIDO` + tests
- [x] Escáner `BarcodeDetector` + respaldo `@zxing/browser` diferido + campo «pegar QR»; resultado a pantalla completa con sonido/vibración
- [x] `ScanRecord` con `uuidv7()` y HLC `tick` persistido
- [x] `sync.ts`: lotes ≤ 200, persistir antes de enviar, reintentos con mismo cuerpo y backoff (red/5xx/503/429), 401 → revocado + tests
- [x] Barra de estado: online/offline, pendientes, último sync, flagged
- [x] Service Worker: abre sin red; la API nunca se cachea

### Fase 3 — Supervisor (`feature/supervisor`)

- [x] Acceso `ADMIN_KEY` + `eventId` (`sessionStorage`); 401 vuelve al acceso
- [x] Stats con sondeo 5 s: KPIs, tabla por puerta, barras SVG por minuto, dispositivos
- [x] Conflictos abiertos con aprobar/denegar + nota
- [x] Tests de componentes

### Fase 4 — Cierre

- [x] E2E Playwright con backend + seed reales
- [x] README con el formato de los repos del proyecto; enlazar el frontend en el README del backend (cambio en `../syncpulse/README.md` sin commit: falta confirmarlo en el repo del backend)
- [x] Crear repo `mrDesing502/syncPulse_frontend` (2026-12-14, público; `main` y `dev` protegidas con el check `lint · typecheck · test · build`)

### Fase 5 — Integración en `dev` y `main`

- [x] Verificar en local `feature/cierre` (lint, typecheck, test, build: todo OK, 2026-12-14)
- [x] Quitar GitHub Actions (2026-12-14, decisión del usuario: nunca llegó a ejecutarse en la org). Borrado `.github/workflows/ci.yml` y sus menciones en README y CONTRIBUTING; los checks se corren en local antes de cada PR (plantilla de PR)
- [x] Quitar el check obligatorio de la protección de `dev` y `main` (2026-12-14; la protección sigue exigiendo PR). Checks solo en local
- [x] Merge PR #3 (`feature/cierre` → `dev`), #2 y #1 también fusionados (verificado 2026-12-14)
- [x] PR #4 `dev` → `main` fusionado (2026-12-14) con checks locales en verde (lint, typecheck, 66 tests, build)
- [x] Commit del enlace al frontend en `../syncpulse/README.md` (rama `docs/enlace-frontend`, PR #13 del backend fusionado en `dev`)

### Fase 6 — Despliegue en Vercel (`feature/despliegue-vercel`)

Decisión (2026-12-14): frontend **y** backend en Vercel (equipo `mr-desing1`), Postgres en **Neon** (Marketplace de Vercel). Primero preview; producción solo cuando el usuario lo pida.

- [x] CLI de Vercel instalado (69.1) y sesión iniciada (`joguisam-gt`)
- [x] Backend (repo `syncpulse_backend`, rama `feature/despliegue-vercel`, commits 5227e7f + 78ac1d6, sin push): `api/index.ts` → `createAppFromEnv()`, `vercel.json` (`/(.*)` → `/api`, salida `public/` vacía), `DB_POOL_MAX`, sin timeouts de sesión con host `-pooler` (`DB_SESSION_TIMEOUTS`). 192 tests, lint/typecheck/build OK. Falta PR a `dev`
- [x] Proyectos Vercel vinculados: `syncpulse-frontend` y `syncpulse-backend` (equipo `mr-desing1`)
- [x] Neon conectado a `syncpulse-backend` (2026-12-14). Las URLs son _sensitive_ (no se pueden bajar con `vercel env pull`): las migraciones corren en el **build** de Vercel con `DATABASE_URL_UNPOOLED`
- [x] Variables del backend (production + preview): `ADMIN_KEY`, `PAIRING_KEY` (copia local en `../syncpulse/.env.vercel.local`, ignorado por git), `NODE_ENV=production`, `TRUST_PROXY=1`, `DB_POOL_MAX=3`. `installCommand` = `npm ci --include=dev` (con NODE_ENV=production npm omitía devDependencies). Sin `WEB_ORIGIN`: el frontend reenvía `/api` y `/health` al backend (mismo origen)
- [x] Seed de demostración cargado en Neon (2026-12-14, decisión del usuario, opción A): `evt-congreso-2026`, 50 boletos, tokens públicos `seed-token-dev-a/b/c` (riesgo aceptado). Claves QR fijas en Vercel (`QR_PUBLIC_KEY`/`QR_PRIVATE_KEY`, copia en `../syncpulse/.env.vercel.local`); QR en `../syncpulse/postman/qr-vercel.local.txt`. El build siembra solo si `ALLOW_SEED=1`
- [ ] Quitar `ALLOW_SEED` de production en Vercel (el CLI pide aprobación del usuario)
- [x] Desplegados (2026-12-14). El primer `vercel deploy` de un proyecto nuevo sale como **producción**: https://syncpulse-backend.vercel.app y https://syncpulse-frontend.vercel.app. Frontend sin `VITE_API_URL` (rewrites a la API)
- [ ] Prueba en un móvil real con HTTPS: pareo, cámara, offline, sync, supervisor
- [ ] Producción (cuando el usuario lo apruebe)

Riesgos: el rate limit va en memoria y en serverless no es exacto (cada instancia cuenta aparte); conexiones a Neon desde funciones (usar `max` bajo); `statement_timeout`/`lock_timeout` como parámetros de conexión pueden no ser aceptados por el pooler de Neon.

### Fase 7 — Rediseño de la interfaz (`feature/redisenio-ui`)

Decisión (2026-12-15): la UI actual es demasiado simple. Dirección (skill ui-ux-pro-max): estilo **Data-Dense Dashboard + Dark**, patrón **App Shell**. Sin cambiar lógica (`src/gate`, `src/supervisor`, `src/api`, `src/shared`) ni el texto/roles que usan los tests.

- Tokens: mantener `surface/panel/line/ink/status-*`; añadir `panel-2` (elevado), `accent` (#38BDF8 cian, enlaces/foco/primario), radios y sombras suaves. Tipografía **Fira Sans** (texto) + **Fira Code** (datos/ids) vía `@fontsource` (empaquetadas, funcionan offline; nada de Google Fonts por CDN).
- Iconos SVG con `lucide-react` (nunca emojis); botones solo-icono con `aria-label`.
- Componentes base en `src/components/ui/`: `Button` (primary/secondary/danger/ghost, ≥44 px), `Card`, `Badge` de estado, `KpiCard`, `EmptyState`, `Alert`.

- [x] Tokens, fuentes y componentes base
- [x] Shell: barra lateral en escritorio (logo, Inicio/Puerta/Supervisor, salud de la API abajo) y barra superior + navegación inferior en móvil
- [x] Inicio: hero breve + tarjetas de rol con icono, beneficios (offline, idempotente, en vivo) y estado del sistema
- [x] Puerta: cabecera del dispositivo en tarjeta, barra de estado como chips (red, pendientes, último sync), visor de cámara protagonista con marco de escaneo, overlay de resultado a pantalla completa con color e icono por veredicto
- [x] Supervisor: acceso en tarjeta centrada; tablero con fila de KPI, gráfico por minuto en tarjeta, tabla por puerta y conflictos como lista con acciones claras
- [x] Verificación: lint, typecheck, test, build; revisión visual a 390/834/1512 px

## Datos del seed para probar

Evento `evt-congreso-2026`, puertas `gate-a/b/c`, boletos `tkt-0001..0050` (`tkt-0050` revocado), tokens `seed-token-dev-a/b/c`. QR válidos: `npm run postman:env` en el backend.

## Notas

- Fase 1 hecha en `feature/base` (sin merge a `dev`). Versiones: Vite 8.4, React 19.3, TS 6, Vitest 5, ESLint 10, Tailwind 4.3, React Router 8 (paquete `react-router`, no `react-router-dom`), `@vitejs/plugin-react` 6 (compatible con Vite 8).
- `src/shared` copiado del backend @ `69e7293`; excluido de ESLint y Prettier, incluido en typecheck. El test del contrato está en `test/shared.test.ts`.
- `tsc -b` con proyectos `tsconfig.app.json` (src, test) y `tsconfig.node.json` (config); `build` = `tsc -b && vite build`.
- `apiFetch(path, { schema, method, body, token, headers, signal }, baseUrl?)` devuelve `{ data, status, idempotentReplay, headers }`. Errores `ApiError` (`status`, `code`, `retryAfter`, `details`); código `http_error` si el cuerpo de error no trae `error` (p. ej. 503 sin JSON). Abortos por `signal` se relanzan tal cual, no como `network_error`.
- `/health` devuelve 503 con JSON cuando la BD cae: el indicador lo trata como «API caída» (rojo).
- Tokens de color en `src/index.css` (`@theme`): surface, panel, line, ink, status-ok/warn/bad. No se usó shadcn/ui en esta fase (sin componentes aún).
- Pendiente: mover el aviso de la rama `main` vacía (solo plan + gitignore) si se quiere; revisar visualmente en navegador en Fase 2.
- Fase 2 hecha en `feature/puerta` (sin merge a `dev`). Paquetes nuevos: `dexie` 4.4, `dexie-react-hooks` 4.4 (`useLiveQuery`), `@zxing/browser` 0.2 + `@zxing/library` 0.23 (chunk aparte por `import()`), `fake-indexeddb` 6.2 (dev; cargado en `vitest.setup.ts`). Sin `vite-plugin-pwa`: SW propio.
- Código de la puerta en `src/gate/` (lógica, sin React salvo `hooks.ts`) y `src/routes/gate/` (UI). Tests de IndexedDB con `test/gate-helpers.ts` (`freshDb`, `makeDevice`).
- Dexie `syncpulse-gate` v1: `device` (fila única `id="self"`: token, baseUrl, publicKey, policy, gate, cursor, hlc, revoked, lastSyncAt, lastError), `tickets`, `scans` (índices state, ticketId, batchId), `batches` (`body` = JSON exacto del `SyncBatch`, attempts, lastError).
- Pareo: `gateId` obligatorio en la UI (un `ScanRecord` necesita puerta). Errores del servidor traducidos (`invalid_pairing_key`, `gate_not_found`, `event_not_found`, `pairing_disabled`, `too_many_attempts`, red). Desparear pide confirmación y avisa si hay pendientes.
- Veredicto (`verdict.ts`): orden QR_INVALIDO → DESCONOCIDO → REVOCADO → OTRA_ZONA (solo si `gate.zone`, compara con la zona del manifiesto) → YA_ESCANEADO → OK. YA_ESCANEADO = hay un escaneo local OK del boleto; **no aplica en `entry_exit`** (entra/sale por puertas distintas; decide el servidor). QR inválido o de otro evento **no se guarda** (no hay `ticketId` fiable); el resto sí, aunque sea rechazo local.
- Sync (`sync.ts`): lote = 200 `pending` en orden de `scanId` (uuidv7); se guarda el lote y se marcan `sending` en la misma transacción antes del POST; reintenta el **mismo** `body` y `Idempotency-Key = batchId`. Reintentables: red (status 0), 408, 429, 5xx (usa `Retry-After`, tope 5 min; si no, 1 s·2^n con jitter, tope 30 s), hasta 5 intentos por llamada; luego queda guardado (`retry_later`) y se reenvía igual en el siguiente disparo. 401 → `device.revoked` y se detiene. Otros 4xx → `failed` con `lastError` en el lote (bloquea la cola: revisar a mano). Un solo sync a la vez por base (promesa compartida), solo dentro de la pestaña.
- Disparadores (`hooks.ts`): manifiesto al montar, al volver la red y cada 60 s; sync al montar, al volver la red, tras cada escaneo y cada 15 s.
- SW: `sw/sw.template.js` + plugin `sw/plugin.ts` (emite `dist/sw.js` con la lista de precache y versión = hash del bundle). Navegación → `index.html` de caché (cache-first); assets cache-first; `/api`, `/health`, otros orígenes y no-GET pasan directo sin caché. Solo se registra en producción. `public/manifest.webmanifest` + `icon.svg`.
- Pendiente / riesgos: iconos PNG 192/512 para instalabilidad completa en algunos navegadores; probar en navegador real (cámara, sonido, offline con `vite preview`) — el backend no estaba levantado en esta sesión, así que no hubo prueba contra la API real; aviso de Vite por chunk principal > 500 kB (zod + dexie + router), valorar `codeSplitting`; tras actualizar el SW, una pestaña vieja no encuentra el chunk de zxing anterior hasta recargar.
- Fase 3 hecha en `feature/supervisor` (desde `feature/puerta`, sin merge a `dev`). Sin dependencias nuevas. Lógica en `src/supervisor/` (`session.ts`, `api.ts`, `usePolling.ts`, `chart.ts`) y UI en `src/routes/supervisor/`; `/supervisor` ya no usa `Placeholder`.
- Sesión: `{ adminKey, eventId }` en `sessionStorage["syncpulse.supervisor"]` validado con Zod al leer (corrupto → acceso). «Salir» lo borra. Cualquier 401 (stats, conflictos o resolver) borra la sesión y vuelve al acceso con aviso. La clave no se valida al entrar: lo hace la primera petición. El `Dashboard` se remonta por `key` al cambiar de sesión.
- Sondeo (`usePolling`): la siguiente petición se programa **al terminar** la anterior (nunca dos a la vez); «Actualizar» aborta la en curso con `AbortController`; pestaña oculta → aborta y pausa, visible → refresca al momento. Conserva los últimos datos ante error y muestra «Actualizado hh:mm:ss» + el error traducido (`describeError`). Stats **y** conflictos abiertos se sondean cada 5 s (los conflictos pueden aparecer en cualquier sync).
- Gráfico: `minuteSeries` suma `perMinute` de todas las puertas, rellena huecos con 0 y muestra como mucho 60 minutos terminando en el **último minuto con datos** (no en `generatedAt`, para que el seed antiguo se vea). SVG `role="img"` con `<title>`/`<desc>` (rango, total, pico) y `<title>` por barra.
- Resolver: cuerpo `{ decision }` + `note` solo si no está vacía (recortada, ≤ 500). 409 `already_resolved` / 404 `conflict_not_found` → aviso ámbar y refresco de la lista; éxito → mensaje en `role="status"` y refresco. `GET conflicts` de un evento inexistente devuelve lista vacía (el backend no da 404); stats sí da `event_not_found`.
- Tests: `test/supervisor-fixtures.ts` (stats y conflicto válidos según el contrato), `src/supervisor/*.test.ts` (sesión, serie, sondeo con timers falsos) y `src/routes/supervisor/SupervisorPage.test.tsx` (acceso/sessionStorage, 401, stats, aprobar con nota, denegar sin nota, 409).
- Pendiente / riesgos: no probado contra la API real (backend no levantado en esta sesión) ni revisado visualmente en navegador; sin desglose del gráfico por puerta (solo total); la tabla de dispositivos no muestra el nombre (el contrato de stats no lo incluye); los conflictos resueltos (`status=resolved|all`) no tienen vista.
- Fase 4 en `feature/cierre` (desde `feature/supervisor`, sin merge a `dev`, sin push). `@playwright/test` (solo chromium); `npm run test:e2e`, tests en `e2e/`, excluidos de Vitest y del CI (necesitan backend + Postgres).
- E2E: `globalSetup` hace `TRUNCATE events RESTART IDENTITY CASCADE` en el contenedor `syncpulse-db` (el `db:seed` del backend usa `ON CONFLICT DO NOTHING`, no reinicia) y luego `npm run postman:env` para sembrar y obtener los QR → **borra los datos de desarrollo del backend**. Frontend con build + preview en :4173 (incluye SW). Un worker, tests en orden (comparten BD).
- `ADMIN_KEY` no está en el `.env` del backend: `playwright.config.ts` usa `E2E_ADMIN_KEY` (clave local de pruebas, sobrescribible) y la pasa al backend que arranca; si ya hay uno en :3000 se reutiliza y debe tener esa clave.
- Escenarios: puerta gate-a (pareo, manifiesto, OK, ya escaneado, revocado, sync), puerta offline gate-b, supervisor con clave incorrecta, supervisor con stats + conflicto real `duplicate_gate` (gate-a/gate-b) aprobado con nota. gate-c es zona vip (QR del seed → OTRA_ZONA). Sin bugs del frontend contra la API real.
- Pendiente: E2E en CI; solo 3 QR del seed; cámara sin probar; aviso de chunk > 500 kB; merge `feature/*` → `dev`; commit del README del backend.
- Fase 7 hecha en `feature/redisenio-ui` (PR apilado sobre `feature/despliegue-vercel`). Deps nuevas: `lucide-react`, `@fontsource/fira-sans` (400/500/600) y `@fontsource/fira-code` (400/500), solo subconjunto `latin-*`, empaquetadas (offline). Tokens nuevos `panel-2`, `accent`, `--radius-card`, `--shadow-card`, animaciones `scan`/`pop`; foco ahora `accent`.
- Componentes en `src/components/ui/`: Button (+`buttonClasses` para enlaces), Card/CardHeader (+`cardClasses`), Badge, KpiCard (un solo `div` con `dt`/`dd`: los e2e filtran por `div`), Alert, EmptyState, PageHeader, TextField (+`fieldClasses`), `cn`.
- Shell: un único `<header>` con logo, `<nav aria-label="Principal">` y HealthIndicator (barra superior + nav inferior fija en móvil; sidebar fija en `lg`). Por eso `src/routes.test.tsx` (portada) ahora busca los enlaces dentro de `<main>` (la nav repite «Puerta»/«Supervisor»): único test tocado.
- PairForm: errores `invalid_pairing_key`, `event_not_found`, `gate_not_found`, `bad_url` salen junto a su campo; el resto en un Alert.
- Supervisor: cada panel conserva su `RefreshLine` bajo su encabezado (no se movió a la cabecera del Dashboard para no romper `h2 «Estadísticas»`). En `xl` los conflictos van en columna lateral.
- Pendiente: el estado del sistema en Inicio se resuelve con el HealthIndicator del shell; revisar visualmente el overlay de resultado y la cámara con un manifiesto/QR reales (sin backend no se pudo); e2e no ejecutados (necesitan backend); aviso de chunk > 500 kB sigue.
