import React, { useEffect, useRef, useState } from 'react';

interface EditableNameProps {
  value: string;
  /** Called with the trimmed new name (only when it is non-blank and actually changed). */
  onRename: (name: string) => void;
  /** Built-in items (e.g. the Default highlight package) cannot be renamed. */
  disabled?: boolean;
  style?: React.CSSProperties;
}

/**
 * A name that becomes a text field on double-click.
 * Enter or clicking away saves, Esc cancels; a blank or unchanged name is ignored.
 * While not editing it renders the same `span[title]` as before, so existing locators keep working.
 */
export const EditableName: React.FC<EditableNameProps> = ({ value, onRename, disabled, style }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const nameRef = useRef<HTMLSpanElement>(null);
  const refocus = useRef(false);

  useEffect(() => {
    if (!editing) {
      if (refocus.current) nameRef.current?.focus();
      refocus.current = false;
      return;
    }
    const el = inputRef.current;
    el?.focus();
    el?.select();
  }, [editing]);

  const startEditing = () => {
    if (disabled) return;
    done.current = false;
    setDraft(value);
    setEditing(true);
  };

  const finish = (save: boolean) => {
    if (done.current) return; // Enter / Esc already finished; ignore the blur that follows
    done.current = true;
    setEditing(false);
    const trimmed = draft.trim();
    if (save && trimmed && trimmed !== value) onRename(trimmed);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="editable-name-input"
        value={draft}
        aria-label="Package name"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            refocus.current = true;
            finish(true);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            refocus.current = true;
            finish(false);
          }
        }}
        onBlur={() => finish(true)}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        style={{ ...style, cursor: 'text' }}
      />
    );
  }

  return (
    <span
      ref={nameRef}
      tabIndex={disabled ? undefined : 0}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'F2') return;
        e.preventDefault();
        startEditing();
      }}
      title={disabled ? value : `${value} (double-click to rename)`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        startEditing();
      }}
      style={{ ...style, cursor: disabled ? undefined : 'text' }}
    >
      {value}
    </span>
  );
};
