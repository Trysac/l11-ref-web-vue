# Aforo Web · Vue (L11)

[English](README.md)

> **El contrato aún no es público.** Vive con su suite de conformidad en `r1-aforo-spec`, por ahora un repositorio
> privado: sus enlaces dan 404, y los comandos que lo descargan (`make setup`, los perfiles de conformidad) solo
> le funcionan al dueño. Los resultados de abajo salen de corridas locales, con su evidencia en este repositorio.

![Agenda de Aforo, tema claro, escritorio](docs/img/preview.png)

<p>
  <img src="docs/img/screens/dark-desktop-agenda.png" alt="Agenda, tema oscuro, escritorio" width="49%">
  <img src="docs/img/screens/light-desktop-staff.png" alt="Panel de staff, tema claro, escritorio" width="49%">
</p>
<p>
  <img src="docs/img/screens/light-mobile-event.png" alt="Detalle de evento en un teléfono, tema claro" width="32%">
  <img src="docs/img/screens/dark-mobile-agenda.png" alt="Agenda en un teléfono, tema oscuro" width="32%">
</p>

El gemelo en Vue de los clientes de referencia de [Aforo](https://github.com/Trysac/r1-aforo-spec)
en React ([L09](https://github.com/Trysac/l09-ref-web-react)) y Angular
([L10](https://github.com/Trysac/l10-ref-web-angular)): una web de reservas para eventos con aforo
limitado. Mismas pantallas, rutas, `data-testid`, roles ARIA y textos, y la misma suite E2E
compartida (`@aforo/e2e`), superada **sin ningún cambio en la suite**. Muestra Vue como se escribe en
2026: componentes de un solo archivo con `<script setup>`, composables, Pinia solo para la sesión y
TanStack Query para el estado del servidor.

## Resultados

**Conforme con la spec de Aforo 2.x** · spec `Trysac/r1-aforo-spec` v2.0.2, commit `4a81305` fijado
en [`spec/SOURCE`](spec/SOURCE).

| Comprobación | Resultado |
| --- | --- |
| Suite E2E compartida `@aforo/e2e` (28 escenarios × chromium-desktop, chromium-mobile) | 56/56 contra el oráculo de referencia de la spec; 0 cambios en la suite ([evidencia](evidence/2026-11-30/e2e-summary.json)) |
| Contrato de UI | los 101 `data-testid` y las 10 rutas presentes |
| Tests unitarios y de componentes (Vitest + Vue Test Utils + MSW) | 87 en verde; cobertura 92,8 % de sentencias |
| JS inicial (gzip) | 79,7 KB; techo común ≤ 125 KB, objetivo de la ficha de 75 KB no alcanzado por 4,7 KB (L09 React: 116,6 KB, L10 Angular: 124,2 KB) ([evidencia](evidence/2026-11-30/bundle.json)) |
| Lighthouse 13, móvil, mediana de 3 (`/login`, `/agenda`) | 99 / 100 / 100 / 100 en `/login` (LCP 0,76 s, CLS 0), 100 en todas las categorías en `/agenda`; escritorio 100 en todas ([evidencia](evidence/2026-11-30/lighthouse.json)) |
| Pantallas: 72 estados (9 páginas × claro/oscuro × 375, 768, 1366, 1440 px) | 0 violaciones de axe, 0 desbordamientos horizontales ([evidencia](evidence/2026-11-30/screens/report.json)) |

Los tests detectaron tres defectos que se corrigieron durante la construcción: recargar justo después
de abrir las entregas de un webhook volvía a la lista (E2E-022: la ruta esperaba una tarea antes de
confirmar su URL), iniciar sesión sobre una sesión reanudada dejaba al usuario anterior en la cabecera,
y el enlace de salto dejaba de ser la primera parada de Tab al cargar. El oráculo corre en modo test
con reloj fijo.

## Inicio rápido

```sh
npm ci
./make dev                 # modo mock (MSW en el navegador) en http://127.0.0.1:21100
```

Sin Git Bash, usa `.\make.cmd <target>` en PowerShell; `./make help` lista todos los targets. Entra
con cualquier usuario de la semilla, por ejemplo `ava@aforo.example` (owner), y la contraseña pública
de demo de la semilla `Aforo-Demo-2027!` (datos sintéticos).

**Venv del oráculo, una vez.** `./make e2e` y `./make oracle` esperan un checkout de `r1-aforo-spec`
junto a este repositorio y un entorno virtual de Python 3.12 o 3.13 en `../.venvs/aforo-oracle`:

```sh
python -m venv ../.venvs/aforo-oracle
../.venvs/aforo-oracle/Scripts/pip install -e ../r1-aforo-spec    # Windows
../.venvs/aforo-oracle/bin/pip install -e ../r1-aforo-spec        # Linux, macOS
```

Puertos: dev 21100, preview 21173, oráculo 21180 (`AFORO_API_URL` cambia el destino del proxy;
`WEB_PORT=4173 ./make up` para el arnés del marcador).

## Arquitectura

Ver el diagrama y la tabla de carpetas en el [README en inglés](README.md#architecture). En resumen:
rutas perezosas con vue-router 5 y un guard de sesión; pantallas como SFC con `<script setup>`;
TanStack Query con los composables `useEtagResource`, `usePolling` y `useIdempotentMutation`; un
cliente `openapi-fetch` sobre tipos generados de la OpenAPI vendorizada; MSW en modo mock y el proxy
de `vite preview` en modo proxy.

## React ↔ Vue

| Aquí (Vue 3.5) | React (L09) |
| --- | --- |
| SFC con `<script setup>` | Componentes función con JSX |
| `ref`, `computed`, `watch` | `useState`, `useMemo`, `useEffect` |
| Composables (`useIdempotentMutation`, `useEtagResource`, `usePolling`, `useProblem`) | Hooks propios para los mismos comportamientos |
| `@tanstack/vue-query` | `@tanstack/react-query` |
| Store `session` de Pinia, memoria primero | Store de sesión a nivel de módulo |
| vue-router 5, guard `beforeEach`, rutas `() => import()` | TanStack Router con rutas perezosas |
| VeeValidate + JSON Schemas de la spec compilados con Ajv | react-hook-form + validadores Ajv |
| vue-i18n (Composition API, build runtime, compilador apto para CSP) | Catálogos i18n de la spec |
| `@tanstack/vue-table`, `@tanstack/vue-virtual` | `@tanstack/react-table`, `@tanstack/react-virtual` |
| Directiva `v-testid` | Props `data-testid` |

## Concurrencia

- **Reserva idempotente.** `useIdempotentMutation` mantiene una `Idempotency-Key` por intención y la
  reenvía al reintentar tras un error de red o 5xx.
- **Vista de conflicto 412.** Las ediciones envían `If-Match`; con `412` el editor muestra la versión
  del servidor junto a los cambios del usuario.
- **Sondeo con ETag.** La disponibilidad se recarga cada 10 s con `If-None-Match` y se pausa con la
  pestaña oculta.
- **Refresh de una sola vuelta.** Los `401` simultáneos comparten una rotación; entre pestañas, un
  Web Lock y un `BroadcastChannel` (ADR-0003).

## Decisiones

Doce ADR en [`docs/adr/`](docs/adr/); las revisables por el dueño son 0003 (tokens), 0004
(versiones) y 0011 (npm).

## Validación local y despliegue

Sin Docker ni CI alojada: `./make ci` (formato, lint, tipos, tests con cobertura, sincronía de spec,
contrato de test-ids, seguridad, gitleaks, `npm audit`, licencias), `./make e2e` y `./make lighthouse`.
Cada ejecución añade una línea a `devlog/ci.jsonl`. La demo está pensada para Cloudflare Pages en modo
mock (`./make deploy`).

## Cómo se construyó

Lo construyó un agente de IA (Claude Code, modelo `claude-opus-5-5`) bajo el protocolo del
portafolio, que registra sesiones, errores y fases en [`devlog/`](devlog/); `./make report` genera
[`docs/development-report.md`](docs/development-report.md). Tests primero (commits RED antes de
GREEN). Las tres revisiones están en [`docs/reviews/`](docs/reviews/); las escribió la propia sesión
constructora, así que no son revisiones independientes.

## Limitaciones

- La demo aún no está desplegada: el proyecto de Cloudflare Pages es una acción del dueño
  ([`docs/handoff/miguel-checklist.md`](docs/handoff/miguel-checklist.md)).
- El mock de MSW es una demo; la conformidad se mide contra el oráculo.
- JS inicial de 79,7 KB gzip: dentro del techo de 125 KB, por encima del objetivo de 75 KB.
- Los tokens viven en memoria y se reflejan en `sessionStorage` por pestaña (ADR-0003).
- Los comandos de verificación F001–F012 de `feature_list.json` apuntan a rutas de test que no existen
  en esta estructura; quedan sin marcar hasta que el dueño apruebe reescribirlos.

## Licencia

[MIT](LICENSE).
