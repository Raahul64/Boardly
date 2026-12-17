import React, { useEffect, useRef, useState } from 'react';
import { STICKY_COLORS } from './LeftToolbar';

const NOTE_SIZES = [
  { label: 'S', title: 'Small (160×160)', w: 160, h: 160 },
  { label: 'M', title: 'Medium (200×200)', w: 200, h: 200 },
  { label: 'L', title: 'Large (280×260)', w: 280, h: 260 },
];

export default function StickyNote({
  note,
  scale,
  isSelected,
  isViewOnly,
  onSelect,
  onMoveLive,
  onCommitUpdate,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(note.data?.text || '');
  const dragRef = useRef(null);
  const resizeRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    setDraftText(note.data?.text || '');
  }, [note.data?.text]);

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [editing]);

  function handlePointerDown(e) {
    e.stopPropagation();
    onSelect(note.elementId);
    if (isViewOnly || editing) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startData: { ...note.data },
      moved: false,
    };
  }

  function handlePointerMove(e) {
    if (!dragRef.current || isViewOnly) return;
    const dx = (e.clientX - dragRef.current.startClientX) / scale;
    const dy = (e.clientY - dragRef.current.startClientY) / scale;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      dragRef.current.moved = true;
    }

    const updatedData = {
      ...dragRef.current.startData,
      x: Math.round(dragRef.current.startData.x + dx),
      y: Math.round(dragRef.current.startData.y + dy),
    };
    onMoveLive(note.elementId, updatedData);
  }

  function handlePointerUp() {
    if (!dragRef.current) return;
    const { startData, moved } = dragRef.current;
    dragRef.current = null;
    if (moved) {
      onCommitUpdate(note.elementId, startData, note.data);
    }
  }

  function handleResizeDown(e) {
    e.stopPropagation();
    if (isViewOnly) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    resizeRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startData: { w: 200, h: 200, ...note.data },
      resized: false,
    };
  }

  function handleResizeMove(e) {
    if (!resizeRef.current || isViewOnly) return;
    e.stopPropagation();
    const dx = (e.clientX - resizeRef.current.startClientX) / scale;
    const dy = (e.clientY - resizeRef.current.startClientY) / scale;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      resizeRef.current.resized = true;
    }

    const nextW = Math.max(140, Math.min(520, Math.round((resizeRef.current.startData.w || 200) + dx)));
    const nextH = Math.max(140, Math.min(520, Math.round((resizeRef.current.startData.h || 200) + dy)));
    onMoveLive(note.elementId, {
      ...resizeRef.current.startData,
      w: nextW,
      h: nextH,
    });
  }

  function handleResizeUp(e) {
    e.stopPropagation();
    if (!resizeRef.current) return;
    const { startData, resized } = resizeRef.current;
    resizeRef.current = null;
    if (resized) {
      onCommitUpdate(note.elementId, startData, note.data);
    }
  }

  function commitText() {
    setEditing(false);
    if (draftText !== (note.data?.text || '')) {
      const prevData = { ...note.data };
      const nextData = { ...note.data, text: draftText };
      onCommitUpdate(note.elementId, prevData, nextData);
    }
  }

  const currentW = note.data?.w || 200;
  const currentH = note.data?.h || 200;

  return (
    <div
      className={`sticky-note ${isSelected ? 'selected' : ''} ${
        isViewOnly ? 'readonly' : ''
      }`}
      style={{
        left: note.data?.x || 0,
        top: note.data?.y || 0,
        width: currentW,
        height: currentH,
        backgroundColor: note.data?.color || '#FFE58F',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isViewOnly) setEditing(true);
      }}
      role="article"
      aria-label={`Sticky note by ${note.data?.creatorName || 'collaborator'}`}
    >
      {isSelected && !isViewOnly && (
        <div
          className="sticky-note-toolbar"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {STICKY_COLORS.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              className={`note-mini-swatch ${
                note.data?.color === swatch.hex ? 'active' : ''
              }`}
              style={{ backgroundColor: swatch.hex }}
              aria-label={`Change note colour to ${swatch.name}`}
              onClick={() => {
                const prevData = { ...note.data };
                const nextData = { ...note.data, color: swatch.hex };
                onCommitUpdate(note.elementId, prevData, nextData);
              }}
            />
          ))}
          <span className="note-toolbar-sep" aria-hidden="true" />
          {NOTE_SIZES.map((preset) => {
            const isActiveSize = currentW === preset.w && currentH === preset.h;
            return (
              <button
                key={preset.label}
                type="button"
                className={`note-size-btn ${isActiveSize ? 'active' : ''}`}
                aria-label={`Resize note to ${preset.title}`}
                title={preset.title}
                onClick={() => {
                  const prevData = { ...note.data };
                  const nextData = { ...note.data, w: preset.w, h: preset.h };
                  onCommitUpdate(note.elementId, prevData, nextData);
                }}
              >
                {preset.label}
              </button>
            );
          })}
          <span className="note-toolbar-sep" aria-hidden="true" />
          <button
            type="button"
            className="note-delete-btn"
            onClick={() => onDelete(note.elementId)}
            aria-label="Delete sticky note"
            title="Delete note"
          >
            ✕
          </button>
        </div>
      )}

      {editing ? (
        <textarea
          ref={textareaRef}
          className="sticky-note-textarea"
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          onBlur={commitText}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              commitText();
            }
          }}
          placeholder="Write a note..."
        />
      ) : (
        <div className="sticky-note-text">
          {note.data?.text || (isViewOnly ? '' : 'Double-click to edit...')}
        </div>
      )}

      <span className="sticky-note-author">{note.data?.creatorName || ''}</span>

      {isSelected && !isViewOnly && (
        <button
          type="button"
          className="sticky-note-resize-handle"
          aria-label="Drag to resize sticky note"
          title="Drag to resize"
          onPointerDown={handleResizeDown}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeUp}
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
