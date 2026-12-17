import React, { useEffect, useRef, useState } from 'react';
import { STICKY_COLORS } from './LeftToolbar';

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

  function commitText() {
    setEditing(false);
    if (draftText !== (note.data?.text || '')) {
      const prevData = { ...note.data };
      const nextData = { ...note.data, text: draftText };
      onCommitUpdate(note.elementId, prevData, nextData);
    }
  }

  return (
    <div
      className={`sticky-note ${isSelected ? 'selected' : ''} ${
        isViewOnly ? 'readonly' : ''
      }`}
      style={{
        left: note.data?.x || 0,
        top: note.data?.y || 0,
        width: note.data?.w || 200,
        minHeight: note.data?.h || 200,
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
    </div>
  );
}

