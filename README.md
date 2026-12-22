# Crafters Horizon

**Your clearer view of money, work, and what comes next.**

Crafters Horizon is a bilingual personal-finance workspace from Crafters Corporation. It brings everyday money management into one place: track expenses, keep an eye on recurring subscriptions, plan monthly budgets, and review spending from a single dashboard. The web app is complemented by a desktop application built with Tauri.

> **Official links**
>
> - [Open Crafters Horizon](https://craftershorizon.pages.dev/)
> - [Explore plans](https://craftershorizon.pages.dev/products)
> - [Privacy policy](https://craftershorizon.pages.dev/privacy)
> - [Terms of service](https://craftershorizon.pages.dev/terms)

## At a glance

- **One personal-finance workspace:** a dashboard for recent activity, spending, budgets, and upcoming recurring payments.
- **Expense tracking:** add, edit, and remove transactions; organize them by merchant, category, date, and currency.
- **Subscription tracking:** keep renewal dates and recurring costs visible, and mark payments as renewed.
- **Monthly budgets:** set category limits and follow spending projections against each budget.
- **Receipt scanning:** eligible plans can extract merchant, total, currency, category, date, and whether the receipt represents a subscription or a transaction. Users review the result before it is routed to the corresponding finance section.
- **Reports:** export financial information in CSV or PDF when available on the account's plan.
- **Multiple currencies:** choose a preferred currency and view converted amounts using the rates supplied by the API.
- **Bilingual interface:** switch between English and Spanish.
- **Personal preferences:** configure language, theme, currency, and date presentation.
- **Account and billing:** create an account, sign in, update a password, and manage plan and billing information.
- **Desktop companion:** a resizable Tauri window packages the web experience for desktop platforms.

## Product links

| Page | Link |
| --- | --- |
| Main application | [craftershorizon.pages.dev](https://craftershorizon.pages.dev/) |
| Plans and pricing | [craftershorizon.pages.dev/products](https://craftershorizon.pages.dev/products) |
| Privacy policy | [craftershorizon.pages.dev/privacy](https://craftershorizon.pages.dev/privacy) |
| Terms of service | [craftershorizon.pages.dev/terms](https://craftershorizon.pages.dev/terms) |

Plan names and features are presented in the product and may change. Check the [plans page](https://craftershorizon.pages.dev/products) for current availability and pricing.

## How it fits together

This repository contains the Crafters Horizon web client and its Tauri desktop wrapper. The Next.js application is configured for static export. Account, finance, currency-rate, receipt-scanning, and billing requests are sent to the deployed Cloudflare Worker API:

- **Application:** [https://craftershorizon.pages.dev](https://craftershorizon.pages.dev)
- **API base URL:** [https://craftershorizon.ripdeath56.workers.dev](https://craftershorizon.ripdeath56.workers.dev)

The Worker is a separately deployed service and its source is not stored in this repository. The app's API client is in `lib/auth-client.ts` and `lib/finance-client.ts`. Do not add Worker secrets, account credentials, or private signing keys to this repository.

## Technology

- [Next.js](https://nextjs.org/) 16 with the App Router and static export
- [React](https://react.dev/) 19 and [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) 4
- [SWR](https://swr.vercel.app/) for client-side data synchronization
- [Tauri](https://tauri.app/) 2 for the desktop application
- [Lucide](https://lucide.dev/) icons and [Framer Motion](https://motion.dev/) animations
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/) through the deployed API for receipt scanning

## Repository layout

```text
app/                 Next.js App Router entry point, layout, and global styles
components/          Authentication, finance, billing, and settings UI
lib/                 API clients, currency helpers, and shared utilities
src/config/          Plan rules used by the client
src/locales/         English and Spanish interface strings
src-tauri/           Tauri desktop application configuration and Rust entry points
public/              Brand assets, icons, and static files
```

## Run the web app locally

### Requirements

- Node.js compatible with Next.js 16
- pnpm (the repository declares its package manager in `package.json`)

### Install and start

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production static export

```bash
pnpm build
```

Next.js is configured with `output: 'export'`; the static site is generated in `out/`. The app depends on the deployed API for account and finance operations, so those features require the API service to be available.

### Desktop application

The Tauri wrapper is configured in `src-tauri/`. To run it locally, install the prerequisites for Tauri 2 on your operating system, then use:

```bash
pnpm exec tauri dev
```

To package a desktop build:

```bash
pnpm exec tauri build
```

Tauri's platform-specific setup and system dependencies are documented in the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/).

## Main areas of the app

### Dashboard

The dashboard summarizes the user's finance activity and offers shortcuts into the finance workspace, receipt scanner, and plan information.

### Finance workspace

- Review and manage expenses.
- Create subscriptions and see their next billing dates.
- Create category budgets and compare them with projected spending.
- Export supported reports to CSV or PDF, subject to plan availability.

### Receipt scanner

The scanner sends a receipt image to the API. The returned JSON classifies the result as a `transaction` or `subscription`; users can review and correct the classification before saving. Transactions are added to expenses, while subscriptions are saved with a billing cycle and next-renewal date in the subscriptions section. This extraction is an assistive feature; users should verify all details against the original receipt.

### Account, preferences, and plans

The application includes account registration and sign-in, password updates, English and Spanish, light/system/dark appearance preferences, currency selection, and plan/billing screens.

## Plans

Crafters Horizon currently defines a free tier and paid finance tiers:

- Free Trial Tier
- Finance Starter
- Finance Pro
- Finance Plus
- Finance Max

Plan limits and access to features such as receipt scanning and exports are enforced by the API. Refer to the live [plans page](https://craftershorizon.pages.dev/products) for current prices, billing cycles, and eligibility; do not rely on values copied into documentation or a local build.

## Privacy and security

Financial records and account features are intended for the signed-in user. Please review the current [Privacy Policy](https://craftershorizon.pages.dev/privacy) and [Terms of Service](https://craftershorizon.pages.dev/terms) before using the service. Keep passwords and credentials private, and never commit API keys, webhook secrets, access tokens, or personal financial data.

The receipt scanner can make mistakes. Always check extracted values before saving a transaction. For account, data-retention, or billing questions, use the official product and policy pages linked above.

## Development notes

- The browser app and desktop app share the Next.js frontend.
- Static assets and brand files live in `public/`.
- Client-facing plan configuration is in `src/config/planRules.ts`; authoritative access control is enforced by the API.
- API request and response types are maintained in `lib/`.
- The interface strings are maintained in `src/locales/en.json` and `src/locales/es.json`.
- The repository currently defines `dev`, `build`, and `start` scripts in `package.json`.

## License

Crafters Horizon is proprietary software owned by Crafters Corporation. All rights are reserved. See [LICENSE](./LICENSE) for the applicable notice. No license to copy, redistribute, modify, or commercially use this code is granted without prior written permission.

---

# Crafters Horizon (Español)

**Una visión más clara de tu dinero, tu trabajo y lo que viene.**

Crafters Horizon es un espacio de finanzas personales bilingüe de Crafters Corporation. Reúne herramientas para registrar gastos, controlar suscripciones recurrentes, crear presupuestos mensuales y revisar la actividad financiera desde un panel. La aplicación web también cuenta con una versión de escritorio basada en Tauri.

## Enlaces oficiales

- [Abrir Crafters Horizon](https://craftershorizon.pages.dev/)
- [Planes y precios](https://craftershorizon.pages.dev/products)
- [Política de privacidad](https://craftershorizon.pages.dev/privacy)
- [Términos del servicio](https://craftershorizon.pages.dev/terms)

## Funciones principales

- Panel con actividad financiera, gastos recientes, presupuestos y próximos cobros.
- Registro, edición y eliminación de gastos, con comercio, categoría, fecha y moneda.
- Seguimiento de suscripciones y fechas de renovación.
- Presupuestos mensuales por categoría y proyecciones de gasto.
- Escaneo asistido por IA que extrae datos e identifica si el recibo corresponde a una transacción o suscripción; el usuario puede revisar el resultado antes de guardarlo en la sección correspondiente.
- Exportación de informes CSV y PDF cuando el plan lo permite.
- Conversión y visualización de monedas con tasas proporcionadas por la API.
- Interfaz en inglés y español, con preferencias de tema, idioma y moneda.
- Registro e inicio de sesión, actualización de contraseña y administración de planes.
- Aplicación de escritorio con ventana redimensionable, creada con Tauri.

## Arquitectura

Este repositorio contiene el cliente web Next.js y el wrapper de escritorio Tauri. El proyecto exporta un sitio estático; las funciones de cuenta, finanzas, tasas de cambio, escaneo de recibos y facturación se conectan con una API de Cloudflare Workers desplegada por separado:

- **Sitio:** [https://craftershorizon.pages.dev](https://craftershorizon.pages.dev)
- **API:** [https://craftershorizon.ripdeath56.workers.dev](https://craftershorizon.ripdeath56.workers.dev)

El código fuente del Worker no está en este repositorio. Los clientes de API están en `lib/auth-client.ts` y `lib/finance-client.ts`. No guardes secretos ni credenciales en el código del frontend.

## Desarrollo local

Requisitos: Node.js compatible con Next.js 16 y pnpm.

```bash
pnpm install
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). Para generar la exportación estática:

```bash
pnpm build
```

Para ejecutar la aplicación de escritorio, instala primero los requisitos de Tauri 2 para tu sistema operativo y luego ejecuta:

```bash
pnpm exec tauri dev
```

Consulta la [guía oficial de requisitos de Tauri](https://tauri.app/start/prerequisites/).

## Privacidad y licencia

Antes de usar el servicio, consulta la [Política de privacidad](https://craftershorizon.pages.dev/privacy) y los [Términos del servicio](https://craftershorizon.pages.dev/terms). Verifica los datos y la clasificación del escáner antes de guardar; las transacciones van a gastos y las suscripciones requieren ciclo y próxima fecha de renovación.

El software es propietario de Crafters Corporation. Todos los derechos están reservados; consulta [LICENSE](./LICENSE). No se autoriza copiar, redistribuir, modificar ni usar comercialmente este código sin permiso previo por escrito.
