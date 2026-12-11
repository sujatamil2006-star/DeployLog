# DeployLog

**Deployment and Incident Management Platform** built with the MERN stack for small DevOps and engineering teams.

---

## 1. Project Description

DeployLog is a centralized web-based platform for tracking software deployments, monitoring deployment outcomes, managing service health, coordinating incident response, recording chronological investigation timelines, and analyzing operational reliability metrics.

---

## 2. Problem Statement

Development and operations teams frequently lose visibility across disconnected spreadsheets, chat threads, and CI logs when tracking:
- Which version was deployed to which environment and by whom
- Which deployments failed or rolled back and why
- Which services are currently degraded or experiencing outages
- How incidents progressed from detection to resolution and what investigation steps were taken

DeployLog unifies service registries, deployment logs, incident workflows, investigation timelines, and real-time reliability analytics inside one role-aware dashboard.

---

## 3. Features

### Authentication & Role-Based Access Control (RBAC)
- JWT-based stateless authentication (`Bearer` token) with `bcryptjs` password hashing (12 salt rounds)
- Public registration assigns the `ENGINEER` role by default (no self-escalation to `ADMIN`)
- Auth endpoint rate limiting (`25` requests per 15 minutes outside tests)
- **ADMIN**: Manage user roles, create/edit/deactivate services, view all deployments, assign/update/resolve incidents, and view analytics
- **ENGINEER**: View active services, record deployments, view deployment history, create incidents, add investigation timeline notes, and update/resolve incidents they reported or are assigned to

### Service Management
- Register services across `development`, `staging`, and `production` environments
- Track service health (`healthy`, `warning`, `critical`), owner/team, and timestamps
- Prevent duplicate active service names (case-insensitive) within the same environment via service-layer checks and a MongoDB partial unique index
- Soft-deactivate services while preserving historical deployments and incidents
- Per-service **Reliability Scorecard** (deployment success rate, total deployments, open/total incidents, and service MTTR)

### Deployment Management
- Record `SUCCESS`, `FAILED`, and `ROLLED_BACK` deployments with version, optional commit ID, notes, and mandatory failure reason on `FAILED`
- Filter by service, environment, outcome, and search by version or commit ID
- Export filtered deployments to CSV (`Export CSV`) with RFC-style quote escaping
- Explicit **Service-Health Transition Rules**:
  - `FAILED` in `production` escalates service health to `critical`; `FAILED` in non-production degrades `healthy` -> `warning` and `warning` -> `critical`
  - `ROLLED_BACK` transitions a `healthy` service to `warning` for verification
  - `SUCCESS` **never** automatically marks a `warning` or `critical` service as `healthy` — manual verification or incident resolution is required
- Emits a clear failure warning identifying the affected service with a one-click option to create a linked incident

### Incident Management & Investigation Timeline
- Create incidents linked to a service and optional failed deployment with severity (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) and status (`OPEN`, `INVESTIGATING`, `RESOLVED`)
- Prominent display of active `OPEN` and `INVESTIGATING` incidents
- Separate `IncidentEvents` collection preserving immutable chronological history (`CREATED`, `NOTE`, `STATUS_CHANGE`, `ASSIGNMENT`, `SEVERITY_CHANGE`, `RESOLVED`)
- One-click **Export Post-Mortem (`.md`)** generating a Markdown report with incident metadata, resolution duration, and chronological timeline

### Dashboard & Analytics
- Real-time KPI cards backed by MongoDB queries and aggregations (with optional `30s` / `60s` **Auto-Refresh** polling):
  1. Total active services
  2. Total deployments (plus rolled-back deployments tracked separately)
  3. Successful deployments
  4. Failed deployments
  5. Open / active incidents
  6. Critical incidents
  7. Deployment Failure Rate: `(Failed Deployments / Total Deployments) × 100`
  8. Mean Time To Resolve (MTTR): `Sum(resolvedAt - openedAt) / Resolved Incidents`, formatted in hours and minutes (`Xh Ym`)
- Interactive Recharts v3 visualizations:
  - Deployments per day (Area chart)
  - Successful vs. failed deployments per day (Bar chart)
  - Deployment outcomes distribution (Donut chart)
  - Incident severity distribution (Bar chart)
  - Incident status distribution (Donut chart)
- Recent activity feeds for latest deployments, latest incidents, and recent investigation events

