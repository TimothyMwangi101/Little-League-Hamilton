# Little League Hamilton 

Little League Hamilton  aims to help beginners find people to play casual sports with in Hamilton. The project covers basketball, baseball, football, soccer, bocce, and tennis, and provides a map of city-owned parks in Downtown Hamilton and Hamilton Mountain. Its planned features include park and sport details, match discovery and directions, team formation, match scheduling, player statistics, and dashboards for recent and upcoming matches.

**Live site:** [Little League Hamilton](https://littleleaguehamilton.com/)

Park and sports-field data is provided under the [City of Hamilton Open Data Licence](https://open.hamilton.ca/datasets/SpatialSolutions::park-sports-fields/about).

## Project structure

| Directory | Description |
| --- | --- |
| `docs/` | Project requirements, ERD diagrams, and UI mockups. |
| `shared/` | Node.js API and database workspace. See the [server README](./shared/README.md) for setup and details. |
| `ui/` | React web client workspace. See the [UI README](./ui/README.md) for setup and details. |
| `Raw Park Data/` | Source park geodata and a script for filtering it. |

The UI and server are managed as npm workspaces from the repository root.

## Requirements

- Node.js 26.x
- npm

## Getting started

Install dependencies from the repository root:

```sh
npm install
```

Configure the environment variables described in the [server README](./shared/README.md) and [UI README](./ui/README.md), then start the server and UI in separate terminals:

```sh
npm run dev:server
npm run dev:ui
```

Other root commands:

| Command | Description |
| --- | --- |
| `npm run build` | Build the server and UI. |
| `npm run lint` | Lint the server and UI. |
| `npm run lint:fix` | Apply automatic lint fixes in both workspaces. |

## Deployment

The [Railway configuration](./railway.json) builds with `npm run build`, starts with `npm run start`, checks `/api` for health, and restarts the service on failure.

**Startup note:** `npm run start` is not currently defined in the root `package.json`; the start script is defined in `shared` which railway runs automatically.