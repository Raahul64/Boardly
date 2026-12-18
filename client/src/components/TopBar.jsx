import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import ExportMenu from './ExportMenu';

export default function TopBar({
  boardName,
  isOwner,
  isViewOnly,
  scale,
  canUndo,
  canRedo,
  connectionStatus,
  saveLabel,
  presentationActive,
  frameCount,
  onRenameBoard,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitToScreen,
  onUndo,
  onRedo,
  onExportPng,
  onExportSvg,
  onExportJson,
  onImportJson,
  onOpenShare,
  onStartPresentation,
  onEndPresentation,
}) {
  const navigate = useNavigate();
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(boardName || '');

  useEffect(() => {
    setDraftName(boardName || '');
  }, [boardName]);

  function commitRename() {
    setEditingName(false);
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== boardName) {
      onRenameBoard(trimmed);
    } else {
      setDraftName(boardName || '');
    }
  }

  const statusText =
    connectionStatus === 'connected'
      ? saveLabel || 'Connected'
      : connectionStatus === 'reconnecting'
      ? 'Reconnecting...'
      : 'Connecting...';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-back-btn"
          onClick={() => navigate('/dashboard')}
          aria-label="Back to dashboard"
          title="Back to dashboard"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <span className="topbar-logo">Boardly</span>
        <span className="topbar-divider" aria-hidden="true" />

        {editingName && isOwner ? (
          <input
            type="text"
            className="topbar-name-input"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') {
                setDraftName(boardName || '');
                setEditingName(false);
              }
            }}
            aria-label="Edit board name"
            autoFocus
            maxLength={80}
          />
        ) : (
          <button
            type="button"
            className={`topbar-board-name ${isOwner ? 'editable' : ''}`}
            onClick={() => isOwner && setEditingName(true)}
            title={isOwner ? 'Click to rename board' : boardName}
            aria-label={isOwner ? `Board name: ${boardName}. Click to rename` : boardName}
          >
            {boardName || 'Untitled board'}
          </button>
        )}
      </div>

      <div className="topbar-center" role="group" aria-label="Zoom controls">
        <button
          type="button"
          className="zoom-btn"
          onClick={onZoomOut}
          aria-label="Zoom out"
          title="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          className="zoom-btn"
          onClick={onResetZoom}
          aria-label="Reset zoom to 100%"
          title="Reset zoom to 100%"
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          className="zoom-btn"
          onClick={onZoomIn}
          aria-label="Zoom in"
          title="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          className="zoom-btn"
          onClick={onFitToScreen}
          aria-label="Fit to screen"
          title="Fit content to screen"
        >
          Fit
        </button>
      </div>

      <div className="topbar-right">
        <div className="status-pill" aria-live="polite" title={statusText}>
          <span
            className={`status-dot ${
              connectionStatus === 'connected' ? '' : 'reconnecting'
            }`}
          />
          <span className="status-pill-text">{statusText}</span>
        </div>

        <button
          type="button"
          className="topbar-icon-btn"
          onClick={onUndo}
          disabled={isViewOnly || !canUndo}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
        >
          ↶
        </button>
        <button
          type="button"
          className="topbar-icon-btn"
          onClick={onRedo}
          disabled={isViewOnly || !canRedo}
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
        >
          ↷
        </button>

        <ExportMenu
          onExportPng={onExportPng}
          onExportSvg={onExportSvg}
          onExportJson={onExportJson}
          onImportJson={onImportJson}
        />

        {isOwner && (
          presentationActive ? (
            <button
              type="button"
              className="topbar-present-btn"
              onClick={onEndPresentation}
              title="End presentation"
            >
              ■ End
            </button>
          ) : (
            <button
              type="button"
              className="topbar-present-btn"
              onClick={onStartPresentation}
              disabled={frameCount === 0}
              title={frameCount === 0 ? 'Add frames to the board to present' : 'Start presentation'}
            >
              ▶ Present
            </button>
          )
        )}

        {isViewOnly && <span className="badge badge-muted">View only</span>}

        <button
          type="button"
          className="btn btn-primary"
          onClick={onOpenShare}
          style={{ padding: '7px 14px' }}
        >
          Share
        </button>

        <ThemeToggle />
      </div>
    </header>
  );
}

