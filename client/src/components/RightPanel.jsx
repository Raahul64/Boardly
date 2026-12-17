import React from 'react';

const AVATAR_COLORS = ['#7C5CFF', '#FF6B6B', '#22C55E', '#F59E0B', '#0EA5E9', '#EC4899'];

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function RightPanel({
  room,
  presenceList,
  elementCount,
  isOwner,
  isOpen,
  onToggle,
  onChangeMemberRole,
  onCopyCode,
}) {
  const onlineMap = new Map((presenceList || []).map((u) => [u.userId, u]));

  return (
    <>
      <button
        type="button"
        className="panel-toggle-btn"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Collapse side panel' : 'Open participants and board info'}
        style={{ right: isOpen ? 292 : 12 }}
      >
        {isOpen ? 'Hide panel' : `Participants (${presenceList?.length || 0})`}
      </button>

      <aside
        className={`right-panel ${isOpen ? '' : 'collapsed'}`}
        aria-label="Participants and board info"
      >
        <section className="panel-section">
          <div className="panel-section-header">
            <h2 className="panel-section-title">Participants</h2>
            <span className="badge">{presenceList?.length || 0} online</span>
          </div>

          <div className="participant-list">
            {(room?.participants || []).map((member, index) => {
              const onlineEntry = onlineMap.get(member._id);
              const avatarColor =
                onlineEntry?.color || AVATAR_COLORS[index % AVATAR_COLORS.length];

              return (
                <div key={member._id} className="participant-row">
                  <div className="participant-identity">
                    <span
                      className="participant-avatar"
                      style={{ backgroundColor: avatarColor }}
                    >
                      {getInitials(member.name)}
                      {onlineEntry && (
                        <span className="online-dot" title="Online now" aria-label="Online" />
                      )}
                    </span>
                    <span className="participant-name" title={member.name}>
                      {member.name}
                    </span>
                  </div>

                  {isOwner && member.role !== 'owner' ? (
                    <select
                      className="role-select"
                      value={member.role}
                      onChange={(e) => onChangeMemberRole(member._id, e.target.value)}
                      aria-label={`Role for ${member.name}`}
                    >
                      <option value="edit">Edit</option>
                      <option value="view">View</option>
                    </select>
                  ) : (
                    <span
                      className={`badge ${member.role === 'view' ? 'badge-muted' : ''}`}
                    >
                      {member.role === 'owner'
                        ? 'Owner'
                        : member.role === 'view'
                        ? 'View'
                        : 'Edit'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel-section">
          <div className="panel-section-header">
            <h2 className="panel-section-title">Board info</h2>
          </div>

          <div className="board-info-list">
            <div className="board-info-row">
              <span className="board-info-label">Room code</span>
              <span className="code-chip">
                <span>{room?.roomCode}</span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ border: 'none', padding: '0 4px', fontSize: 12 }}
                  onClick={onCopyCode}
                  aria-label="Copy room code"
                  title="Copy room code"
                >
                  Copy
                </button>
              </span>
            </div>

            <div className="board-info-row">
              <span className="board-info-label">Created</span>
              <span>
                {room?.createdAt
                  ? new Date(room.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '—'}
              </span>
            </div>

            <div className="board-info-row">
              <span className="board-info-label">Elements</span>
              <span>{elementCount}</span>
            </div>
          </div>
        </section>
      </aside>
    </>
  );
}

