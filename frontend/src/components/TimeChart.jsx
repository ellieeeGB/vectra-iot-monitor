import React, { useMemo } from "react";
import {
  CartesianGrid, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { clock } from "../api.js";

const GAP_MS = 25000; // más de 25 s sin datos = hueco: se corta la línea

function build(series, keys) {
  const rows = new Map();
  keys.forEach(({ key }) =>
    (series[key] || []).forEach((p) => {
      const ts = new Date(p.t).getTime();
      const row = rows.get(ts) || { ts };
      row[key] = p.v;
      rows.set(ts, row);
    })
  );
  const sorted = [...rows.values()].sort((a, b) => a.ts - b.ts);
  const out = [];
  sorted.forEach((r, i) => {
    if (i > 0 && r.ts - sorted[i - 1].ts > GAP_MS) out.push({ ts: sorted[i - 1].ts + 1 });
    out.push(r);
  });
  return out;
}

export default function TimeChart({ title, hint, series, keys, unit, events = [], now, windowMs }) {
  const data = useMemo(() => build(series, keys), [series, keys]);
  const hasData = data.some((r) => keys.some(({ key }) => r[key] !== undefined));
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>{title}</h3>
        {hint && <span className="hint">{hint}</span>}
      </div>
      {!hasData ? (
        <p className="empty">Sin lecturas en este periodo.</p>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 8, right: 14, left: -6, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 4" stroke="#D6DADE" />
            <XAxis type="number" dataKey="ts" domain={[now - windowMs, now]} allowDataOverflow
              tickFormatter={clock} tick={{ fontSize: 11, fill: "#55606B" }} tickCount={5} />
            <YAxis tick={{ fontSize: 11, fill: "#55606B" }} width={58} domain={["auto", "auto"]}
              unit={unit ? ` ${unit}` : ""} />
            <Tooltip labelFormatter={clock} formatter={(v) => (typeof v === "number" ? v.toFixed(3) : v)} />
            {keys.length > 1 && <Legend />}
            {events.map((e, i) => (
              <ReferenceArea key={i} x1={e.startTs - 1500} x2={e.endTs + 1500} ifOverflow="hidden"
                fill={e.level === "anomalia" ? "#D1383D" : "#D99A00"} fillOpacity={0.14} />
            ))}
            {keys.map((k) => (
              <Line key={k.key} type="monotone" dataKey={k.key} name={k.name} stroke={k.color}
                dot={false} strokeWidth={2} isAnimationActive={false} connectNulls={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
