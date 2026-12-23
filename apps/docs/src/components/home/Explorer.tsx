import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  Button,
  Checkbox,
  NumberField,
  Progress,
  Select,
  Slider,
  Switch,
  Toggle,
} from "@kernelui-lib/react";
import {
  applyAccent,
  applyRadius,
  getStoredAccent,
  getStoredRadiusName,
  RADII,
  type AccentName,
} from "../../lib/theme";
import { defaults, type Entry, type Settings, type Platform, type View } from "./examples";
import { Dial, MiniMark } from "./Dial";
import Inspector from "./Inspector";

export default function Explorer({ entries }: { entries: Entry[] }) {
  const [settings, setSettings] = useState(defaults);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>("slider");
  const [view, setView] = useState<View>("html");
  const [platform, setPlatform] = useState<Platform>("react");
  const search = useRef<HTMLInputElement>(null);
  const work = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const { width, accent, shape, rotating, reversed, centre, native } = settings;
  function update(change: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...change }));
  }

  useEffect(() => {
    const name = getStoredRadiusName();
    update({
      accent: getStoredAccent() ?? defaults.accent,
      shape: RADII.find((r) => r.name === name) ?? defaults.shape,
    });
  }, []);
  useEffect(() => {
    const root = work.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      previous = 0;
    function paint() {
      root.style.setProperty("--angle", angle.current + "deg");
    }
    function tick(time: number) {
      if (previous)
        angle.current =
          (angle.current + (reversed ? -1 : 1) * Math.min(60, time - previous) * 0.024) % 360;
      previous = time;
      paint();
      frame = requestAnimationFrame(tick);
    }
    function start() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (reduced.matches) {
        angle.current = rotating ? (reversed ? -30 : 30) : 0;
        paint();
      } else if (rotating) frame = requestAnimationFrame(tick);
    }
    start();
    reduced.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", start);
    };
  }, [rotating, reversed]);

  function changeAccent(name: AccentName) {
    update({ accent: name, centre: centre || name === "teal" });
    applyAccent(name);
  }
  function changeShape(name: string) {
    const next = RADII.find((r) => r.name === name);
    if (next) {
      update({ shape: next });
      applyRadius(next);
    }
  }
  function setWidth(value: number) {
    update({ width: Math.min(90, Math.max(20, Math.round(value))) });
  }
  function reset() {
    angle.current = 0;
    work.current?.style.setProperty("--angle", "0deg");
    setSettings({ ...defaults, native });
    applyRadius(defaults.shape);
    applyAccent(defaults.accent);
  }
  const demos: Record<string, ReactNode> = {
    slider: (
      <Slider label="Petal width" min={20} max={90} value={width} onValueChange={setWidth} showValue />
    ),
    switch: (
      <Switch checked={rotating} onCheckedChange={(rotating) => update({ rotating })}>
        Rotate
      </Switch>
    ),
    button: (
      <Button type="button" variant="primary" onClick={reset}>
        Reset
      </Button>
    ),
    select: (
      <Select label="Shape" hideLabel value={shape.name} onValueChange={changeShape}>
        {RADII.map((r) => (
          <option key={r.name}>{r.name}</option>
        ))}
      </Select>
    ),
    checkbox: (
      <Checkbox
        checked={centre}
        onCheckedChange={(show) => {
          if (!show && accent === "teal") changeAccent("amber");
          update({ centre: show });
        }}
      >
        Show centre
      </Checkbox>
    ),
    "number-field": (
      <NumberField
        label="Petal width"
        hideLabel
        min={20}
        max={90}
        value={width}
        onValueChange={(n) => {
          if (n !== undefined) setWidth(n);
        }}
      />
    ),
    toggle: (
      <Toggle size="sm" pressed={reversed} onPressedChange={(reversed) => update({ reversed })}>
        Reverse
      </Toggle>
    ),
    progress: <Progress label="Petal width" max={90} value={width} />,
  };
  const featured = Object.keys(demos).flatMap((slug) => entries.filter((e) => e.slug === slug));
  const words = query.trim().toLowerCase();
  const visible =
    words || all
      ? [...featured, ...entries.filter((e) => !demos[e.slug])].filter((e) => {
          const haystack = [e.name, e.slug, e.element, e.category, e.elementTag, ...e.reactExports]
            .join(" ")
            .toLowerCase();
          return words.split(/\s+/).every((w) => haystack.includes(w));
        })
      : featured;

  function choose(v: View) {
    setView(v);
    if (v === "react" || v === "web") setPlatform(v);
  }
  function reveal(slug: string) {
    setOpen(slug);
    requestAnimationFrame(() => {
      const box = document.getElementById("row-" + slug);
      if (!box) return;
      if (!search.current) return;
      const head = search.current.closest(".bar")!.clientHeight,
        rect = box.getBoundingClientRect();
      if (rect.top < head || rect.bottom > innerHeight)
        box.scrollIntoView({ block: rect.height > innerHeight - head ? "start" : "nearest" });
    });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.focus();
        search.current?.select();
        return;
      }
      const names = Array.from(work.current!.querySelectorAll<HTMLButtonElement>(".name"));
      const index = names.findIndex((b) => b === e.target);
      if (e.key === "Escape") {
        const expanded = names.find((b) => b.getAttribute("aria-expanded") === "true");
        if (expanded) {
          e.preventDefault();
          setOpen(null);
          expanded.focus();
        } else if (search.current?.value) {
          e.preventDefault();
          setQuery("");
          setOpen(null);
          search.current.focus();
        }
      } else if (e.target === search.current && e.key === "Enter" && names[0]) {
        e.preventDefault();
        names[0].focus();
        reveal(names[0].value);
      } else if (
        (e.target === search.current || index >= 0) &&
        ["ArrowUp", "ArrowDown"].includes(e.key)
      ) {
        e.preventDefault();
        const next = index + (e.key === "ArrowDown" ? 1 : -1);
        if (next < 0) search.current?.focus();
        else names[Math.min(next, names.length - 1)]?.focus();
      }
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <div ref={work} className="work" style={{ "--weight": width / 60 } as CSSProperties}>
      <section className="intro">
        <div className="lead">
          <h1>
            HTML
            <br />
            at heart<span className="stop">.</span>
          </h1>
          <p>React and Web Components built on the elements your browser already knows.</p>
          <div className="control">
            <span className="lab">Shape</span>
            <div className="choice" role="group" aria-label="Control shape">
              {RADII.map((r) => (
                <button
                  key={r.name}
                  aria-pressed={shape.name === r.name}
                  onClick={() => changeShape(r.name)}
                >
                  {r.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Dial settings={settings} select={changeAccent} setWidth={setWidth} />
      </section>
      <section className="index" aria-label="Component index" data-unstyled={native || undefined}>
        <div className="bar">
          <MiniMark settings={settings} />
          <label className="field">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="7.5" />
              <path d="m16 16 6 6" />
            </svg>
            <input
              ref={search}
              type="search"
              placeholder="Find by name or HTML"
              aria-label="Find by name or HTML"
              autoComplete="off"
              aria-controls="results"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(null);
              }}
            />
            <kbd>⌘ K</kbd>
          </label>
          <div className="tools">
            <span className="count" role="status">
              {words
                ? visible.length + (visible.length === 1 ? " result" : " results")
                : entries.length + " components"}
            </span>
            <div className="format" role="group" aria-label="Component styling">
              <button
                data-variant="kernel"
                aria-pressed={!native}
                onClick={() => update({ native: false })}
              >
                Kernel
              </button>
              <button
                data-variant="native"
                aria-pressed={native}
                onClick={() => update({ native: true })}
              >
                Unstyled
              </button>
            </div>
          </div>
        </div>
        <div className="line guide" aria-hidden="true">
          <span>Component</span>
          <span>{words || all ? "Example or category" : "Try it"}</span>
          <span>Built on</span>
        </div>
        <div id="results">
          {visible.map((entry) => {
            const { slug, name } = entry,
              expanded = open === slug;
            const element = slug === "number-field" ? '<input type="number">' : entry.element;
            const markup = element
              .split(/(<[a-z0-9-]+)/g)
              .map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
            const disclosure = {
              "aria-expanded": expanded,
              "aria-controls": expanded ? "details-" + slug : undefined,
              onClick: () => (expanded ? setOpen(null) : reveal(slug)),
            };
            return (
              <div key={slug} id={"row-" + slug} className="group" data-slug={slug} data-open={expanded}>
                <div className="line">
                  <button className="name" value={slug} {...disclosure}>
                    {name}
                  </button>
                  {demos[slug] ? (
                    <div className="demo">{demos[slug]}</div>
                  ) : (
                    <div className="meta">{entry.category}</div>
                  )}
                  <code className="html">
                    {demos[slug] ? (
                      <button
                        className="element"
                        aria-label={element + " — inspect " + name + " HTML"}
                        onClick={() => {
                          choose("html");
                          reveal(slug);
                        }}
                      >
                        {markup}
                      </button>
                    ) : (
                      markup
                    )}
                  </code>
                  <button className="expand" aria-label={name + " details"} {...disclosure}>
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      aria-hidden="true"
                    >
                      <path d="M3 10h14M10 3v14" />
                    </svg>
                  </button>
                </div>
                {expanded && (
                  <Inspector
                    entry={entry}
                    settings={settings}
                    view={view}
                    platform={platform}
                    choose={choose}
                  />
                )}
              </div>
            );
          })}
        </div>
        {!visible.length && (
          <p className="empty">
            No matches. Try “range” or “dialog”.{" "}
            <button
              className="clear"
              onClick={() => {
                setQuery("");
                search.current?.focus();
              }}
            >
              Clear search
            </button>
          </p>
        )}
        {!words && (
          <button
            className="load"
            onClick={() => {
              flushSync(() => {
                setAll(!all);
                setOpen(null);
              });
              if (all) search.current?.focus();
              else work.current?.querySelectorAll<HTMLButtonElement>(".name")[featured.length]?.focus();
            }}
          >
            {all ? "Show live examples only" : "Browse all " + entries.length + " components ↓"}
          </button>
        )}
      </section>
    </div>
  );
}
