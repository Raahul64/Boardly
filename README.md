# Boardly — Real-Time Collaborative Whiteboard

Boardly is a full-stack MERN real-time collaborative whiteboard application built with MongoDB, Mongoose, Express.js, React (Vite), Socket.IO, and the HTML5 Canvas API. Multiple participants can sketch together, place and edit sticky notes, see each other's live cursors, and manage board permissions (`owner`, `edit`, `view`) in real time.

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|                        React Client (Vite)                        |
|  - AuthContext + ProtectedRoute + Axios JWT Interceptor           |
|  - HTML5 Canvas (world coordinates, pan/zoom, pointer events)     |
|  - StickyNote overlay + RemoteCursors + TopBar / Toolbar / Panel  |
+-----------------------------+-------------------------------------+
                              |
           REST (HTTP/JSON)   |   WebSockets (Socket.IO + JWT)
                              v
+-------------------------------------------------------------------+
|                    Express + Socket.IO Server                     |
|  - /api/auth    (register, login, me)                             |
|  - /api/rooms   (create, list, join by code, rename, member role) |
|  - /api/boards  (load saved BoardElements)                        |
|  - Socket.IO    (io.use JWT auth, server-side role enforcement,   |
|                  batched/debounced writes, room-only broadcasts)  |
+-----------------------------+-------------------------------------+
                              |
                          Mongoose
                              v
+-------------------------------------------------------------------+
|                            MongoDB                                |
|  Collections: users | rooms | boardelements                       |
+-------------------------------------------------------------------+
```

---

## Data Models

| Model | Fields | Notes |
| --- | --- | --- |
| **User** | `name`, `email` (unique), `passwordHash` (`select: false`), `favouriteBoards` (`[ObjectId ref: Room]`), `createdAt` | Passwords hashed with `bcryptjs`; `passwordHash` stripped on JSON serialization; `favouriteBoards` stores per-user starred boards. |
| **Room** | `name`, `owner` (`ref: User`), `roomCode` (unique, 6-char uppercase), `members: [{ user, role: "edit" \| "view" }]`, `createdAt`, `updatedAt` | Creator is owner with full edit & member-management rights. |
| **BoardElement** | `room` (`ref: Room`, indexed), `elementId` (unique per room), `type` (`"stroke" \| "rect" \| "circle" \| "line" \| "text" \| "note"`), `data` (`Mixed`), `createdBy` (`ref: User`), `deleted` (`Boolean`), `createdAt`, `updatedAt` | Stored as one document per element in world coordinates; `deleted` supports eraser and undo/redo. |

---

## REST API

All routes except `/api/auth/register` and `/api/auth/login` require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`) and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user (`email`, `password`) and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `POST` | `/api/rooms` | Authenticated | Create a board room; creator becomes owner |
| `GET` | `/api/rooms` | Authenticated | List boards the user owns or joined (includes `isFavourite`; optional `?favourites=true`) |
| `POST` | `/api/rooms/join` | Authenticated | Join a board via `roomCode` (default role `edit`) |
| `GET` | `/api/rooms/:id` | Room member | Fetch board details, participants, and element count |
| `PATCH` | `/api/rooms/:id` | Owner only | Rename the board |
| `PATCH` | `/api/rooms/:id/members/:userId` | Owner only | Update member role (`edit` or `view`) |
| `GET` | `/api/boards/:roomId/elements` | Room member | Load all active (non-deleted) board elements |
| `PUT` | `/api/boards/:id/favourite` | Room member | Mark a board as favourite for the caller (idempotent, no socket broadcast) |
| `DELETE` | `/api/boards/:id/favourite` | Room member | Remove a board from the caller's favourites (idempotent, no socket broadcast) |

---

## Socket.IO Events

Every socket connection is authenticated in `io.use` via JWT (`socket.handshake.auth.token`). Write events verify the user's current role on the server; `view`-only users are blocked and receive `error-message`.

| Direction | Event | Payload / Purpose |
| --- | --- | --- |
| Client -> Server | `join-room` | `{ roomId }` — Verifies membership, joins Socket.IO room, sends `board-state` |
| Client -> Server | `draw-stroke` | Live stroke segment batch while drawing (broadcast only, zero DB writes per point) |
| Client -> Server | `element-add` | `{ elementId, type, data }` — Persists one document on completion and broadcasts `element-added` |
| Client -> Server | `element-update` | `{ elementId, data, final }` — Broadcasts `element-updated`; debounces DB writes during drags |
| Client -> Server | `element-delete` | `{ elementId }` — Soft-deletes (`deleted: true`) and broadcasts `element-deleted` |
| Client -> Server | `cursor-move` | `{ x, y }` (throttled ~40ms on client) — Broadcasts `cursor-moved` |
| Client -> Server | `undo` / `redo` | Per-user history action synced to MongoDB and broadcast to room |
| Server -> Client | `board-state` | Initial `{ roomId, role, elements }` sent to the joining user |
| Server -> Client | `element-added` / `element-updated` / `element-deleted` | Room broadcasts excluding sender |
| Server -> Client | `cursor-moved` | Remote cursor coordinates, name, and rotated user colour |
| Server -> Client | `presence-list` / `user-joined` / `user-left` | Live participant presence updates |
| Server -> Client | `role-updated` / `room-updated` | Real-time permission and board name updates |
| Server -> Client | `error-message` | Server validation or permission denial notification |

---

## Setup & Running Locally

### 1. Prerequisites
- Node.js 18+ and npm
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

### 2. Configure Environment Variables

**Server (`server/.env`)**
```bash
cp server/.env.example server/.env
```
Edit `server/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/boardly
JWT_SECRET=your_random_secret_here
CLIENT_URL=http://localhost:5173
```

**Client (`client/.env`)**
```bash
cp client/.env.example client/.env
```
Edit `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### 3. Install Dependencies & Run

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm install
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm install
npm run dev
```

---

## How to Demo with Two Users

1. Open `http://localhost:5173` in Browser Window A, register **User A**, and click **+ Create board**.
2. Click **Share** in the top bar and copy the **Invite link** (`/join/<ROOM_CODE>`) or the 6-character **Room code**.
3. Open a second Incognito/Private Browser Window B, visit the invite link (or log in / register **User B** and enter the room code on the Dashboard).
4. Draw with the Pen or Shapes tool in Window A — strokes appear live in Window B, along with User A's coloured cursor and display name.
5. Add and drag a Sticky Note in Window B — it moves live in Window A.
6. In Window A (Owner), use the **Participants** panel on the right to switch User B from **Edit** to **View**. Window B immediately shows the **View only** badge, disables editing tools, and blocks any write attempts on the server.
7. Refresh or close and reopen the browser to verify all strokes, shapes, text, and sticky notes reload from MongoDB.

