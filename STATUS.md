# Project Status

## Board Favourites (`feat/board-favourites`)
- **Backend**: Added per-user `favouriteBoards` (`[ObjectId ref: 'Room']`) on `User`, idempotent `PUT /api/boards/:id/favourite` and `DELETE /api/boards/:id/favourite` endpoints (owner/member-only, validated `:id`, zero socket broadcasts), `isFavourite` + `?favourites=true` support on `GET /api/rooms`, and automatic stale-favourite cleanup when a board is deleted or access is lost.
- **Frontend**: Added accessible star toggle button on dashboard board cards (optimistic update with rollback + error toast, `stopPropagation` so clicking the star does not open the board), `Favourites` filter tab, favourite-first ordering, and an empty state when no boards are starred.
- **Tests**: Added backend integration tests (`server/tests/favourites.test.js`) and frontend component/dashboard tests (`client/src/components/__tests__/BoardList.test.jsx`, `client/src/pages/__tests__/Dashboard.test.jsx`).
