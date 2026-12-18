import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export const STICKY_COLORS = [
  { name: 'Yellow', hex: '#FFE58F' },
  { name: 'Orange', hex: '#FFC78F' },
  { name: 'Pink', hex: '#F5A3C7' },
  { name: 'Purple', hex: '#B8A9FF' },
  { name: 'Blue', hex: '#A8C8F0' },
  { name: 'Green', hex: '#B7E4A5' },
  { name: 'Teal', hex: '#9FE3DA' },
];

const PRESET_ACCENT_COLORS = [
  '#7C5CFF',
  '#EF4444',
  '#22C55E',
  '#0EA5E9',
  '#F59E0B',
  '#EC4899',
  '#6B6B76',
];

export default function LeftToolbar({
  children,
  activeTool,
  onSelectTool,
  color,
  onChangeColor,
  brushSize,
  onChangeBrushSize,
  noteColor,
  onChangeNoteColor,
  isViewOnly,
}) {
  const { isDark } = useTheme();
  const drawColors = [isDark ? '#F2F2F7' : '#1E1E24', ...PRESET_ACCENT_COLORS];
  const [openFlyout, setOpenFlyout] = useState(null); // 'shapes' | 'note' | 'color' | 'size' | null
  const [flyoutTop, setFlyoutTop] = useState(72);

  function toggleFlyout(name, event) {
    if (isViewOnly) return;
    if (openFlyout === name) {
      setOpenFlyout(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setFlyoutTop(Math.min(rect.top, window.innerHeight - 180));
    setOpenFlyout(name);
  }

  function pickTool(tool) {
    setOpenFlyout(null);
    onSelectTool(tool);
  }

  const isShapeActive = ['rect', 'circle', 'line'].includes(activeTool);

  return (
    <aside className="left-toolbar" aria-label="Drawing tools">
      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'select' ? 'active' : ''}`}
          onClick={() => pickTool('select')}
          disabled={isViewOnly}
          aria-label="Select tool (V)"
          title="Select (V)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 3l14 9-7 2-3 7-4-18z" strokeLinejoin="round" />
          </svg>
          <span>Select</span>
        </button>
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'hand' ? 'active' : ''}`}
          onClick={() => pickTool('hand')}
          aria-label="Hand pan tool (H)"
          title="Hand / Pan (H)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8l-1.5-1.5a2 2 0 0 0-2.8 2.8l4.8 4.8A4 4 0 0 0 9.3 21H15a5 5 0 0 0 5-5v-5a2 2 0 0 0-2 0z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Hand</span>
        </button>
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'pen' ? 'active' : ''}`}
          onClick={() => pickTool('pen')}
          disabled={isViewOnly}
          aria-label="Pen tool (P)"
          title="Pen (P)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 19l7-7 3 3-7 7-3-3z" />
            <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
          </svg>
          <span>Pen</span>
        </button>
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'eraser' ? 'active' : ''}`}
          onClick={() => pickTool('eraser')}
          disabled={isViewOnly}
          aria-label="Eraser tool (E)"
          title="Eraser (E)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 20H7L3 16a2 2 0 0 1 0-2.8L13.2 3a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L11.8 20" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Eraser</span>
        </button>
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${isShapeActive ? 'active' : ''}`}
          onClick={(e) => toggleFlyout('shapes', e)}
          disabled={isViewOnly}
          aria-label="Shapes menu (R, O, L)"
          title="Shapes (R Rectangle, O Circle, L Line)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="10" height="10" rx="2" />
            <circle cx="16.5" cy="16.5" r="4.5" />
          </svg>
          <span>Shapes</span>
        </button>

        {openFlyout === 'shapes' && !isViewOnly && (
          <div className="tool-flyout flyout-col" style={{ top: flyoutTop }} role="menu">
            <button
              type="button"
              className={`shape-flyout-btn ${activeTool === 'rect' ? 'active' : ''}`}
              onClick={() => pickTool('rect')}
            >
              □ Rectangle (R)
            </button>
            <button
              type="button"
              className={`shape-flyout-btn ${activeTool === 'circle' ? 'active' : ''}`}
              onClick={() => pickTool('circle')}
            >
              ○ Circle (O)
            </button>
            <button
              type="button"
              className={`shape-flyout-btn ${activeTool === 'line' ? 'active' : ''}`}
              onClick={() => pickTool('line')}
            >
              ╱ Line (L)
            </button>
          </div>
        )}
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'text' ? 'active' : ''}`}
          onClick={() => pickTool('text')}
          disabled={isViewOnly}
          aria-label="Text tool (T)"
          title="Text (T)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7V4h16v3M12 4v16M9 20h6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Text</span>
        </button>
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'frame' ? 'active' : ''}`}
          onClick={() => pickTool('frame')}
          disabled={isViewOnly}
          aria-label="Frame tool — define a presentation frame (F)"
          title="Frame (F)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="2" width="8" height="8" rx="1" />
            <rect x="14" y="2" width="8" height="8" rx="1" />
            <rect x="2" y="14" width="8" height="8" rx="1" />
            <rect x="14" y="14" width="8" height="8" rx="1" />
          </svg>
          <span>Frame</span>
        </button>
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className={`tool-btn ${activeTool === 'note' ? 'active' : ''}`}
          onClick={(e) => {
            if (activeTool !== 'note') {
              onSelectTool('note');
            }
            toggleFlyout('note', e);
          }}
          disabled={isViewOnly}
          aria-label="Sticky note tool (N)"
          title="Sticky Note (N)"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10l6-6V5a2 2 0 0 0-2-2z" />
            <path d="M15 21v-6h6" />
          </svg>
          <span>Note</span>
        </button>

        {openFlyout === 'note' && !isViewOnly && (
          <div className="tool-flyout" style={{ top: flyoutTop }} role="menu" aria-label="Sticky note colours">
            <div className="flyout-grid">
              {STICKY_COLORS.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  className={`color-dot-btn ${noteColor === swatch.hex ? 'selected' : ''}`}
                  style={{ backgroundColor: swatch.hex }}
                  aria-label={`Sticky note ${swatch.name}`}
                  title={swatch.name}
                  onClick={() => {
                    onChangeNoteColor(swatch.hex);
                    onSelectTool('note');
                    setOpenFlyout(null);
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className="tool-btn"
          onClick={(e) => toggleFlyout('color', e)}
          disabled={isViewOnly}
          aria-label="Stroke colour picker"
          title="Colour"
        >
          <span className="tool-color-swatch" style={{ backgroundColor: color }} />
          <span>Color</span>
        </button>

        {openFlyout === 'color' && !isViewOnly && (
          <div className="tool-flyout flyout-col" style={{ top: flyoutTop }}>
            <div className="flyout-grid">
              {drawColors.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`color-dot-btn ${color.toUpperCase() === c.toUpperCase() ? 'selected' : ''}`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select colour ${c}`}
                  onClick={() => {
                    onChangeColor(c);
                    setOpenFlyout(null);
                  }}
                />
              ))}
            </div>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12,
                marginTop: 6,
              }}
            >
              <span>Custom</span>
              <input
                type="color"
                value={color}
                onChange={(e) => onChangeColor(e.target.value)}
                aria-label="Custom stroke colour"
              />
            </label>
          </div>
        )}
      </div>

      <div className="tool-slot">
        <button
          type="button"
          className="tool-btn"
          onClick={(e) => toggleFlyout('size', e)}
          disabled={isViewOnly}
          aria-label="Brush size"
          title={`Brush size: ${brushSize}px`}
        >
          <span
            style={{
              width: Math.max(6, Math.min(20, brushSize)),
              height: Math.max(6, Math.min(20, brushSize)),
              borderRadius: '50%',
              backgroundColor: 'currentColor',
            }}
          />
          <span>{brushSize}px</span>
        </button>

        {openFlyout === 'size' && !isViewOnly && (
          <div className="tool-flyout flyout-col" style={{ top: flyoutTop }}>
            <label htmlFor="brush-size-slider" style={{ fontSize: 12, fontWeight: 500 }}>
              Stroke size: {brushSize}px
            </label>
            <input
              id="brush-size-slider"
              type="range"
              min={2}
              max={24}
              value={brushSize}
              onChange={(e) => onChangeBrushSize(Number(e.target.value))}
            />
          </div>
        )}
      </div>
      {children}
    </aside>
  );
}

