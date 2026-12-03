"""Detección de comportamiento atípico (prototipo estadístico).

Idea de la propuesta VECTRA: aprender cómo se comporta normalmente el vehículo y
avisar cuando algo se aleja de ese patrón ("Normalidad aprendida → Desviación → Alerta").

Método (simple y explicable, NO validado con datos reales de vehículo):
  1. De cada lectura IMU se calculan dos características:
       - vibración = |  |a| - 1 g |   (cuánto se aleja la aceleración total de la gravedad)
       - giro      = |ω|              (magnitud de la velocidad angular, °/s)
  2. Línea base = mediana y percentil 95 de esas características, usando las lecturas del
     mismo dispositivo de las últimas 12 h, anteriores a los últimos 30 s. Tolera hasta ~5 % de lecturas raras
     dentro de la propia base sin que se distorsione.
  3. Puntaje = qué tan por encima de lo habitual está la lectura, en "desviaciones
     robustas": (valor - mediana) / ((p95 - mediana) / 1.645). Se toma el mayor de las dos.
  4. Niveles: puntaje >= ATTENTION_Z -> atención; >= ALERT_Z -> anomalía.

Una anomalía NO significa que haya una falla: solo que el comportamiento se aleja de lo
aprendido. Interpretarla y validarla es trabajo posterior (ver propuesta, sección 11.1).
"""
import math
import os
import statistics
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

ATTENTION_Z = float(os.getenv("ANOMALY_Z_ATTENTION", "4"))
ALERT_Z = float(os.getenv("ANOMALY_Z_ALERT", "6"))
MIN_BASELINE = int(os.getenv("ANOMALY_MIN_BASELINE", "30"))  # muestras mínimas para comparar
RECENT_S = 30            # ventana "actual" y margen que se excluye de la línea base
EVENTS_WINDOW_S = 900    # eventos de los últimos 15 min
EVENT_GAP_S = 10         # muestras atípicas separadas por <= 10 s son un mismo evento
BASELINE_HOURS = int(os.getenv("ANOMALY_BASELINE_HOURS", "12"))  # solo se mira el historial reciente
BASELINE_MAX = 3000      # muestras más recientes usadas como base
BASELINE_TTL_S = 60      # la línea base se recalcula como máximo cada minuto
ALERT_COOLDOWN_S = 60    # no repetir alertas del mismo dispositivo antes de esto

# Piso del ruido de cada característica: evita puntajes enormes si la base es casi constante.
MIN_SCALE = {"vibration": 0.01, "gyro": 0.5}

ACC = ("acc_x", "acc_y", "acc_z")
GYRO = ("gyro_x", "gyro_y", "gyro_z")

_cache: dict[int, tuple[float, dict]] = {}

_SAMPLES_SQL = """
    select r.recorded_at as t,
           sqrt(sum(case when r.sensor_type in ('acc_x','acc_y','acc_z')
                         then r.value * r.value else 0 end)) as acc_mag,
           sqrt(sum(case when r.sensor_type in ('gyro_x','gyro_y','gyro_z')
                         then r.value * r.value else 0 end)) as gyro_mag
    from readings r
    where r.device_id = %(dev)s
      and r.sensor_type in ('acc_x','acc_y','acc_z','gyro_x','gyro_y','gyro_z')
      and r.recorded_at >= %(since)s and r.recorded_at < %(until)s
    group by r.recorded_at
    having count(*) = 6
    order by r.recorded_at {order}
    {limit}
"""


def features(acc_mag: float, gyro_mag: float) -> dict:
    return {"vibration": abs(acc_mag - 1.0), "gyro": gyro_mag}


def _samples(conn, device_id: int, since: datetime, until: datetime,
             newest_first: bool = False, limit: Optional[int] = None) -> list[dict]:
    sql = _SAMPLES_SQL.format(
        order="desc" if newest_first else "asc",
        limit=f"limit {int(limit)}" if limit else "",
    )
    rows = conn.execute(sql, {"dev": device_id, "since": since, "until": until}).fetchall()
    return [{"t": r["t"], **features(r["acc_mag"], r["gyro_mag"])} for r in rows]


def _robust(values: list[float], floor: float) -> dict:
    """Mediana y escala de un solo lado: (percentil 95 - mediana) / 1.645.

    Las características son siempre >= 0 y asimétricas (la vibración es un valor absoluto),
    por eso un MAD simétrico subestima la cola y da falsas alertas. Con esta escala, en datos
    normales simulados el puntaje >= 4 aparece en ~0.04 % de las lecturas (con MAD eran 0.3 %)
    y el puntaje >= 6, en ninguna de 200 000.
    """
    ordered = sorted(values)
    med = statistics.median(ordered)
    q95 = ordered[min(len(ordered) - 1, round(0.95 * (len(ordered) - 1)))]
    return {"median": med, "scale": max((q95 - med) / 1.645, floor)}


