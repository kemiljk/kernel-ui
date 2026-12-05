import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../../../../elements/src/components/ContextMenu/ContextMenu";

// jsdom has no popover API; the element only needs the calls to exist.
beforeAll(() => {
  HTMLElement.prototype.showPopover ??= function showPopover() {};
  HTMLElement.prototype.hidePopover ??= function hidePopover() {};
});

afterEach(() => {
  document.body.replaceChildren();
});

function mount() {
  const host = document.createElement("kernel-context-menu");
  host.innerHTML =
    `<div slot="trigger">Row</div>` +
    `<kernel-menu-item>Copy</kernel-menu-item>` +
    `<kernel-menu-item>Rename</kernel-menu-item>`;
  document.body.append(host);
  const trigger = host.querySelector<HTMLElement>('[slot="trigger"]');
  const menu = host.querySelector<HTMLElement>('[role="menu"]');
  const items = [...host.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  if (!trigger || !menu || items.length !== 2) throw new Error("context menu did not upgrade");
  return { trigger, menu, items };
}

function open(trigger: HTMLElement, event: MouseEvent) {
  trigger.dispatchEvent(event);
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

describe("<kernel-context-menu> focus", () => {
  it("focuses the menu, not an item, on a pointer open", async () => {
    const { trigger, menu, items } = mount();
    await open(trigger, new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 12, clientY: 8 }));
    expect(document.activeElement).toBe(menu);
    expect(items.includes(document.activeElement as HTMLElement)).toBe(false);
  });

  it("opens onto the first item from the context-menu key", async () => {
    const { trigger, items } = mount();
    await open(
      trigger,
      new PointerEvent("contextmenu", { bubbles: true, cancelable: true, pointerType: "", clientX: 4, clientY: 4 }),
    );
    expect(document.activeElement).toBe(items[0]);
  });
});
