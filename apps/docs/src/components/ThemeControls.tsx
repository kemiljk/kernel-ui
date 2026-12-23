import { useEffect, useState } from "react";
import ThemeToggle from "./ThemeToggle";
import {
  ACCENTS,
  RADII,
  THEME_CHANGE_EVENT,
  applyAccent,
  applyRadius,
  getStoredAccent,
  getStoredRadiusName,
} from "../lib/theme";

export default function ThemeControls() {
  const [accent, setAccent] = useState<(typeof ACCENTS)[number]>("amber");
  const [activeRadius, setActiveRadius] = useState<string | null>(null);

  useEffect(() => {
    function sync() {
      setAccent(getStoredAccent() ?? "amber");
      // No stored preference yet means the site's actual default look
      // is in effect (see BaseLayout's no-FOUC script) — that default
      // IS the "Round" preset, so it should read as selected here too,
      // not as if nothing were chosen.
      setActiveRadius(getStoredRadiusName() ?? "Round");
    }
    sync();
    window.addEventListener(THEME_CHANGE_EVENT, sync);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, sync);
  }, []);

  return (
    <>
      <div className="theme-line">Dark mode <ThemeToggle /></div>
      <div>
        <div className="theme-line">Accent <span>{accent}</span></div>
        <div className="theme-colours" role="group" aria-label="Accent">
          {ACCENTS.map((name) => (
            <button
              type="button"
              key={name}
              data-kernel-accent={name}
              aria-label={name}
              title={name}
              aria-pressed={accent === name}
              onClick={() => applyAccent(name)}
            />
          ))}
        </div>
      </div>
      <div className="theme-shapes" role="group" aria-label="Corner shape">
        {RADII.map((radius) => (
          <button
            type="button"
            key={radius.name}
            aria-pressed={activeRadius === radius.name}
            style={{ borderRadius: radius.control ?? radius.value }}
            onClick={() => applyRadius(radius)}
          >
            {radius.name}
          </button>
        ))}
      </div>
    </>
  );
}
