import type { CSSProperties } from "react";
import type { AccentName } from "../lib/theme";

const palette: AccentName[] = ["red", "orange", "amber", "green", "blue", "violet", "teal"];

interface PetalProps {
  settings?: { accent: AccentName; centre: boolean };
  select?: (name: AccentName) => void;
}

export function Petals({ settings, select }: PetalProps) {
  return (
    <span
      className="flower"
      role={select ? "group" : undefined}
      aria-label={select && "Choose an accent colour"}
    >
      {palette.map((name, i) => {
        const props = {
          "data-kernel-accent": name,
          hidden: name === "teal" && settings?.centre === false,
          style: { "--a": i * 60 + 15 + "deg" } as CSSProperties,
        };
        const label = name[0].toUpperCase() + name.slice(1);
        return select ? (
          <button
            key={name}
            {...props}
            className="petal"
            title={label}
            aria-label={label}
            aria-pressed={name === settings?.accent}
            onClick={() => select(name)}
          />
        ) : (
          <i key={name} {...props} className={name === settings?.accent ? "chosen" : undefined} />
        );
      })}
    </span>
  );
}
