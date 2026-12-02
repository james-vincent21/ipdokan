"use client";

import { useEffect, useRef } from "react";

// A slowly turning dotted Earth for the hero, drawn on a canvas: land as dots, glowing routes
// from Dhaka to proxy locations around the world, and pulsing city points.
// Coarse continent outlines as [longitude, latitude]; detailed enough for a dot map.
const LAND = [
  // North America
  [[-168, 66], [-162, 70], [-156, 71], [-140, 70], [-128, 70], [-115, 68], [-95, 72], [-85, 70], [-80, 63], [-90, 58], [-78, 52], [-65, 60], [-60, 55], [-56, 52], [-66, 45], [-70, 42], [-76, 38], [-76, 35], [-81, 31], [-80, 25], [-82, 28], [-84, 30], [-90, 29], [-97, 27], [-97, 22], [-92, 18], [-88, 21], [-87, 15], [-83, 10], [-79, 9], [-80, 7], [-85, 10], [-92, 14], [-105, 20], [-110, 24], [-112, 30], [-118, 33], [-122, 37], [-124, 42], [-124, 48], [-130, 54], [-138, 59], [-150, 60], [-158, 57], [-165, 60]],
  // Greenland
  [[-55, 60], [-45, 60], [-20, 70], [-18, 77], [-30, 83], [-60, 82], [-72, 78], [-60, 70]],
  // Iceland
  [[-24, 64], [-14, 64], [-15, 66], [-22, 66]],
  // South America
  [[-80, 9], [-72, 12], [-62, 11], [-52, 5], [-50, 0], [-35, -5], [-39, -13], [-41, -22], [-48, -26], [-53, -34], [-58, -38], [-65, -41], [-66, -47], [-69, -52], [-72, -54], [-75, -50], [-74, -42], [-73, -35], [-71, -28], [-70, -18], [-76, -14], [-81, -6], [-80, -1], [-78, 2]],
  // Eurasia
  [[-10, 36], [-9, 43], [-2, 44], [-4, 48], [2, 51], [5, 53], [8, 57], [10, 54], [14, 55], [20, 55], [22, 60], [18, 60], [16, 57], [12, 56], [10, 59], [5, 59], [5, 62], [12, 66], [18, 70], [28, 71], [40, 68], [44, 66], [60, 69], [70, 73], [80, 73], [100, 77], [112, 74], [130, 72], [142, 72], [160, 70], [180, 68], [180, 65], [170, 60], [162, 58], [156, 51], [160, 61], [150, 59], [142, 53], [140, 48], [135, 43], [130, 42], [127, 38], [126, 35], [129, 35], [127, 40], [121, 40], [122, 37], [119, 35], [121, 31], [122, 29], [119, 25], [114, 22], [108, 21], [106, 18], [109, 12], [105, 9], [103, 10], [100, 13], [100, 8], [103, 1], [100, 3], [98, 8], [97, 16], [94, 16], [92, 22], [87, 22], [80, 15], [78, 8], [73, 16], [72, 21], [67, 24], [62, 25], [57, 26], [56, 24], [59, 22], [55, 17], [44, 12], [43, 15], [38, 22], [35, 28], [33, 30], [35, 32], [36, 36], [30, 36], [27, 37], [26, 40], [29, 41], [23, 40], [23, 36], [20, 40], [19, 42], [13, 45], [12, 44], [16, 40], [16, 38], [12, 38], [10, 44], [7, 44], [3, 43], [0, 39], [-2, 37], [-5, 36]],
  // Great Britain
  [[-5, 50], [1, 51], [0, 53], [-2, 56], [-5, 58], [-6, 55], [-3, 54], [-5, 52]],
  // Japan
  [[130, 31], [132, 34], [135, 34], [140, 35], [141, 38], [142, 42], [145, 44], [141, 45], [140, 41], [138, 37], [133, 35]],
  // Africa
  [[-17, 21], [-16, 28], [-10, 30], [-6, 36], [10, 37], [11, 33], [20, 31], [25, 32], [32, 31], [34, 28], [39, 22], [43, 12], [51, 12], [48, 5], [41, -2], [40, -10], [40, -15], [35, -24], [33, -28], [28, -33], [20, -35], [18, -32], [15, -27], [12, -18], [13, -10], [12, -5], [9, -1], [9, 4], [4, 6], [-3, 5], [-8, 4], [-13, 8], [-17, 14]],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  // Borneo, Sumatra, New Guinea
  [[109, 1], [111, -3], [116, -4], [119, 1], [117, 7], [113, 3]],
  [[95, 5], [98, 4], [106, -6], [104, -5], [100, 0]],
  [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8]],
  // Australia
  [[114, -22], [122, -18], [130, -12], [137, -12], [136, -16], [141, -11], [146, -19], [153, -25], [153, -32], [150, -37], [144, -38], [138, -35], [135, -34], [131, -31], [124, -34], [115, -34], [113, -26]],
  // New Zealand
  [[172, -34], [178, -38], [174, -41], [167, -46], [171, -44]],
];

