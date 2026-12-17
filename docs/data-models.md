# Boardly Data Models

## `User` (`server/models/User.js`)
| Field | Type | Notes |
| --- | --- | --- |
| `name` | `String` | Required, trimmed, 2–60 chars |
| `email` | `String` | Required, unique, lowercase, trimmed |
| `passwordHash` | `String` | Required, `select: false`, stripped in `toJSON` |
| `favouriteBoards` | `[ObjectId]` (`ref: 'Room'`) | Default `[]`. Per-user list of starred boards; updated atomically via `$addToSet` / `$pull` and pruned if a board is deleted or access is removed |
| `createdAt` | `Date` | Managed by Mongoose `timestamps: { createdAt: true, updatedAt: false }` |

## `Room` (`server/models/Room.js`)
| Field | Type | Notes |
| --- | --- | --- |
| `name` | `String` | Required, trimmed, 1–80 chars |
| `owner` | `ObjectId` (`ref: 'User'`) | Board creator, indexed |
| `roomCode` | `String` | Unique 6-char uppercase invite code, indexed |
| `members` | `[{ user: ObjectId, role: 'edit' \| 'view' }]` | `members.user` indexed; post-delete hook cleans up `User.favouriteBoards` |
| `createdAt` / `updatedAt` | `Date` | Managed by Mongoose `timestamps: true` |

## `BoardElement` (`server/models/BoardElement.js`)
| Field | Type | Notes |
| --- | --- | --- |
| `room` | `ObjectId` (`ref: 'Room'`) | Indexed |
| `elementId` | `String` | Unique per room (`{ room: 1, elementId: 1 }` unique index) |
| `type` | `'stroke' \| 'rect' \| 'circle' \| 'line' \| 'text' \| 'note'` | Element type |
| `data` | `Mixed` | World-coordinate geometry, style, and metadata |
| `createdBy` | `ObjectId` (`ref: 'User'`) | Element author |
| `deleted` | `Boolean` | Soft-delete flag for undo/redo and eraser |
| `createdAt` / `updatedAt` | `Date` | Managed by Mongoose `timestamps: true` |
