import React from 'react';
import StickyNote from './StickyNote';
import RemoteCursors from './RemoteCursors';

export default function Canvas({
  stageRef,
  canvasRef,
  viewport,
  activeTool,
  isViewOnly,
  elements,
  selectedId,
  setSelectedId,
  cursors,
  textDraft,
  setTextDraft,
  onCommitTextDraft,
  onMoveNoteLive,
  onCommitNoteUpdate,
  onDeleteElement,
  pointerHandlers,
}) {
  const notes = elements.filter((el) => !el.deleted && el.type === 'note');

  let cursorStyle = 'crosshair';
  if (activeTool === 'hand' || isViewOnly) cursorStyle = 'grab';
  else if (activeTool === 'select') cursorStyle = 'default';
  else if (activeTool === 'text') cursorStyle = 'text';

  return (
    <div
      ref={stageRef}
      className="canvas-stage"
      style={{ cursor: cursorStyle }}
      role="region"
      aria-label="Collaborative whiteboard canvas"
    >
      <canvas
        ref={canvasRef}
        className="canvas-element"
        {...pointerHandlers}
      />

      {/* World-transformed sticky note layer */}
      <div
        className="world-overlay"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`,
        }}
      >
        {notes.map((note) => (
          <StickyNote
            key={note.elementId}
            note={note}
            scale={viewport.scale}
            isSelected={selectedId === note.elementId}
            isViewOnly={isViewOnly}
            onSelect={setSelectedId}
            onMoveLive={onMoveNoteLive}
            onCommitUpdate={onCommitNoteUpdate}
            onDelete={onDeleteElement}
          />
        ))}
      </div>

      {/* Inline text tool editor */}
      {textDraft && !isViewOnly && (
        <textarea
          className="canvas-text-editor"
          style={{
            left: textDraft.screenX,
            top: textDraft.screenY - 18,
            color: textDraft.color,
          }}
          value={textDraft.value}
          onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
          onBlur={onCommitTextDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onCommitTextDraft();
            }
            if (e.key === 'Escape') {
              setTextDraft(null);
            }
          }}
          placeholder="Type text..."
          autoFocus
        />
      )}

      <RemoteCursors cursors={cursors} viewport={viewport} />
    </div>
  );
}