const HUB = [90.4, 23.8]; // Dhaka
const CITIES = [
  [-74, 40.7], // New York
  [-118.2, 34], // Los Angeles
  [-0.1, 51.5], // London
  [8.7, 50.1], // Frankfurt
  [55.3, 25.2], // Dubai
  [103.8, 1.35], // Singapore
  [139.7, 35.7], // Tokyo
  [151.2, -33.9], // Sydney
  [-46.6, -23.5], // São Paulo
  [28, -26.2], // Johannesburg
];

const PALETTE = {
  dark: { dot: [150, 190, 255], arc: [96, 165, 255], glow: [57, 119, 255], city: [94, 234, 212], halo: "rgba(57, 119, 255, 0.20)" },
  light: { dot: [37, 84, 190], arc: [37, 99, 235], glow: [37, 99, 235], city: [13, 148, 136], halo: "rgba(57, 119, 255, 0.14)" },
};

function insidePolygon(lon, lat, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const toVector = ([lon, lat]) => {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  return [Math.cos(phi) * Math.sin(lambda), Math.sin(phi), Math.cos(phi) * Math.cos(lambda)];
};

// Evenly spread points on the sphere (Fibonacci lattice), kept where they fall on land.
function landDots(count) {
  const dots = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    if (LAND.some((polygon) => insidePolygon(lon, lat, polygon))) dots.push([x, y, z]);
  }
  return dots;
}

// Points along the great circle from a to b, lifted off the surface in the middle.
function arcPoints(a, b, steps = 48) {
  const [ax, ay, az] = toVector(a);
  const [bx, by, bz] = toVector(b);
  const angle = Math.acos(Math.min(1, Math.max(-1, ax * bx + ay * by + az * bz)));
  const sin = Math.sin(angle) || 1;
  const lift = 0.08 + angle * 0.12;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const wa = Math.sin((1 - t) * angle) / sin;
    const wb = Math.sin(t * angle) / sin;
    const height = 1 + Math.sin(Math.PI * t) * lift;
    return [(ax * wa + bx * wb) * height, (ay * wa + by * wb) * height, (az * wa + bz * wb) * height];
  });
}

