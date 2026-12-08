import type { Terminal, IDecoration } from '@xterm/xterm';
import { WordHighlight } from '../types/models';

interface Span {
  absY: number;
  start: number;
  end: number;
  hl: WordHighlight;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = (hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (isNaN(n) || h.length !== 6) return { r: 255, g: 255, b: 255 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Same rule as TerminalPane.java: background = highlight color, text black/white by luminance. */
function colorsFor(colorHex: string): { bg: string; fg: string } {
  const { r, g, b } = hexToRgb(colorHex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const hex = (v: number) => v.toString(16).padStart(2, '0');
  return { bg: `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase(), fg: lum > 0.5 ? '#000000' : '#FFFFFF' };
}

/**
 * Live word / regex highlighting for xterm.js (port of TerminalPane.applyHighlights()).
 * Only highlights in `activeIds` are drawn; longer patterns win overlaps; matches never overlap.
 */
export class TerminalHighlighter {
  private highlights: WordHighlight[] = [];
  private activeIds = new Set<string>();
  private caseInsensitiveIds = new Set<string>();
  private decos = new Map<string, IDecoration>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(private term: Terminal) {}

  update(highlights: WordHighlight[], activeIds: Set<string>, caseInsensitiveIds: Set<string>) {
    this.highlights = highlights;
    this.activeIds = activeIds;
    this.caseInsensitiveIds = caseInsensitiveIds;
    this.schedule(0);
  }

  schedule(delay = 80) {
    if (this.disposed || this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.run();
    }, delay);
  }

  private findSpans(text: string, absY: number, active: WordHighlight[]): Span[] {
    const len = text.length;
    const target: (WordHighlight | null)[] = new Array(len).fill(null);

    for (const hl of active) {
      const word = hl.word;
      const insensitive = this.caseInsensitiveIds.has(hl.id);
      const claim = (start: number, end: number) => {
        if (start >= end || end > len) return;
        for (let k = start; k < end; k++) if (target[k]) return;
        for (let k = start; k < end; k++) target[k] = hl;
      };

      if (hl.regex) {
        try {
          const re = new RegExp(word, insensitive ? 'gi' : 'g');
          let m: RegExpExecArray | null;
          while ((m = re.exec(text)) !== null) {
            if (m[0].length === 0) {
              re.lastIndex++;
              continue;
            }
            claim(m.index, m.index + m[0].length);
          }
        } catch {
          /* invalid pattern: ignore */
        }
      } else {
        const hay = insensitive ? text.toLowerCase() : text;
        const needle = insensitive ? word.toLowerCase() : word;
        let idx = hay.indexOf(needle);
        while (idx !== -1) {
          claim(idx, Math.min(idx + word.length, len));
          idx = hay.indexOf(needle, idx + needle.length);
        }
      }
    }

    const spans: Span[] = [];
    let i = 0;
    while (i < len) {
      const hl = target[i];
      let j = i + 1;
      while (j < len && target[j] === hl) j++;
      if (hl) spans.push({ absY, start: i, end: j, hl });
      i = j;
    }
    return spans;
  }

  private run() {
    if (this.disposed) return;
    const term = this.term;

    const active = this.highlights
      .filter((h) => this.activeIds.has(h.id) && h.word)
      .sort((a, b) => b.word.length - a.word.length);

    const wanted = new Map<string, Span>();
    if (active.length > 0) {
      const buf = term.buffer.active;
      const first = buf.viewportY;
      const last = Math.min(buf.length - 1, first + term.rows - 1);
      for (let y = first; y <= last; y++) {
        const line = buf.getLine(y);
        if (!line) continue;
        const text = line.translateToString(false);
        if (!text.trim()) continue;
        for (const s of this.findSpans(text, y, active)) {
          wanted.set(`${s.absY}:${s.start}:${s.end}:${s.hl.id}:${s.hl.colorHex}`, s);
        }
      }
    }

    // drop decorations that are no longer wanted (or whose marker was trimmed away)
    for (const [key, deco] of this.decos) {
      if (!wanted.has(key) || deco.isDisposed) {
        deco.dispose();
        this.decos.delete(key);
      }
    }

    const buf = term.buffer.active;
    const cursorAbs = buf.baseY + buf.cursorY;
    for (const [key, s] of wanted) {
      if (this.decos.has(key)) continue;
      const marker = term.registerMarker(s.absY - cursorAbs);
      if (!marker) continue;
      const { bg, fg } = colorsFor(s.hl.colorHex);
      const deco = term.registerDecoration({
        marker,
        x: s.start,
        width: s.end - s.start,
        backgroundColor: bg,
        foregroundColor: fg,
      });
      if (deco) this.decos.set(key, deco);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.timer !== null) clearTimeout(this.timer);
    this.decos.forEach((d) => d.dispose());
    this.decos.clear();
  }
}
