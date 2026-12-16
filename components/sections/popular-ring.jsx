"use client";

import { useEffect, useRef } from "react";
import "@/styles/popular-ring.css";

// Fewer cards than this leave gaps in the ring, so short lists are repeated to fill it.
const MIN_SLOTS = 6;
const AUTO_SPEED = 0.06; // degrees per frame while idle
const DRAG_DEGREES_PER_PX = 0.22;
const DRAG_THRESHOLD = 6; // px before a press counts as a drag rather than a click
const GAP = 28; // px between neighbouring cards on the ring

const wrap = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

// 3D ring carousel: the cards stand on a cylinder that turns slowly by itself, follows drags with
// momentum and settles on the nearest card. Clicking a side card brings it to the front; the front
// card's own link opens it. renderItem(item, { duplicate }) returns the card (an <a> is expected).
export function PopularRing({ items, renderItem, label }) {
  const repeat = Math.max(1, Math.ceil(MIN_SLOTS / items.length));
  const slots = Array.from({ length: items.length * repeat }, (_, index) => ({ item: items[index % items.length], duplicate: index >= items.length }));
  const count = slots.length;
  const step = 360 / count;

  const stage = useRef(null);
  const track = useRef(null);
  // Animation state lives in a ref: it changes every frame and is written straight to the DOM.
  const motion = useRef({ angle: 0, velocity: 0, target: null, radius: 0, hovering: false, focused: false, visible: true, reduced: false, drag: null, moved: false, frame: 0 });

  useEffect(() => {
    const state = motion.current;
    const stageEl = stage.current;
    const trackEl = track.current;
    const slotEls = [...trackEl.children];
    state.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frontIndex = -1;

    function measure() {
      const width = slotEls[0]?.offsetWidth || 280;
      state.radius = Math.round(width / 2 / Math.tan(Math.PI / count) + GAP);
      stageEl.style.setProperty("--ring-radius", `${state.radius}px`);
    }

    function paint() {
      trackEl.style.transform = `translateZ(${-state.radius}px) rotateY(${state.angle}deg)`;
      let nearest = 0;
      let nearestDistance = 999;
      slotEls.forEach((slot, index) => {
        const relative = wrap(index * step + state.angle);
        const facing = Math.cos((relative * Math.PI) / 180);
        slot.style.setProperty("--facing", facing.toFixed(3));
        slot.classList.toggle("is-behind", facing < 0.05);
        if (Math.abs(relative) < nearestDistance) { nearestDistance = Math.abs(relative); nearest = index; }
      });
      if (nearest !== frontIndex) {
        slotEls[frontIndex]?.classList.remove("is-front");
        slotEls[nearest].classList.add("is-front");
        frontIndex = nearest;
      }
    }

    const nearestStop = (angle) => Math.round(angle / step) * step;
    const autoplays = () => !state.reduced && !state.hovering && !state.focused && state.visible;

    function tick() {
      state.frame = 0;
      if (state.drag?.active) {
        // Position follows the pointer (set in onPointerMove).
      } else if (state.target !== null) {
        const difference = state.target - state.angle;
        if (state.reduced || Math.abs(difference) < 0.05) { state.angle = state.target; state.target = null; }
        else state.angle += difference * 0.12;
      } else if (Math.abs(state.velocity) > 0.04) {
        state.angle += state.velocity;
        state.velocity *= 0.94;
        if (Math.abs(state.velocity) <= 0.04) { state.velocity = 0; state.target = nearestStop(state.angle); }
      } else if (autoplays()) {
        state.angle -= AUTO_SPEED;
      }
      paint();
      if (state.drag?.active || state.target !== null || state.velocity || autoplays()) state.frame = requestAnimationFrame(tick);
    }
    state.wake = () => { if (!state.frame) state.frame = requestAnimationFrame(tick); };
    state.goTo = (angle) => { state.velocity = 0; state.target = angle; state.wake(); };
    state.stepBy = (direction) => state.goTo(nearestStop(state.target ?? state.angle) - direction * step);
    state.bringToFront = (index) => {
      // Shortest way round to the slot.
      const current = state.target ?? state.angle;
      state.goTo(current - wrap(index * step + current));
    };

    measure();
    paint();
    state.wake();
    const resize = new ResizeObserver(() => { measure(); paint(); });
    resize.observe(stageEl);
    const visibility = new IntersectionObserver(([entry]) => { state.visible = entry.isIntersecting; state.wake(); });
    visibility.observe(stageEl);
    return () => {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      resize.disconnect();
      visibility.disconnect();
    };
  }, [count, step]);

  function onPointerDown(event) {
    const state = motion.current;
    if (event.button !== 0 || event.target.closest(".popular-ring-controls")) return;
    state.drag = { x: event.clientX, startAngle: state.angle, lastX: event.clientX, lastTime: event.timeStamp, active: false, pointer: event.pointerId };
    state.moved = false;
  }

  function onPointerMove(event) {
    const state = motion.current;
    const drag = state.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.active) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      // Only now take the pointer, so a plain click still reaches the card's link.
      drag.active = true;
      state.moved = true;
      state.target = null;
      state.velocity = 0;
      stage.current.setPointerCapture(event.pointerId);
      stage.current.classList.add("is-dragging");
      state.wake();
    }
    state.angle = drag.startAngle + dx * DRAG_DEGREES_PER_PX;
    const elapsed = Math.max(1, event.timeStamp - drag.lastTime);
    state.velocity = ((event.clientX - drag.lastX) * DRAG_DEGREES_PER_PX * 16) / elapsed;
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
  }

  function endDrag(event) {
    const state = motion.current;
    const drag = state.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    state.drag = null;
    stage.current.classList.remove("is-dragging");
    if (!drag.active) return;
    // A slow release settles on the nearest card; a flick keeps spinning and settles later.
    if (event.timeStamp - drag.lastTime > 80 || Math.abs(state.velocity) < 0.3) state.goTo(Math.round(state.angle / step) * step);
    else state.wake();
  }

  function onClickCapture(event) {
    const state = motion.current;
    // A drag that ends over a card is not a click on it.
    if (state.moved) { event.preventDefault(); event.stopPropagation(); state.moved = false; return; }
    const slot = event.target.closest(".popular-ring-slot");
    if (slot && !slot.classList.contains("is-front")) {
      event.preventDefault();
      state.bringToFront(Number(slot.dataset.index));
    }
  }

  function onKeyDown(event) {
    const state = motion.current;
    if (event.key === "ArrowLeft") { event.preventDefault(); state.stepBy(-1); }
    if (event.key === "ArrowRight") { event.preventDefault(); state.stepBy(1); }
  }

  const setFlag = (key, value) => { motion.current[key] = value; motion.current.wake?.(); };

  return (
    <div className="popular-ring" role="region" aria-roledescription="carousel" aria-label={label} onKeyDown={onKeyDown}
      onFocus={() => setFlag("focused", true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFlag("focused", false); }}>
      <div ref={stage} className="popular-ring-stage" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setFlag("hovering", true); }} onPointerLeave={() => setFlag("hovering", false)}
        onClickCapture={onClickCapture} onDragStart={(event) => event.preventDefault()}>
        <div ref={track} className="popular-ring-track">
          {slots.map(({ item, duplicate }, index) => (
            <div key={index} className="popular-ring-slot" data-index={index} style={{ "--slot-angle": `${index * step}deg` }}
              aria-hidden={duplicate || undefined} inert={duplicate} onFocus={() => motion.current.bringToFront?.(index)}>
              {renderItem(item, { duplicate })}
            </div>
          ))}
        </div>
      </div>
      <div className="popular-ring-controls">
        <button type="button" aria-label="Previous product" onClick={() => motion.current.stepBy(-1)}>‹</button>
        <span>Drag to spin</span>
        <button type="button" aria-label="Next product" onClick={() => motion.current.stepBy(1)}>›</button>
      </div>
    </div>
  );
}
