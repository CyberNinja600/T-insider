import React, { useCallback, useRef, useState } from 'react';

export type DropSide = 'before' | 'after';

/** New id order after moving `draggedId` before / after `targetId`. */
export function moveId(ids: string[], draggedId: string, targetId: string, side: DropSide): string[] {
  if (draggedId === targetId) return ids;
  const without = ids.filter((id) => id !== draggedId);
  let index = without.indexOf(targetId);
  if (index === -1) return ids;
  if (side === 'after') index += 1;
  without.splice(index, 0, draggedId);
  return without;
}

const DRAG_TYPE = 'application/x-tinsider-sort';

/**
 * Vertical drag & drop sorting of a list (e.g. packages), dragged by a grip handle.
 *
 * The handle itself is the HTML5 drag source (Chromium decides what is draggable at mouse-down, so the
 * draggable element must already be draggable then); the whole item is used as the drag image. Items are the
 * drop targets and show a marker above / below. Text selection, double-click rename and buttons inside an item
 * are unaffected because the item itself is never draggable.
 *
 * `pinned` items (e.g. the built-in Default package) can't be dragged and nothing can be dropped above them.
 */
export function useSortableList(onMove: (draggedId: string, targetId: string, side: DropSide) => void) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; side: DropSide } | null>(null);
  // Refs: drag events can fire before React re-renders with the new state
  const dragRef = useRef<string | null>(null);
  const dropRef = useRef(drop);
  dropRef.current = drop;

  const reset = useCallback(() => {
    dragRef.current = null;
    setDragId(null);
    setDrop(null);
  }, []);

  const handleProps = (id: string, pinned = false) => ({
    className: `sort-handle${pinned ? ' disabled' : ''}`,
    title: pinned ? 'This package is always first' : 'Drag to reorder',
    draggable: !pinned,
    onDragStart: (e: React.DragEvent<HTMLElement>) => {
      if (pinned) {
        e.preventDefault();
        return;
      }
      e.stopPropagation();
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(DRAG_TYPE, id);
      // Show the whole item under the pointer, grabbed where the grip is
      const item = (e.currentTarget as HTMLElement).closest('.sortable-item') as HTMLElement | null;
      if (item) {
        const r = item.getBoundingClientRect();
        e.dataTransfer.setDragImage(item, e.clientX - r.left, e.clientY - r.top);
      }
      dragRef.current = id;
      setDragId(id);
    },
    onDragEnd: reset,
  });

  const itemProps = (id: string, pinned = false) => ({
    'data-sort-state':
      dragId === id ? 'dragging' : drop && drop.id === id && dragId && dragId !== id ? `drop-${drop.side}` : undefined,
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      const dragged = dragRef.current;
      if (!dragged) return; // not one of our sort drags (e.g. a file or a terminal tab)
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = e.currentTarget.getBoundingClientRect();
      let side: DropSide = e.clientY < r.top + r.height / 2 ? 'before' : 'after';
      if (pinned) side = 'after'; // nothing goes above a pinned item
      setDrop((prev) => (prev && prev.id === id && prev.side === side ? prev : { id, side }));
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      const dragged = dragRef.current;
      if (!dragged) return;
      e.preventDefault();
      const d = dropRef.current;
      if (d && d.id !== dragged) onMove(dragged, d.id, d.side);
      reset();
    },
  });

  return { handleProps, itemProps, isDragging: dragId !== null };
}