---

## 4. Technologies

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, JavaScript (ESM), React Router 7, Axios, Tailwind CSS v4, Recharts v3, Lucide React |
| **Backend** | Node.js, Express.js 4, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `helmet`, `cors`, `express-rate-limit`, `morgan` |
| **Database** | MongoDB Atlas / MongoDB |
| **Testing & Tooling** | Vitest, Supertest, Postman, Git, GitHub, VS Code, CodeZero (`frigga.code0`) |

---

## 5. Architecture Diagram

```mermaid
flowchart LR
  User["Engineer / Admin Browser"] -->|"HTTPS / REST + JWT"| Client["React + Vite + Tailwind UI"]
  Client -->|"Axios (/api/*)"| Middleware["Express Middleware (Helmet, CORS, Sanitizer, Rate Limit, JWT Protect, RBAC)"]
  Middleware --> Modules["Modular Monolith Services (auth, services, deployments, incidents, dashboard)"]
  Modules -->|"Mongoose ODM"| DB[("MongoDB Atlas: Users, Services, Deployments, Incidents, IncidentEvents")]
```

### Authentication Design
1. Users register (`POST /api/auth/register`) or log in (`POST /api/auth/login`). Passwords are hashed using `bcryptjs` (`12` rounds) and stored with `select: false` on the Mongoose `User` schema.
2. On login/registration, the backend signs a JWT (`{ sub: userId, role }`) using `JWT_SECRET` and expiration `JWT_EXPIRES_IN`.
3. The React frontend attaches `Authorization: Bearer <token>` via an Axios request interceptor and validates active sessions on load via `GET /api/auth/me`.
4. Protected backend routes run `protect` (verifies JWT signature and checks active user in MongoDB) followed by `authorize('ADMIN')` or service-layer ownership checks where required.

---

## 6. Project Folder Structure

```text
DeployLog/
├── client/
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.jsx
│   │   │   └── router.jsx
│   │   ├── components/
│   │   │   ├── ConfirmDialog.jsx
│   │   │   ├── Layout.jsx
│   │   │   ├── NotificationBanner.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── StatusBadge.jsx
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── deployments/
│   │   │   ├── incidents/
│   │   │   └── services/
│   │   ├── hooks/
│   │   │   └── useAuth.js
│   │   ├── lib/
│   │   │   └── api.js
│   │   ├── styles/
│   │   │   └── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   ├── errorHandler.js
│   │   │   ├── notFound.js
│   │   │   ├── rateLimiter.js
│   │   │   ├── sanitizeInput.js
│   │   │   └── validateRequest.js
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── deployments/
│   │   │   ├── incidents/
│   │   │   └── services/
│   │   ├── utils/
│   │   │   ├── ApiError.js
│   │   │   ├── apiResponse.js
│   │   │   ├── asyncHandler.js
│   │   │   ├── duration.js
│   │   │   └── seedUsers.js
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   ├── helpers/
│   │   │   ├── testDb.js
│   │   │   └── vitestSetup.mjs
│   │   ├── DeployLog.postman_collection.json
│   │   ├── auth.test.js
│   │   ├── dashboard.test.js
│   │   ├── deployments.test.js
│   │   ├── health.test.js
│   │   ├── incidents.test.js
│   │   ├── models.test.js
│   │   ├── security.test.js
│   │   └── services.test.js
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.mjs
├── screenshots/
├── .gitignore
└── README.md
```

---

## 7. MongoDB Data Model

1. **`Users`** (`server/src/modules/auth/user.model.js`)
   - Stores `name`, unique lowercase `email`, hashed `password` (`select: false`), `role` (`ADMIN` | `ENGINEER`), `isActive`, and timestamps.
2. **`Services`** (`server/src/modules/services/service.model.js`)
   - Stores `name`, `normalizedName`, `description`, `environment` (`development` | `staging` | `production`), `healthStatus` (`healthy` | `warning` | `critical`), `ownerTeam`, `isActive`, `createdBy` (`User` ref), and timestamps.
   - Uses a partial unique index `{ normalizedName: 1, environment: 1 }` with `{ isActive: true }` to prevent duplicate active service names per environment.
3. **`Deployments`** (`server/src/modules/deployments/deployment.model.js`)
   - References `service` (`Service`) and `deployedBy` (`User`), plus `version`, optional `commitId`, `environment`, `outcome` (`SUCCESS` | `FAILED` | `ROLLED_BACK`), `deployedAt`, `notes`, and `failureReason` (required when `outcome === 'FAILED'`).
