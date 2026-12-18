import React, { useCallback, useEffect } from 'react';
import '../styles/presentation.css';

/**
 * PresentationMode — overlay UI for presenter controls and viewer follow-along.
 *
 * Props:
 *   isOwner          – boolean, only owner sees presenter controls
 *   presentationState – { active, presenterId, presenterName, currentFrameIndex, frameIds[] } | { active: false }
 *   elements          – all board elements (to find frame geometry)
 *   onStart           – () => void — owner clicks "Present"
 *   onNavigate        – (index: number) => void
 *   onEnd             – () => void
 *   onFitFrame        – (frameElement) => void — pan/zoom canvas to frame bounds
 */
export default function PresentationMode({
  isOwner,
  presentationState,
  elements,
  onStart,
  onNavigate,
  onEnd,
  onFitFrame,
}) {
  const { active, currentFrameIndex = 0, frameIds = [], presenterName } = presentationState || {};

  // Derive ordered frame elements from the board elements list
  const frames = (frameIds || [])
    .map((id) => elements.find((el) => el.elementId === id && !el.deleted))
    .filter(Boolean);

  const total = frames.length;
  const currentFrame = frames[currentFrameIndex];

  // Fit canvas to the active frame whenever the presenter navigates
  useEffect(() => {
    if (active && currentFrame) {
      onFitFrame(currentFrame);
    }
  }, [active, currentFrameIndex, currentFrame, onFitFrame]);

  if (!active) return null;

  return (
    <div className="presentation-overlay" role="status" aria-live="polite">
      {/* Viewer banner (shown to everyone) */}
      {!isOwner && (
        <div className="presentation-viewer-banner">
          <span className="presentation-presenter-dot" aria-hidden="true" />
          <span>
            <strong>{presenterName}</strong> is presenting
            {total > 0 && ` · Frame ${currentFrameIndex + 1} of ${total}`}
          </span>
        </div>
      )}

      {/* Presenter controls (shown only to owner) */}
      {isOwner && (
        <div className="presentation-controls" role="toolbar" aria-label="Presentation controls">
          <span className="presentation-label">
            Presenting · {total > 0 ? `${currentFrameIndex + 1} / ${total}` : 'No frames'}
          </span>

          <button
            type="button"
            className="pres-btn pres-btn-nav"
            onClick={() => onNavigate(currentFrameIndex - 1)}
            disabled={currentFrameIndex <= 0}
            aria-label="Previous frame"
            title="Previous frame (←)"
          >
            ←
          </button>

          <button
            type="button"
            className="pres-btn pres-btn-nav"
            onClick={() => onNavigate(currentFrameIndex + 1)}
            disabled={currentFrameIndex >= total - 1}
            aria-label="Next frame"
            title="Next frame (→)"
          >
            →
          </button>

          <button
            type="button"
            className="pres-btn pres-btn-end"
            onClick={onEnd}
            aria-label="End presentation"
            title="End presentation"
          >
            End
          </button>
        </div>
      )}
    </div>
  );
}
