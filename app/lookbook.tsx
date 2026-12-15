import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { type Store, type ProductId } from "./catalog";

const number = (value: number) => String(value).padStart(2, "0");

type Props = {
  inspect: (id: ProductId) => void;
  store: Store;
  card: (id: ProductId, featured: boolean) => React.ReactNode;
};

export function Lookbook({ inspect, card, store }: Props) {
  const { looks, copy } = store;
  const wrap = (n: number) => ((n % looks.length) + looks.length) % looks.length;
  // Keep a continuous index so the leading and trailing portraits can move
  // off opposite edges of the stage when the collection loops.
  const [index, setIndex] = useState(0);
  const active = wrap(index);
  const start = useRef(0);
  const wheelLock = useRef(0);
  const look = looks[active];
  const [featured, ...related] = look.picks;
  const picks = [featured, ...related].filter(Boolean);

  function advance(amount: number) {
    setIndex(current => current + amount);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || document.querySelector("dialog[open]")) return;
      if (event.key === "ArrowLeft") advance(-1);
      if (event.key === "ArrowRight") advance(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="lookbook">
      <section
        className="stage"
        aria-label="Hair lookbook"
        aria-roledescription="carousel"
        onPointerDown={(event) => {
          if ((event.target as Element).closest("button, a")) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const dx = event.clientX - start.current;
          if (Math.abs(dx) > 40) advance(dx > 0 ? 1 : -1);
        }}
        onWheel={(event) => {
          if (event.ctrlKey || document.body.scrollHeight > window.innerHeight) return;
          const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
          if (Math.abs(delta) < 10 || Date.now() < wheelLock.current) return;
          wheelLock.current = Date.now() + 950;
          advance(delta > 0 ? 1 : -1);
        }}
      >
        <div className="intro">
          <h1>{copy.first}<br />{copy.second}<br /><em>{copy.accent}</em></h1>
          <p>{copy.intro}</p>
          <a className="primary" href="#shop">{copy.action} <ArrowRight size={19} /></a>
        </div>

        {[-1, 0, 1, 2, 3].map(position => {
          const { id, title } = looks[wrap(index + position)];
          return (
            <div key={index + position} className={`model ${position < 0 ? "exiting" : "position-" + position}`}>
              <Image src={`/looks/${id}.webp`} alt={position === 0 ? title + " hairstyle" : ""}
                draggable={false} width={1024} height={1536} unoptimized
                loading="eager" fetchPriority={position === 0 ? "high" : "auto"} />
              {(position === 1 || position === 2) &&
                <button tabIndex={-1} aria-label={`Show ${title}`} onClick={() => advance(position)} />}
            </div>
          );
        })}
        {featured && <button className="hotspot" onClick={() => inspect(featured)} aria-label={`Shop ${look.title}`}>
          <span><Plus size={19} /></span>{look.title}
        </button>}
        <div className="controls">
          <button aria-label="Previous look" onClick={() => advance(-1)}><ArrowLeft /></button>
          <button aria-label="Next look" onClick={() => advance(1)}><ArrowRight /></button>
          <div className="counter" aria-live="polite" aria-atomic="true">
            <span>Look {number(active + 1)}</span>
            <i><b style={{width: (active + 1) / looks.length * 100 + "%"}} /></i>
            {number(looks.length)}
            <span className="sr-only">{look.title}</span>
          </div>
        </div>
      </section>
      <aside className="rail" aria-label="Products for this look">
        <h2>{copy.rail}</h2>
        <div className="rail-window">
          <div key={look.id} className="picks">{picks.map(id => card(id, id === featured))}{!picks.length && <a className="primary" href="#shop">{copy.action}</a>}</div>
        </div>
      </aside>
    </main>
  );
}
