"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icons";

// A turning photo-real Earth for the hero.
// - The planet is drawn with WebGL from NASA's public-domain "Land, ocean, ice & clouds" image
//   (public/images/earth, via Wikimedia Commons): lit from the upper left, with a blue atmosphere.
// - A 2D canvas on top draws glowing routes from Dhaka and pulsing cities.
// - Service labels and satellites are HTML, placed every frame where their spot on the globe is.
// Everything uses the same rotation, so labels and routes stay pinned to the planet.

const HUB = [90.4, 23.8]; // Dhaka
const CITIES = [
  [-74, 40.7], [-118.2, 34], [-0.1, 51.5], [8.7, 50.1], [55.3, 25.2],
  [103.8, 1.35], [139.7, 35.7], [151.2, -33.9], [-46.6, -23.5], [28, -26.2],
];
// Floating service labels: [longitude, latitude], icon, text.
// On wide screens the planet stands upright on the right, so they are spread from south to north.
const LABELS = [
  { at: [-25, 34], icon: "cloud", text: "VPS" },
  { at: [72, 8], icon: "shield", text: "Private Proxy" },
  { at: [-95, -16], icon: "wifi", text: "ISP Proxy" },
  { at: [128, 28], icon: "home", text: "Residential" },
  { at: [22, -26], icon: "server", text: "Dedicated Server" },
  { at: [175, -4], icon: "layers", text: "Proxy Panel" },
];
// Satellites on tilted orbits: inclination (degrees), speed, phase.
const SATELLITES = [{ tilt: 62, speed: 0.07, phase: 0 }, { tilt: 38, speed: 0.05, phase: 2.4 }];

const RADIUS = 0.4; // planet radius as a share of the canvas width
const TILT = (-14 * Math.PI) / 180;

const toVector = ([lon, lat], height = 1) => {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  return [Math.cos(phi) * Math.sin(lambda) * height, Math.sin(phi) * height, Math.cos(phi) * Math.cos(lambda) * height];
};

// Great-circle points from a to b, lifted off the surface in the middle.
function arcPoints(a, b, steps = 56) {
  const [ax, ay, az] = toVector(a);
  const [bx, by, bz] = toVector(b);
  const angle = Math.acos(Math.min(1, Math.max(-1, ax * bx + ay * by + az * bz)));
  const sin = Math.sin(angle) || 1;
  const lift = 0.05 + angle * 0.08;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const wa = Math.sin((1 - t) * angle) / sin;
    const wb = Math.sin(t * angle) / sin;
    const height = 1 + Math.sin(Math.PI * t) * lift;
    return [(ax * wa + bx * wb) * height, (ay * wa + by * wb) * height, (az * wa + bz * wb) * height];
  });
}

