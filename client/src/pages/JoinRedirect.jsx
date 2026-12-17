import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

/**
 * Handles /join/:roomCode invite links.
 * Runs behind ProtectedRoute, so after login the user is automatically joined and redirected to the board.
 */
export default function JoinRedirect() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function joinByLink() {
      try {
        const res = await api.post('/rooms/join', { roomCode });
        if (active) {
          navigate(`/board/${res.data.room._id}`, { replace: true });
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Unable to join this board.');
        }
      }
    }

    joinByLink();
    return () => {
      active = false;
    };
  }, [roomCode, navigate]);

  if (error) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <h1 className="auth-title">Could not join board</h1>
          <p className="auth-subtitle">{error}</p>
          <Link to="/dashboard" className="btn btn-primary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-loader">
      <div className="spinner" aria-hidden="true" />
      <span>Joining board {roomCode?.toUpperCase()}...</span>
    </div>
  );
}

