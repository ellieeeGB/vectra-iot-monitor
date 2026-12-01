import React from "react";
import HeroSignal from "../components/HeroSignal.jsx";

const TEAM = ["Patricia Botello", "Elliot González", "Diego Almaraz", "Ignacio Rodríguez"];

const STAGES = [
  { name: "Sensores", text: "Miden temperatura, distancia, movimiento, gas y posición." },
  { name: "ESP32", text: "Lee los sensores y envía los datos por Wi-Fi cada pocos segundos." },
  { name: "API y base de datos", text: "Valida cada lectura, descarta valores imposibles y la guarda en Supabase." },
  { name: "Panel", text: "Muestra gráficas, compara con lo habitual y avisa si algo se aleja." },
];

const HARDWARE = [
  ["ESP32", "El cerebro: lee los sensores y se conecta al Wi-Fi", "MicroPython"],
  ["DS18B20", "Temperatura", "OneWire, GPIO 4"],
  ["HC-SR04", "Distancia por ultrasonido", "Trig GPIO 5, Echo GPIO 18"],
  ["IMU MPU6500", "Aceleración y giro en tres ejes", "I²C, SDA 22 y SCL 21"],
  ["Módulo MQ", "Gas, como señal de sí o no (no mide ppm)", "Salida digital, GPIO 25"],
  ["GPS NEO-6M", "Ubicación y velocidad", "UART2, GPIO 16"],
];

export default function About() {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
        <h1>
          De «el vehículo se siente diferente» a «los datos muestran una desviación»
        </h1>
        <p className="hero-lede">
          VECTRA es un dispositivo IoT que mide cómo se comporta un vehículo durante sus recorridos, aprende
          qué es normal para él y avisa cuando algo se aleja de ese patrón.
        </p>
        <div className="roadline" aria-hidden="true" />
        <p className="hero-meta">Vehicle Early-warning &amp; Contextual Telemetry Recognition Analytics</p>
        </div>
        <HeroSignal />
      </section>

      <section className="block">
        <h2>Quiénes somos</h2>
        <p className="prose">
          Somos un equipo de cuatro estudiantes de la materia Internet de las Cosas, en la Universidad
          Politécnica de Querétaro. VECTRA es nuestro proyecto: del sensor a la alerta.
        </p>
        <ul className="team">
          {TEAM.map((n) => (
            <li key={n}>
              <span className="mono" aria-hidden="true">{n.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
              <span className="team-name">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="block two">
        <div>
          <h2>El problema</h2>
          <p className="prose">
            Un vehículo cambia poco a poco: aparecen vibraciones o aceleraciones que antes no estaban. Sin un
            historial, esos cambios se notan «de oído» y nadie los registra, así que es difícil saber cuándo
            empezaron o qué tan grandes son.
          </p>
        </div>
        <div>
          <h2>Qué hacemos</h2>
          <p className="prose">
            Medimos, guardamos y comparamos cada recorrido contra el comportamiento habitual de ese vehículo.
            Si algo se aleja, el panel lo marca con una alerta.
          </p>
          <p className="prose">
            No diagnosticamos fallas: una alerta dice que algo cambió, no qué fue.
          </p>
        </div>
      </section>

      <section className="block">
        <h2>Cómo viaja un dato</h2>
        <ol className="stages">
          {STAGES.map((s) => (
            <li key={s.name}>
              <span className="stage-dot" aria-hidden="true" />
              <h3>{s.name}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="block">
        <h2>Qué lleva el prototipo</h2>
        <div className="table-wrap">
          <table className="hw">
            <thead><tr><th>Componente</th><th>Para qué sirve</th><th>Conexión</th></tr></thead>
            <tbody>
              {HARDWARE.map(([a, b, c]) => <tr key={a}><td><strong>{a}</strong></td><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block two">
        <div>
          <h2>Qué incluye el alcance</h2>
          <ul className="plain">
            <li>Prototipo IoT con ESP32 y sensores</li>
            <li>Registro de aceleración, vibración, inclinación y GPS</li>
            <li>Historial de recorridos y panel de visualización</li>
            <li>Detección de anomalías (prototipo) y alertas</li>
          </ul>
        </div>
        <div>
          <h2>Qué no incluye</h2>
          <ul className="plain">
            <li>Diagnóstico mecánico definitivo</li>
            <li>Reparar o controlar el vehículo</li>
            <li>Reemplazar sistemas profesionales de diagnóstico</li>
            <li>Entrenar con miles de vehículos reales</li>
          </ul>
        </div>
      </section>

      <section className="block two">
        <div>
          <h2>Lo que ya funciona</h2>
          <ul className="plain">
            <li>Los cinco sensores integrados y leídos en laboratorio (3 de noviembre de 2026)</li>
            <li>Envío de lecturas por Wi-Fi y almacenamiento en base de datos</li>
            <li>Este panel, con alertas, probado con datos simulados</li>
          </ul>
        </div>
        <div>
          <h2>Lo que sigue</h2>
          <ul className="plain">
            <li>Pruebas dentro de un vehículo</li>
            <li>Calibrar los sensores contra referencias</li>
            <li>Validar el detector con recorridos reales</li>
          </ul>
        </div>
      </section>
    </>
  );
}
