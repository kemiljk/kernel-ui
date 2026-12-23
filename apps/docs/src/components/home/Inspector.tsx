import { useRef, useState } from "react";
import { examples, type Entry, type Settings, type View, type Platform } from "./examples";

function Code({ text }: { text: string }) {
  const parts = text.split(
    /(<\/?[a-zA-Z-]+|\b(?:import|from)\b|\b(?:value|defaultValue|aria-pressed|aria-checked)=(?:"[^"]*"|\{\d+\})|\b(?:checked|defaultChecked|selected|defaultPressed|pressed)\b|"[^"]*")/g,
  );
  return parts.map((part, i) =>
    i % 2 ? (
      <span
        key={i}
        className={
          /^(value|defaultValue|aria-|checked|defaultChecked|pressed|selected|defaultPressed)/.test(part)
            ? "live"
            : "token"
        }
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function CopyActions({ text, prompt, label }: { text: string; prompt: string; label: string }) {
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");
  const revision = useRef(0);
  async function copy(value: string, agent: boolean) {
    const token = ++revision.current;
    setManual("");
    try {
      await navigator.clipboard.writeText(value);
      if (token === revision.current) setStatus(agent ? "Prompt copied" : "Copied");
    } catch {
      if (token === revision.current) {
        setManual(value);
        setStatus("Text selected. Copy manually.");
      }
    }
  }
  return (
    <>
      <div className="actions">
        <button className="primary" onClick={() => copy(prompt, true)}>
          <svg
            viewBox="0 0 16 16"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <rect x="5" y="5" width="9" height="9" rx="2" />
            <path d="M2 10V4a2 2 0 0 1 2-2h6" />
          </svg>
          Copy for agent
        </button>
        <button className="copy" onClick={() => copy(text, false)}>
          {label}
        </button>
        <span className="status" role="status">
          {status}
        </span>
      </div>
      {manual && (
        <pre
          className="prompt"
          tabIndex={0}
          ref={(el) => {
            if (!el) return;
            const range = document.createRange();
            range.selectNodeContents(el);
            el.focus({ preventScroll: true });
            window.getSelection()?.removeAllRanges();
            window.getSelection()?.addRange(range);
            el.scrollIntoView({ block: "nearest" });
          }}
        >
          {manual}
        </pre>
      )}
    </>
  );
}

interface Props {
  entry: Entry;
  settings: Settings;
  view: View;
  platform: Platform;
  choose: (view: View) => void;
}
export default function Inspector({ entry, settings, view, platform, choose }: Props) {
  const { html, code, prompt } = examples(entry, settings, platform);
  const shown = view === "html" && !html ? platform : view;
  const text = shown === "html" ? html : code;
  const label =
    shown === "agent"
      ? "Copy " + (platform === "react" ? "React" : "Web") + (html ? " code" : " import")
      : shown === "html"
        ? "Copy HTML"
        : html
          ? "Copy example"
          : "Copy import";
  return (
    <div className="panel" id={"details-" + entry.slug}>
      <p>
        {shown === "agent"
          ? "Instructions for your agent, with your current settings and " +
            (platform === "react" ? "React" : "Web Components") +
            " code."
          : entry.slug === "slider"
            ? "Drag the dial or move the slider. Both change the same value."
            : entry.summary}
      </p>
      <div className="docbar">
        <div className="format" role="group" aria-label="Inspect component">
          {(["html", "react", "web", "agent"] as const).map((mode) =>
            mode === "html" && !html ? null : (
              <button
                key={mode}
                data-fw={mode}
                aria-pressed={shown === mode}
                onClick={() => choose(mode)}
              >
                {
                  {
                    html: "HTML",
                    react: "React",
                    web: (
                      <>
                        Web<span className="wide"> Components</span>
                      </>
                    ),
                    agent: "Agent",
                  }[mode]
                }
              </button>
            ),
          )}
        </div>
        <a href={`/components/${entry.slug}/`}>Docs ↗</a>
      </div>
      {shown === "agent" ? (
        <pre className="prompt" tabIndex={0}>
          {prompt}
        </pre>
      ) : (
        <pre className="sample" tabIndex={0}>
          <code>
            <Code text={text} />
          </code>
        </pre>
      )}
      <CopyActions key={shown + prompt} text={text} prompt={prompt} label={label} />
    </div>
  );
}
