import React from "react";

const CX = 150, CY = 150, R = 118, MAX = 10;
const COLORS = { ok: "#2E8B57", warn: "#D99A00", alert: "#D1383D", idle: "#9AA4AE" };

const point = (z, r = R) => {
  const a = Math.PI * (1 - Math.min(Math.max(z, 0), MAX) / MAX);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
const arc = (z1, z2) => {
  const [x1, y1] = point(z1), [x2, y2] = point(z2);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

/** Medidor semicircular: qué tan lejos está el comportamiento actual de lo habitual. */
export default function Gauge({ score, status, attention, alert }) {
  const live = score !== null && score !== undefined;
  const z = live ? Math.min(score, MAX) : 0;
  const tone = !live ? "idle" : status === "anomalia" ? "alert" : status === "atencion" ? "warn" : "ok";
  const [ax, ay] = point(attention, R + 16);
  const [bx, by] = point(alert, R + 16);

  return (
    <svg viewBox="0 0 300 215" role="img" className="gauge"
      aria-label={live ? `Puntaje de desviación ${score}` : "Sin puntaje de desviación"}>
      <path d={arc(0, MAX)} stroke="#E4E7EA" strokeWidth="22" fill="none" />
      <path d={arc(0, attention)} stroke={COLORS.ok} strokeWidth="14" fill="none" />
      <path d={arc(attention, alert)} stroke={COLORS.warn} strokeWidth="14" fill="none" />
      <path d={arc(alert, MAX)} stroke={COLORS.alert} strokeWidth="14" fill="none" />
      <text x={ax - 4} y={ay} textAnchor="middle" className="gauge-tick">{attention}</text>
      <text x={bx + 2} y={by - 2} textAnchor="middle" className="gauge-tick">{alert}</text>
      <text x={CX - R} y={CY + 22} textAnchor="middle" className="gauge-tick">0</text>
      <text x={CX + R} y={CY + 22} textAnchor="middle" className="gauge-tick">{MAX}+</text>
      <g className="needle" style={{ transform: `rotate(${(z / MAX) * 180}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
        <line x1={CX} y1={CY} x2={CX - (R - 26)} y2={CY} stroke="#1E262E" strokeWidth="4" strokeLinecap="round" />
      </g>
      <circle cx={CX} cy={CY} r="9" fill="#1E262E" />
      <circle cx={CX} cy={CY} r="3.5" fill="#F2B705" />
      <text x={CX} y={CY + 58} textAnchor="middle" className="gauge-value" fill={COLORS[tone]}>
        {live ? score.toFixed(1) : "—"}
      </text>
    </svg>
  );
}
