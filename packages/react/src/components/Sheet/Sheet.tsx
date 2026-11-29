import { forwardRef, useCallback, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
// Import order is load-bearing: `Dialog` pulls in `Dialog.module.css`, and
// `Sheet.module.css` has to land *after* it in the bundle. Sheet's per-side
// rules are specificity-matched to Dialog's (`.sheet[open][data-side="bottom"]`
// against `.content[open][data-side="bottom"]`), so source order is what
// decides them. Don't reorder these two imports.
import { Dialog, type DialogClassNames, type DialogOpenChangeReason, type DialogProps } from "../Dialog/Dialog";
import type { ChangeDetails } from "../../utils/changeDetails";
import { mergeRefs, resolveClassName } from "../../utils/polymorphic";
import { emitChange, useControllableState } from "../../utils/useControllableState";
import { parseSnapPoints } from "../../utils/snapPoints";
import {
  DEFAULT_CLOSE_THRESHOLD,
  DEFAULT_VELOCITY_THRESHOLD,
  type SheetDragOptions,
  type SheetSide,
} from "../../utils/sheetDrag";
import { prefersReducedMotion } from "../../utils/exitTransition";
import { runSpring, type SpringConfig } from "../../utils/spring";
import { ScrollArea } from "../ScrollArea/ScrollArea";
import { useSheetDrag } from "./useSheetDrag";
import styles from "./Sheet.module.css";

export type { SheetSide };

export interface SheetClassNames extends DialogClassNames {
  handle?: string;
  body?: string;
  footer?: string;
}

/** Why the sheet asked to close: every `Dialog` reason, plus a drag past the
 * close threshold (`"drag-dismiss"`) and the window growing wider than
 * `maxDisplayWidth` (`"max-display-width"`). */
export type SheetOpenChangeReason = DialogOpenChangeReason | "drag-dismiss" | "max-display-width";

export interface SheetProps extends Omit<DialogProps, "side" | "className" | "classNames" | "onOpenChange"> {
  /** Called with `false` and the reason when the sheet asks to close: every
   * `Dialog` reason plus `"drag-dismiss"` and `"max-display-width"`; see
   * `Dialog`'s `onOpenChange`. */
  onOpenChange: (open: boolean, details: ChangeDetails<SheetOpenChangeReason>) => void;
  /** Edge the sheet is anchored to and dismissed toward. */
  side?: SheetSide;
  /** Show the grabber. Purely an affordance — dragging works without it unless
   * `handleOnly` is set. */
  showHandle?: boolean;
  /** Restrict dragging to the handle. Worth setting whenever the sheet's body
   * scrolls, since it removes any contest between the two gestures. */
  handleOnly?: boolean;
  /** When false the sheet can't be dragged or backdrop-dismissed. */
  dismissible?: boolean;
  /** Fraction of the sheet's own size that must be dragged to dismiss. Defaults to `0.25`. */
  closeThreshold?: number;
  /** Dismiss velocity in px/ms, applied regardless of distance travelled. Defaults to `0.5`. */
  velocityThreshold?: number;
  /** Detach the sheet from the screen edges: a gap on three sides and all four
   * corners rounded. Purely visual — the gesture is unchanged. Size the gap
   * with `--kernel-sheet-inset-inline` / `--kernel-sheet-inset-block`. */
  inset?: boolean;
  /** Viewport width, in px, above which this sheet shouldn't exist. Opening
   * wider than the limit closes it again immediately, and so does widening the
   * window past it while open — for the common case of a sheet on small
   * screens and a centred `Dialog` on large ones. */
  maxDisplayWidth?: number;
  /** Pinned below the scrolling body — an action row, a total, a Checkout
   * button. It takes over the safe-area padding from the sheet so its own
   * background runs under the home indicator instead of leaving a strip of
   * surface beneath it, and it's a drag surface like the handle. */
  footer?: ReactNode;
  /** Resting sizes as percentages of the viewport — `[25, 55, 92]` for the shape
   * every maps app converges on. A flick steps exactly one snap; a slower
   * release lands on the nearest; dragging below the smallest dismisses.
   *
   * Percentages of the extent the sheet grows along, so `dvh` for `bottom` and
   * `top` and `dvw` for `left` and `right`. A snap means the same thing on every
   * side: how much of the screen the sheet takes up. */
  snapPoints?: number[];
  /** Controlled resting snap. Must be one of `snapPoints`. */
  snap?: number;
  /** Snap the sheet opens at. Defaults to the largest, which is the least
   * surprising thing for a sheet that was just asked to appear. */
  defaultSnap?: number;
  onSnapChange?: (snap: number) => void;
  /** How a snap settle is carried. `true` (the default) uses a real spring, so
   * the sheet leaves at the speed the finger was actually moving — something a
   * `cubic-bezier` can't express, since a curve has no notion of initial
   * velocity. `false` falls back to the stylesheet's transition. Pass
   * `{ attraction, friction }` to tune: higher attraction is springier, higher
   * friction settles sooner and overshoots less.
   *
   * Ignored under `prefers-reduced-motion`, where the settle is instant. */
  spring?: boolean | Partial<SpringConfig>;
  className?: string;
  /** Per-part class names: `Dialog`'s slots plus `handle`. */
  classNames?: SheetClassNames;
  /** Fires on every drag frame with how far the sheet has travelled, 0–1. */
  onDrag?: (percent: number) => void;
  /** Fires once on release with whether the sheet stayed open. */
  onRelease?: (open: boolean) => void;
}

/**
 * An edge-anchored sheet: Kernel's `Dialog` plus the gesture layer it doesn't
 * have.
 *
 * Everything modal about this is the platform's — `Dialog` renders a real
 * `<dialog>` opened with `showModal()`, so the focus trap, top-layer stacking,
 * Escape handling, `::backdrop`, and focus restoration are native rather than
 * reimplemented, and there is no portal, no scroll-lock hack, and no
 * `aria-modal`. What's added here is drag-to-dismiss with velocity, damped
 * overdrag, and a backdrop that tracks the drag — the parts that make a sheet
 * feel like a sheet instead of a modal that happens to sit at the bottom.
 *
 * The dismiss decision is distance *or* velocity: a release past 25% of the
 * sheet's size, or one whose last 100ms moved faster than 0.5px/ms toward the
 * edge, closes it — so a short flick works and a long, slow drag works, and a
 * drag that parks before letting go doesn't fling the sheet away. Velocity is
 * windowed rather than averaged over the gesture, which is why the bar is 0.5
 * and not Vaul's 0.11 (see `gesture.ts`, shared with Toast's swipe). A finger
 * pulling back at release keeps the sheet open even past the distance line.
 * Anything short of dismissal eases back on `--kernel-ease-drawer` over
 * `--kernel-duration-sheet` (the stylesheet's own open transition, so the
 * settle and the entrance are one motion); dragging past the open position
 * rubber-bands asymptotically instead of stopping dead. A dismissal leaves
 * from wherever the finger let go, on the exit timing, rather than restarting
 * from the resting position.
 *
 * The handle is `aria-hidden` decoration (the sheet is already dismissable by
 * Escape, the close button, and the backdrop), which is why it can be
 * absolutely positioned at the anchored edge rather than needing to come first
 * in the DOM: `Dialog` puts its `<header>` first, and reordering that for a
 * decorative grabber would be the wrong trade.
 */
export const Sheet = forwardRef<HTMLDialogElement, SheetProps>(function Sheet(
  {
    side = "bottom",
    showHandle = true,
    handleOnly = false,
    dismissible = true,
    closeThreshold = DEFAULT_CLOSE_THRESHOLD,
    velocityThreshold = DEFAULT_VELOCITY_THRESHOLD,
    inset = false,
    maxDisplayWidth,
    footer,
    snapPoints,
    snap,
    defaultSnap,
    onSnapChange,
    spring = true,
    className,
    classNames,
    children,
    onDrag,
    onRelease,
    open,
    onOpenChange,
    closeOnBackdropClick = true,
    ...rest
  },
  forwardedRef,
) {
  const {
    handle: handleClassName,
    body: bodyClassName,
    footer: footerClassName,
    ...dialogClassNames
  } = classNames ?? {};

  // Returning the veto lets the drag engine settle the sheet back instead of
  // leaving it translated off-screen.
  const handleDismiss = useCallback(() => emitChange(onOpenChange, false, "drag-dismiss"), [onOpenChange]);

  const snaps = useMemo(() => parseSnapPoints(snapPoints), [snapPoints]);

  // Held in a ref and read at settle time, not captured: `prefersReducedMotion`
  // is a live query, and a user flipping the OS setting mid-session shouldn't
  // need the sheet remounted to respect it.
  const springRef = useRef(spring);
  springRef.current = spring;

  const animate = useMemo<SheetDragOptions["animate"]>(() => {
    return (settle) => {
      const config = springRef.current;
      // Reduced motion gets no settle animation at all — but note that dragging
      // still tracks the finger, because direct manipulation is the user's own
      // movement rather than decoration the component added.
      if (config === false || prefersReducedMotion()) {
        settle.onFrame(settle.toPx);
        settle.onDone();
        return () => {};
      }
      return runSpring({
        from: settle.fromPx,
        to: settle.toPx,
        // The gesture measures speed toward dismissal, which always *shrinks* the
        // sheet, while the value being animated is the size it grows along.
        velocity: -settle.velocityY,
        config: config === true ? null : config,
        onFrame: settle.onFrame,
        onDone: settle.onDone,
      });
    };
  }, []);
  const [activeSnap, setActiveSnap] = useControllableState<number | undefined>({
    value: snap,
    // The tallest snap: a sheet asked to appear should show as much of itself as
    // it's allowed to, and `defaultSnap` is there for the peek case.
    defaultValue: defaultSnap ?? snaps[snaps.length - 1],
    onChange: (next) => {
      if (next !== undefined) onSnapChange?.(next);
    },
  });

  // A width limit can't refuse to open — `open` is the caller's state, not
  // ours — so it closes instead, which lands in the same place. Measured on
  // every open as well as on resize, so a sheet opened wide never appears.
  useEffect(() => {
    if (!open || maxDisplayWidth === undefined) return;
    const check = () => {
      if (window.innerWidth > maxDisplayWidth) emitChange(onOpenChange, false, "max-display-width");
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [open, maxDisplayWidth, onOpenChange]);

  const { setNode, setHandle, setFooter, snapTo } = useSheetDrag({
    side,
    open,
    enabled: dismissible,
    handleOnly,
    closeThreshold,
    velocityThreshold,
    snapPoints: snaps,
    snap: activeSnap ?? null,
    onDismiss: handleDismiss,
    onDrag,
    onRelease,
    onSnapChange: setActiveSnap,
    animate,
  });

  // Only for a *later* change from the caller. The opening height comes from the
  // `snap` option instead, read when the engine resets: calling in here on mount
  // would race the engine's own attach, which happens a render later because the
  // node arrives through a callback ref.
  useEffect(() => {
    if (activeSnap !== undefined) snapTo(activeSnap);
  }, [activeSnap, snapTo]);

  // Must be memoised. `mergeRefs` returns a fresh callback each call, and React
  // detaches and reattaches a callback ref whose identity changed — which tears
  // down the gesture listeners. Any re-render mid-drag (a fetch resolving, a
  // parent updating) would otherwise cancel the drag halfway through.
  const mergedRef = useMemo(() => mergeRefs(forwardedRef, setNode), [forwardedRef, setNode]);

  return (
    <Dialog
      ref={mergedRef}
      side={side}
      open={open}
      onOpenChange={onOpenChange}
      closeOnBackdropClick={dismissible && closeOnBackdropClick}
      classNames={{
        ...dialogClassNames,
        root: (state) =>
          [
            styles.sheet,
            inset ? styles.inset : null,
            className,
            resolveClassName(dialogClassNames.root, state),
          ]
            .filter(Boolean)
            .join(" "),
      }}
      {...rest}
    >
      {showHandle ? (
        <div
          ref={setHandle}
          data-slot="sheet-handle"
          aria-hidden="true"
          className={[styles.handle, handleClassName].filter(Boolean).join(" ")}
        >
          <span className={styles.handleBar} />
        </div>
      ) : null}
      {/* Safari's floating toolbar tints the strip beneath it with a fixed
          element it finds at the bottom edge. Inside a modal <dialog> that is
          the scrim, unless the sheet offers a real element of its own; see
          `.edge` in Sheet.module.css. */}
      <span aria-hidden="true" data-slot="sheet-edge" className={styles.edge} />
      {/* Dialog gives one content wrapper for all children, so a footer put
          among them would scroll away with the rest. Sheet splits that wrapper
          into a scrolling body and a pinned footer instead, which is also what
          lets the footer own the safe-area padding. */}
      <ScrollArea
        edgeShadow
        className={[styles.body, bodyClassName].filter(Boolean).join(" ")}
        data-slot="sheet-body"
      >
        {children}
      </ScrollArea>
      {footer !== undefined ? (
        <div
          ref={setFooter}
          data-slot="sheet-footer"
          className={[styles.footer, footerClassName].filter(Boolean).join(" ")}
        >
          {footer}
        </div>
      ) : null}
    </Dialog>
  );
});
