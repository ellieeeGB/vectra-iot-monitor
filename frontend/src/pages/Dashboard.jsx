import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Scatter, ScatterChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { api, clock, dateTime, fmt } from "../api.js";
import Gauge from "../components/Gauge.jsx";
import TimeChart from "../components/TimeChart.jsx";

const REFRESH_MS = 3000;
const TYPES = "temperature,distance,acc_x,acc_y,acc_z,gyro_x,gyro_y,gyro_z,lat,lon";
const WINDOWS = [
  { s: 300, label: "5 min" },
  { s: 900, label: "15 min" },
  { s: 1800, label: "30 min" },
];

const STATUS = {
  normal: { tone: "ok", title: "Comportamiento normal", text: "Sin anomalías detectadas en los últimos 30 segundos." },
  atencion: { tone: "warn", title: "Desviación leve", text: "La vibración o el giro se alejan de lo habitual. Conviene seguirlo de cerca." },
  anomalia: {
    tone: "alert", title: "Comportamiento atípico",
    text: "Desviación fuerte respecto a lo habitual. Revisa el recorrido: una anomalía indica un cambio, no una falla confirmada.",
  },
  aprendiendo: { tone: "info", title: "Aprendiendo qué es normal", text: "Todavía hay pocas lecturas para comparar." },
  sin_datos: { tone: "idle", title: "Sin lecturas recientes", text: "El dispositivo no ha enviado datos de movimiento en los últimos 30 segundos." },
  sin_conexion: { tone: "idle", title: "Sin conexión con la API", text: "No se pudo calcular el estado. Reintentando." },
};

const ACC_KEYS = [
  { key: "acc_x", name: "X", color: "#2F66B3" },
  { key: "acc_y", name: "Y", color: "#7B4FA3" },
  { key: "acc_z", name: "Z", color: "#D98200" },
];
const GYRO_KEYS = [
  { key: "gyro_x", name: "X", color: "#2F66B3" },
  { key: "gyro_y", name: "Y", color: "#7B4FA3" },
  { key: "gyro_z", name: "Z", color: "#D98200" },
];
const TEMP_KEYS = [{ key: "temperature", name: "Temperatura", color: "#C2570C" }];
const DIST_KEYS = [{ key: "distance", name: "Distancia", color: "#2F66B3" }];