4. **`Incidents`** (`server/src/modules/incidents/incident.model.js`)
   - References `service` (`Service`), optional `deployment` (`Deployment`), `reporter` (`User`), optional `assignee` (`User`), plus `title`, `description`, `severity` (`LOW` | `MEDIUM` | `HIGH` | `CRITICAL`), `status` (`OPEN` | `INVESTIGATING` | `RESOLVED`), `openedAt`, `resolvedAt`, and `resolutionSummary`.
5. **`IncidentEvents`** (`server/src/modules/incidents/incidentEvent.model.js`)
   - References `incident` (`Incident`) and `user` (`User`), storing `eventType` (`CREATED` | `NOTE` | `STATUS_CHANGE` | `ASSIGNMENT` | `SEVERITY_CHANGE` | `RESOLVED`), `note`, optional `metadata`, and `timestamp` indexed chronologically by `{ incident: 1, timestamp: 1 }`.

---

## 8. API Endpoint Documentation

All responses follow a consistent JSON structure:
- Success: `{ "success": true, "message": "...", "data": ..., "meta": ... }`
- Error: `{ "success": false, "message": "...", "errors": [...] }`

### Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verify API server status |

### Authentication & Users
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register a new `ENGINEER` account |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate and receive JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Get current authenticated user profile |
| `GET` | `/api/users` | `ADMIN` | List users with search, role filter, and pagination |
| `PUT` | `/api/users/:id/role` | `ADMIN` | Update a user's role (`ADMIN` / `ENGINEER`) |

### Services
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/services` | Bearer JWT | Search, filter (`environment`, `healthStatus`), and paginate services |
| `POST` | `/api/services` | `ADMIN` | Register a new service |
| `GET` | `/api/services/:id` | Bearer JWT | Get service details, recent deployments, and active incidents |
| `PUT` | `/api/services/:id` | `ADMIN` | Update service details or health status |
| `DELETE` | `/api/services/:id` | `ADMIN` | Soft-deactivate a service (`isActive = false`) |

### Deployments
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/deployments` | Bearer JWT | Filter (`service`, `environment`, `outcome`), search (`version`, `commitId`), paginate |
| `POST` | `/api/deployments` | Bearer JWT | Record a deployment and apply service-health transition rules |
| `GET` | `/api/deployments/:id` | Bearer JWT | Get deployment details and linked incidents |

### Incidents & Investigation Timeline
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/incidents` | Bearer JWT | Filter (`severity`, `status`, `service`, `assignee`) and search incidents |
| `POST` | `/api/incidents` | Bearer JWT | Open a new incident and create initial `CREATED` timeline event |
| `GET` | `/api/incidents/:id` | Bearer JWT | Get incident details and chronological timeline |
| `PUT` | `/api/incidents/:id` | `ADMIN` or Reporter/Assignee | Update severity, status, or (Admin-only) assignee; logs timeline events |
| `PUT` | `/api/incidents/:id/resolve` | `ADMIN` or Reporter/Assignee | Mark incident `RESOLVED`, set `resolvedAt`, log `RESOLVED` event |
| `GET` | `/api/incidents/:id/timeline` | Bearer JWT | Fetch chronological `IncidentEvents` |
| `POST` | `/api/incidents/:id/timeline` | Bearer JWT | Append an investigation `NOTE` to the timeline |

### Dashboard & Analytics
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/stats` | Bearer JWT | KPI summary (`failureRate`, `rollbackRate`, `mttr`, counts) |
| `GET` | `/api/dashboard/deployments` | Bearer JWT | Daily deployment trends, outcome distribution, latest deployments |
| `GET` | `/api/dashboard/incidents` | Bearer JWT | Severity/status distributions, latest incidents, recent timeline events |

---

## 9. Installation Instructions

1. **Clone the repository**
   ```bash
   git clone <your-github-repo-url>
   cd DeployLog
   ```

2. **Install backend dependencies**
   ```bash
   npm --prefix server install
   ```

3. **Install frontend dependencies**
   ```bash
   npm --prefix client install
   ```

---

## 10. Environment Setup

