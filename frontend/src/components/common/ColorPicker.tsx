import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { keyActivate } from '../../utils/keyboard';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  presets?: string[];
}

type Hsv = { h: number; s: number; v: number };

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function hexToHsv(hex: string): Hsv {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

/** Drag inside an element and report the pointer position as 0..1 fractions. */
function useDrag(onMove: (x: number, y: number) => void) {
  return (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const update = (ev: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      onMove(
        Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)),
        Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))
      );
    };
    el.setPointerCapture(e.pointerId);
    update(e);
    const move = (ev: PointerEvent) => update(ev);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };
}

/** Themed colour picker: a swatch that opens a card with a colour area, hue slider, hex field and presets. */
export const ColorPicker: React.FC<ColorPickerProps> = ({ value, onChange, presets = [] }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(HEX_RE.test(value) ? value : '#E64D4D'));
  const [hexText, setHexText] = useState(value);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const openedByKeyboard = useRef(false);

  // Follow outside changes (preset click, typed hex in the form) without fighting the drag
  useEffect(() => {
    setHexText(value);
    if (HEX_RE.test(value) && hsvToHex(hsv).toUpperCase() !== value.toUpperCase()) setHsv(hexToHsv(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const apply = (next: Hsv) => {
    setHsv(next);
    onChange(hsvToHex(next));
  };

  const openPopup = () => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    setPos({ left: r.left, top: r.bottom + 4 });
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open || !popupRef.current) return;
    const r = popupRef.current.getBoundingClientRect();
    setPos((p) => ({
      left: Math.max(4, Math.min(p.left, window.innerWidth - r.width - 4)),
      top: Math.max(4, Math.min(p.top, window.innerHeight - r.height - 4)),
    }));
  }, [open]);

  useEffect(() => {
    if (open && openedByKeyboard.current) popupRef.current?.querySelector('input')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popupRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (popupRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const dragArea = useDrag((x, y) => apply({ ...hsv, s: x, v: 1 - y }));
  const dragHue = useDrag((x) => apply({ ...hsv, h: x * 360 }));

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className="color-picker-swatch"
        style={{ backgroundColor: HEX_RE.test(value) ? value : 'transparent' }}
        aria-label="Pick colour"
        onClick={(e) => {
          openedByKeyboard.current = e.detail === 0; // Enter / Space clicks have no click count
          if (open) setOpen(false);
          else openPopup();
        }}
      />
      {open &&
        createPortal(
          <div
            ref={popupRef}
            className="color-picker-popup"
            style={{ left: pos.left, top: pos.top }}
            onKeyDown={(e) => {
              if (e.key !== 'Tab') return;
              const items = popupRef.current!.querySelectorAll('input, [tabindex]');
              if (document.activeElement !== items[e.shiftKey ? 0 : items.length - 1]) return;
              e.preventDefault();
              setOpen(false);
              triggerRef.current?.focus();
            }}
          >
            <div
              className="color-picker-area"
              style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
              onPointerDown={dragArea}
            >
              <div className="color-picker-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
            </div>
            <div className="color-picker-hue" onPointerDown={dragHue}>
              <div className="color-picker-hue-thumb" style={{ left: `${(hsv.h / 360) * 100}%` }} />
            </div>
            <input
              type="text"
              className="color-picker-hex"
              value={hexText}
              maxLength={7}
              spellCheck={false}
              onChange={(e) => {
                const text = e.target.value;
                setHexText(text);
                if (HEX_RE.test(text)) {
                  setHsv(hexToHsv(text));
                  onChange(text.toUpperCase());
                }
              }}
            />
            {presets.length > 0 && (
              <div className="color-picker-presets">
                {presets.map((c) => (
                  <span
                    key={c}
                    className={`color-picker-preset${value.toUpperCase() === c.toUpperCase() ? ' selected' : ''}`}
                    style={{ backgroundColor: c }}
                    role="button"
                    aria-label={`Colour ${c}`}
                    aria-pressed={value.toUpperCase() === c.toUpperCase()}
                    onClick={() => onChange(c)}
                    {...keyActivate(() => onChange(c))}
                  />
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
