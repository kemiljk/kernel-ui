import { Children, forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  dataAttr,
  renderElement,
  resolveClassName,
  type ClassNameValue,
  type RenderProp,
} from "../../utils/polymorphic";
import { isCertainIcon, useLabelEdgeIconRef } from "../../utils/pillIcons";
import styles from "./Button.module.css";

export interface ButtonState {
  variant: "primary" | "secondary" | "ghost" | "danger";
  size: "sm" | "md" | "lg";
  disabled: boolean;
  loading: boolean;
}

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  /** Visual role of the button. Defaults to `secondary`. */
  variant?: ButtonState["variant"];
  /** Defaults to `md`. */
  size?: ButtonState["size"];
  /** Shows a spinner and marks the button `aria-disabled` and `aria-busy`
   * without changing its layout width. */
  loading?: boolean;
  /** Icon placed before the label: any `svg`, `img` or icon component.
   * It's drawn at `--kernel-icon-size` in a slot concentric with the
   * button's corner. With no label (or a lone icon as `children`) the
   * button is icon-only: square, or a circle at Round. An icon passed as the
   * first or last child (`<Button><MenuIcon /> Menu</Button>`) lands in the
   * same slot, but passing it here is clearer and is laid out before the
   * first paint even without JavaScript. */
  iconStart?: ReactNode;
  /** Icon placed after the label. Same sizing as `iconStart`. */
  iconEnd?: ReactNode;
  className?: ClassNameValue<ButtonState>;
  /** Render as a different element, e.g. an anchor styled as a button.
   * The default is a real `<button type="button">`. */
  render?: RenderProp<ButtonState>;
  /** Overrides the default `data-slot="button"` composition hook. A component
   * that renders a Button as one of its own named parts sets this so its slot
   * name is the one consumers can select (`Dialog`'s close control is
   * `dialog-close`, not `button`) — matching what the same component's Custom
   * Element already emits. Declared explicitly because it can't just ride in
   * with the rest of the props: the default below is applied after the spread,
   * so it would otherwise win. */
  "data-slot"?: string;
}

/**
 * A real `<button>`. Renders as one by default because that's the only
 * element that gets click, keyboard (Space/Enter), focus, and form
 * association for free from the browser. Use `render` when the action
 * navigates, so it should be an `<a>` instead.
 *
 * Optically padded like `Badge`: the radius stops at half the control
 * height (a true pill at Round), inline padding grows by the width the
 * corners cut away, icons sit concentric with the corner, and the
 * capitals are centred by cap height rather than by the font's line box.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "secondary",
      size = "md",
      loading = false,
      disabled = false,
      iconStart,
      iconEnd,
      className,
      render,
      type = "button",
      children,
      "data-slot": dataSlot = "button",
      ...rest
    },
    ref,
  ) {
    const state: ButtonState = {
      variant,
      size,
      disabled: Boolean(disabled),
      loading,
    };

    const isDisabled = disabled || loading;

    // An svg/img (or data-icon element) first or last among the children
    // moves into the matching icon slot, and a lone one makes an icon-only
    // button, the same as `iconStart` with no label. Only what is
    // *certainly* an icon at render: a component child might render text
    // (<Trans>, an Astro slot), and promoting it would aria-hide the label.
    // An icon *component* at an edge stays in the label and is found after
    // render instead (useLabelEdgeIconRef), which lays it out as a slot.
    let labelNodes = Children.toArray(children).filter(
      (node) => !(typeof node === "string" && node.trim() === ""),
    );
    let leading: ReactNode = iconStart ?? null;
    let trailing: ReactNode = iconEnd ?? null;
    if (leading == null && labelNodes.length > 0 && isCertainIcon(labelNodes[0])) {
      leading = labelNodes[0];
      labelNodes = labelNodes.slice(1);
    }
    if (trailing == null && labelNodes.length > 0 && isCertainIcon(labelNodes[labelNodes.length - 1])) {
      trailing = labelNodes[labelNodes.length - 1];
      labelNodes = labelNodes.slice(0, -1);
    }
    const label = labelNodes.length > 0 ? labelNodes : null;
    const labelRef = useLabelEdgeIconRef<HTMLSpanElement>();
    // An icon with no label is both the first and last thing in the
    // button, so it takes both edge pulls and lands concentric.
    const hasStart = Boolean(leading) || (Boolean(trailing) && !label);
    const hasEnd = Boolean(trailing) || (Boolean(leading) && !label);

    // A real <button> gets the native `disabled` attribute, which is the
    // only thing that reliably blocks click, keyboard activation, and
    // form submission at once. `render` swaps in an arbitrary element
    // (often an <a>, which has no `disabled` semantics), so in that case
    // fall back to `aria-disabled`, drop it from the tab order, and
    // swallow the click ourselves instead of emitting an invalid
    // `disabled` attribute on a non-form element.
    const interactionProps: Record<string, unknown> = render
      ? {
          "aria-disabled": isDisabled || undefined,
          tabIndex: isDisabled ? -1 : rest.tabIndex,
          onClick: isDisabled
            ? (event: { preventDefault: () => void }) => event.preventDefault()
            : rest.onClick,
        }
      : {
          type,
          disabled: isDisabled,
        };

    return renderElement(
      render,
      "button",
      {
        ...rest,
        ...interactionProps,
        ref,
        "aria-busy": loading || undefined,
        className: [styles.root, resolveClassName(className, state)]
          .filter(Boolean)
          .join(" "),
        "data-slot": dataSlot,
        "data-variant": variant,
        "data-size": size,
        "data-loading": dataAttr(loading),
        "data-icon-start": dataAttr(hasStart),
        "data-icon-end": dataAttr(hasEnd),
        children: (
          <>
            {leading ? (
              <span className={styles.icon} aria-hidden="true">
                {leading}
              </span>
            ) : null}
            {label ? (
              <span ref={labelRef} className={styles.label}>
                {label}
              </span>
            ) : null}
            {trailing ? (
              <span className={styles.icon} aria-hidden="true">
                {trailing}
              </span>
            ) : null}
            {loading ? (
              <span className={styles.spinner} aria-hidden="true" data-kernel-motion="essential" />
            ) : null}
          </>
        ),
      },
      state,
    );
  },
);
