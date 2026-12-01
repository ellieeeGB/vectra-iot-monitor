export const API = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

export async function api(path, options) {
  const r = await fetch(API + path, options);
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return r.json();
}

export const fmt = (v, d = 2) => (v === undefined || v === null ? "—" : Number(v).toFixed(d));
export const clock = (v) =>
  new Date(v).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
export const dateTime = (v) =>
  new Date(v).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
