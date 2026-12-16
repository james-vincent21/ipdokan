"use client";

import { useEffect, useRef } from "react";
import "@/styles/hero-lava.css";

// Cursor-following purple marbled fluid. The shader animates briefly after pointer movement and
// clears on pointer leave; a CSS spotlight is used if WebGL is unavailable.

const MAX_BLOBS = 1;
const POINTER_SIZE = 0.38;

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
uniform float uTime;
uniform vec3 uBlobs[${MAX_BLOBS}];

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float value = 0.0, amplitude = 0.5;
  for (int i = 0; i < 3; i++) {
    value += noise(p) * amplitude;
    p = mat2(1.6, -1.2, 1.2, 1.6) * p;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec3 blob = uBlobs[0];
  if (blob.z <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec2 q = (gl_FragCoord.xy - blob.xy) / max(blob.z, 1.0);
  float radius = length(q);
  if (radius > 1.55) { gl_FragColor = vec4(0.0); return; }
  float t = uTime * 0.42;
  vec2 flow = vec2(noise(q * 2.7 + vec2(t, 1.7)), noise(q * 2.7 + vec2(4.1, -t)));
  vec2 warped = q + (flow - 0.5) * 0.48;
  float r = length(warped);
  float a = atan(warped.y, warped.x);
  float twist = a + 2.8 * exp(-r * 1.6) + (noise(warped * 3.2 + t) - 0.5) * 2.1;
  float ribbons = sin(twist * 3.2 + r * 17.0 + flow.x * 5.0);
  float marbling = fbm(warped * 4.0 + vec2(cos(twist), sin(twist)) * 0.8);
  float veins = pow(1.0 - abs(ribbons), 7.0);

  vec3 deep = vec3(0.055, 0.018, 0.085);
  vec3 violet = vec3(0.24, 0.095, 0.36);
  vec3 lilac = vec3(0.49, 0.34, 0.67);
  vec3 pearl = vec3(0.82, 0.74, 0.94);
  float pigment = smoothstep(0.22, 0.78, marbling + ribbons * 0.18);
  vec3 color = mix(deep, violet, pigment);
  color = mix(color, lilac, smoothstep(0.48, 0.82, marbling + ribbons * 0.13));
  color = mix(color, pearl, veins * 0.52);

  float edgeNoise = (noise(q * 5.0 + t) - 0.5) * 0.16;
  float edge = 1.0 - smoothstep(0.72, 1.12, radius + edgeNoise);
  float halo = (1.0 - smoothstep(0.8, 1.5, radius)) * 0.16;
  float alpha = clamp(edge * (0.70 + 0.24 * marbling) + halo, 0.0, 0.88);
  float sheen = veins * (1.0 - smoothstep(0.35, 1.0, radius)) * 0.32;
  color += vec3(0.42, 0.30, 0.58) * sheen;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { gl.deleteShader(shader); return null; }
  return shader;
}

export function HeroLava() {
  const canvasRef = useRef(null);
  const fallbackRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = canvas?.closest(".hero") || canvas?.parentElement;
    if (!canvas || !hero) return undefined;
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    const vs = gl && compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = gl && compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl && vs && fs ? gl.createProgram() : null;
    if (program) { gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program); }
    if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
      // No WebGL: use a simple CSS spotlight that follows the pointer.
      canvas.style.display = "none";
      if (fallbackRef.current) fallbackRef.current.hidden = false;
      const reducedFallback = window.matchMedia("(prefers-reduced-motion: reduce)");
      const fineFallback = window.matchMedia("(pointer: fine)");
      const fallback = fallbackRef.current;
      function fallbackMove(event) {
        if (!fallback || !fineFallback.matches || reducedFallback.matches) return;
        const rect = hero.getBoundingClientRect();
        fallback.style.setProperty("--cursor-x", `${((event.clientX - rect.left) / rect.width) * 100}%`);
        fallback.style.setProperty("--cursor-y", `${((event.clientY - rect.top) / rect.height) * 100}%`);
        fallback.classList.add("is-active");
      }
      function fallbackLeave() { fallback?.classList.remove("is-active"); }
      hero.addEventListener("pointermove", fallbackMove);
      hero.addEventListener("pointerleave", fallbackLeave);
      return () => {
        hero.removeEventListener("pointermove", fallbackMove);
        hero.removeEventListener("pointerleave", fallbackLeave);
      };
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const uTime = gl.getUniformLocation(program, "uTime");
    const uBlobs = gl.getUniformLocation(program, "uBlobs");
    gl.clearColor(0, 0, 0, 0);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(pointer: fine)");
    const blobs = new Float32Array(MAX_BLOBS * 3);
    let width = 0, height = 0, scale = 1, wide = true, unit = 1;
    // Pointer blob position (fractions of the hero), eased toward its target.
    const pointer = { u: 0.5, v: 0.5, tu: 0.5, tv: 0.5, active: false };

    function resize() {
      const rect = hero.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      wide = width >= 900;
      unit = Math.min(height, width * (wide ? 0.62 : 0.9));
      // Keep shader resolution moderate; its procedural marble pattern remains smooth when scaled.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      scale = Math.min(dpr, Math.sqrt(1_600_000 / (width * height)));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function draw() {
      blobs.fill(0);
      if (pointer.active) {
        blobs[0] = pointer.u * width * scale;
        blobs[1] = (height - pointer.v * height) * scale;
        blobs[2] = POINTER_SIZE * (wide ? 1 : 1.3) * unit * scale;
      }
      gl.uniform1f(uTime, performance.now() / 1000);
      gl.uniform3fv(uBlobs, blobs);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    let frame = 0, visible = true, settleUntil = 0;
    function tick() {
      frame = 0;
      const du = pointer.tu - pointer.u, dv = pointer.tv - pointer.v;
      pointer.u += du * 0.16;
      pointer.v += dv * 0.16;
      draw();
      if (Math.abs(du) + Math.abs(dv) > 0.002 || performance.now() < settleUntil) schedule();
    }
    function schedule() {
      if (!frame && pointer.active && visible && !reduced.matches && document.visibilityState === "visible") {
        frame = requestAnimationFrame(tick);
      }
    }
    function still() { draw(); }

    function onPointerMove(event) {
      if (!finePointer.matches || reduced.matches) return;
      const rect = hero.getBoundingClientRect();
      pointer.active = true;
      pointer.tu = (event.clientX - rect.left) / rect.width;
      pointer.tv = (event.clientY - rect.top) / rect.height;
      settleUntil = performance.now() + 520;
      if (fallbackRef.current) {
        fallbackRef.current.style.setProperty("--cursor-x", `${pointer.tu * 100}%`);
        fallbackRef.current.style.setProperty("--cursor-y", `${pointer.tv * 100}%`);
        fallbackRef.current.classList.add("is-active");
      }
      schedule();
    }
    function onPointerLeave() {
      pointer.active = false;
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      draw();
      fallbackRef.current?.classList.remove("is-active");
    }

    resize();
    still();
    schedule();

    const resizeObserver = new ResizeObserver(() => { resize(); still(); });
    resizeObserver.observe(hero);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else if (frame) { cancelAnimationFrame(frame); frame = 0; }
    });
    visibility.observe(hero);
    const onVisibility = () => schedule();
    const onMotion = () => { if (reduced.matches && frame) { cancelAnimationFrame(frame); frame = 0; } still(); schedule(); };
    document.addEventListener("visibilitychange", onVisibility);
    reduced.addEventListener("change", onMotion);
    hero.addEventListener("pointermove", onPointerMove);
    hero.addEventListener("pointerleave", onPointerLeave);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onMotion);
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return <>
    <canvas className="hero-lava" ref={canvasRef} aria-hidden="true" />
    <div className="hero-lava-fallback" ref={fallbackRef} aria-hidden="true" hidden />
  </>;
}
