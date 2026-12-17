import React from 'react';

export default function ShareModal({ isOpen, room, onClose, onCopy }) {
  if (!isOpen || !room) return null;

  const inviteLink = `${window.location.origin}/join/${room.roomCode}`;

  function copyValue(text, label) {
    navigator.clipboard.writeText(text).then(
      () => onCopy?.(`${label} copied to clipboard`),
      () => onCopy?.(`${label}: ${text}`)
    );
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="share-modal-title">Share &ldquo;{room.name}&rdquo;</h2>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            aria-label="Close share modal"
          >
            ✕
          </button>
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 0 }}>
          Anyone with the room code or invite link can join this board. Owners can switch
          participants between Edit and View-only in the Participants panel.
        </p>

        <div className="share-field-group">
          <label htmlFor="share-room-code">Room code</label>
          <div className="share-copy-row">
            <input id="share-room-code" type="text" readOnly value={room.roomCode} />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => copyValue(room.roomCode, 'Room code')}
            >
              Copy
            </button>
          </div>
        </div>

        <div className="share-field-group" style={{ marginTop: 14 }}>
          <label htmlFor="share-invite-link">Invite link</label>
          <div className="share-copy-row">
            <input id="share-invite-link" type="text" readOnly value={inviteLink} />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => copyValue(inviteLink, 'Invite link')}
            >
              Copy link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

