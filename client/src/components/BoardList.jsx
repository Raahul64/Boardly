import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/boardList.css';

const filters = [
  ['all', 'All boards', () => true],
  ['owned', 'Owned by me', room => room.role === 'owner'],
  ['shared', 'Shared with me', room => room.role !== 'owner'],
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

export default function BoardList({ rooms, onCopyInvite }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');

  const term = query.trim().toLowerCase();
  const matchesFilter = filters.find(([id]) => id === filter)[2];
  const results = rooms.filter(room =>
    matchesFilter(room) &&
    (room.name.toLowerCase().includes(term) || room.roomCode.toLowerCase().includes(term))
  ).sort(sorters[sort]);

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
                  <span className={`badge ${room.role === 'view' ? 'badge-muted' : ''}`}>
                    {formatRoleLabel(room.role)}
                  </span>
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