function Metric({ label, value, unit, note, tone, small }) {
  return (
    <div className={`metric ${tone || ""} ${small ? "small" : ""}`}>
      <div className="metric-label">{label}</div>
      <div className="metric-value">
        {value}
        {unit && <span className="metric-unit"> {unit}</span>}
      </div>
      {note && <div className="metric-note">{note}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [devices, setDevices] = useState([]);
  const [device, setDevice] = useState("");
  const [summary, setSummary] = useState({});
  const [series, setSeries] = useState({});
  const [readings, setReadings] = useState([]);
  const [logs, setLogs] = useState([]);
  const [trips, setTrips] = useState([]);
  const [anomaly, setAnomaly] = useState(null);
  const [windowS, setWindowS] = useState(300);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const devs = await api("/api/v1/devices");
      setDevices(devs);
      const current = device || devs[0]?.device_code || "";
      if (!device && current) setDevice(current);
      const dc = current ? `&device_code=${encodeURIComponent(current)}` : "";
      const [sum, ser, rd, lg, tr, an] = await Promise.all([
        api(`/api/v1/summary?${dc.slice(1)}`),
        api(`/api/v1/series?types=${TYPES}&limit=1000&since_s=${windowS}${dc}`),
        api(`/api/v1/readings?limit=10${dc}`),
        api("/api/v1/logs?limit=10"),
        api("/api/v1/trips?limit=5"),
        current ? api(`/api/v1/anomaly?device_code=${encodeURIComponent(current)}`).catch(() => null) : null,
      ]);
      setSummary(sum); setSeries(ser); setReadings(rd); setLogs(lg); setTrips(tr); setAnomaly(an);
      setError(null); setNow(Date.now());
    } catch (e) {
      setError(e.message);
    }
  }, [device, windowS]);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const dev = devices.find((d) => d.device_code === device);
  const s = (k) => summary[k]?.value;
  const magnitude = ["acc_x", "acc_y", "acc_z"].every((k) => s(k) !== undefined)
    ? Math.sqrt(s("acc_x") ** 2 + s("acc_y") ** 2 + s("acc_z") ** 2) : undefined;
  const vibration = anomaly?.latest?.vibration ?? (magnitude !== undefined ? Math.abs(magnitude - 1) : undefined);

  const statusKey = error ? "sin_conexion" : anomaly?.status || "sin_datos";
  const st = STATUS[statusKey] || STATUS.sin_datos;
  const alerting = statusKey === "atencion" || statusKey === "anomalia";
  const events = useMemo(
    () => (anomaly?.events || []).map((e) => ({
      ...e, startTs: new Date(e.start).getTime(), endTs: new Date(e.end).getTime(),
    })),
    [anomaly]
  );
  const windowMs = windowS * 1000;

  const gps = useMemo(() => {
    const lat = series.lat || [], lon = series.lon || [];
    const byT = new Map(lon.map((p) => [p.t, p.v]));
    return lat.filter((p) => byT.has(p.t)).map((p) => ({ lat: p.v, lon: byT.get(p.t) }));
  }, [series]);

  async function startTrip() {
    const name = window.prompt("Nombre del recorrido (opcional)") ?? null;
    await api("/api/v1/trips", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_code: device, name: name || null }),
    });
    load();
  }
  async function endTrip() {
    await api(`/api/v1/trips/${dev.open_trip_id}/end`, { method: "POST" });
    load();
  }

  const chartProps = { series, events, now, windowMs };

  return (
    <>
      {alerting && (
        <div className={`alert-bar ${st.tone}`} role="alert">
          <strong>{st.title}.</strong> {st.text}
        </div>
      )}

      <div className="page-head">
        <div>
          <h1>Panel del vehículo</h1>
          <p className="lede">Lecturas en vivo, estado del comportamiento y alertas.</p>
        </div>
        <div className="controls">
          <label className="visually-hidden" htmlFor="device">Dispositivo</label>
          <select id="device" value={device} onChange={(e) => setDevice(e.target.value)}>
            {devices.length === 0 && <option value="">Sin dispositivos</option>}
            {devices.map((d) => <option key={d.device_code} value={d.device_code}>{d.device_code}</option>)}
          </select>
          <span className={`conn ${dev?.online ? "on" : "off"}`}>
            <span className="dot" aria-hidden="true" />{dev?.online ? "En línea" : "Sin conexión"}
          </span>
          {dev && (dev.open_trip_id
            ? <button className="btn" onClick={endTrip}>Terminar recorrido {dev.open_trip_id}</button>
            : <button className="btn" onClick={startTrip}>Iniciar recorrido</button>)}
        </div>
      </div>

      {error && <div className="notice bad">No se pudo contactar la API ({error}). Reintentando cada 3 segundos.</div>}
      {!error && devices.length === 0 && (
        <div className="notice">Aún no hay dispositivos. Enciende el simulador o la ESP32 y aparecerán aquí.</div>
      )}

      <section className={`status ${st.tone}`} aria-live="polite">
        <div className="status-gauge">
          <Gauge score={anomaly?.score ?? null} status={statusKey}
            attention={anomaly?.thresholds?.attention ?? 4} alert={anomaly?.thresholds?.alert ?? 6} />
        </div>
        <div className="status-body">
          <p className="status-kicker">Estado del comportamiento</p>
          <h2>{st.title}</h2>
          <p>{st.text}</p>
          {statusKey === "aprendiendo" && anomaly && (
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={anomaly.baseline.needed}
              aria-valuenow={anomaly.baseline.samples}>
              <span style={{ width: `${Math.min(100, (anomaly.baseline.samples / anomaly.baseline.needed) * 100)}%` }} />
              <em>{anomaly.baseline.samples} de {anomaly.baseline.needed} lecturas</em>
            </div>
          )}
          <details className="how">
            <summary>¿Cómo se calcula?</summary>
            <p>
              Con las lecturas anteriores del mismo dispositivo se mide su vibración (cuánto se aleja la
              aceleración total de 1 g) y su giro. Eso define lo habitual (la mediana y el rango normal de
              esas lecturas, así que unos pocos golpes aislados no lo distorsionan). El puntaje indica cuántas desviaciones por encima de lo
              habitual está la lectura actual: desde {anomaly?.thresholds?.attention ?? 4} es desviación leve y
              desde {anomaly?.thresholds?.alert ?? 6} es atípico.
            </p>
            <p>
              Es un prototipo: los umbrales no se han validado con recorridos reales de un vehículo.
            </p>
          </details>
        </div>
        <div className="status-events">
          <h3>Eventos atípicos, últimos 15 min</h3>
          {events.length === 0 ? (
            <p className="empty">Ninguno por ahora.</p>
          ) : (
            <ul>
              {events.slice(0, 5).map((e, i) => (
                <li key={i} className={e.level}>
                  <span className="ev-time">{clock(e.start)}</span>
                  <span className="ev-level">{e.level === "anomalia" ? "Atípico" : "Leve"}</span>
                  <span className="ev-score">puntaje {e.peak_score}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="strip" role="group" aria-label="Lecturas más recientes">
        <Metric label="Temperatura" value={fmt(s("temperature"), 1)} unit="°C" />
        <Metric label="Distancia" value={fmt(s("distance"), 1)} unit="cm" />
        <Metric label="Aceleración total" value={fmt(magnitude, 3)} unit="g" note="Cerca de 1 g en reposo" />
        <Metric label="Vibración" value={fmt(vibration, 3)} unit="g" note="Qué tanto se aleja de 1 g" />
        <Metric label="Velocidad GPS" value={fmt(s("speed"), 1)} unit="km/h" />
        <Metric label="Gas" value={s("gas") === undefined ? "—" : s("gas") ? "Detectado" : "Sin detección"}
          tone={s("gas") ? "bad" : ""} small note="Señal digital, no mide ppm" />
        <Metric label="Última lectura" value={dev?.last_seen ? clock(dev.last_seen) : "—"} small />
      </div>

      <div className="section-head">
        <h2>Señales</h2>
        <div className="seg" role="group" aria-label="Periodo de las gráficas">
          {WINDOWS.map((w) => (
            <button key={w.s} aria-pressed={windowS === w.s} onClick={() => setWindowS(w.s)}>{w.label}</button>
          ))}
        </div>
      </div>
      <p className="legend-note">Las franjas de color marcan los eventos atípicos detectados.</p>

      <div className="grid">
        <TimeChart title="Aceleración por eje" hint="g" unit="g" keys={ACC_KEYS} {...chartProps} />
        <TimeChart title="Velocidad angular" hint="°/s" unit="°/s" keys={GYRO_KEYS} {...chartProps} />
        <TimeChart title="Temperatura" hint="°C" unit="°C" keys={TEMP_KEYS} {...chartProps} />
        <TimeChart title="Distancia" hint="cm" unit="cm" keys={DIST_KEYS} {...chartProps} />
      </div>

      <div className="grid">
        <section className="panel">
          <div className="panel-head"><h3>Trayecto GPS</h3></div>
          {gps.length === 0 ? <p className="empty">Sin posición GPS en este periodo.</p> : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <ScatterChart margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#D6DADE" />
                  <XAxis type="number" dataKey="lon" name="Longitud" domain={["auto", "auto"]}
                    tick={{ fontSize: 11, fill: "#55606B" }} tickFormatter={(v) => v.toFixed(4)} />
                  <YAxis type="number" dataKey="lat" name="Latitud" domain={["auto", "auto"]}
                    tick={{ fontSize: 11, fill: "#55606B" }} tickFormatter={(v) => v.toFixed(4)} width={64} />
                  <Tooltip />
                  <ZAxis range={[22, 22]} />
                  <Scatter data={gps} fill="#1E262E" line isAnimationActive={false} />
                </ScatterChart>
              </ResponsiveContainer>
              <a className="link" target="_blank" rel="noreferrer"
                href={`https://www.google.com/maps?q=${gps[gps.length - 1].lat},${gps[gps.length - 1].lon}`}>
                Ver la última posición en Google Maps
              </a>
              <p className="note">Las coordenadas del GPS tienen dispersión: un cambio pequeño no prueba desplazamiento real.</p>
            </>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h3>Recorridos recientes</h3></div>
          {trips.length === 0 ? <p className="empty">Aún no hay recorridos. Pulsa «Iniciar recorrido» para crear uno.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>N.º</th><th>Dispositivo</th><th>Nombre</th><th>Inicio</th><th>Estado</th><th>Lecturas</th></tr></thead>
                <tbody>{trips.map((t) => (
                  <tr key={t.id}><td>{t.id}</td><td>{t.device_code}</td><td>{t.name || "—"}</td>
                    <td>{dateTime(t.started_at)}</td><td>{t.ended_at ? "Terminado" : "En curso"}</td><td>{t.readings}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div className="grid">
        <section className="panel">
          <div className="panel-head"><h3>Últimas lecturas</h3></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Hora</th><th>Sensor</th><th>Valor</th></tr></thead>
              <tbody>{readings.map((r) => (
                <tr key={r.id}><td>{clock(r.recorded_at)}</td><td>{r.sensor_type}</td><td>{fmt(r.value, 3)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h3>Registro del sistema</h3></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Hora</th><th>Nivel</th><th>Mensaje</th></tr></thead>
              <tbody>{logs.map((l) => (
                <tr key={l.id} className={l.message.startsWith("ALERTA") ? "row-alert" : ""}>
                  <td>{clock(l.created_at)}</td>
                  <td><span className={`lvl ${l.level}`}>{l.level}</span></td>
                  <td>{l.message}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
