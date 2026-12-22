"use client";
import { useRef, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";

export function reorder<T>(items: readonly T[], from: number, to: number) {
  const result = items.slice();
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    to >= items.length ||
    from >= items.length
  )
    return result;
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}

// Only the handle captures the pointer. Text selection, links and scrolling
// elsewhere in the row keep their native behaviour, including on touchscreens.
export default function ReorderGrip({
  group,
  label,
  index,
  count,
  move,
}: {
  group: "pages" | "blocks" | "tasks" | "stocks";
  label: string;
  index: number;
  count: number;
  move: (to: number) => void;
}) {
  const target = useRef<HTMLElement | null>(null);
  const hint = "Drag to reorder or use the up and down arrow keys";
  function clear() {
    target.current?.removeAttribute("data-drop");
    target.current = null;
  }
  function update(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const row = el?.closest<HTMLElement>('[data-sort="' + group + '"]') ?? null;
    if (row !== target.current) {
      clear();
      target.current = row;
      if (row && Number(row.dataset.position) !== index)
        row.dataset.drop = "true";
    }
    const scroll =
      e.currentTarget.closest<HTMLElement>(".stock-results, aside") ??
      document.scrollingElement;
    if (!scroll) return;
    const bounds =
      scroll === document.scrollingElement
        ? { top: 0, bottom: innerHeight }
        : scroll.getBoundingClientRect();
    if (e.clientY < bounds.top + 36) scroll.scrollBy(0, -24);
    else if (e.clientY > bounds.bottom - 36) scroll.scrollBy(0, 24);
  }
  return (
    <button
      type="button"
      className="grip"
      aria-label={"Reorder " + label}
      title={hint}
      aria-keyshortcuts="ArrowUp ArrowDown"
      disabled={count < 2}
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const to = index + (e.key === "ArrowDown" ? 1 : -1);
        if (to >= 0 && to < count) {
          move(to);
          const handle = e.currentTarget;
          requestAnimationFrame(() => handle.focus());
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={update}
      onPointerUp={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        update(e);
        const to = Number(target.current?.dataset.position);
        clear();
        if (Number.isInteger(to) && to !== index && to >= 0 && to < count)
          move(to);
      }}
      onPointerCancel={clear}
      onLostPointerCapture={clear}
    >
      <GripVertical size={16} />
    </button>
  );
}
