import React, { useCallback, useEffect, useRef, useState } from 'react';

export type ReorderAxis = 'vertical' | 'grid';

interface ActiveDragState {
  groupKey: string;
  fromIndex: number;
  overIndex: number;
  axis: ReorderAxis;
  dx: number;
  dy: number;
}

interface DragSession {
  pointerId: number;
  handleEl: HTMLElement;
  groupKey: string;
  fromIndex: number;
  overIndex: number;
  count: number;
  axis: ReorderAxis;
  itemLabel: string;
  onReorder: (from: number, to: number) => void;
  startX: number;
  startY: number;
  startScrollY: number;
  lastClientX: number;
  lastClientY: number;
  itemRects: Map<number, DOMRect>;
  cancelled: boolean;
  rafId: number;
  lastFrameTime: number;
  onWindowKeyDown: (e: KeyboardEvent) => void;
}

export interface HandlePropsInput {
  groupKey: string;
  index: number;
  count: number;
  axis: ReorderAxis;
  itemLabel: string;
  onReorder: (from: number, to: number) => void;
}

export interface ItemDragState {
  isDragging: boolean;
  isDropTarget: boolean;
  dropPosition: 'before' | 'after' | null;
  dragStyle: React.CSSProperties | undefined;
}

const EDGE_SCROLL_ZONE = 72;
const MAX_SCROLL_SPEED_PX_PER_SEC = 560;

/**
 * Reusable pointer + keyboard reordering hook for 1D vertical lists and 2D grids/wrapped rows.
 * - Uses dedicated drag handles with pointer capture so inputs remain selectable.
 * - Tracks one pointerId at a time and cancels cleanly on Escape.
 * - Keeps sibling nodes in place during drag and commits a single reorder on pointerup.
 * - Respects prefers-reduced-motion and announces completed/cancelled moves via role="status".
 */
