import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/boardList.css';

const filters = [
  ['all', 'All boards', () => true],
  ['favourites', 'Favourites', (room) => Boolean(room.isFavourite)],
  ['owned', 'Owned by me', (room) => room.role === 'owner'],
  ['shared', 'Shared with me', (room) => room.role !== 'owner'],
];

const compareNames = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const sorters = {
  recent: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  oldest: (a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt),
  az: (a, b) => compareNames.compare(a.name, b.name),
  za: (a, b) => compareNames.compare(b.name, a.name),
};

function formatRoleLabel(role) {
  if (role === 'owner') return 'Owner';
  if (role === 'view') return 'View';
  return 'Edit';
}

export default function BoardList({ rooms, onCopyInvite, onToggleFavourite }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');

  const term = query.trim().toLowerCase();
  const matchesFilter = filters.find(([id]) => id === filter)[2];
  const results = rooms
    .filter(
      (room) =>
        matchesFilter(room) &&
        (room.name.toLowerCase().includes(term) || room.roomCode.toLowerCase().includes(term))
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.isFavourite)) - Number(Boolean(a.isFavourite)) ||
        sorters[sort](a, b)
    );
  const favouriteCount = rooms.filter((room) => Boolean(room.isFavourite)).length;

  return (
    <>
      <div className="board-filters" role="group" aria-label="Filter boards">
        {filters.map(([id, label, matches]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {label} <span>{rooms.filter(matches).length}</span>
          </button>
        ))}
      </div>
      <div className="board-search">
        <label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input type="search" aria-label="Search by board name or room code"
            placeholder="Search by board name or room code" value={query}
            onChange={e => setQuery(e.target.value)} />
        </label>
        <select aria-label="Sort boards" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="recent">Recently updated</option>
          <option value="oldest">Oldest updated first</option>
          <option value="az">Name A–Z</option>
          <option value="za">Name Z–A</option>
        </select>
      </div>
      <span className="board-result-count" role="status">
        {results.length} of {rooms.length} boards shown
      </span>
      {rooms.length === 0 ? (
        <div className="empty-boards">
          <h3>No boards yet</h3>
          <p>Create your first collaborative whiteboard or enter a 6-character code to join one.</p>
        </div>
      ) : results.length === 0 && filter === 'favourites' && !term && favouriteCount === 0 ? (
        <div className="empty-boards">
          <h3>No favourites yet</h3>
          <p>No favourites yet - star a board to pin it here</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setFilter('all')}
          >
            Show all boards
          </button>
        </div>
      ) : results.length === 0 ? (
        <div className="empty-boards">
          <h3>No matching boards</h3>
          <p>Try another board name, room code or filter.</p>
          <button type="button" className="btn btn-secondary"
            onClick={() => { setQuery(''); setFilter('all'); }}>
            Show all boards
          </button>
        </div>
      ) : (
        <div className="boards-grid">
          {results.map((room) => (
            <article key={room._id} className="board-card">
              <div>
                <div className="board-card-top">
                  <h2 className="board-card-title">{room.name}</h2>
                  <div className="board-card-header-actions">
                    <button
                      type="button"
                      className={`favourite-btn ${room.isFavourite ? 'is-favourite' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavourite?.(room);
                      }}
                      aria-label={
                        room.isFavourite
                          ? `Remove ${room.name} from favourites`
                          : `Add ${room.name} to favourites`
                      }
                      aria-pressed={Boolean(room.isFavourite)}
                      title={room.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill={room.isFavourite ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                      </svg>
                    </button>
                    <span className={`badge ${room.role === 'view' ? 'badge-muted' : ''}`}>
                      {formatRoleLabel(room.role)}
                    </span>
                  </div>
                </div>

                <div className="board-card-meta" style={{ marginTop: 10 }}>
                  <span>Code: <strong>{room.roomCode}</strong></span>
                  <span>
                    Updated {new Date(room.updatedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              <div className="board-card-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onCopyInvite(room.roomCode)}
                >
                  Copy invite
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate(`/board/${room._id}`)}
                >
                  Open
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
