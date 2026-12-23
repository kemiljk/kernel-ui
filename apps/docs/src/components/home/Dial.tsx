import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import type { AccentName } from "../../lib/theme";
import type { Settings } from "./examples";

const palette: AccentName[] = ["red", "orange", "amber", "green", "blue", "violet", "teal"];
const ticks = Array.from({ length: 71 }, (_, i) => (
  <path
    key={i}
    className={i % 5 ? "minor" : "major"}
    transform={`rotate(${i * 4 - 140} 160 160)`}
    d={i % 5 ? "M160 2v5" : "M160 2v11"}
  />
));

function Petals({ settings, select }: { settings: Settings; select?: (name: AccentName) => void }) {
  return (
    <span
      className="flower"
      role={select ? "group" : undefined}
      aria-label={select && "Choose an accent colour"}
    >
      {palette.map((name, i) => {
        const props = {
          "data-kernel-accent": name,
          hidden: name === "teal" && !settings.centre,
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
            aria-pressed={name === settings.accent}
            onClick={() => select(name)}
          />
        ) : (
          <i key={name} {...props} className={name === settings.accent ? "chosen" : undefined} />
        );
      })}
    </span>
  );
}

type DialProps = {
  settings: Settings;
  setWidth: (width: number) => void;
  select: (name: AccentName) => void;
};

export function Dial({ settings, setWidth, select }: DialProps) {
  const { width, accent } = settings;
  // 70 one-unit intervals over a 280 degree arc. Ignore the dead zone
  // below the readout instead of jumping across the ends of the scale.
  function adjust(e: PointerEvent<SVGPathElement>) {
    const bounds = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const x = e.clientX - bounds.left - bounds.width / 2,
      y = e.clientY - bounds.top - bounds.height / 2;
    if (Math.hypot(x, y) < bounds.width * 0.1) return;
    const angle = (Math.atan2(x, -y) * 180) / Math.PI;
    if (Math.abs(angle) <= 150) setWidth(55 + angle / 4);
  }
  return (
    <figure>
      <div className="art">
        <svg
          className="dial"
          width="320"
          height="320"
          viewBox="0 0 320 320"
          tabIndex={0}
          role="slider"
          aria-label="Petal width dial"
          aria-valuemin={20}
          aria-valuemax={90}
          aria-valuenow={width}
          onKeyDown={(e) => {
            const keyValues: Record<string, number> = {
              Home: 20,
              End: 90,
              ArrowUp: width + 1,
              ArrowRight: width + 1,
              ArrowDown: width - 1,
              ArrowLeft: width - 1,
              PageUp: width + 10,
              PageDown: width - 10,
            };
            if (Object.hasOwn(keyValues, e.key)) {
              e.preventDefault();
              setWidth(keyValues[e.key]);
            }
          }}
        >
          {ticks}
          <g className="needle" transform={`rotate(${(width - 55) * 4} 160 160)`}>
            <path d="M160 1v19" strokeWidth="5" strokeLinecap="round" />
            <circle cx="160" cy="3" r="4.5" stroke="none" />
          </g>
          <path
            className="track"
            d="M62.3 276.4A152 152 0 1 1 257.7 276.4"
            stroke="transparent"
            strokeWidth="34"
            fill="none"
            onPointerDown={(e) => {
              if (e.isPrimary && e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId);
                adjust(e);
                e.preventDefault();
              }
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) adjust(e);
            }}
          >
            <title>Drag to change petal width</title>
          </path>
        </svg>
        <span className="reading" aria-hidden="true">
          {width}
        </span>
        <Petals settings={settings} select={select} />
      </div>
      <figcaption>
        Choose accent <span aria-hidden="true">·</span> <output className="accent">{accent}</output>
      </figcaption>
    </figure>
  );
}

export function MiniMark({ settings }: { settings: Settings }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = button.current!;
    const art = el.closest(".work")!.querySelector<HTMLElement>(".art")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function place() {
      frame = 0;
      const { top, height } = art.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (-top / height - 0.35) / 0.55));
      const f = reduced.matches ? Number(t > 0.5) : t * t * (3 - 2 * t);
      el.hidden = f === 0;
      el.tabIndex = f > 0.5 ? 0 : -1;
      el.style.opacity = String(f);
      el.style.transform = "scale(" + (0.6 + 0.4 * f) + ")";
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(place);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(art);
    window.addEventListener("scroll", schedule, { passive: true });
    reduced.addEventListener("change", schedule);
    place();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      reduced.removeEventListener("change", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <button
      className="return"
      ref={button}
      hidden
      aria-label="Back to accent colours"
      onClick={() => {
        window.scrollTo({
          top: 0,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
        document.querySelector<HTMLElement>(".art [aria-pressed=true]")?.focus({ preventScroll: true });
      }}
    >
      <Petals settings={settings} />
    </button>
  );
}