Create `server/.env` from [server/.env.example](server/.env.example):
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/deploylog?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret_string
JWT_EXPIRES_IN=1d
```

Create `client/.env` from [client/.env.example](client/.env.example):
```env
VITE_API_URL=http://localhost:5000/api
```

> **Security Note**: `.env` files are excluded in `.gitignore`. Never commit real database URIs, passwords, or JWT secrets.

---

## 11. Running Instructions

1. **Optional — Seed an initial ADMIN account** (requires valid `MONGO_URI` in `server/.env`):
   ```bash
   npm --prefix server run seed
   ```
   *(You can override `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` via environment variables.)*

2. **Start the backend API server**
   ```bash
   npm --prefix server run dev
   ```

3. **Start the frontend Vite dev server** (in a second terminal)
   ```bash
   npm --prefix client run dev
   ```

4. Open `http://localhost:5173` in your browser.

---

## 12. Testing Instructions

### Automated Backend Tests (Vitest + Supertest)
Run all 8 backend test suites (`38` tests covering health, Mongoose schemas, auth/RBAC, services, deployments, incidents/timeline, dashboard analytics, and security controls):
```bash
npm --prefix server test
```

### Frontend Production Build Verification
```bash
npm --prefix client run build
```

### Manual Postman Testing
1. Import [server/tests/DeployLog.postman_collection.json](server/tests/DeployLog.postman_collection.json) into Postman.
2. Start the backend server (`npm --prefix server run dev`) connected to your MongoDB Atlas cluster.
3. Run **Auth -> Login** (or **Register Engineer**) and copy the returned JWT into the collection `token` variable.
4. Execute **Services -> Create Service**, save the returned `_id` into `serviceId`, then test **Deployments -> Record Failed Deployment**, **Incidents -> Create Incident**, **Add Timeline Note**, **Resolve Incident**, and **Dashboard** endpoints.

---

## 13. Screenshots

### Login
![Login Screen](screenshots/01-login.jpg)

### Operations Dashboard & Analytics
![Operations Dashboard](screenshots/02-dashboard.jpg)

### Services Registry
![Services Registry](screenshots/03-services.png)

### Deployment History & CSV Export
![Deployment History](screenshots/04-deployments.png)

### Incidents Overview
![Incidents Overview](screenshots/05-incidents.png)

### Incident Details & Investigation Timeline
![Incident Details and Investigation Timeline](screenshots/06-incident-timeline.png)

---

## 14. Demonstration Video

- **Demo Video Link**: `[Add walkthrough video link here]`

---

## 15. AI Development Experience – CodeZero

Documented below are 4 genuine development activities completed using the **CodeZero (`frigga.code0`) VS Code extension** during the development and verification of DeployLog:

### Activity 1 — Application Architecture & Security Planning
1. **Development task**: Plan the modular MERN architecture, folder structure, MongoDB collections, and security/MTTR policies before writing code.
2. **Prompt given to CodeZero**: Asked CodeZero to analyze the empty repository and recommend a maintainable architecture, folder structure, MongoDB collections and relationships, client–server–DB communication flow, and security/validation requirements (with instructions not to modify any files yet).
3. **Suggestions received**: Recommended starting with a domain-grouped modular monolith (`auth`, `services`, `deployments`, `incidents`, `dashboard`), separating `incidentEvents` for an immutable audit trail, indexing deployments/incidents/events for common queries, hashing passwords, enforcing authorization on every backend endpoint, applying CORS/Helmet/rate limits, and defining a consistent incident resolution policy for MTTR.
4. **What I independently checked**: Reviewed each recommended collection (`Users`, `Services`, `Deployments`, `Incidents`, `IncidentEvents`), confirmed Mongoose partial unique index rules for active services per environment, and verified backend middleware placement in `server/src/app.js`.
5. **Changes accepted or corrected**: Accepted the domain-grouped modular monolith layout, separate `IncidentEvents` collection, and security priorities; omitted an unnecessary `shared/` folder and kept enums/validation within each backend module to keep the project concise.
6. **Final outcome**: Clean modular architecture implemented across `client/src/features/*` and `server/src/modules/*`.