export function HeroGlobe() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext("2d");
    const dots = landDots(9000);
    const routes = CITIES.map((city, index) => ({ points: arcPoints(HUB, city), offset: index / CITIES.length, speed: 0.11 + (index % 3) * 0.025 }));
    const cityVectors = [HUB, ...CITIES].map(toVector);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tilt = (-16 * Math.PI) / 180;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);
    let size = 0;
    let ratio = 1;
    let frame = 0;
    let visible = true;
    // Starts facing Bangladesh and South Asia.
    let rotation = (-HUB[0] * Math.PI) / 180;
    let last = performance.now();

    const theme = () => PALETTE[document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"];
    const rgba = (rgb, alpha) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;

    // Rotates around the vertical axis, then tilts toward the viewer. Returns [x, y, depth].
    const project = ([x, y, z]) => {
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const rx = x * cos + z * sin;
      const rz = -x * sin + z * cos;
      const ty = y * cosTilt - rz * sinTilt;
      const tz = y * sinTilt + rz * cosTilt;
      const radius = size * 0.42;
      return [size / 2 + rx * radius, size / 2 - ty * radius, tz];
    };

    function resize() {
      const box = canvas.getBoundingClientRect();
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      size = Math.max(1, Math.round(box.width));
      canvas.width = size * ratio;
      canvas.height = size * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function draw(time) {
      const colors = theme();
      const radius = size * 0.42;
      const center = size / 2;
      context.clearRect(0, 0, size, size);

      // Atmosphere and the sphere's rim.
      const halo = context.createRadialGradient(center, center, radius * 0.85, center, center, radius * 1.22);
      halo.addColorStop(0, colors.halo);
      halo.addColorStop(1, "rgba(57, 119, 255, 0)");
      context.fillStyle = halo;
      context.beginPath();
      context.arc(center, center, radius * 1.22, 0, Math.PI * 2);
      context.fill();
      const body = context.createRadialGradient(center - radius * 0.35, center - radius * 0.4, radius * 0.1, center, center, radius);
      body.addColorStop(0, rgba(colors.glow, 0.16));
      body.addColorStop(1, rgba(colors.glow, 0.03));
      context.fillStyle = body;
      context.beginPath();
      context.arc(center, center, radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = rgba(colors.glow, 0.28);
      context.lineWidth = 1;
      context.stroke();

      // Land dots: the far side shows faintly through, the near side brightens toward the middle.
      const dotSize = Math.max(1, size / 360);
      for (const dot of dots) {
        const [x, y, depth] = project(dot);
        if (depth < -0.05) {
          context.fillStyle = rgba(colors.dot, 0.07);
          context.fillRect(x, y, dotSize * 0.8, dotSize * 0.8);
          continue;
        }
        context.fillStyle = rgba(colors.dot, 0.25 + Math.max(0, depth) * 0.6);
        context.beginPath();
        context.arc(x, y, dotSize * (0.75 + Math.max(0, depth) * 0.4), 0, Math.PI * 2);
        context.fill();
      }

      // Routes: a faint arc with a bright pulse travelling along it.
      context.lineCap = "round";
      for (const route of routes) {
        const projected = route.points.map(project);
        context.strokeStyle = rgba(colors.arc, 0.22);
        context.lineWidth = Math.max(1, size / 420);
        context.beginPath();
        let drawing = false;
        for (const [x, y, depth] of projected) {
          if (depth < 0) { drawing = false; continue; }
          if (drawing) context.lineTo(x, y); else { context.moveTo(x, y); drawing = true; }
        }
        context.stroke();
        const progress = reduceMotion ? 0.6 : ((time / 1000) * route.speed + route.offset) % 1;
        const head = Math.floor(progress * (projected.length - 1));
        const tail = Math.max(0, head - 10);
        for (let index = tail; index < head; index += 1) {
          const [x1, y1, d1] = projected[index];
          const [x2, y2, d2] = projected[index + 1];
          if (d1 < 0 || d2 < 0) continue;
          context.strokeStyle = rgba(colors.arc, ((index - tail + 1) / (head - tail)) * 0.95);
          context.lineWidth = Math.max(1.4, size / 260);
          context.beginPath();
          context.moveTo(x1, y1);
          context.lineTo(x2, y2);
          context.stroke();
        }
      }

      // Cities: a dot with a pulsing ring; Dhaka is larger.
      cityVectors.forEach((vector, index) => {
        const [x, y, depth] = project(vector);
        if (depth < 0) return;
        const hub = index === 0;
        const pulse = reduceMotion ? 0.5 : ((time / 1000) * 0.6 + index * 0.17) % 1;
        context.strokeStyle = rgba(hub ? colors.arc : colors.city, (1 - pulse) * 0.7);
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(x, y, (hub ? 5 : 3) + pulse * (hub ? 14 : 9), 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = rgba(hub ? colors.arc : colors.city, 1);
        context.beginPath();
        context.arc(x, y, hub ? 3.6 : 2.4, 0, Math.PI * 2);
        context.fill();
      });
    }

    function tick(now) {
      const elapsed = Math.min(64, now - last);
      last = now;
      rotation += elapsed * 0.00009;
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
    const resizeObserver = new ResizeObserver(() => { resize(); if (reduceMotion || !visible) draw(performance.now()); });
    resizeObserver.observe(canvas);
    // Stops drawing while the hero is off screen or the tab is hidden.
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start(); });
    intersection.observe(canvas);
    const themeObserver = new MutationObserver(() => draw(performance.now()));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-globe" aria-hidden="true" />;
}
