<div align="center">

# 🎧 Helpdesk

### Real-time support ticketing built with MERN + Socket.IO

Customers open tickets. Agents reply **live**. Admins track SLAs and team performance.

[![CI](https://github.com/Sudesh-2002/helpdesk/actions/workflows/ci.yml/badge.svg)](https://github.com/Sudesh-2002/helpdesk/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socket.io&logoColor=white)
![Tests](https://img.shields.io/badge/tested%20with-Vitest-6E9F18?logo=vitest&logoColor=white)

<br />

<img src="docs/demo.gif" alt="Live demo: agent and customer side by side" width="880" />

<sub>Agent (left) and customer (right) in one live ticket thread: replies, typing indicators and status changes appear instantly.</sub>

</div>

---

## ✨ Highlights

| | |
|---|---|
| ⚡ **Live everything** | Messages, typing indicators, queue updates and alerts over Socket.IO, with no refreshing |
| 🔐 **Real access control** | Customer / agent / admin roles, JWT in httpOnly cookies, one policy shared by REST **and** sockets |
| 🕵️ **Internal notes** | Staff-only notes that never reach customer sockets, even inside the same ticket room |
| 🏁 **Race-safe claiming** | Two agents clicking "Claim" at once: exactly one wins (atomic conditional update, covered by a test) |
| ⏱️ **SLA engine** | First-response deadlines by priority, a per-minute breach job, live breach alerts for staff |
| 🔔 **Notifications** | In-app bell plus an email outbox worker with retries, backoff and spam collapsing |
| 📊 **Admin analytics** | MongoDB aggregation pipelines feed KPIs and charts: volume, response times, SLA compliance, agent workload |
| 🛡️ **Hardened** | Zod validation, rate limiting, origin checks, login timing equalization, env validation at boot |
| ✅ **Tested + CI** | Auth, policies, concurrency, SLA job, rate limits and sockets tested against an in-memory MongoDB |

---

## 🖼️ Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/queue.png" alt="Agent queue" /><br /><sub><b>Agent queue</b>: filters, priorities, live SLA badges</sub></td>
    <td width="50%"><img src="docs/thread.png" alt="Ticket thread" /><br /><sub><b>Live ticket thread</b>: replies, internal notes, typing</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/dashboard.png" alt="Admin dashboard" /><br /><sub><b>Admin dashboard</b>: KPIs, charts, agent table</sub></td>
    <td width="50%"><img src="docs/notifications.png" alt="Notifications" /><br /><sub><b>Notifications</b>: bell, toasts, SLA breach alerts</sub></td>
  </tr>
</table>

---

## 🧰 Tech stack

| Layer | Tools |
|---|---|
| **Frontend** | React 19, Vite, React Router, TanStack Query, Socket.IO client, Recharts |
| **Backend** | Node.js, Express 5, Mongoose, Socket.IO, Zod, node-cron, Nodemailer |
| **Database** | MongoDB 7 (aggregation pipelines, atomic updates, compound indexes) |
| **Security** | bcrypt, JWT (httpOnly cookie), Helmet, express-rate-limit, origin checks |
| **Quality** | Vitest, Supertest, mongodb-memory-server, ESLint, GitHub Actions |

---

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA<br/>Vite + TanStack Query"]
  end

  subgraph Server["Node.js server"]
    API["Express REST API<br/>zod + policies"]
    WS["Socket.IO<br/>cookie auth + rooms"]
    SLA["SLA job<br/>every minute"]
    MAIL["Email outbox worker<br/>every 15s"]
  end

  DB[("MongoDB")]
  SMTP["SMTP"]

  SPA -- "REST + cookie" --> API
  SPA <-- "live events" --> WS
  API --> DB
  API -- "broadcast after save" --> WS
  SLA --> DB
  SLA -- "breach alerts" --> WS
  MAIL --> DB
  MAIL --> SMTP
```

**Core idea:** REST is the source of truth and sockets are delivery only. Clients cannot send messages over the socket, so every write passes the same validation and authorization.

### Ticket lifecycle

```mermaid
stateDiagram-v2
  [*] --> Open: customer creates ticket
  Open --> Pending: agent replies
  Pending --> Open: customer replies
  Open --> Resolved: agent resolves
  Pending --> Resolved: agent resolves
  Resolved --> Open: customer replies
  Open --> Closed
  Pending --> Closed
  Resolved --> Closed
  Closed --> [*]
```

### Data model

```mermaid
erDiagram
  USER ||--o{ TICKET : "opens (customer)"
  USER ||--o{ TICKET : "handles (assignee)"
  TICKET ||--o{ MESSAGE : contains
  TICKET ||--o{ TICKET_EVENT : "audit trail"
  USER ||--o{ NOTIFICATION : receives
  TICKET ||--o{ NOTIFICATION : "is about"

  USER {
    string name
    string email
    string role "customer | agent | admin"
    boolean active
  }
  TICKET {
    string subject
    string status "open | pending | resolved | closed"
    string priority "low | medium | high | urgent"
    date firstResponseDueAt
    date firstRespondedAt
    date slaBreachedAt
  }
  MESSAGE {
    string body
    boolean isInternal
  }
  NOTIFICATION {
    string type
    date readAt
    object email "status, attempts, retryAt"
  }
```

---

## 🚀 Quick start

**Prerequisites:** Node.js 22+, Docker (for MongoDB) or a local MongoDB instance.

```bash
# 1. Clone
git clone https://github.com/Sudesh-2002/helpdesk.git
cd helpdesk

# 2. Start MongoDB
docker compose up -d

# 3. Backend
cd server
cp .env.example .env        # then set JWT_SECRET (32+ characters)
npm install
npm run seed:staff          # creates an admin and an agent
npm run seed:demo           # optional: ~80 back-dated tickets for the dashboard
npm run dev                 # API + sockets on http://localhost:5000

# 4. Frontend (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Generate a secret quickly:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 🔑 Demo accounts (development only)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@helpdesk.local` | `Admin@12345` |
| Agent | `agent1@helpdesk.local` | `Agent@12345` |
| Customer | register in the UI | - |

> 💡 **Best way to see it live:** log in as the customer in a normal window and as the agent in an incognito window, then open the same ticket in both.

### ⚙️ Environment variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/helpdesk` |
| `CLIENT_URL` | Allowed frontend origin (CORS, origin check, sockets) | `http://localhost:5173` |
| `JWT_SECRET` | Token signing secret, **32+ characters** | required |
| `JWT_EXPIRES_IN` | Session lifetime | `7d` |
| `STATS_TZ` | Time zone for "per day" charts, e.g. `Asia/Colombo` | `UTC` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Mail server. **Leave `SMTP_HOST` empty in dev**: emails go to a free Ethereal inbox and a preview URL is printed in the server log | empty |
| `MAIL_FROM` | Sender address | `Helpdesk <no-reply@helpdesk.local>` |

The server validates these at boot and refuses to start with a clear message if something is wrong.

---

## 🔌 API overview

<details>
<summary><b>Auth</b></summary>

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | Create a customer account |
| POST | `/api/auth/login` | public | Log in (sets httpOnly cookie) |
| POST | `/api/auth/logout` | any | Clear the session |
| GET | `/api/auth/me` | authenticated | Current user |

</details>

<details>
<summary><b>Tickets</b></summary>

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/tickets` | customer | Create a ticket with its first message |
| GET | `/api/tickets` | authenticated | List (customers see only their own; staff can filter by status, priority, assignee) |
| GET | `/api/tickets/:id` | owner or staff | Ticket and messages (internal notes hidden from customers) |
| POST | `/api/tickets/:id/messages` | owner or staff | Reply (staff can mark a note internal) |
| PATCH | `/api/tickets/:id/assign` | agent, admin | Atomic claim (admins can assign to others) |
| PATCH | `/api/tickets/:id/status` | owner or staff | Change status (customers can only close) |

</details>

<details>
<summary><b>Notifications</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/notifications` | Latest 20 plus unread count |
| PATCH | `/api/notifications/read-all` | Mark everything read |
| PATCH | `/api/notifications/:id/read` | Mark one read |

</details>

<details>
<summary><b>Admin</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/stats?days=30` | KPIs, volume, priority mix, agent table |
| GET | `/api/admin/staff` | List agents and admins |
| POST | `/api/admin/staff` | Create a staff account |
| PATCH | `/api/admin/staff/:id` | Change role or activate / deactivate (can't edit yourself) |

</details>

<details>
<summary><b>Socket events</b></summary>

| Direction | Event | Purpose |
|---|---|---|
| client → server | `ticket:join` / `ticket:leave` | Enter or leave a ticket room (access-checked) |
| client → server | `typing` | Typing indicator (throttled) |
| server → client | `message:new` | New message (internal notes go to staff only) |
| server → client | `ticket:created` / `ticket:updated` | Live queue and thread updates |
| server → client | `notification:new` | In-app notification |
| server → client | `sla:breached` | SLA breach alert for staff |

</details>

---

## 🧪 Testing

```bash
cd server
npm test
```

Tests run against an in-memory MongoDB (the first run downloads a `mongod` binary). The suite covers:

- **Auth:** cookie flags, role escalation attempts, duplicate emails, disabled accounts
- **Authorization:** customers can't see others' tickets, and internal notes stay hidden
- **Concurrency:** two agents claiming the same ticket at once, with exactly one winning
- **Status flow:** automatic open → pending → open transitions and first-response tracking
- **SLA job:** flags each breach once, notifies admins, ignores on-time tickets
- **Sockets:** unauthenticated connections rejected, strangers can't join rooms, internal notes never reach customers
- **Rate limiting** and **admin safeguards** (no self-demotion, deactivation drops sessions and returns tickets to the queue)

CI runs the server tests plus client lint and build on every push.

---

## 📁 Project structure

```
helpdesk/
├── docker-compose.yml          # local MongoDB
├── .github/workflows/ci.yml    # tests, lint, build
├── client/
│   └── src/
│       ├── components/         # Layout, ProtectedRoute, NotificationBell
│       ├── context/            # Auth and toast providers
│       ├── hooks/              # useTicketRoom, useSocketSync
│       ├── lib/                # axios client, socket singleton, formatters
│       └── pages/              # AuthPage, Tickets, TicketDetail, AdminDashboard...
└── server/
    ├── src/
    │   ├── config/             # db connection, env validation
    │   ├── controllers/        # auth, tickets, admin
    │   ├── jobs/               # SLA breach job, email outbox worker
    │   ├── middleware/         # auth, rate limits, origin check, error handling
    │   ├── models/             # User, Ticket, Message, TicketEvent, Notification
    │   ├── policies/           # one access policy shared by REST and sockets
    │   ├── routes/
    │   ├── services/           # notify, mailer, stats aggregations
    │   ├── socket/             # auth, rooms, emitters
    │   └── scripts/            # seed staff / demo data
    └── tests/
```

---

## 🧠 Design decisions

- **REST writes, sockets deliver.** Clients can't push messages over the socket, so validation and policies can't be bypassed.
- **One policy, two entry points.** `canViewTicket` guards the REST loader and the socket join check, so they can't drift apart.
- **Rooms for privacy.** Internal notes are emitted to a separate staff-only room, so customers never receive them at all.
- **404 instead of 403** for tickets you can't see, so ticket ids can't be probed.
- **MongoDB as the job queue.** The email outbox and the SLA job claim work with conditional updates, so running multiple instances can't double-send or double-flag. Crashed sends are recovered at boot.
- **Fire-and-forget side effects.** Notifications and broadcasts never fail the HTTP request, because the data is already saved.
- **Anti-enumeration.** Login returns the same error and does equal bcrypt work for unknown emails.

---

## ⚠️ Known limitations

- Single server instance. Multiple instances would need the Socket.IO Redis adapter.
- The Mongo-backed job queue would be replaced by BullMQ + Redis at higher volume.
- SLAs cover first response only and use wall-clock time (no business hours).
- Creating a ticket and its first message isn't a single transaction (standalone MongoDB has no transactions).
- Stats are computed on demand, not pre-aggregated.
- Notifications never expire (a TTL index would fix this).
- This project is built to run locally and isn't deployed.

---

## 🗺️ Roadmap

- [ ] File attachments on messages
- [ ] Resolution-time SLAs and business hours
- [ ] Canned replies and ticket tags
- [ ] CSAT survey after a ticket is resolved
- [ ] Redis adapter for horizontal scaling

---

## 👤 Author

**Sudesh Hansika**: Full Stack & AI/ML Engineer

[![GitHub](https://img.shields.io/badge/GitHub-Sudesh--2002-181717?logo=github&logoColor=white)](https://github.com/Sudesh-2002)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-sudesh--hansika-0A66C2?logo=linkedin&logoColor=white)](https://linkedin.com/in/sudesh-hansika)
[![Portfolio](https://img.shields.io/badge/Portfolio-visit-FF5722?logo=vercel&logoColor=white)](https://personal-portfolio-six-smoky-79.vercel.app)

<div align="center">
<sub>If this project helped you, consider giving it a ⭐</sub>
</div>
