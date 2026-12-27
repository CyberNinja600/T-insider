import type { Terminal, IDecoration, IMarker, IDisposable } from '@xterm/xterm';
import { WordHighlight } from '../types/models';

/**
 * Live word / regex highlighting for xterm.js.
 *
 * Two layers:
 *
 * 1. Match cache (the whole buffer). For every line we store the match spans as a flat
 *    number array [start, end, matcherIndex, ...]. Only lines with matches take memory, and
 *    the cache is naturally bounded by the scrollback size (trimmed lines are pruned).
 *    - Output can only change the "screen" (bottom `rows` lines); scrollback lines are frozen.
 *      So writes only rescan the screen region, skipping lines whose text didn't change.
 *    - Rule changes / resize / buffer switch invalidate the cache: the viewport is rescanned
 *      immediately, the rest in background chunks, nearest-to-viewport first.
 *
 * 2. Rendered window (viewport + one screen of overscan above and below). Only these lines
 *    get real xterm decorations. xterm's decoration renderer walks *every* registered
 *    decoration on each frame, so keeping this set tiny is what keeps scrolling smooth.
 *    On scroll the window is rebuilt from the cache: no regex work, just a few
 *    registerDecoration calls, coalesced to one pass per animation frame.
 *
 * Lines are keyed by a "virtual" line number (buffer line + lines trimmed so far), so
 * scrollback trimming never requires re-keying.
 */

interface Matcher {
  hl: WordHighlight;
  re: RegExp | null;
  needle: string;
  insensitive: boolean;
  bg: string;
  fg: string;
}

interface RenderedLine {
  marker: IMarker;
  decos: IDecoration[];
}

interface Range {
  lo: number; // virtual line, inclusive
  hi: number; // virtual line, inclusive; scanned hi -> lo (nearest viewport first)
}

