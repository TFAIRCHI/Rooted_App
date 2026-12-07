"use client";

import { createContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { createLivingScene, View } from "./scene";

export const PillarSelection = createContext({ selected: 0, select: (_index: number) => {} });

export function LivingExperience({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(0);
  const invalidate = useRef<(() => void) | null>(null);
  const [selected, setSelected] = useState(0);

  function select(index: number) {
    selectedRef.current = index;
    setSelected(index);
    invalidate.current?.();
  }

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const slots = [...container.querySelectorAll<HTMLElement>("[data-living-view]")];
    const roots = slots.find(slot => slot.dataset.livingView === "roots");
    const tips = [...(roots?.querySelectorAll<HTMLElement>("[data-root-tip]") ?? [])];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = matchMedia("(min-width: 900px) and (pointer: fine)");
    const capabilities = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if (capabilities.connection?.saveData || (capabilities.deviceMemory ?? 4) <= 2) return;

    let experience: ReturnType<typeof createLivingScene> = null;
    let mounted: HTMLElement | undefined;
    let frame = 0;
    let idle = 0;
    let loading = false;
    let failed = false;
    let stopped = false;
    let width = 0;
    let height = 0;
    let previousFrame = -Infinity;
    let pointer = 0;
    let pulse = false;

    function requestFrame() {
      if (!frame && !stopped && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
    }
    invalidate.current = requestFrame;

    function clearScene() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (mounted) delete mounted.dataset.livingReady;
      mounted = undefined;
      experience?.canvas.removeEventListener("webglcontextlost", contextLost);
      experience?.dispose();
      experience = null;
    }

    function contextLost(event: Event) {
      event.preventDefault();
      failed = true;
      clearScene();
    }

    function visibleSlot() {
      let best: HTMLElement | undefined;
      let score = 0;
      const header = container?.closest(".marketing-site")?.querySelector("header");
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
      for (const slot of slots) {
        const bounds = slot.getBoundingClientRect();
        const visible = Math.min(bounds.bottom, innerHeight) - Math.max(bounds.top, top);
        const fraction = visible / Math.min(bounds.height || 1, innerHeight);
        if (fraction <= score) continue;
        score = fraction;
        best = slot;
      }
      return best;
    }

    function queueScene() {
      if (idle || loading || failed || motion.matches) return;
      const load = async () => {
        idle = 0;
        if (stopped || motion.matches || document.hidden || !visibleSlot()) return;
        loading = true;
        try {
          const { createLivingScene } = await import("./scene");
          if (stopped || motion.matches) return;
          experience = createLivingScene(desktop.matches);
          if (!experience) {
            failed = true;
            return;
          }
          experience.canvas.addEventListener("webglcontextlost", contextLost);
          requestFrame();
        } catch {
          failed = true;
          clearScene();
        } finally {
          loading = false;
        }
      };
      idle = typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(load, { timeout: 850 })
        : window.setTimeout(load, 140);
    }

    function draw(now: number) {
      frame = 0;
      const slot = visibleSlot();
      if (!slot) return;
      if (!experience) {
        queueScene();
        return;
      }
      const view = slot.dataset.livingView as View;
      if (now - previousFrame < 1000 / 30 && slot === mounted) {
        requestFrame();
        return;
      }
      if (slot !== mounted) {
        if (mounted) delete mounted.dataset.livingReady;
        slot.appendChild(experience.canvas);
        mounted = slot;
        width = 0;
      }
      const resized = width !== slot.clientWidth || height !== slot.clientHeight;
      if (resized) {
        width = slot.clientWidth;
        height = slot.clientHeight;
        experience.resize(width, height);
      }
      const bounds = slot.getBoundingClientRect();
      const scroll = Math.min(1, Math.max(0, (innerHeight * .12 - bounds.top) / (bounds.height * .64)));
      try {
        pulse = experience.render(view, now / 1000, selectedRef.current, scroll, pointer);
        if (resized && view === "roots") {
          experience.rootTips().forEach(([left, top], index) => {
            if (!tips[index]) return;
            tips[index].style.setProperty("--live-tip-left", `${left}%`);
            tips[index].style.setProperty("--live-tip-top", `${top}%`);
          });
        }
      } catch {
        failed = true;
        clearScene();
        return;
      }
      slot.dataset.livingReady = "";
      previousFrame = now;
      if (view === "tree" || pulse) requestFrame();
    }

    function pick(event: MouseEvent) {
      if (mounted !== roots || !experience) return;
      const index = experience.pickRoot(event.clientX, event.clientY);
      if (index === null) return;
      selectedRef.current = index;
      setSelected(index);
      requestFrame();
    }

    function move(event: PointerEvent) {
      if (!desktop.matches || event.pointerType !== "mouse") return;
      const bounds = container?.getBoundingClientRect();
      if (bounds) pointer = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    }

    function changeMotion() {
      if (motion.matches) clearScene();
      else requestFrame();
    }

    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    const observer = new IntersectionObserver(requestFrame);
    const resize = new ResizeObserver(requestFrame);
    slots.forEach(slot => { observer.observe(slot); resize.observe(slot); });
    window.addEventListener("scroll", requestFrame, options);
    document.addEventListener("visibilitychange", requestFrame, options);
    container.addEventListener("pointermove", move, options);
    container.addEventListener("pointerleave", () => { pointer = 0; }, options);
    roots?.addEventListener("click", pick, options);
    motion.addEventListener("change", changeMotion, options);
    requestFrame();

    return () => {
      stopped = true;
      invalidate.current = null;
      observer.disconnect();
      resize.disconnect();
      listeners.abort();
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      clearScene();
    };
  }, []);

  return <PillarSelection.Provider value={{ selected, select }}><div ref={host}>{children}</div></PillarSelection.Provider>;
}
