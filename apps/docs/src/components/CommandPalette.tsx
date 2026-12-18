import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { navigate } from "astro:transitions/client";
import { Button, CommandPalette as KernelCommandPalette } from "@kernelui-lib/react";
import type { CommandPaletteItem } from "@kernelui-lib/react";
import type { CatalogueItem } from "../data/components";
import { MagnifyingGlassIcon } from "./icons";

/** Dispatched by the mobile header search button so the same palette
 * instance the desktop trigger owns can open without a shared popover id. */
export const OPEN_COMMAND_PALETTE_EVENT = "kernel:open-command-palette";

const pages = [
  { name: "Home", href: "/", summary: "The kernel of the web, componentised." },
  { name: "Components", href: "/components/", summary: "Every component, built and planned." },
  { name: "Platforms", href: "/platforms/", summary: "React, Web Components, and headless usage." },
  { name: "Browser support", href: "/support/", summary: "Supported browsers, versioning and deprecation policy." },
  { name: "Installation", href: "/installation/", summary: "Install the packages and import the tokens." },
  { name: "Choosing Kernel", href: "/choosing/", summary: "When Kernel fits a project, and when another library fits better." },
  { name: "AI agents", href: "/agents/", summary: "Skills, MCP server and code check for coding agents." },
  { name: "Agent bridge", href: "/agent-bridge/", summary: "Let an in-page agent read and operate your UI, with WebMCP tools." },
  { name: "State & changes", href: "/state/", summary: "Controlled state, change reasons, and cancelling a change." },
  { name: "Theming", href: "/theming/", summary: "Every token that drives a component's appearance." },
  { name: "Icons", href: "/icons/", summary: "Use any icon set, tuned with two tokens." },
  { name: "CLI", href: "/cli/", summary: "Install and diagnose Kernel in a project." },
  { name: "Testing", href: "/testing/", summary: "Check keyboard behaviour and ARIA in your own tests." },
  { name: "Migration", href: "/migration/", summary: "Move an existing app onto Kernel." },
] as const;

function shortcutLabel() {
  if (typeof navigator === "undefined") return "⌘K";
  const ua = navigator.userAgent;
  return /Mac|iPhone|iPad|iPod/.test(ua) ? "⌘K" : "Ctrl+K";
}

/**
 * Sitewide search — wraps the shipped `@kernelui-lib/react` CommandPalette
 * (a real `<dialog>` with filter + listbox) rather than reimplementing the
 * same pattern with a hand-rolled `popover`. The trigger and ⌘K shortcut
 * stay site chrome; everything inside the panel is Kernel. The dialog
 * is portaled to `document.body` so it can open from the mobile header
 * menu even though the desktop trigger wrapper is `display: none`
 * below 800px — a `<dialog>` inside a hidden ancestor cannot
 * `showModal()` into the top layer.
 */
export default function CommandPalette({ components }: { components: Pick<CatalogueItem, "name" | "slug" | "element">[] }) {
  const [open, setOpen] = useState(false);
  const [kbdLabel, setKbdLabel] = useState("⌘K");
  // The portal below can only render once there's a real `document`, but
  // gating it on `typeof document` directly is a hydration mismatch: the
  // server renders nothing and the client's *first* render — the one React
  // diffs against the server's HTML — already has a document, so it renders
  // the dialog and the trees don't match. React then throws away and
  // re-renders this whole island, which is why the palette never worked.
  // A mount flag makes the first client render match the server's, and the
  // portal appears on the commit after. Nothing is lost: the palette is only
  // reachable by click or ⌘K, both of which need JS anyway.
  const [mounted, setMounted] = useState(false);

  const items: CommandPaletteItem[] = useMemo(
    () => [
      ...pages.map((page) => ({
        id: page.href,
        label: page.name,
        description: page.summary,
        onSelect: () => {
          setOpen(false);
          void navigate(page.href);
        },
      })),
      ...components.map((component) => ({
          id: component.slug,
          label: component.name,
          description: component.element,
          onSelect: () => {
            setOpen(false);
            void navigate(`/components/${component.slug}/`);
          },
        })),
    ],
    [components],
  );

  useEffect(() => {
    setMounted(true);
    setKbdLabel(shortcutLabel());
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    function handleOpenRequest() {
      setOpen(true);
    }
    window.addEventListener("keydown", handleShortcut);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpenRequest);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, handleOpenRequest);
    };
  }, []);

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="command-palette-trigger"
        iconStart={<MagnifyingGlassIcon />}
        onClick={() => setOpen(true)}
      >
        Search
        <kbd className="command-palette-kbd">{kbdLabel}</kbd>
      </Button>
      {mounted
        ? createPortal(
            // The wrapper is only a hook for the docs' glass styles
            // (glass.css); the dialog itself still opens in the top layer.
            <div className="site-command-palette">
              <KernelCommandPalette
                open={open}
                onOpenChange={setOpen}
                items={items}
                placeholder="Search components…"
                emptyMessage="No components match."
                blur
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