const WRITE_THROTTLE_MS = 30;
const RESIZE_DEBOUNCE_MS = 150;
const BACKFILL_CHUNK_LINES = 500;
const SYNC_SCAN_LIMIT = 1500;

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = (hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (isNaN(n) || h.length !== 6) return { r: 255, g: 255, b: 255 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Background = highlight color, text black/white by luminance. */
function colorsFor(colorHex: string): { bg: string; fg: string } {
  const { r, g, b } = hexToRgb(colorHex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const hex = (v: number) => v.toString(16).padStart(2, '0');
  return { bg: `#${hex(r)}${hex(g)}${hex(b)}`.toUpperCase(), fg: lum > 0.5 ? '#000000' : '#FFFFFF' };
}

const raf: (cb: () => void) => number =
  typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(cb, 16) as unknown as number;
const caf: (id: number) => void =
  typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : (id) => clearTimeout(id);

export class TerminalHighlighter {
  private matchers: Matcher[] = [];

  // --- layer 1: match cache
  /** virtual line -> flat spans [start, end, matcherIndex, ...] (only lines with matches) */
  private cache = new Map<number, number[]>();
  /** last scanned text of screen lines (the only lines output can still change) */
  private screenText = new Map<number, string>();
  /** virtual line where the screen region started at the last incremental scan */
  private screenStart = 0;
  /** not-yet-scanned virtual ranges (background backfill) */
  private pending: Range[] = [];

  // --- layer 2: rendered window
  private rendered = new Map<number, RenderedLine>();
  private winLo = 0;
  private winHi = -1;
  /** virtual line of the viewport top when the window was last built */
  private renderedViewTop = -1;
  private viewportEl: HTMLElement | null = null;

  // --- trim tracking: a marker whose line drops by N when N lines are trimmed off the top
  private trimmed = 0;
  private anchor: IMarker | null = null;
  private anchorLine = 0;
  private pruneFrom = 0;

  private writeTimer: ReturnType<typeof setTimeout> | null = null;
  private backfillTimer: ReturnType<typeof setTimeout> | null = null;
  private fullTimer: ReturnType<typeof setTimeout> | null = null;
  private frame: number | null = null;
  private disposables: IDisposable[] = [];
  private disposed = false;

  constructor(private term: Terminal) {
    this.disposables.push(
      term.onWriteParsed(() => this.scheduleWrite()),
      // output-driven scrolling (xterm suppresses onScroll for user scrolling, see below)
      term.onScroll(() => this.scheduleWindow()),
      // backstop for any other viewport move (keyboard, scrollToBottom, ...): cheap check
      term.onRender(() => {
        if (this.term.buffer.active.viewportY + this.trimmed !== this.renderedViewTop) this.scheduleWindow();
      }),
      term.onResize(() => this.scheduleFull(RESIZE_DEBOUNCE_MS)),
      term.buffer.onBufferChange(() => this.scheduleFull(0))
    );
    this.attachViewportListener();
  }

  /**
   * Mouse wheel / scrollbar scrolling goes through xterm's viewport DOM scroll handler with
   * `suppressScrollEvent: true`, so `term.onScroll` never fires for it. Listen to the same DOM
   * event: xterm's own handler is registered first and has already updated `viewportY`, so we
   * can build the window synchronously, before xterm's next animation-frame render.
   */
  private attachViewportListener() {
    if (this.viewportEl) return;
    const el = this.term.element?.querySelector('.xterm-viewport') as HTMLElement | null;
    if (!el) return;
    this.viewportEl = el;
    const onScroll = () => {
      if (this.disposed) return;
      this.syncTrim();
      this.renderWindow();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    this.disposables.push({ dispose: () => el.removeEventListener('scroll', onScroll) });
  }

  update(highlights: WordHighlight[], activeIds: Set<string>, caseInsensitiveIds: Set<string>) {
    const matchers: Matcher[] = [];
    for (const hl of highlights) {
      if (!hl.word || !activeIds.has(hl.id)) continue;
      const insensitive = caseInsensitiveIds.has(hl.id);
      let re: RegExp | null = null;
      if (hl.regex) {
        try {
          re = new RegExp(hl.word, insensitive ? 'gi' : 'g');
        } catch {
          continue; // invalid pattern: ignore
        }
      }
      const { bg, fg } = colorsFor(hl.colorHex);
      matchers.push({ hl, re, needle: insensitive ? hl.word.toLowerCase() : hl.word, insensitive, bg, fg });
    }
    matchers.sort((a, b) => b.hl.word.length - a.hl.word.length); // longer patterns win overlaps
    // cached spans reference matcher indices: invalidate together with the matcher list
    this.clearAll();
    this.matchers = matchers;
    this.scheduleFull(0);
  }

  /** Kept for callers that want to force a refresh. */
  schedule() {
    this.scheduleWrite();
  }

  dispose() {
    this.disposed = true;
    for (const t of [this.writeTimer, this.backfillTimer, this.fullTimer]) if (t !== null) clearTimeout(t);
    if (this.frame !== null) caf(this.frame);
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    this.clearAll();
    this.anchor?.dispose();
    this.anchor = null;
  }

  // ---------------------------------------------------------------- scheduling

  private scheduleWrite() {
    if (this.disposed || this.writeTimer !== null || this.fullTimer !== null) return;
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      this.incrementalScan();
    }, WRITE_THROTTLE_MS);
  }

  private scheduleFull(delay: number) {
    if (this.disposed) return;
    if (this.fullTimer !== null) clearTimeout(this.fullTimer);
    this.fullTimer = setTimeout(() => {
      this.fullTimer = null;
      this.fullRescan();
    }, delay);
  }

  private scheduleBackfill() {
    if (this.disposed || this.backfillTimer !== null || this.pending.length === 0) return;
    this.backfillTimer = setTimeout(() => {
      this.backfillTimer = null;
      this.backfillStep();
    }, 0);
  }

  /** Scroll events can fire per line during output: coalesce to one window pass per frame. */
  private scheduleWindow() {
    if (this.disposed || this.frame !== null) return;
    this.frame = raf(() => {
      this.frame = null;
      if (this.disposed) return;
      this.syncTrim();
      this.renderWindow();
    });
  }

  // ---------------------------------------------------------------- layer 1: scanning

  /** After output: rescan the screen region and any lines that just got pushed into scrollback. */
  private incrementalScan() {
    if (this.disposed || this.matchers.length === 0) return;
    this.syncTrim();

    const buf = this.term.buffer.active;
    const screenTop = buf.baseY;
    const last = buf.length - 1;
    let from = Math.max(0, Math.min(this.screenStart - this.trimmed, screenTop));

    // Huge burst (e.g. `cat bigfile`): scan the newest lines now, the rest in the background.
    if (last - from + 1 > SYNC_SCAN_LIMIT) {
      const syncFrom = last - SYNC_SCAN_LIMIT + 1;
      this.pending.push({ lo: from + this.trimmed, hi: syncFrom - 1 + this.trimmed });
      from = syncFrom;
      this.scheduleBackfill();
    }

    for (let y = from; y <= last; y++) this.scanLine(y, y >= screenTop);

    // lines that left the screen are frozen: forget their cached text
    const screenStartV = screenTop + this.trimmed;
    for (const v of this.screenText.keys()) if (v < screenStartV) this.screenText.delete(v);
    this.screenStart = screenStartV;

    this.renderWindow();
  }

  /** Rules / size / buffer changed: invalidate everything, viewport first, rest in background. */
  private fullRescan() {
    if (this.disposed) return;
    this.clearAll();
    this.resetVirtual();
    if (this.matchers.length === 0) return;

    const buf = this.term.buffer.active;
    const screenTop = buf.baseY;
    const last = buf.length - 1;
    const { lo, hi } = this.windowBounds();

    // window lines above the screen, then the screen region (text-cached for incremental updates)
    for (let y = lo; y <= Math.min(hi, screenTop - 1); y++) this.scanLine(y, false);
    for (let y = screenTop; y <= last; y++) this.scanLine(y, true);
    this.screenStart = screenTop;

    // everything else in the background; the stack pops the last push first
    const below = { lo: hi + 1, hi: screenTop - 1 };
    const above = { lo: 0, hi: lo - 1 };
    if (below.lo <= below.hi) this.pending.push(below);
    if (above.lo <= above.hi) this.pending.push(above);
    this.scheduleBackfill();

    this.renderWindow();
  }

  private backfillStep() {
    if (this.disposed) return;
    this.syncTrim();
    let budget = BACKFILL_CHUNK_LINES;
    while (budget > 0 && this.pending.length > 0) {
      const r = this.pending[this.pending.length - 1];
      const y = r.hi - this.trimmed;
      if (r.hi < r.lo || y < 0) {
        this.pending.pop();
        continue;
      }
      this.scanLine(y, false);
      r.hi--;
      budget--;
    }
    this.scheduleBackfill();
  }

  private isPending(v: number): boolean {
    for (const r of this.pending) if (v >= r.lo && v <= r.hi) return true;
    return false;
  }

  /** Scan one buffer line into the cache; re-render it if it's inside the window. */
  private scanLine(y: number, cacheText: boolean) {
    const line = this.term.buffer.active.getLine(y);
    if (!line) return;
    const v = y + this.trimmed;
    const text = line.translateToString(true);

    if (cacheText) {
      if (this.screenText.get(v) === text) return; // unchanged screen line
      this.screenText.set(v, text);
    }

    const spans = text.trim() ? this.findSpans(text) : null;
    if (spans) this.cache.set(v, spans);
    else this.cache.delete(v);

    if (v >= this.winLo && v <= this.winHi) this.renderLine(y, v);
  }

  /** Flat [start, end, matcherIndex, ...] or null when nothing matches. */
  private findSpans(text: string): number[] | null {
    const len = text.length;
    let owner: Int16Array | null = null; // matcher index + 1 per char, allocated on first match
    const claim = (start: number, end: number, mi: number) => {
      if (start >= end || end > len) return;
      if (!owner) owner = new Int16Array(len);
      for (let k = start; k < end; k++) if (owner[k]) return;
      owner.fill(mi + 1, start, end);
    };

    let lower: string | null = null;
    for (let mi = 0; mi < this.matchers.length; mi++) {
      const m = this.matchers[mi];
      if (m.re) {
        const re = m.re;
        re.lastIndex = 0;
        let r: RegExpExecArray | null;
        while ((r = re.exec(text)) !== null) {
          if (r[0].length === 0) {
            re.lastIndex++;
            continue;
          }
          claim(r.index, r.index + r[0].length, mi);
        }
      } else {
        const hay = m.insensitive ? (lower ??= text.toLowerCase()) : text;
        let idx = hay.indexOf(m.needle);
        while (idx !== -1) {
          claim(idx, Math.min(idx + m.needle.length, len), mi);
          idx = hay.indexOf(m.needle, idx + m.needle.length);
        }
      }
    }

    const o = owner as Int16Array | null;
    if (!o) return null;
    const spans: number[] = [];
    let i = 0;
    while (i < len) {
      const id = o[i];
      let j = i + 1;
      while (j < len && o[j] === id) j++;
      if (id) spans.push(i, j, id - 1);
      i = j;
    }
    return spans;
  }

  // ---------------------------------------------------------------- layer 2: rendering

  /** Buffer-line bounds of the rendered window: viewport plus one screen above and below. */
  private windowBounds(): { lo: number; hi: number } {
    const buf = this.term.buffer.active;
    const rows = this.term.rows;
    const viewTop = buf.viewportY;
    return { lo: Math.max(0, viewTop - rows), hi: Math.min(buf.length - 1, viewTop + 2 * rows - 1) };
  }

  /** Move the window to the current viewport, building decorations from the cache. */
  private renderWindow() {
    this.attachViewportListener(); // no-op once attached
    this.renderedViewTop = this.term.buffer.active.viewportY + this.trimmed;
    if (this.matchers.length === 0) return;
    const { lo, hi } = this.windowBounds();
    this.winLo = lo + this.trimmed;
    this.winHi = hi + this.trimmed;

    for (const v of this.rendered.keys()) if (v < this.winLo || v > this.winHi) this.clearRendered(v);

    for (let y = lo; y <= hi; y++) {
      const v = y + this.trimmed;
      if (this.rendered.has(v)) continue;
      if (this.isPending(v)) this.scanLine(y, false); // not cached yet: scan now (renders it)
      else if (this.cache.has(v)) this.renderLine(y, v);
    }
  }

  private renderLine(y: number, v: number) {
    this.clearRendered(v);
    const spans = this.cache.get(v);
    if (!spans) return;
    const buf = this.term.buffer.active;
    const marker = this.term.registerMarker(y - (buf.baseY + buf.cursorY));
    if (!marker) return;
    const decos: IDecoration[] = [];
    for (let i = 0; i < spans.length; i += 3) {
      const m = this.matchers[spans[i + 2]];
      if (!m) continue;
      const deco = this.term.registerDecoration({
        marker,
        x: spans[i],
        width: spans[i + 1] - spans[i],
        backgroundColor: m.bg,
        foregroundColor: m.fg,
      });
      if (deco) decos.push(deco);
    }
    this.rendered.set(v, { marker, decos });
  }

  private clearRendered(v: number) {
    const r = this.rendered.get(v);
    if (!r) return;
    r.decos.forEach((d) => d.dispose());
    r.marker.dispose();
    this.rendered.delete(v);
  }

  // ---------------------------------------------------------------- bookkeeping

  /** Detect lines trimmed off the top of the scrollback since the last call. */
  private syncTrim() {
    const anchor = this.anchor;
    if (anchor && anchor.isDisposed) {
      // More lines than the whole scrollback arrived since the last check: every tracked line
      // is gone. Start over; the next incremental scan covers the entire (all-new) buffer.
      this.clearAll();
      this.resetVirtual();
      return;
    }
    if (anchor) {
      const delta = this.anchorLine - anchor.line;
      if (delta > 0) {
        this.trimmed += delta;
        this.pruneTrimmed();
      }
      this.anchorLine = anchor.line;
      if (anchor.line >= this.term.rows) return; // still safely away from the top
      anchor.dispose();
    }
    this.anchor = this.term.registerMarker(0) ?? null;
    this.anchorLine = this.anchor ? this.anchor.line : 0;
  }

  private resetVirtual() {
    this.trimmed = 0;
    this.pruneFrom = 0;
    this.screenStart = 0;
    this.winLo = 0;
    this.winHi = -1;
    this.anchor?.dispose();
    this.anchor = this.term.registerMarker(0) ?? null;
    this.anchorLine = this.anchor ? this.anchor.line : 0;
  }

  /** Trimmed lines are gone from the buffer (xterm disposed their markers): drop references. */
  private pruneTrimmed() {
    for (let v = this.pruneFrom; v < this.trimmed; v++) {
      this.cache.delete(v);
      this.screenText.delete(v);
      this.rendered.delete(v);
    }
    this.pruneFrom = Math.max(this.pruneFrom, this.trimmed);
  }

  private clearAll() {
    for (const r of this.rendered.values()) {
      r.decos.forEach((d) => d.dispose());
      r.marker.dispose();
    }
    this.rendered.clear();
    this.cache.clear();
    this.screenText.clear();
    this.pending = [];
  }
}
