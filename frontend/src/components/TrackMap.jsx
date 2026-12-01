import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const GAP_MS = 25000; // más de 25 s sin GPS = tramo distinto: no se unen con una línea recta

function segments(points) {
  const out = [];
  let cur = [];
  points.forEach((p, i) => {
    if (i > 0 && p.ts - points[i - 1].ts > GAP_MS) { out.push(cur); cur = []; }
    cur.push([p.lat, p.lon]);
  });
  if (cur.length) out.push(cur);
  return out;
}

/** Mapa de OpenStreetMap con el trayecto GPS. points: [{lat, lon, ts}] en orden de tiempo. */
export default function TrackMap({ points, resetKey }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const fitted = useRef(null);

  useEffect(() => {
    map.current = L.map(box.current, { zoomControl: true, scrollWheelZoom: false }).setView([20.55, -100.27], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    if (!map.current) return;
    layer.current.clearLayers();
    if (points.length === 0) return;
    const segs = segments(points);
    segs.forEach((s) => {
      if (s.length > 1) L.polyline(s, { color: "#1E262E", weight: 4, opacity: 0.85 }).addTo(layer.current);
    });
    const first = points[0];
    L.circleMarker([first.lat, first.lon], { radius: 5, color: "#1E262E", weight: 2, fillColor: "#fff", fillOpacity: 1 })
      .bindTooltip("Inicio del periodo").addTo(layer.current);
    const last = points[points.length - 1];
    L.circleMarker([last.lat, last.lon], { radius: 9, color: "#1E262E", weight: 3, fillColor: "#F2B705", fillOpacity: 1 })
      .bindTooltip("Última posición").addTo(layer.current);
    // Solo se re-encuadra al cambiar de dispositivo, para no mover el mapa en cada actualización.
    if (fitted.current !== resetKey) {
      fitted.current = resetKey;
      map.current.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lon])), { padding: [30, 30], maxZoom: 17 });
    }
  }, [points, resetKey]);

  return <div ref={box} className="trackmap" role="img" aria-label="Mapa con el trayecto GPS del vehículo" />;
}
