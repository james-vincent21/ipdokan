"use client";

import { useEffect } from "react";
import "@/styles/agentic-build.css";

// "Agentic build" scroll effect: each block of the page starts as a faint wireframe draft. When it
// scrolls into view a blueprint grid appears over it, a scan line sweeps down, an "Agent" cursor hops
// from piece to piece and a status chip runs through the build steps; each piece snaps into its
// finished look as the scan line passes it. Every block builds once per page load.
//
// `blocks` are CSS selectors; the children of each matched element are its pieces. A block taller
// than the window builds piece by piece instead, as each piece scrolls in. Nothing is hidden without
// JavaScript, and visitors who prefer reduced motion get the page as it is.

const START_MS = 160;
const SCAN_MS = 900;
const MINI_SCAN_MS = 520;
const MAX_CURSOR_HOPS = 6;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function blockLabel(block) {
  const heading = block.querySelector("h2, h3") || block.closest("section")?.querySelector("h2");
  const text = (heading?.textContent || "").replace(/\s+/g, " ").trim();
  return text.length > 34 ? `${text.slice(0, 33)}…` : text || "Section";
}

function element(tag, className, parent) {
  const node = document.createElement(tag);
  node.className = className;
  parent?.appendChild(node);
  return node;
}

export function AgenticBuild({ blocks }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const layer = element("div", "ab-layer");
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
    const timers = new Set();
    const later = (fn, ms) => { const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
    const allPieces = [];
    const jobs = new Map();

    function build(target, pieces, full) {
      const box = target.getBoundingClientRect();
      const scanMs = full ? SCAN_MS : MINI_SCAN_MS;
      const item = element("div", `ab-item${full ? "" : " is-mini"}`, layer);
      Object.assign(item.style, { top: `${box.top + window.scrollY}px`, left: `${box.left + window.scrollX}px`, width: `${box.width}px`, height: `${box.height}px` });
      item.style.setProperty("--scan-ms", `${scanMs}ms`);
      element("i", "ab-grid", item);
      ["tl", "tr", "bl", "br"].forEach((corner) => element("i", `ab-corner ${corner}`, item));
      element("i", "ab-scan", item);

      // Pieces in the order the scan line reaches them (top to bottom, then left to right).
      const order = pieces.map((piece) => {
        const rect = piece.getBoundingClientRect();
        const y = clamp((rect.top - box.top) / Math.max(box.height, 1), 0, 1);
        const x = clamp((rect.left - box.left) / Math.max(box.width, 1), 0, 1);
        return { piece, rect, at: START_MS + y * scanMs + x * 140 };
      }).sort((a, b) => a.at - b.at);
      const end = START_MS + scanMs + 260;

      order.forEach(({ piece, at }) => later(() => {
        piece.classList.add("ab-built");
        piece.classList.remove("ab-wire");
        later(() => piece.classList.remove("ab-piece", "ab-built"), 760);
      }, at));

      if (full) {
        // Status chip: "Agent · <step>" with a progress bar.
        const chip = element("div", "ab-chip", item);
        element("i", "ab-chip-dot", chip);
        element("b", "", chip).textContent = "Agent";
        const step = element("span", "ab-chip-step", chip);
        const label = element("span", "ab-chip-label", chip);
        label.textContent = blockLabel(target);
        const bar = element("i", "ab-chip-bar", chip);
        const setStep = (text, progress) => { step.textContent = text; bar.style.setProperty("--p", `${progress}%`); };
        setStep("Planning layout…", 8);
        later(() => setStep(`Placing ${pieces.length} component${pieces.length === 1 ? "" : "s"}…`, 42), START_MS + scanMs * 0.25);
        later(() => setStep("Styling…", 78), START_MS + scanMs * 0.75);
        later(() => { setStep("Built", 100); chip.classList.add("is-done"); }, end);

        // Cursor: hops to a few pieces just before each one is built, with a click ring.
        const cursor = element("div", "ab-cursor", item);
        cursor.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3l15 7.2-6.4 1.9L9.8 19z"/></svg><span>Agent</span>';
        const hops = order.length <= MAX_CURSOR_HOPS ? order : Array.from({ length: MAX_CURSOR_HOPS }, (_, i) => order[Math.round((i * (order.length - 1)) / (MAX_CURSOR_HOPS - 1))]);
        hops.forEach(({ rect, at }) => {
          const x = rect.left - box.left + Math.min(rect.width * 0.5, 160);
          const y = rect.top - box.top + Math.min(rect.height * 0.5, 44);
          later(() => { cursor.style.setProperty("--x", `${x}px`); cursor.style.setProperty("--y", `${y}px`); }, Math.max(0, at - 200));
          later(() => { cursor.classList.remove("is-click"); void cursor.offsetWidth; cursor.classList.add("is-click"); }, at);
        });
      }

      requestAnimationFrame(() => item.classList.add("is-on"));
      later(() => item.classList.add("is-done"), end);
      later(() => item.classList.add("is-off"), end + (full ? 700 : 200));
      later(() => item.remove(), end + (full ? 1200 : 650));
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const job = jobs.get(entry.target);
        jobs.delete(entry.target);
        if (job) build(entry.target, job.pieces, job.full);
      }
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });

    const tall = window.innerHeight * 0.9;
    for (const selector of blocks) {
      for (const block of document.querySelectorAll(selector)) {
        const box = block.getBoundingClientRect();
        if (box.bottom < 0 || box.height < 4) continue; // already scrolled past, or not shown
        const pieces = [...block.children].filter((child) => !child.classList.contains("ab-piece") && child.getBoundingClientRect().height > 2);
        if (!pieces.length) continue;
        pieces.forEach((piece) => { piece.classList.add("ab-piece", "ab-wire"); allPieces.push(piece); });
        if (box.height > tall) pieces.forEach((piece) => { jobs.set(piece, { pieces: [piece], full: false }); observer.observe(piece); });
        else { jobs.set(block, { pieces, full: true }); observer.observe(block); }
      }
    }

    return () => {
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      allPieces.forEach((piece) => piece.classList.remove("ab-piece", "ab-wire", "ab-built"));
      layer.remove();
    };
  }, [blocks]);

  return null;
}
