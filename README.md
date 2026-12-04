# Helpdesk: real-time support ticketing (MERN + Socket.IO)

![CI](https://github.com/Sudesh-2002/<repo>/actions/workflows/ci.yml/badge.svg)

A support desk where customers open tickets, agents reply live, and admins track SLAs and team performance.

![Agent queue](docs/queue.png)

## Features
- Role-based access (customer / agent / admin) with JWT in httpOnly cookies
- Live ticket threads, typing indicators and queue updates over Socket.IO
- Internal staff-only notes that never reach customer sockets
- Atomic ticket claiming (two agents can't grab the same ticket)
- SLA first-response deadlines, a per-minute breach job and live alerts
- In-app notifications plus an email outbox worker with retries and collapsing
- Admin dashboard (aggregation pipelines, Recharts) and staff management
- Rate limiting, origin checks, zod validation, 25+ automated tests

## Architecture
```mermaid
flowchart LR
  C[React SPA<br/>Vite + TanStack Query] -- REST + cookie --> A[Express API]
  C <-- Socket.IO --> A
  A --> M[(MongoDB)]
  A -- cron --> J[SLA job + email worker]
  J --> M
```

## Design decisions
- **REST is the source of truth, sockets are delivery only.** Clients can't send messages over the socket, so every write goes through the same validation and policies.
- **Policies in one place.** `canViewTicket` is used by REST and the socket join check, so the two can't drift apart.
- **Mongo as the job queue.** The email outbox and SLA job claim work with conditional updates, so multiple instances can't double-send.
- **404 instead of 403** for tickets you can't see, so ids can't be probed.

## Run locally
```bash
docker compose up -d                 # MongoDB
cd server && cp .env.example .env    # set JWT_SECRET (32+ chars)
npm i && npm run seed:staff && npm run dev
cd ../client && npm i && npm run dev # http://localhost:5173
```
Accounts after seeding: `admin@helpdesk.local` / `Admin@12345`, `agent1@helpdesk.local` / `Agent@12345` (development only). Register a customer in the UI. `npm run seed:demo` adds sample data for the dashboard.

## Tests
`cd server && npm test` runs the suite against an in-memory MongoDB.

## Known limitations
- Single server instance: multi-instance needs the Socket.IO Redis adapter
- Mongo-backed job queue: BullMQ + Redis would replace it at scale
- SLAs cover first response only and use wall-clock time (no business hours)
- Ticket + first message aren't one transaction (standalone Mongo has no transactions)
- Stats are computed on demand, not pre-aggregated
- Not deployed: built to run locally

