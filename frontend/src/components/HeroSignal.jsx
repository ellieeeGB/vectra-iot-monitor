import React from "react";

// Ilustración (no son datos reales): una señal con su rango habitual y una desviación que lo rebasa.
const BASE = [0, 3, -2, 4, -3, 2, -4, 3, -1, 4, -3, 2, -2, 3, -4, 2, 0, 3, -2, 4, -3, 2, -3, 4, -1, 2, -4, 3, -2, 3];
const SPIKE = [0, 0, 9, 22, 41, 30, 14, 7, 0, 0];
const SERIES = [...BASE, ...SPIKE.map((v, i) => v + (i % 2 ? 3 : -3)), ...BASE.slice(0, 8)];

const W = 560, H = 330, MID = 215, STEP = W / (SERIES.length - 1), K = 4.6;
const x = (i) => i * STEP;
const y = (v) => MID - v * K;
const path = SERIES.map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
const peak = SERIES.indexOf(Math.max(...SERIES));
const bandTop = y(8), bandH = y(-8) - y(8);

export default function HeroSignal() {
  return (
    <figure className="hero-signal">
      <svg viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label="Ilustración: una señal que se mantiene dentro de su rango habitual y luego lo rebasa en una desviación">
        <rect x="0" y={bandTop} width={W} height={bandH} fill="#2E8B57" opacity="0.13" />
        <line x1="0" x2={W} y1={bandTop} y2={bandTop} stroke="#2E8B57" strokeWidth="1.5" strokeDasharray="6 6" />
        <line x1="0" x2={W} y1={bandTop + bandH} y2={bandTop + bandH} stroke="#2E8B57" strokeWidth="1.5" strokeDasharray="6 6" />
        <rect x={x(peak - 3)} y="12" width={x(peak + 4) - x(peak - 3)} height={H - 44} fill="#D1383D" opacity="0.1" />
        <path d={path} fill="none" stroke="#1E262E" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(peak)} cy={y(SERIES[peak])} r="8" fill="#F2B705" stroke="#1E262E" strokeWidth="3" />
        <text x="10" y={bandTop + bandH + 30} className="hs-label" fill="#1F6B41">Lo habitual para este vehículo</text>
        <text x={x(peak) - 18} y={y(SERIES[peak]) + 7} textAnchor="end" className="hs-label" fill="#A4252A">Desviación: alerta</text>
        <text x="10" y={H - 6} className="hs-note">Ilustración del concepto, no son datos reales</text>
      </svg>
    </figure>
  );
}
