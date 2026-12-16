// The product page moment: a drawn cut-away of how water moves through the
// product's type. Only processes every product of that type shares are drawn;
// model-specific stages come from the specification table, not from here.

const INK = "#071a25";
const LINE = "#6b7a80";
const HARD = "#b9c3c7";
const SOFT = "#7fd1b9";
const SOFT_DEEP = "#008b68";
const STEEL = "#dfe3e4";
const RESIN = "#c98a3a";

const Label = ({ x, y, children, anchor = "middle", muted = false }) => (
  <text
    x={x}
    y={y}
    textAnchor={anchor}
    fill={muted ? LINE : INK}
    fontSize="13"
    fontFamily="var(--app-font)"
  >
    {children}
  </text>
);

const Arrow = ({ d, color = LINE }) => (
  <path
    d={d}
    fill="none"
    stroke={color}
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    markerEnd="url(#flow-arrow)"
  />
);

const Defs = () => (
  <defs>
    <marker
      id="flow-arrow"
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="7"
      markerHeight="7"
      orient="auto-start-reverse"
    >
      <path d="M1 1 9 5 1 9" fill="none" stroke={LINE} strokeWidth="1.5" />
    </marker>
    <linearGradient id="flow-vessel" x1="0" x2="1">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="0.55" stopColor="#f3f4f3" />
      <stop offset="1" stopColor="#dcdfdf" />
    </linearGradient>
    <linearGradient id="flow-soft" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={SOFT} />
      <stop offset="1" stopColor={SOFT_DEEP} />
    </linearGradient>
    <pattern
      id="flow-beads"
      width="10"
      height="10"
      patternUnits="userSpaceOnUse"
    >
      <circle cx="3" cy="3" r="2.4" fill={RESIN} opacity="0.85" />
      <circle cx="8" cy="8" r="2.4" fill={RESIN} opacity="0.6" />
    </pattern>
  </defs>
);

const Softener = ({ automatic }) => (
  <svg viewBox="0 0 560 330" role="img" aria-labelledby="flow-flow-title">
    <title id="flow-flow-title">
      Hard water enters the resin vessel, resin holds back calcium and
      magnesium, soft water leaves for the house, and brine from the salt tank
      renews the resin.
    </title>
    <Defs />
    {/* floor */}
    <path d="M24 300H536" stroke={LINE} strokeOpacity="0.35" />

    {/* inlet */}
    <path d="M24 92H186" stroke={HARD} strokeWidth="10" strokeLinecap="round" />
    <Label x={92} y={76}>
      Hard water in
    </Label>

    {/* control valve */}
    <rect x="186" y="64" width="108" height="44" rx="10" fill={INK} />
    <circle
      cx="214"
      cy="86"
      r="7"
      fill="none"
      stroke="#7f9aa4"
      strokeWidth="1.5"
    />
    <rect x="232" y="80" width="46" height="12" rx="3" fill="#1d3644" />
    <text
      x="255"
      y="89.5"
      textAnchor="middle"
      fill={SOFT}
      fontSize="9"
      fontFamily="var(--app-mono-font)"
    >
      {automatic ? "AUTO" : "VALVE"}
    </text>

    {/* resin vessel */}
    <rect
      x="196"
      y="108"
      width="88"
      height="186"
      rx="40"
      fill="url(#flow-vessel)"
      stroke={LINE}
      strokeOpacity="0.4"
    />
    <rect
      x="206"
      y="140"
      width="68"
      height="140"
      rx="30"
      fill="url(#flow-beads)"
    />
    <rect
      x="206"
      y="140"
      width="68"
      height="140"
      rx="30"
      fill="none"
      stroke={RESIN}
      strokeOpacity="0.35"
    />
    <path
      d="M240 112V280"
      stroke="#ffffff"
      strokeWidth="3"
      strokeOpacity="0.8"
    />
    <Label x={240} y={322} muted>
      Resin vessel
    </Label>

    {/* outlet */}
    <path
      d="M294 86H536"
      stroke={SOFT}
      strokeWidth="10"
      strokeLinecap="round"
    />
    <Label x={468} y={70}>
      Soft water out
    </Label>

    {/* brine tank */}
    <rect
      x="380"
      y="186"
      width="96"
      height="108"
      rx="14"
      fill="url(#flow-vessel)"
      stroke={LINE}
      strokeOpacity="0.4"
    />
    <path d="M392 238h72v44a6 6 0 0 1-6 6h-60a6 6 0 0 1-6-6z" fill={STEEL} />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect
        key={i}
        x={396 + i * 11}
        y={226 - (i % 2) * 4}
        width="10"
        height="10"
        rx="2"
        fill="#ffffff"
        stroke={LINE}
        strokeOpacity="0.5"
      />
    ))}
    <Label x={428} y={322} muted>
      Salt tank
    </Label>

    {/* brine line */}
    <path
      d="M380 214H330a14 14 0 0 1-14-14V116"
      fill="none"
      stroke={LINE}
      strokeWidth="1.5"
      strokeDasharray="4 5"
    />
    <Label x={348} y={168} anchor="start" muted>
      Brine
    </Label>

    {/* annotations */}
    <Arrow d="M150 176H190" />
    <Label x={92} y={172} muted>
      Calcium and
    </Label>
    <Label x={92} y={190} muted>
      magnesium held
    </Label>
  </svg>
);

