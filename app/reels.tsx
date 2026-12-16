import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play, X } from "lucide-react";
import { defaultReelCover, instagram, reelUrl, type Reel } from "./catalog";
import styles from "./reels.module.css";

function advance(track: HTMLDivElement, direction: number) {
  const first = track.children[0] as HTMLElement;
  const next = track.children[1] as HTMLElement;
  if (!next) return;
  const step = next.offsetLeft - first.offsetLeft;
  const end = track.scrollWidth - track.clientWidth;
  const x = track.scrollLeft;
  const left = direction > 0 && x >= end - 1 ? 0 :
    direction < 0 && x <= 1 ? end : (Math.round(x / step) + direction) * step;
  track.scrollTo({left});
}

export function Reels({ reels, heading }: { reels: Reel[]; heading: string }) {
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<Reel>();
  const [scrollable, setScrollable] = useState(false);
  const [paused, setPaused] = useState(false);
  const [swiping, setSwiping] = useState(false);

  useEffect(() => {
    const row = track.current!;
    const size = new ResizeObserver(() => setScrollable(row.scrollWidth > row.clientWidth + 1));
    size.observe(row);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPaused(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => {
      size.disconnect();
      motion.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (!scrollable || paused || swiping || selected) return;
    const row = track.current!;
    const hover = matchMedia("(hover: hover)");
    let timer: number;
    function schedule() {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!document.hidden && !document.querySelector("dialog[open]") &&
          !row.querySelector(":focus-visible") && !(hover.matches && row.matches(":hover"))) {
          advance(row, 1);
        }
        schedule();
      }, 5000);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.25) schedule();
      else clearTimeout(timer);
    }, {threshold: 0.25});
    observer.observe(row);
    row.addEventListener("scroll", schedule);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      row.removeEventListener("scroll", schedule);
    };
  }, [scrollable, paused, swiping, selected]);

  return (
    <section className={styles.community} aria-labelledby="community" aria-roledescription="carousel">
      <div className={styles.top}>
        <div>
          <a href={instagram + "reels/"} target="_blank" rel="noreferrer">@ruthroseluxe <ArrowUpRight size={15}/></a>
          <h1 id="community">{heading}</h1>
        </div>
        {scrollable && <div className={styles.buttons}>
          <button aria-label="Previous video" onClick={() => advance(track.current!, -1)}><ArrowLeft /></button>
          <button aria-label={paused ? "Start auto-scroll" : "Pause auto-scroll"} onClick={() => setPaused(!paused)}>
            {paused ? <Play size={17} /> : <Pause size={17} />}
          </button>
          <button aria-label="Next video" onClick={() => advance(track.current!, 1)}><ArrowRight /></button>
        </div>}
      </div>
      <div className={styles.track} ref={track}
        onTouchStart={() => setSwiping(true)} onTouchEnd={() => setSwiping(false)}
        onTouchCancel={() => setSwiping(false)}>
        {reels.map(reel => (
          <button key={reel.code} className={styles.card} aria-label={`Watch ${reel.title}`}
            aria-haspopup="dialog" onClick={() => {
              select(reel);
              dialog.current?.showModal();
            }}>
            <Image src={reel.image} alt="" fill className={reel.image === defaultReelCover ? styles.logo : undefined}
              sizes="(max-width: 560px) 75vw, (max-width: 980px) 45vw, 25vw" />
            <span><Play size={19} fill="currentColor" />{reel.title}</span>
          </button>
        ))}
      </div>
      <dialog ref={dialog} className={styles.player} aria-label={selected?.title}
        onClose={() => select(undefined)}
        onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        {selected && <>
          <div>
            <span>{selected.title}</span>
            <button aria-label="Close video" onClick={() => dialog.current?.close()}><X /></button>
          </div>
          <iframe title={selected.title} src={reelUrl(selected.code) + "embed/"} allowFullScreen allow="encrypted-media; picture-in-picture" />
        </>}
      </dialog>
    </section>
  );
}