### Activity 2 — Verifying MTTR & Failure Rate Analytics Calculations
1. **Development task**: Trace and verify how MTTR, Deployment Failure Rate, and zero-data empty states are handled in the dashboard backend service.
2. **Prompt given to CodeZero**: `Explain how server/src/modules/dashboard/dashboard.service.js calculates MTTR and Deployment Failure Rate, and verify how empty data is handled.`
3. **Suggestions received**: CodeZero inspected `dashboard.service.js`, `server/src/utils/duration.js`, and `server/tests/dashboard.test.js`, explained the `$match` (`RESOLVED` with non-null `resolvedAt` and `openedAt`), `resolvedAt - openedAt` clamping, averaging, `formatDurationHoursMinutes()` conversion, `(FAILED / (SUCCESS + FAILED + ROLLED_BACK)) * 100` rounding, and `0` / `N/A` fallbacks, and ran `dashboard.test.js`.
4. **What I independently checked**: Verified lines 40–113 of `dashboard.service.js`, `duration.js`, and lines 100–116 of `dashboard.test.js`, and confirmed the focused test run passed all 5 dashboard tests.
5. **Changes accepted or corrected**: No code changes were needed after verification confirmed zero-division protection and `N/A` MTTR fallback behavior.
6. **Final outcome**: Confirmed accurate real-data analytics and empty-state handling in both code and tests.

### Activity 3 — Implementing Deployment CSV Export
1. **Development task**: Add a CSV export feature to the Deployments history page so filtered deployment records can be downloaded for reporting.
2. **Prompt given to CodeZero**: `Add an Export CSV button to client/src/features/deployments/DeploymentsPage.jsx to download the currently filtered deployments with proper CSV quote escaping.`
3. **Suggestions received**: CodeZero added `escapeCsvValue` (wrapping fields in double quotes and escaping embedded quotes as `""`) and `handleExportCsv` (generating a `Blob` download for `deployments.csv` and disabling the button while loading or when no deployments are shown), then ran `npm run build` in `client/`.
4. **What I independently checked**: Inspected `escapeCsvValue` and `handleExportCsv` in `DeploymentsPage.jsx`, verified `URL.revokeObjectURL` cleanup, and ran `npm --prefix client run build` to confirm a clean production bundle.
5. **Changes accepted or corrected**: Accepted CodeZero's implementation; tested the button in the browser against live filtered deployment data.
6. **Final outcome**: Filtered deployment records now export cleanly to `deployments.csv` with safe CSV escaping.

### Activity 4 — Adding Automated Rollback Health-Transition Test
1. **Development task**: Add test coverage verifying that a `ROLLED_BACK` deployment degrades a `healthy` service to `warning`.
2. **Prompt given to CodeZero**: `Add a Vitest test case in server/tests/deployments.test.js verifying that a ROLLED_BACK deployment on a healthy service transitions healthStatus to warning.`
3. **Suggestions received**: CodeZero added a new test case in `server/tests/deployments.test.js` mocking `Service.findById`, `Deployment.create`, and `Deployment.findById` populate chains, asserting `201`, `serviceDoc.healthStatus === 'warning'`, `serviceSave` called, and `healthTransition` (`healthy` -> `warning`, `changed: true`), then ran `npm test -- tests/deployments.test.js` (`6 passed`).
4. **What I independently checked**: Reviewed the new test block in `server/tests/deployments.test.js` and executed the full backend test suite (`npm --prefix server test`) to verify all 8 test files (38 tests) pass together.
5. **Changes accepted or corrected**: Accepted the test as generated; verified no regressions across the full suite.
6. **Final outcome**: Automated backend test suite increased from 37 to 38 passing tests.

---

## 16. Known Limitations

- Automated Jest API suites mock Mongoose query/model operations rather than running against a live `mongod` binary, because no local MongoDB server is installed in this environment (live MongoDB Atlas integration should be verified via `server/.env` and the Postman collection).
- Incident timeline updates and dashboard metrics refresh on user action or manual refresh rather than over WebSockets.
- Pagination controls are supported across all backend list endpoints (`page`, `limit`, `meta`), while frontend tables currently load the first page (`limit` up to 100 for lookup dropdowns).

---

## 17. Future Improvements

- Add real-time WebSocket / Server-Sent Events notifications for critical incidents and deployment failures.
- Integrate CI/CD webhook ingestion (e.g., GitHub Actions) to automatically record deployments.
- Add pagination bar controls in the React list views and CSV/PDF post-mortem export for resolved incidents.
- Add React Testing Library / Playwright end-to-end UI tests in CI alongside `mongodb-memory-server` integration tests.