def get_baseline(conn, device_id: int) -> dict:
    """Línea base del dispositivo (en caché ~1 min). `n` < MIN_BASELINE = aún aprendiendo."""
    now = time.monotonic()
    hit = _cache.get(device_id)
    if hit and now - hit[0] < BASELINE_TTL_S:
        return hit[1]
    until = datetime.now(timezone.utc) - timedelta(seconds=RECENT_S)
    since = datetime.now(timezone.utc) - timedelta(hours=BASELINE_HOURS)
    samples = _samples(conn, device_id, since, until, newest_first=True, limit=BASELINE_MAX)
    base = {"n": len(samples)}
    if len(samples) >= MIN_BASELINE:
        base["vibration"] = _robust([s["vibration"] for s in samples], MIN_SCALE["vibration"])
        base["gyro"] = _robust([s["gyro"] for s in samples], MIN_SCALE["gyro"])
        _cache[device_id] = (now, base)  # solo se guarda cuando ya es utilizable
    return base


def score(sample: dict, base: dict) -> float:
    """Desviaciones robustas por encima de lo habitual (>= 0)."""
    zs = [(sample[k] - base[k]["median"]) / base[k]["scale"] for k in ("vibration", "gyro")]
    return max(0.0, max(zs))


def level(z: float) -> str:
    if z >= ALERT_Z:
        return "anomalia"
    if z >= ATTENTION_Z:
        return "atencion"
    return "normal"


def _events(samples: list[dict], base: dict) -> list[dict]:
    events: list[dict] = []
    for s in samples:
        z = score(s, base)
        if z < ATTENTION_Z:
            continue
        if events and (s["t"] - events[-1]["end"]).total_seconds() <= EVENT_GAP_S:
            e = events[-1]
            e["end"] = s["t"]
            e["peak_score"] = max(e["peak_score"], z)
            e["samples"] += 1
        else:
            events.append({"start": s["t"], "end": s["t"], "peak_score": z, "samples": 1})
    for e in events:
        e["peak_score"] = round(e["peak_score"], 1)
        e["level"] = level(e["peak_score"])
    return events[::-1]  # más reciente primero


def evaluate(conn, device_id: int) -> dict:
    """Estado actual + eventos recientes de un dispositivo."""
    now = datetime.now(timezone.utc)
    base = get_baseline(conn, device_id)
    out = {
        "status": "aprendiendo",
        "score": None,
        "thresholds": {"attention": ATTENTION_Z, "alert": ALERT_Z},
        "recent_window_s": RECENT_S,
        "baseline": {"samples": base["n"], "needed": MIN_BASELINE},
        "latest": None,
        "events": [],
    }
    if base["n"] < MIN_BASELINE:
        return out
    out["baseline"].update(
        vibration_median=round(base["vibration"]["median"], 4),
        gyro_median=round(base["gyro"]["median"], 3),
    )
    samples = _samples(conn, device_id, now - timedelta(seconds=EVENTS_WINDOW_S), now + timedelta(seconds=5))
    out["events"] = _events(samples, base)
    recent = [s for s in samples if (now - s["t"]).total_seconds() <= RECENT_S]
    if not recent:
        out["status"] = "sin_datos"
        return out
    z = max(score(s, base) for s in recent)
    last = recent[-1]
    out["score"] = round(z, 1)
    out["status"] = level(z)
    out["latest"] = {"t": last["t"], "vibration": round(last["vibration"], 4), "gyro": round(last["gyro"], 2)}
    return out


def check_live(conn, device_id: int, device_code: str, values: dict[str, float]) -> Optional[str]:
    """Llamar al insertar un lote en vivo. Si es atípico, deja un WARNING en logs (con enfriamiento)."""
    if not all(k in values for k in ACC + GYRO):
        return None
    base = get_baseline(conn, device_id)
    if base["n"] < MIN_BASELINE:
        return None
    acc_mag = math.sqrt(sum(values[k] ** 2 for k in ACC))
    gyro_mag = math.sqrt(sum(values[k] ** 2 for k in GYRO))
    f = features(acc_mag, gyro_mag)
    z = score(f, base)
    lv = level(z)
    if lv == "normal":
        return None
    recent_alert = conn.execute(
        """select 1 from logs
           where message like 'ALERTA%%' and position(%s in message) > 0
             and created_at > now() - make_interval(secs => %s) limit 1""",
        (device_code, ALERT_COOLDOWN_S),
    ).fetchone()
    if recent_alert:
        return None
    name = "ANOMALÍA" if lv == "anomalia" else "ATENCIÓN"
    msg = (f"ALERTA {name}: comportamiento atípico en {device_code} "
           f"(puntaje {z:.1f}; vibración {f['vibration']:.3f} g, giro {f['gyro']:.1f} °/s)")
    conn.execute("insert into logs (level, message) values ('WARNING', %s)", (msg,))
    return lv
