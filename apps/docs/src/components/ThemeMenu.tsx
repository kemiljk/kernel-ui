import { Popover } from "@kernelui-lib/react";
import ThemeControls from "./ThemeControls";
import { Petals } from "./Petals";

export default function ThemeMenu() {
  return (
    <Popover
      placement="bottom"
      className="theme-menu-panel"
      render={
        <button type="button" className="theme-menu-trigger" aria-label="Theme" title="Theme">
          <Petals />
        </button>
      }
    >
      <ThemeControls />
    </Popover>
  );
}
