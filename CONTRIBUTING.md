# Cómo contribuir

## Ramas (Gitflow ligero)

```
main ← dev ← feature/* | fix/* | chore/*
```

- `main`: versiones estables. Solo recibe PR desde `dev`; cada merge lleva un tag `v0.x.0`.
- `dev`: integración. Toda rama de trabajo sale de `dev` y vuelve a `dev` por PR.
- `main` y `dev` están protegidas: solo se entra por PR. Antes de abrirlo, ejecuta en local `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.

Las ramas se nombran por lo que construyen, no por número de fase:

| Tipo        | Ejemplos                                                  |
| ----------- | --------------------------------------------------------- |
| `feature/*` | `feature/base`, `feature/puerta`, `feature/supervisor`    |
| `fix/*`     | `fix/<qué-arregla>`, p. ej. `fix/reintento-lote-tras-401` |
| `chore/*`   | `chore/<qué>`, p. ej. `chore/flujo-de-trabajo`            |

## Flujo

```bash
git switch dev && git pull
git switch -c feature/puerta
# ... commits ...
npm run lint && npm run typecheck && npm test && npm run build
git push -u origin feature/puerta   # y abre un PR hacia dev
```

Release: PR `dev` → `main`, merge y `git tag v0.x.0 && git push --tags`.

## Contrato con el backend

Los esquemas y utilidades compartidas (`src/shared`) son una copia de `packages/shared` de [syncpulse_backend](https://github.com/mrDesing502/syncpulse_backend). No se editan a mano: con el backend clonado al lado (`../syncpulse`, o la ruta en `SYNCPULSE_BACKEND`), ejecuta `npm run sync:shared` y commitea el resultado junto con el cambio que lo necesite.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/es/) en español: `feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`, `ci:`.

```
feat: pantalla de pareo de la puerta
fix: reintento del lote con el mismo cuerpo
```

## Antes de abrir el PR

- `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en verde.
- `docs/PLAN.md` actualizado.
- Rellena la plantilla del PR.