const Purifier = () => (
  <svg viewBox="0 0 560 300" role="img" aria-labelledby="flow-ro-title">
    <title id="flow-ro-title">
      Water passes the pre-filters, the reverse osmosis membrane removes
      dissolved salts, purified water goes to the storage tank and the reject
      stream drains away.
    </title>
    <Defs />
    <path d="M24 268H536" stroke={LINE} strokeOpacity="0.35" />
    <path d="M24 120H64" stroke={HARD} strokeWidth="8" strokeLinecap="round" />
    <Label x={24} y={64} anchor="start">
      Water in
    </Label>
    {[0, 1].map((i) => (
      <g key={i}>
        <rect
          x={70 + i * 74}
          y="80"
          width="52"
          height="150"
          rx="14"
          fill="url(#flow-vessel)"
          stroke={LINE}
          strokeOpacity="0.4"
        />
        <rect
          x={80 + i * 74}
          y="100"
          width="32"
          height="110"
          rx="8"
          fill={i ? "#3d4f57" : "#e8dcc6"}
          opacity="0.85"
        />
        <Label x={96 + i * 74} y={254} muted>
          {i ? "Carbon" : "Sediment"}
        </Label>
      </g>
    ))}
    <path d="M122 120h22M196 120h22" stroke={HARD} strokeWidth="6" />
    <rect
      x="222"
      y="98"
      width="170"
      height="46"
      rx="23"
      fill="url(#flow-vessel)"
      stroke={LINE}
      strokeOpacity="0.4"
    />
    <rect x="236" y="110" width="142" height="22" rx="11" fill="#cfe9e1" />
    {Array.from({ length: 13 }, (_, i) => (
      <path
        key={i}
        d={`M${244 + i * 10} 112v18`}
        stroke={SOFT_DEEP}
        strokeOpacity="0.35"
      />
    ))}
    <Label x={307} y={84}>
      RO membrane
    </Label>
    <path
      d="M392 120H452"
      stroke={SOFT}
      strokeWidth="8"
      strokeLinecap="round"
    />
    <rect
      x="452"
      y="96"
      width="76"
      height="140"
      rx="18"
      fill="url(#flow-vessel)"
      stroke={LINE}
      strokeOpacity="0.4"
    />
    <rect
      x="460"
      y="150"
      width="60"
      height="78"
      rx="12"
      fill="url(#flow-soft)"
      opacity="0.85"
    />
    <Label x={490} y={254} muted>
      Storage
    </Label>
    <Arrow d="M307 146V214" />
    <Label x={318} y={200} anchor="start" muted>
      Reject to drain
    </Label>
  </svg>
);

export const FLOW_STEPS = {
  softener: (automatic) => [
    {
      title: "Hard water enters",
      text: "Water from the borewell or tank flows into the resin vessel.",
    },
    {
      title: "Resin softens it",
      text: "Resin beads hold back calcium and magnesium, the minerals that leave white scale.",
    },
    {
      title: "Soft water flows on",
      text: "Softened water continues to the taps, showers and appliances the softener is connected to.",
    },
    {
      title: "Salt renews the resin",
      text: automatic
        ? "Brine from the salt tank rinses the resin. The control valve runs this cycle on its own."
        : "Brine from the salt tank rinses the resin when you run the regeneration cycle.",
    },
  ],
  ro: () => [
    {
      title: "Pre-filters",
      text: "Sediment and carbon stages take out dirt and chlorine that would damage the membrane.",
    },
    {
      title: "RO membrane",
      text: "Pressure pushes water through the membrane, which holds back dissolved salts.",
    },
    {
      title: "Purified water is stored",
      text: "Clean water collects in the storage tank, ready at the tap.",
    },
    {
      title: "Reject water drains",
      text: "The concentrated stream carrying the removed salts goes to the drain.",
    },
  ],
};

export const hasFlow = (kind) => kind === "softener" || kind === "ro";

export default function FlowDrawing({ kind, automatic }) {
  if (kind === "softener") return <Softener automatic={automatic} />;
  if (kind === "ro") return <Purifier />;
  return null;
}
