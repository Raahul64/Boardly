import React from 'react';

/**
 * Renders live remote user cursors in screen space using world-to-screen coordinates
 * so cursor arrows and name badges stay crisp and readable at any zoom level.
 */
export default function RemoteCursors({ cursors, viewport }) {
  const entries = Object.values(cursors || {});
  if (entries.length === 0) return null;

  return (
    <div className="cursors-layer" aria-hidden="true">
      {entries.map((cursor) => {
        const sx = cursor.x * viewport.scale + viewport.x;
        const sy = cursor.y * viewport.scale + viewport.y;

        return (
          <div
            key={cursor.userId}
            className="remote-cursor"
            style={{
              transform: `translate(${sx}px, ${sy}px)`,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 3l16 7-7 2.5L10.5 20 4 3z"
                fill={cursor.color || '#7C5CFF'}
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className="remote-cursor-label"
              style={{ backgroundColor: cursor.color || '#7C5CFF' }}
            >
              {cursor.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}