const VERTEX = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() { v_uv = a_position; gl_Position = vec4(a_position, 0.0, 1.0); }`;

// For each pixel: is it on the sphere? Turn it back into latitude/longitude and read the photo.
const FRAGMENT = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_texture;
uniform float u_rotation;
uniform float u_tilt;
uniform float u_radius;
uniform float u_light;
const float PI = 3.141592653589793;
void main() {
  vec2 p = v_uv / (u_radius * 2.0);
  float d = length(p);
  vec3 atmosphere = vec3(0.30, 0.55, 1.0);
  if (d > 1.0) {
    float glow = exp(-(d - 1.0) * 16.0) * 0.55;
    gl_FragColor = vec4(atmosphere * glow, glow);
    return;
  }
  vec3 n = vec3(p.x, p.y, sqrt(1.0 - d * d));
  float ct = cos(u_tilt), st = sin(u_tilt);
  float y = ct * n.y + st * n.z;
  float rz = -st * n.y + ct * n.z;
  float c = cos(u_rotation), s = sin(u_rotation);
  float x = c * n.x - s * rz;
  float z = s * n.x + c * rz;
  float lon = atan(x, z);
  float lat = asin(clamp(y, -1.0, 1.0));
  vec3 color = texture2D(u_texture, vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI)).rgb;
  vec3 light = normalize(vec3(-0.55, 0.45, 0.70));
  float diffuse = max(dot(n, light), 0.0);
  float shade = mix(0.10, 1.0, smoothstep(-0.15, 0.85, diffuse));
  color = pow(color, vec3(1.12)) * shade * u_light;
  float rim = pow(1.0 - n.z, 2.6);
  color = mix(color, atmosphere, rim * 0.75);
  float edge = smoothstep(1.0, 0.985, d);
  gl_FragColor = vec4(color * edge, edge);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "Shader failed");
  return shader;
}

export function HeroGlobe() {
  const wrapRef = useRef(null);
  const earthRef = useRef(null);
  const overlayRef = useRef(null);
  const labelRefs = useRef([]);
  const satelliteRefs = useRef([]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const earthCanvas = earthRef.current;
    const overlay = overlayRef.current;
    if (!wrap || !earthCanvas || !overlay) return undefined;
    const gl = earthCanvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
    const context = overlay.getContext("2d");
    if (!gl || !context) { wrap.classList.add("is-fallback"); return undefined; }

    let program;
    try {
      program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Program failed");
    } catch { wrap.classList.add("is-fallback"); return undefined; }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniform = (name) => gl.getUniformLocation(program, name);
    const uRotation = uniform("u_rotation");
    const uTilt = uniform("u_tilt");
    const uRadius = uniform("u_radius");
    const uLight = uniform("u_light");
    gl.uniform1f(uTilt, TILT);
    gl.uniform1f(uRadius, RADIUS);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let textureReady = false;
    const texture = gl.createTexture();
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      textureReady = true;
      wrap.classList.add("is-ready");
      draw(performance.now());
    };

    const routes = CITIES.map((city, index) => ({ points: arcPoints(HUB, city), offset: index / CITIES.length, speed: 0.1 + (index % 3) * 0.02 }));
    const cityVectors = [HUB, ...CITIES].map((point) => toVector(point));
    const labelVectors = LABELS.map((label) => toVector(label.at, 1.06));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cosTilt = Math.cos(TILT);
    const sinTilt = Math.sin(TILT);
    let size = 0;
    let frame = 0;
    let visible = true;
    let rotation = (-50 * Math.PI) / 180; // starts on Africa and Asia
    let last = performance.now();

    const isLight = () => document.documentElement.getAttribute("data-theme") === "light";
    const project = ([x, y, z]) => {
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const rx = x * cos + z * sin;
      const rz = -x * sin + z * cos;
      const ty = y * cosTilt - rz * sinTilt;
      const tz = y * sinTilt + rz * cosTilt;
      const radius = size * RADIUS;
      return [size / 2 + rx * radius, size / 2 - ty * radius, tz];
    };
    // A point in front of the planet, or beside it (not hidden behind the disc).
    const shown = ([x, y, depth]) => depth > 0 || Math.hypot(x - size / 2, y - size / 2) > size * RADIUS;

    function resize() {
      size = Math.max(1, Math.round(wrap.getBoundingClientRect().width));
      // A big planet is drawn at a lower pixel density to keep the GPU work small.
      const ratio = Math.min(window.devicePixelRatio || 1, size > 900 ? 1.25 : 2);
      for (const canvas of [earthCanvas, overlay]) { canvas.width = size * ratio; canvas.height = size * ratio; }
      gl.viewport(0, 0, size * ratio, size * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (!image.src) image.src = size * ratio > 900 ? "/images/earth/earth-2048.jpg" : "/images/earth/earth-1024.jpg";
    }

    function draw(time) {
      const light = isLight();
      if (textureReady) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(uRotation, rotation);
        gl.uniform1f(uLight, light ? 1.0 : 0.82);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      context.clearRect(0, 0, size, size);
      context.lineCap = "round";
      const arc = light ? [120, 190, 255] : [140, 200, 255];
      for (const route of routes) {
        const points = route.points.map(project);
        context.strokeStyle = `rgba(${arc}, 0.28)`;
        context.lineWidth = 1;
        context.beginPath();
        let drawing = false;
        for (const point of points) {
          if (!shown(point)) { drawing = false; continue; }
          if (drawing) context.lineTo(point[0], point[1]); else { context.moveTo(point[0], point[1]); drawing = true; }
        }
        context.stroke();
        const progress = reduceMotion ? 0.6 : ((time / 1000) * route.speed + route.offset) % 1;
        const head = Math.floor(progress * (points.length - 1));
        const tail = Math.max(0, head - 12);
        for (let index = tail; index < head; index += 1) {
          if (!shown(points[index]) || !shown(points[index + 1])) continue;
          context.strokeStyle = `rgba(${arc}, ${((index - tail + 1) / (head - tail)) * 0.95})`;
          context.lineWidth = 1.8;
          context.beginPath();
          context.moveTo(points[index][0], points[index][1]);
          context.lineTo(points[index + 1][0], points[index + 1][1]);
          context.stroke();
        }
        if (shown(points[head])) {
          context.fillStyle = "rgba(255, 255, 255, 0.95)";
          context.beginPath();
          context.arc(points[head][0], points[head][1], 1.8, 0, Math.PI * 2);
          context.fill();
        }
      }
      cityVectors.forEach((vector, index) => {
        const [x, y, depth] = project(vector);
        if (depth < 0.05) return;
        const hub = index === 0;
        const pulse = reduceMotion ? 0.5 : ((time / 1000) * 0.55 + index * 0.17) % 1;
        context.strokeStyle = `rgba(255, 255, 255, ${(1 - pulse) * 0.75})`;
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(x, y, (hub ? 4 : 2.5) + pulse * (hub ? 14 : 9), 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = hub ? "#ffffff" : "rgba(220, 236, 255, 0.95)";
        context.beginPath();
        context.arc(x, y, hub ? 3.4 : 2.2, 0, Math.PI * 2);
        context.fill();
      });

      // Labels sit just above the surface and fade out as they turn away.
      labelVectors.forEach((vector, index) => {
        const element = labelRefs.current[index];
        if (!element) return;
        const [x, y, depth] = project(vector);
        const opacity = Math.max(0, Math.min(1, (depth - 0.05) * 3));
        element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.85 + Math.max(0, depth) * 0.15})`;
        element.style.opacity = String(opacity);
        element.style.visibility = opacity > 0 ? "visible" : "hidden";
      });
      SATELLITES.forEach((satellite, index) => {
        const element = satelliteRefs.current[index];
        if (!element) return;
        const angle = (reduceMotion ? 0 : (time / 1000) * satellite.speed) + satellite.phase;
        const inclination = (satellite.tilt * Math.PI) / 180;
        const vector = [Math.sin(angle) * 1.2, Math.cos(angle) * Math.sin(inclination) * 1.2, Math.cos(angle) * Math.cos(inclination) * 1.2];
        const point = project(vector);
        const on = shown(point);
        element.style.transform = `translate(${point[0]}px, ${point[1]}px) translate(-50%, -50%)`;
        element.style.opacity = on ? String(point[2] > 0 ? 1 : 0.55) : "0";
      });
    }

    function tick(now) {
      const elapsed = Math.min(64, now - last);
      last = now;
      rotation += elapsed * 0.00006;
      draw(now);
      frame = requestAnimationFrame(tick);
    }
    function start() {
      cancelAnimationFrame(frame);
      if (reduceMotion || !visible || document.hidden) { draw(performance.now()); return; }
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    resize();
    start();
    const resizeObserver = new ResizeObserver(() => { resize(); draw(performance.now()); });
    resizeObserver.observe(wrap);
    // Stops drawing while the hero is off screen or the tab is hidden.
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start(); });
    intersection.observe(wrap);
    const themeObserver = new MutationObserver(() => draw(performance.now()));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", start);
      image.onload = null;
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return <div ref={wrapRef} className="hero-earth" aria-hidden="true">
    <canvas ref={earthRef} className="hero-earth-planet" />
    <canvas ref={overlayRef} className="hero-earth-overlay" />
    {LABELS.map((label, index) => <span key={label.text} ref={(element) => { labelRefs.current[index] = element; }} className="hero-earth-label"><Icon name={label.icon} />{label.text}</span>)}
    {SATELLITES.map((satellite, index) => <span key={index} ref={(element) => { satelliteRefs.current[index] = element; }} className="hero-earth-satellite">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m13 7 4 4-6 6-4-4 6-6Z" /><path d="m4 10 3-3 2 2-3 3zM15 18l3-3 2 2-3 3zM9 15l-3 3" /><path d="M17 4a5 5 0 0 1 3 3M16 7a2 2 0 0 1 1 1" /></svg>
    </span>)}
  </div>;
}