export function usePointerReorder() {
  const itemRefs = useRef<Map<string, Map<number, HTMLElement>>>(new Map());
  const sessionRef = useRef<DragSession | null>(null);
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const announceTimerRef = useRef<number | null>(null);

  const announce = useCallback((message: string) => {
    setAnnouncement('');
    if (announceTimerRef.current !== null) {
      window.clearTimeout(announceTimerRef.current);
    }
    announceTimerRef.current = window.setTimeout(() => {
      setAnnouncement(message);
      announceTimerRef.current = null;
    }, 30);
  }, []);

  useEffect(() => {
    return () => {
      if (announceTimerRef.current !== null) {
        window.clearTimeout(announceTimerRef.current);
      }
      const session = sessionRef.current;
      if (session) {
        window.cancelAnimationFrame(session.rafId);
        window.removeEventListener('keydown', session.onWindowKeyDown);
        document.documentElement.classList.remove('editor-dragging');
        sessionRef.current = null;
      }
    };
  }, []);

  const registerItem = useCallback((groupKey: string, index: number) => {
    return (el: HTMLElement | null) => {
      let groupMap = itemRefs.current.get(groupKey);
      if (el) {
        if (!groupMap) {
          groupMap = new Map();
          itemRefs.current.set(groupKey, groupMap);
        }
        groupMap.set(index, el);
      } else if (groupMap) {
        groupMap.delete(index);
        if (groupMap.size === 0) {
          itemRefs.current.delete(groupKey);
        }
      }
    };
  }, []);

  const computeOverIndex = useCallback(
    (session: DragSession, clientX: number, clientY: number): number => {
      const groupMap = itemRefs.current.get(session.groupKey);
      if (!groupMap) return session.fromIndex;

      const scrollDeltaY = window.scrollY - session.startScrollY;
      const entries: Array<{ idx: number; rect: DOMRect }> = [];

      for (let i = 0; i < session.count; i++) {
        // Use the initial rect snapshot (adjusted by scroll delta) for the dragged item
        // so its active translate3d transform never skews hit testing.
        if (i === session.fromIndex) {
          const snap = session.itemRects.get(i);
          if (snap) {
            entries.push({
              idx: i,
              rect: new DOMRect(snap.left, snap.top - scrollDeltaY, snap.width, snap.height),
            });
          }
          continue;
        }
        const el = groupMap.get(i);
        if (el) {
          entries.push({ idx: i, rect: el.getBoundingClientRect() });
        }
      }

      if (entries.length === 0) return session.fromIndex;

      if (session.axis === 'vertical') {
        // Midpoint comparison along the vertical axis
        let target = entries[entries.length - 1].idx;
        for (const { idx, rect } of entries) {
          const midY = (rect.top + rect.bottom) / 2;
          if (clientY < midY) {
            target = idx;
            break;
          }
        }
        // When moving down past items without triggering an earlier midpoint, stay at last item
        if (target > session.fromIndex) {
          // If pointer is still strictly inside the dragged item's own slot, keep no-op
          const selfEntry = entries.find((e) => e.idx === session.fromIndex);
          if (selfEntry && clientY >= selfEntry.rect.top && clientY <= selfEntry.rect.bottom) {
            return session.fromIndex;
          }
          // Snap to the last item whose midpoint the pointer has passed
          let passedIdx = session.fromIndex;
          for (const { idx, rect } of entries) {
            if (idx > session.fromIndex && clientY >= (rect.top + rect.bottom) / 2) {
              passedIdx = idx;
            }
          }
          return passedIdx;
        }
        return target;
      }

      // Grid / wrapped flex row: check exact containment first
      for (const { idx, rect } of entries) {
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          return idx;
        }
      }

      // Otherwise pick nearest item center with slight vertical weighting so wrapped rows feel natural
      let bestIdx = session.fromIndex;
      let bestDist = Infinity;
      for (const { idx, rect } of entries) {
        const cx = (rect.left + rect.right) / 2;
        const cy = (rect.top + rect.bottom) / 2;
        const dist = Math.hypot(clientX - cx, (clientY - cy) * 1.4);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      }
      return bestIdx;
    },
    []
  );

  const updateDragVisuals = useCallback(
    (session: DragSession) => {
      const overIndex = computeOverIndex(session, session.lastClientX, session.lastClientY);
      session.overIndex = overIndex;
      const scrollDeltaY = window.scrollY - session.startScrollY;
      setDragState({
        groupKey: session.groupKey,
        fromIndex: session.fromIndex,
        overIndex,
        axis: session.axis,
        dx: session.lastClientX - session.startX,
        dy: session.lastClientY - session.startY + scrollDeltaY,
      });
    },
    [computeOverIndex]
  );

  const finishDrag = useCallback(
    (commit: boolean) => {
      const session = sessionRef.current;
      if (!session) return;
      sessionRef.current = null;

      window.cancelAnimationFrame(session.rafId);
      window.removeEventListener('keydown', session.onWindowKeyDown);
      document.documentElement.classList.remove('editor-dragging');

      try {
        if (session.handleEl.hasPointerCapture(session.pointerId)) {
          session.handleEl.releasePointerCapture(session.pointerId);
        }
      } catch {
        // Ignore if capture was already released by the browser
      }

      setDragState(null);

      if (commit && !session.cancelled && session.overIndex !== session.fromIndex) {
        session.onReorder(session.fromIndex, session.overIndex);
        announce(
          `Moved ${session.itemLabel} to position ${session.overIndex + 1} of ${session.count}`
        );
      } else if (session.cancelled) {
        announce(`Cancelled reordering ${session.itemLabel}`);
      }
    },
    [announce]
  );

  const getHandleProps = useCallback(
    ({ groupKey, index, count, axis, itemLabel, onReorder }: HandlePropsInput) => {
      return {
        onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
          if (e.button !== 0 || count < 2) return;
          if (sessionRef.current) return;

          e.preventDefault();
          e.stopPropagation();

          const handleEl = e.currentTarget;
          try {
            handleEl.setPointerCapture(e.pointerId);
          } catch {
            // Fallback gracefully if synthetic pointer lacks active capture
          }

          const groupMap = itemRefs.current.get(groupKey);
          const itemRects = new Map<number, DOMRect>();
          if (groupMap) {
            groupMap.forEach((el, i) => {
              itemRects.set(i, el.getBoundingClientRect());
            });
          }

          const onWindowKeyDown = (keyEvent: KeyboardEvent) => {
            if (keyEvent.key === 'Escape' && sessionRef.current) {
              keyEvent.preventDefault();
              sessionRef.current.cancelled = true;
              finishDrag(false);
            }
          };

          const session: DragSession = {
            pointerId: e.pointerId,
            handleEl,
            groupKey,
            fromIndex: index,
            overIndex: index,
            count,
            axis,
            itemLabel,
            onReorder,
            startX: e.clientX,
            startY: e.clientY,
            startScrollY: window.scrollY,
            lastClientX: e.clientX,
            lastClientY: e.clientY,
            itemRects,
            cancelled: false,
            rafId: 0,
            lastFrameTime: performance.now(),
            onWindowKeyDown,
          };

          sessionRef.current = session;
          document.documentElement.classList.add('editor-dragging');
          window.addEventListener('keydown', onWindowKeyDown);

          setDragState({
            groupKey,
            fromIndex: index,
            overIndex: index,
            axis,
            dx: 0,
            dy: 0,
          });

          const tickScroll = (now: number) => {
            const active = sessionRef.current;
            if (!active) return;

            const dt = Math.min(0.05, Math.max(0, (now - active.lastFrameTime) / 1000));
            active.lastFrameTime = now;

            const vh = window.innerHeight;
            let scrollSpeed = 0;
            if (active.lastClientY < EDGE_SCROLL_ZONE) {
              const t = Math.min(1.5, (EDGE_SCROLL_ZONE - active.lastClientY) / EDGE_SCROLL_ZONE);
              scrollSpeed = -MAX_SCROLL_SPEED_PX_PER_SEC * t;
            } else if (active.lastClientY > vh - EDGE_SCROLL_ZONE) {
              const t = Math.min(
                1.5,
                (active.lastClientY - (vh - EDGE_SCROLL_ZONE)) / EDGE_SCROLL_ZONE
              );
              scrollSpeed = MAX_SCROLL_SPEED_PX_PER_SEC * t;
            }

            if (scrollSpeed !== 0) {
              const before = window.scrollY;
              window.scrollBy(0, scrollSpeed * dt);
              if (window.scrollY !== before) {
                updateDragVisuals(active);
              }
            }

            active.rafId = window.requestAnimationFrame(tickScroll);
          };

          session.rafId = window.requestAnimationFrame(tickScroll);
        },
        onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
          const session = sessionRef.current;
          if (!session || e.pointerId !== session.pointerId) return;
          session.lastClientX = e.clientX;
          session.lastClientY = e.clientY;
          updateDragVisuals(session);
        },
        onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
          const session = sessionRef.current;
          if (!session || e.pointerId !== session.pointerId) return;
          finishDrag(true);
        },
        onPointerCancel: (e: React.PointerEvent<HTMLElement>) => {
          const session = sessionRef.current;
          if (!session || e.pointerId !== session.pointerId) return;
          session.cancelled = true;
          finishDrag(false);
        },
        onLostPointerCapture: () => {
          const session = sessionRef.current;
          if (!session) return;
          finishDrag(false);
        },
        onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
          if (count < 2) return;
          if (axis === 'vertical') {
            if (e.key === 'ArrowUp' && index > 0) {
              e.preventDefault();
              onReorder(index, index - 1);
              announce(`Moved ${itemLabel} to position ${index} of ${count}`);
            } else if (e.key === 'ArrowDown' && index < count - 1) {
              e.preventDefault();
              onReorder(index, index + 1);
              announce(`Moved ${itemLabel} to position ${index + 2} of ${count}`);
            }
          } else {
            if (e.key === 'ArrowLeft' && index > 0) {
              e.preventDefault();
              onReorder(index, index - 1);
              announce(`Moved ${itemLabel} to position ${index} of ${count}`);
            } else if (e.key === 'ArrowRight' && index < count - 1) {
              e.preventDefault();
              onReorder(index, index + 1);
              announce(`Moved ${itemLabel} to position ${index + 2} of ${count}`);
            }
          }
        },
      };
    },
    [announce, finishDrag, updateDragVisuals]
  );

  const getItemDragState = useCallback(
    (groupKey: string, index: number): ItemDragState => {
      if (!dragState || dragState.groupKey !== groupKey) {
        return {
          isDragging: false,
          isDropTarget: false,
          dropPosition: null,
          dragStyle: undefined,
        };
      }

      if (dragState.fromIndex === index) {
        const reduced =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        return {
          isDragging: true,
          isDropTarget: false,
          dropPosition: null,
          dragStyle: {
            transform: reduced
              ? `translate3d(${dragState.dx}px, ${dragState.dy}px, 0)`
              : `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) scale(1.02)`,
            zIndex: 30,
            position: 'relative',
            pointerEvents: 'none',
            opacity: 0.92,
          },
        };
      }

      if (dragState.overIndex === index) {
        return {
          isDragging: false,
          isDropTarget: true,
          dropPosition: dragState.overIndex < dragState.fromIndex ? 'before' : 'after',
          dragStyle: undefined,
        };
      }

      return {
        isDragging: false,
        isDropTarget: false,
        dropPosition: null,
        dragStyle: undefined,
      };
    },
    [dragState]
  );

  return {
    registerItem,
    getHandleProps,
    getItemDragState,
    announcement,
    announce,
    isDragging: dragState !== null,
  };
}
