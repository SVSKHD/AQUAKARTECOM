import Link from "next/link";

import { formatInr, formatNumber } from "./catalog";
import s from "./v3.module.css";

// The collection moment: the range laid out by resin volume. Every tank is the
// same size and the water level reads the stated litres against the largest
// model, like a gauge, so the drawing never exaggerates a difference.
const Tank = ({ fill }) => {
  const height = 150;
  const level = Math.max(4, Math.round(height * fill));
  return (
    <svg viewBox="0 0 72 190" width="72" height="190" aria-hidden>
      <defs>
        <linearGradient id="v3-tank-shell" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#f1f2f1" />
          <stop offset="1" stopColor="#d9dddd" />
        </linearGradient>
        <linearGradient id="v3-tank-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd8c3" />
          <stop offset="1" stopColor="#008b68" />
        </linearGradient>
      </defs>
      <rect x="22" y="0" width="28" height="16" rx="4" fill="#071a25" />
      <rect
        x="6"
        y="16"
        width="60"
        height="170"
        rx="26"
        fill="url(#v3-tank-shell)"
        stroke="rgba(7,26,37,0.18)"
      />
      <clipPath id={`v3-clip-${level}`}>
        <rect x="10" y="26" width="52" height={height + 6} rx="22" />
      </clipPath>
      <rect
        className={s.tankWater}
        x="10"
        y={26 + height + 6 - level}
        width="52"
        height={level}
        fill="url(#v3-tank-water)"
        clipPath={`url(#v3-clip-${level})`}
      />
      <path
        d="M22 30v140"
        stroke="#fff"
        strokeWidth="3"
        strokeOpacity="0.7"
        strokeLinecap="round"
      />
    </svg>
  );
};

export default function CapacityLadder({ views }) {
  const max = Math.max(...views.map((v) => v.specs.resinLitres));
  return (
    <div className={s.ladder}>
      <ol className={s.ladderTrack} style={{ "--rungs": views.length }}>
        {views.map((v) => (
          <li key={v.id} className={s.rung}>
            <Tank fill={v.specs.resinLitres / max} />
            <span className={s.rungFigure}>
              {formatNumber(v.specs.resinLitres)}
              <small>L</small>
            </span>
            <Link href={v.href}>{v.name}</Link>
            <span className={s.rungMeta}>
              {v.specs.flowLph && (
                <span>
                  {v.specs.flowIsMax ? "up to " : ""}
                  {formatNumber(v.specs.flowLph)} L/h
                </span>
              )}
              {v.price && <span>{formatInr(v.price)}</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className={s.ladderNote}>
        Resin volume and flow rate as stated in each product&apos;s
        specification.
      </p>
    </div>
  );
}
