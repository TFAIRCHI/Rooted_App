"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { perspectives, screenUrl, type Device, type Step } from "./workflows";
import type { createDeviceScene } from "./device-scene";

const compactMedia = "(max-width: 660px)";

function useDevice(device: Device, hasCompactCapture: boolean) {
  const plate = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (device === "detail") return;
    const stage = plate.current;
    const surface = screen.current;
    if (!stage || !surface) return;
    const measuredStage = stage;
    const measuredScreen = surface;
    const hardware = device;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia(compactMedia);
    const eligible = () => !motion.matches && !(compact.matches && hasCompactCapture);
    const capabilities = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if (capabilities.connection?.saveData || (capabilities.deviceMemory ?? 4) <= 2) return;

    let scene: ReturnType<typeof createDeviceScene> = null;
    let frame = 0;
    let visible = false;
    let loading = false;
    let disposed = false;
    let failed = false;

    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      delete measuredStage.dataset.deviceReady;
      scene?.canvas.removeEventListener("webglcontextlost", contextLost);
      scene?.dispose();
      scene = null;
    }

    function contextLost(event: Event) {
      event.preventDefault();
      failed = true;
      clear();
    }

    function request() {
      if (disposed || failed || !eligible() || !visible || document.hidden || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (scene) {
          const bounds = measuredStage.getBoundingClientRect();
          const rect = measuredScreen.getBoundingClientRect();
          try {
            scene.render(bounds.width, bounds.height, rect.width, rect.height, rect.x - bounds.x, rect.y - bounds.y);
            measuredStage.dataset.deviceReady = "";
          } catch {
            failed = true;
            clear();
          }
        } else if (!loading) {
          void load();
        }
      });
    }

    async function load() {
      loading = true;
      try {
        const { createDeviceScene } = await import("./device-scene");
        if (disposed || !eligible() || !visible) return;
        scene = createDeviceScene(hardware);
        if (!scene) {
          failed = true;
          return;
        }
        scene.canvas.addEventListener("webglcontextlost", contextLost);
        measuredStage.prepend(scene.canvas);
        request();
      } catch {
        failed = true;
        clear();
      } finally {
        loading = false;
      }
    }

    function changeEligibility() {
      if (!eligible()) clear();
      else request();
    }

    const intersect = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) request();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    const resize = new ResizeObserver(request);
    intersect.observe(stage);
    resize.observe(stage);
    resize.observe(surface);
    motion.addEventListener("change", changeEligibility);
    compact.addEventListener("change", changeEligibility);
    document.addEventListener("visibilitychange", request);
    return () => {
      disposed = true;
      intersect.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", changeEligibility);
      compact.removeEventListener("change", changeEligibility);
      document.removeEventListener("visibilitychange", request);
      clear();
    };
  }, [device, hasCompactCapture]);

  return { plate, screen };
}

function ProductScreen({ step }: { step: Step }) {
  const { plate, screen } = useDevice(step.device, Boolean(step.compact));
  return <figure className="tour-figure">
    <div ref={plate} className="tour-plate" data-device={step.device} data-compact={step.compact ? "" : undefined}>
      <div ref={screen} className="tour-screen">
        <picture key={step.image}>
          {step.compact && <source media={compactMedia} srcSet={screenUrl(step, true)} width={step.compact.width} height={step.compact.height} />}
          <img src={screenUrl(step)} alt={step.alt} width={step.width} height={step.height} loading="lazy" />
        </picture>
      </div>
    </div>
    <figcaption>
      <span>Rooted Together application · Fictional church data</span>
      <a href={screenUrl(step)} target="_blank" rel="noopener noreferrer">View full-size capture <span className="sr-only">(opens in a new tab)</span></a>
    </figcaption>
  </figure>;
}

export function ProductShowcase() {
  const [active, setActive] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function choose(index: number) {
    if (index === active) return;
    setActive(index);
    setStepIndex(0);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % perspectives.length; break;
      case "ArrowLeft": next = (index + perspectives.length - 1) % perspectives.length; break;
      case "Home": next = 0; break;
      case "End": next = perspectives.length - 1; break;
      default: return;
    }
    event.preventDefault();
    choose(next);
    tabs.current[next]?.focus();
  }

  return <section className="tour-showcase" aria-label="Product demonstrations">
    <div className="tour-tabs" role="tablist" aria-label="Choose a product perspective">
      {perspectives.map(({ id, label }, index) => <button
        type="button"
        role="tab"
        id={`tour-tab-${id}`}
        aria-controls={`tour-panel-${id}`}
        aria-selected={index === active}
        tabIndex={index === active ? 0 : -1}
        key={id}
        ref={node => { tabs.current[index] = node; }}
        onClick={() => choose(index)}
        onKeyDown={event => navigate(event, index)}
      >{label}</button>)}
    </div>
    {perspectives.map(({ id, label, heading, description, steps }, index) => (
      <article key={id} className="tour-panel" data-perspective={id} id={`tour-panel-${id}`} role="tabpanel" aria-labelledby={`tour-tab-${id}`} hidden={index !== active}>
        <div className="tour-context">
          <h2>{heading}</h2>
          <p>{description}</p>
        </div>
        <ol className="tour-steps-list" aria-label={`${label} walkthrough`}>
          {steps.map((step, number) => <li key={step.image}>
            <button type="button" aria-pressed={number === stepIndex} onClick={() => setStepIndex(number)}>
              <span aria-hidden="true">{number + 1}</span>{step.label}
            </button>
          </li>)}
        </ol>
        <div className="tour-explanation" aria-live="polite">
          {steps.map((step, number) => <p key={step.image} hidden={number !== stepIndex}>{step.explanation}</p>)}
          {id === "member" && <a className="text-link" href="/sample-study">Read a sample study</a>}
          {id === "cowriter" && <p className="tour-fixture-note">Captured in a test environment with a fixed AI response.</p>}
          {id === "publishing" && stepIndex === 2 && <button type="button" className="tour-follow" onClick={() => {
            choose(1);
            tabs.current[1]?.focus();
          }}>See it in Member Experience</button>}
        </div>
        {index === active && <ProductScreen step={steps[stepIndex]} />}
      </article>
    ))}
  </section>;
}
