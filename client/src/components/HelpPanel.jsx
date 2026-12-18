import React from 'react';
import '../styles/help.css';

const navigation = [
  ['Hand tool', 'H'], ['Pan while dragging', 'Space'],
  ['Zoom in', '+ or ='], ['Zoom out', '−'],
  ['Reset to 100%', '0'], ['Fit to screen', '1'],
  ['Open help', '?'], ['Close help', 'Esc'],
];

const tools = [
  ['Select', 'V'], ['Pen', 'P'], ['Eraser', 'E'], ['Rectangle', 'R'],
  ['Circle', 'O'], ['Line', 'L'], ['Text', 'T'], ['Sticky note', 'N'],
  ['Frame', 'F'],
];

function ShortcutGroup({ title, items }) {
  return (
    <section>
      <h3>{title}</h3>
      <dl>
        {items.map(([label, keys]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd><kbd>{keys}</kbd></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function HelpPanel({ dialogRef, isViewOnly }) {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl';
  return (
    <div className="tool-slot board-help">
      <button type="button" className="tool-btn" title="Help (?)" aria-haspopup="dialog"
        onClick={() => dialogRef.current.showModal()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2M12 16h.01" />
        </svg>
        <span>Help</span>
      </button>
      <dialog ref={dialogRef} className="board-guide" aria-labelledby="guide-title"
        onKeyDown={(event) => event.stopPropagation()}>
        <header>
          <h2 id="guide-title">Keyboard shortcuts</h2>
          <button type="button" aria-label="Close help" onClick={() => dialogRef.current.close()}>×</button>
        </header>
        <p>{isViewOnly
          ? 'You have view-only access. Drag with the hand tool to explore the board.'
          : 'Press a tool key, then click or drag on the canvas. Finish typing before using shortcuts.'}</p>
        <div className="guide-groups">
          <ShortcutGroup title="Navigation" items={navigation} />
          {!isViewOnly && <ShortcutGroup title="Drawing tools" items={tools} />}
        </div>
        {!isViewOnly && (
          <ShortcutGroup title="Editing" items={[
            ['Undo', mod + ' + Z'],
            ['Redo', mod + ' + Shift + Z or ' + mod + ' + Y'],
            ['Delete selection', 'Delete or Backspace'],
          ]} />
          <ShortcutGroup title="Presentation (owner)" items={[
            ['Next frame', '→ or ↓'],
            ['Previous frame', '← or ↑'],
            ['End presentation', 'Esc'],
          ]} />
        )}
      </dialog>
    </div>
  );
}
