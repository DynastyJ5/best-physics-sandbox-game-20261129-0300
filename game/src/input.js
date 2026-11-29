// Mouse + keyboard input: build tools, drag-to-place, erase, blast, undo.
// The canvas is 1280x720 and fills the stage, so client coords map 1:1.
import { PARTS } from './config.js';

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // {onToolUse, onErase, onBlast, onDrag, onPlayToggle, onUndo}
    this.tool = 'ball';
    this.partSize = 1; // wheel size multiplier via scroll
    this.drag = null; // {start:{x,y}, current:{x,y}, tool}
    this.spaceDown = false;
    canvas.addEventListener('mousedown', (e) => this.down(e));
    canvas.addEventListener('mousemove', (e) => this.move(e));
    canvas.addEventListener('mouseup', (e) => this.up(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.partSize = Math.max(0.6, Math.min(1.8, this.partSize - Math.sign(e.deltaY) * 0.1));
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        if (!this.spaceDown) { this.spaceDown = true; this.hooks.onPlayToggle(); }
        e.preventDefault();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        this.hooks.onUndo();
        e.preventDefault();
      }
      const keys = { '1': 'ball', '2': 'box', '3': 'beam', '4': 'wheel', '5': 'spring', '6': 'rope', '7': 'pin', '8': 'bomb', '9': 'fan', '0': 'erase' };
      if (keys[e.key]) this.hooks.onSelectTool(keys[e.key]);
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.spaceDown = false;
    });
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  down(e) {
    const p = this.pos(e);
    if (e.button === 2) { this.hooks.onErase(p.x, p.y); return; }
    if (this.tool === 'boom') { this.hooks.onBlast(p.x, p.y); return; }
    if (this.tool === 'erase') { this.hooks.onErase(p.x, p.y); return; }
    if (this.tool === 'beam' || this.tool === 'spring' || this.tool === 'rope') {
      this.drag = { start: p, current: p, tool: this.tool };
      this.hooks.onDrag(this.drag);
      return;
    }
    // Single-click parts.
    this.hooks.onToolUse(this.tool, p.x, p.y, this.partSize);
  }

  move(e) {
    const p = this.pos(e);
    if (this.drag) {
      this.drag.current = p;
      this.hooks.onDrag(this.drag);
    }
    this.hooks.onHover(p.x, p.y);
  }

  up(e) {
    if (!this.drag) return;
    const p = this.pos(e);
    const { start, tool } = this.drag;
    this.drag = null;
    this.hooks.onDrag(null);
    const len = Math.hypot(p.x - start.x, p.y - start.y);
    if (len < 12) return; // a click, not a drag: ignore
    this.hooks.onToolUse(tool, start.x, start.y, this.partSize, p.x, p.y);
  }
}

export function toolLabel(tool) {
  return (PARTS[tool] && PARTS[tool].name) || tool;
}
