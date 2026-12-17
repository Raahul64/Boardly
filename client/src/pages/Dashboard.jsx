import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Toast from '../components/Toast';
import ThemeToggle from '../components/ThemeToggle';
import '../styles/dashboard.css';

function formatRoleLabel(role) {
  if (role === 'owner') return 'Owner';
  if (role === 'view') return 'View';
  return 'Edit';
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [creating, setCreating] = useState(false);

  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const fetchRooms = useCallback(async () => {
    try {
      const res = await api.get('/rooms');
      setRooms(res.data.rooms || []);
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to load boards', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  async function handleCreateBoard(e) {
    e.preventDefault();
    if (!newBoardName.trim()) return;
    setCreating(true);
    try {
      const res = await api.post('/rooms', { name: newBoardName.trim() });
      const created = res.data.room;
      setShowCreateModal(false);
      setNewBoardName('');
      navigate(`/board/${created._id}`);
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create board', 'error');
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinByCode(e) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    setJoining(true);
    try {
      const res = await api.post('/rooms/join', { roomCode: cleaned });
      navigate(`/board/${res.data.room._id}`);
    } catch (err) {
      addToast(err.response?.data?.message || 'Invalid room code', 'error');
    } finally {
      setJoining(false);
    }
  }

  function handleCopyInvite(roomCode) {
    const link = `${window.location.origin}/join/${roomCode}`;
    navigator.clipboard.writeText(link).then(
      () => addToast('Invite link copied to clipboard', 'success'),
      () => addToast(`Invite link: ${link}`, 'info')
    );
  }

  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <span className="dashboard-logo-mark" aria-hidden="true">B</span>
          <span className="dashboard-brand-title">Boardly</span>
        </div>

        <div className="dashboard-user">
          <span className="dashboard-user-name">{user?.name}</span>
          <button type="button" className="btn btn-secondary" onClick={logout}>
            Log out
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="dashboard-main">
        <div className="dashboard-actions-bar">
          <div className="dashboard-heading-group">
            <h1>Your boards</h1>
            <p>Create a new whiteboard or join an existing session with a room code.</p>
          </div>

          <div className="dashboard-controls">
            <form className="inline-action-form" onSubmit={handleJoinByCode}>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Join with code"
                aria-label="Join board with room code"
                maxLength={6}
              />
              <button
                type="submit"
                className="btn btn-secondary"
                disabled={joining || !joinCode.trim()}
              >
                {joining ? 'Joining...' : 'Join'}
              </button>
            </form>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreateModal(true)}
            >
              + Create board
            </button>
          </div>
        </div>

        {loading ? (
          <div className="page-loader">
            <div className="spinner" aria-hidden="true" />
            <span>Loading your boards...</span>
          </div>
        ) : rooms.length === 0 ? (
          <div className="empty-boards">
            <h3>No boards yet</h3>
            <p>Create your first collaborative whiteboard or enter a 6-character code to join one.</p>
          </div>
        ) : (
          <div className="boards-grid">
            {rooms.map((room) => (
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
                    onClick={() => handleCopyInvite(room.roomCode)}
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
      </main>

      {showCreateModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-board-title"
          onClick={() => setShowCreateModal(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="create-board-title">Create a new board</h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateBoard}>
              <div className="form-field">
                <label htmlFor="board-name-input">Board name</label>
                <input
                  id="board-name-input"
                  type="text"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder="Sprint Architecture Review"
                  autoFocus
                  required
                  maxLength={80}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create board'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Toast
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

