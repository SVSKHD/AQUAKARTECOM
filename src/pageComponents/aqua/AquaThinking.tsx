"use client";

import { useEffect, useId, useState } from "react";
import { Brain, Check, ChevronRight } from "lucide-react";
import { thoughtSubsteps } from "@/services/ai";
import { inline } from "./AquaReply";

type Thought = { title: string | null; text: string };
const VISIBLE_SUBSTEPS = 2;

// What Aqua is doing before its first step arrives, cycled while it waits.
const PHASES = [
  "Reading your question",
  "Checking the catalogue",
  "Weighing the options",
  "Putting the answer together",
];
const PHASE_MS = 1800;

function Step({
  step,
  index,
  active,
  isLast,
}: {
  step: Thought;
  index: number;
  active: boolean;
  isLast: boolean;
}) {
  const [open, setOpen] = useState(false);
  const subs = thoughtSubsteps(step.text);
  const shown = open ? subs : subs.slice(0, VISIBLE_SUBSTEPS);
  const hidden = subs.length - shown.length;
  return (
    <li className="aq-think-step" data-active={active}>
      {!isLast && <span className="aq-think-line" aria-hidden="true" />}
      <span className="aq-think-dot" aria-hidden="true">
        {active ? index + 1 : <Check size={12} strokeWidth={3} />}
      </span>
      <p className="aq-think-title">
        {inline(step.title || `Step ${index + 1}`, `t${index}`)}
      </p>
      {shown.length > 0 && (
        <ul className="aq-think-subs">
          {shown.map((sub, j) => (
            <li key={j} data-clamp={!open}>
              {inline(sub, `s${index}-${j}`)}
            </li>
          ))}
        </ul>
      )}
      {(hidden > 0 || (open && subs.length > VISIBLE_SUBSTEPS)) && (
        <button
          type="button"
          className="aq-think-more"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          {open ? "Show less" : `Show ${hidden} more`}
        </button>
      )}
    </li>
  );
}

// Before any step: a glowing orb and a status line that moves through what
// Aqua is doing.
function Warmup() {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const t = setInterval(
      () => setPhase((p) => Math.min(p + 1, PHASES.length - 1)),
      PHASE_MS,
    );
    return () => clearInterval(t);
  }, []);
  return (
    <div role="status" className="aq-think-warm">
      <span className="aq-think-orb" aria-hidden="true">
        <Brain size={14} />
      </span>
      <span key={phase} className="aq-think-shimmer aq-think-phase">
        {PHASES[phase]}
      </span>
      <span className="aq-think-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

// Thinking steps for one Aqua answer: live (a timeline, done steps ticked and
// the current one spinning) while the steps arrive, then a "Thought for N
// steps" toggle, collapsed by default.
export default function AquaThinking({
  steps = [],
  live = false,
}: {
  steps?: Thought[];
  live?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const list = steps.filter(Boolean);

  if (live && !list.length) return <Warmup />;
  if (!list.length) return null;

  const open = live || expanded;
  return (
    <div style={{ width: "100%" }}>
      {live ? (
        <p role="status" className="aq-think-warm aq-think-head">
          <span className="aq-think-orb" aria-hidden="true">
            <Brain size={14} />
          </span>
          <span className="aq-think-shimmer">
            Thinking · step {list.length}
          </span>
        </p>
      ) : (
        <button
          type="button"
          className="aq-chip aq-chip-soft aq-think-chip"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={open}
          aria-controls={id}
        >
          <Brain size={14} aria-hidden="true" />
          Thought for {list.length} {list.length === 1 ? "step" : "steps"}
          <ChevronRight
            size={14}
            aria-hidden="true"
            style={{
              transition: "transform .2s",
              transform: open ? "rotate(90deg)" : "none",
            }}
          />
        </button>
      )}
      {open && (
        <ol id={id} className="aq-think-list" data-live={live}>
          {list.map((step, i) => (
            <Step
              key={i}
              step={step}
              index={i}
              isLast={i === list.length - 1}
              active={live && i === list.length - 1}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
