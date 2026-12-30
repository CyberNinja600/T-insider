import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Codicon } from './Codicon';

export interface SelectItem {
  value: string;
  label: string;
  /** Extra text matched by the search box (e.g. host ip / username). */
  searchText?: string;
  /**
   * Visual extra shown beside the label (option rows and the trigger), e.g. a theme colour preview.
   * Must not contain text nodes: tests and the label match on the option text.
   */
  adornment?: React.ReactNode;
}

interface SearchableSelectProps {
  items: SelectItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  /** Popup width: 'auto' (default) = at least 300px, 'trigger' = exactly the trigger's width (stays inside e.g. a modal). */
  popupWidth?: 'auto' | 'trigger';
  /** Max visible rows before the list scrolls (default 10). */
  maxRows?: number;
}

/** Dropdown with a search box: trigger + filtered list popup. */
export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  items,
  value,
  onChange,
  className = '',
  popupWidth = 'auto',
  maxRows = 10,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [pos, setPos] = useState({ left: 0, top: 0, minWidth: 300 });
  // Vertical fit: shrink the list (it scrolls) so the popup never leaves the window
  const [fit, setFit] = useState<{ top?: number; listMax?: number }>({});
  const triggerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return items;
    return items.filter((it) => {
      const full = `${it.label} ${it.searchText || ''}`.toLowerCase();
      return words.every((w) => full.includes(w));
    });
  }, [items, query]);

  const selected = items.find((i) => i.value === value);

  const openPopup = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setQuery('');
    setFit({});
    setPos({ left: rect.left, top: rect.bottom + 2, minWidth: popupWidth === 'trigger' ? rect.width : Math.max(300, rect.width) });
    const idx = items.findIndex((i) => i.value === value);
    setHighlight(idx >= 0 ? idx : 0);
    setOpen(true);
  };

  const choose = (it: SelectItem) => {
    setOpen(false);
    onChange(it.value);
  };

  useLayoutEffect(() => {
    if (!open || !popupRef.current) return;
    // keep inside the window (autoFix)
    const r = popupRef.current.getBoundingClientRect();
    if (r.right > window.innerWidth) {
      setPos((p) => ({ ...p, left: Math.max(0, window.innerWidth - r.width - 4) }));
    }
  }, [open, filtered.length]);

  useLayoutEffect(() => {
    if (!open || !popupRef.current || !listRef.current || !triggerRef.current) return;
    const popup = popupRef.current;
    const list = listRef.current;
    const t = triggerRef.current.getBoundingClientRect();
    const chrome = popup.offsetHeight - list.offsetHeight;
    const wanted = Math.min(list.scrollHeight, listMaxHeight);
    const margin = 8;
    const below = window.innerHeight - t.bottom - 2 - margin;
    // Always drop down: when there is not enough room below, shrink the list (it scrolls) instead of flipping up
    let listMax = wanted;
    const top = t.bottom + 2;
    if (wanted + chrome > below) listMax = Math.max(60, below - chrome);
    setFit((prev) => (prev.top === top && prev.listMax === listMax ? prev : { top, listMax }));
  }, [open, filtered.length]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popupRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    const el = listRef.current?.children[highlight] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [highlight, open]);

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(filtered.length - 1, h + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const it = filtered[highlight] || filtered[0];
      if (it) choose(it);
      else setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      // no preventDefault: focus moves on from the trigger, not from the portalled popup
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const rows = Math.max(1, Math.min(items.length || maxRows, maxRows));
  const listMaxHeight = rows * 32 + 10;

  return (
    <>
      <div
        ref={triggerRef}
        className={`combo-box ${className}`}
        tabIndex={0}
        role="combobox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openPopup())}
        onKeyDown={(e) => {
          if (!open && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown')) {
            e.preventDefault();
            openPopup();
          }
        }}
      >
        <div className="combo-label">{selected ? selected.label : ''}</div>
        {selected?.adornment && <div className="combo-adornment">{selected.adornment}</div>}
        <div className="combo-arrow">
          <Codicon name="chevronDown" size={11} color="inherit" />
        </div>
      </div>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            className="searchable-combo-popup"
            style={{ left: pos.left, top: fit.top ?? pos.top, minWidth: pos.minWidth, width: pos.minWidth }}
          >
            <div className="search-input-container">
              <input
                autoFocus
                type="text"
                className="search-input"
                placeholder="Search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlight(0);
                }}
                onKeyDown={onSearchKey}
              />
            </div>
            <div
              ref={listRef}
              className="option-list-container"
              style={{ maxHeight: fit.listMax ?? listMaxHeight }}
            >
              {filtered.length === 0 ? (
                <div className="no-matches-label">No matches found</div>
              ) : (
                filtered.map((it, i) => (
                  <div
                    key={it.value}
                    className={`th-sp-option${i === highlight ? ' selected' : ''}${it.adornment ? ' has-adornment' : ''}`}
                    title={it.label}
                    onMouseEnter={() => setHighlight(i)}
                    onClick={() => choose(it)}
                  >
                    {it.adornment ? (
                      <>
                        <span className="th-sp-option-label">{it.label}</span>
                        {it.adornment}
                      </>
                    ) : (
                      it.label
                    )}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
