"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, Heart, Menu,
  Minus, Plus, Search, ShoppingBag, Trash2, X,
} from "lucide-react";
import { instagram, price, whatsapp, type Store, sections, type ProductId, type Section } from "./catalog";
import { Lookbook } from "./lookbook";
import { Reels } from "./reels";

const panels = {
  menu: "Menu", search: "Search", saved: "Wishlist",
  bag: "Shopping bag", order: "Order on WhatsApp", product: "Product details",
};
type Panel = keyof typeof panels;
type Bag = Partial<Record<ProductId, number>>;

function subscribe(navigate: () => void) {
  window.addEventListener("hashchange", navigate);
  return () => window.removeEventListener("hashchange", navigate);
}

function currentSection() {
  const key = window.location.hash.slice(1);
  return Object.hasOwn(sections, key) ? key as Section : "home";
}

function Photo({ id, image }: { id: ProductId; image?: string }) {
  return <Image src={image || `/products/${id}.webp`} alt="" width={415} height={435} unoptimized />;
}

function Order({ summary }: { summary: string }) {
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  const field = useRef<HTMLTextAreaElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setStatus("copied");
    } catch {
      field.current?.select();
      setStatus("manual");
    }
  }

  return (
    <div className="order">
      <p>Open WhatsApp to review your message to Ruth Rose Luxe at +234 806 689 3151. Tap Send when you’re ready.</p>
      <textarea ref={field} aria-label="Order summary" readOnly value={summary} />
      <button className="secondary" onClick={copy}>
        {status === "copied" ? <><Check /> Copied</> : <><Copy /> Copy order</>}
      </button>
      {status === "manual" && <p>Copy the selected text using your device’s copy command.</p>}
      <a href={whatsapp(summary)} target="_blank" rel="noreferrer" className="primary">Open WhatsApp <ArrowUpRight /></a>
      <small>Nothing is sent automatically. We’ll confirm availability, delivery costs and payment in the chat.</small>
    </div>
  );
}

export default function Storefront({ store }: { store: Store }) {
  const { products, copy } = store;
  const ids = useMemo(() => Object.keys(products), [products]);
  const active = useSyncExternalStore<Section>(subscribe, currentSection, () => "home");
  const hasVideos = store.reels.length > 0;
  const section = active === "videos" && !hasVideos ? "home" : active;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [returnTo, setReturnTo] = useState<Panel | null>(null);
  const [item, setItem] = useState<ProductId>("wave");
  const [query, setQuery] = useState("");
  const [bag, setBag] = useState<Bag>({});
  const [saved, setSaved] = useState<ProductId[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const selected = products[item];
  const inBag = ids.filter(id => bag[id]);
  const count = inBag.reduce((sum, id) => sum + bag[id]!, 0);
  const total = inBag.reduce((sum, id) => sum + products[id].price * bag[id]!, 0);
  const results = ids.filter(id => {
    const product = products[id];
    const match = [product.name, sections[product.category], product.detail].join(" ").toLowerCase();
    return query.toLowerCase().trim().split(/\s+/).every(word => match.includes(word));
  });

  useEffect(() => {
    function restore() {
      try {
        const { bag = {}, saved = [] } = JSON.parse(localStorage.getItem("ruth-rose") || "{}");
        setSaved(ids.filter(id => Array.isArray(saved) && saved.includes(id)));
        const valid: Bag = {};
        for (const id of ids) {
          if (Number.isSafeInteger(bag[id]) && bag[id] > 0) valid[id] = bag[id];
        }
        setBag(valid);
      } catch { /* Storage may be disabled. The bag also works in memory. */ }
    }
    function navigate() {
      setPanel(null);
      window.scrollTo(0, 0);
    }
    restore();
    window.addEventListener("storage", restore);
    window.addEventListener("hashchange", navigate);
    return () => {
      window.removeEventListener("storage", restore);
      window.removeEventListener("hashchange", navigate);
    };
  }, [ids]);

  useEffect(() => {
    const element = dialog.current!;
    if (!panel) {
      element.close();
      return;
    }
    element.showModal();
    element.scrollTop = 0;
    if (panel === "search") searchInput.current?.focus();
    else element.querySelector("button")?.focus();
  }, [panel]);

  function update(nextBag: Bag, nextSaved: ProductId[]) {
    setBag(nextBag);
    setSaved(nextSaved);
    try {
      localStorage.setItem("ruth-rose", JSON.stringify({ bag: nextBag, saved: nextSaved }));
    } catch { /* Keep the current session usable without storage. */ }
  }

  function add(id: ProductId, change = 1) {
    update({ ...bag, [id]: (bag[id] || 0) + change }, saved);
    setPanel("bag");
  }

  function inspect(id: ProductId) {
    setItem(id);
    setReturnTo(panel);
    setPanel("product");
  }

  function favorite(id: ProductId) {
    const liked = saved.includes(id);
    return (
      <button className="heart" aria-pressed={liked}
        aria-label={`${liked ? "Unsave" : "Save"} ${products[id].name}`}
        onClick={() => update(bag, liked ? saved.filter(key => key !== id) : [...saved, id])}>
        <Heart fill={liked ? "currentColor" : "none"} />
      </button>
    );
  }

  function card(id: ProductId, featured?: boolean) {
    const product = products[id];
    return (
      <article key={id} aria-current={featured} className={`card ${product.category}`}>
        <button className="preview" onClick={() => inspect(id)}>
          <Photo id={id} image={products[id].image} />
          <span className="caption">{product.name}<span>{price(product.price)}</span></span>
        </button>
        {favorite(id)}
        <button className="add" aria-label={`Add ${product.name} to bag`} onClick={() => add(id)}><Plus /></button>
      </article>
    );
  }

  const links = (Object.keys(sections) as Section[]).map(key => key === "videos" && !hasVideos ? null :
    <a key={key} href={`#${key}`} aria-current={section === key ? "page" : undefined}
      onClick={() => setPanel(null)}>{sections[key]}</a>
  );
  const social = <a className="social" href={instagram} target="_blank" rel="noreferrer">@ruthroseluxe <ArrowUpRight size={16} /></a>;
  const empty = (text: string) => (
    <div className="empty">
      <p>{text}</p>
      <a className="primary" href="#shop" onClick={() => setPanel(null)}>{copy.action} <ArrowRight /></a>
    </div>
  );

  return (
    <>
      <header>
        <button className="menu" onClick={() => setPanel("menu")} aria-label="Open menu"><Menu /></button>
        <a className="logo" href="#home">
          <Image src="/ruth-rose-luxe.png" width={420} height={366} unoptimized loading="eager" alt="Ruth Rose Luxe home" />
        </a>
        <nav>{links}</nav>
        <div className="tools">
          <button aria-label="Search products" onClick={() => {setQuery(""); setPanel("search");}}><Search /></button>
          <button aria-label={`Wishlist, ${saved.length} saved`} onClick={() => setPanel("saved")}>
            <Heart />{saved.length > 0 && <span>{saved.length}</span>}
          </button>
          <button aria-label={`Shopping bag, ${count} items`} onClick={() => setPanel("bag")}>
            <ShoppingBag /><span>{count}</span>
          </button>
        </div>
      </header>

      {section === "home" ? (
        <Lookbook store={store} inspect={inspect} card={card} />
      ) : section === "videos" ? (
        <main className="videos"><Reels reels={store.reels} heading={copy.community} /></main>
      ) : (
        <main className="catalog">
          <h1>{sections[section]}</h1>
          <div className="grid">{ids.filter(id => section === "shop" || products[id].category === section).map(id => card(id))}</div>
        </main>
      )}
      {section !== "home" && <footer>
        <span>{copy.footer}</span>
        {social}
      </footer>}

      <dialog ref={dialog} aria-labelledby="title" onCancel={() => setPanel(null)}
        onClick={event => {
          if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) setPanel(null);
        }}>
        <div className="drawer-head">
          {((panel === "product" && returnTo) || panel === "order") &&
            <button aria-label="Back" onClick={() => setPanel(panel === "order" ? "bag" : returnTo)}><ArrowLeft /></button>}
          <h2 id="title">{panel && panels[panel]}</h2>
          <button aria-label="Close" onClick={() => setPanel(null)}><X /></button>
        </div>
        {panel === "menu" && <nav>{links}{social}</nav>}

        {panel === "search" && (
          <div className="search">
            <Search />
            <input ref={searchInput} type="search" placeholder={copy.search} aria-label={copy.search}
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
        )}

        {(panel === "search" || panel === "saved") && (
          <div className="results">
            {(panel === "search" ? results : saved).map(id => card(id))}
            {panel === "search" && !results.length && <p>No matches. Try “ponytail” or “satin”.</p>}
            {panel === "saved" && !saved.length && empty(copy.wishlist)}
          </div>
        )}

        {panel === "product" && (
          <div className="details">
            <div><Photo id={item} image={selected.image} />{favorite(item)}</div>
            <h3>{selected.name}</h3>
            <strong>{price(selected.price)}</strong>
            <p>{selected.detail}</p>
            <p>{selected.description}</p>
            <button className="primary" onClick={() => add(item)}>Add to bag <ShoppingBag /></button>
          </div>
        )}

        {panel === "bag" && (!count ? empty(copy.bag) : (
          <div className="bag">
            {inBag.map(id => (
              <article key={id}>
                <button onClick={() => inspect(id)} aria-label={products[id].name}><Photo id={id} image={products[id].image} /></button>
                <div>
                  <strong>{products[id].name}</strong>
                  <span>{price(products[id].price * bag[id]!)}</span>
                  <div className="quantity">
                    <button aria-label={`Decrease ${products[id].name}`} onClick={() => add(id, -1)}><Minus /></button>
                    {bag[id]}
                    <button aria-label={`Increase ${products[id].name}`} onClick={() => add(id)}><Plus /></button>
                  </div>
                </div>
                <button aria-label={`Remove ${products[id].name}`} onClick={() => add(id, -bag[id]!)}><Trash2 size={18} /></button>
              </article>
            ))}
            <p>Subtotal <strong>{price(total)}</strong></p>
            <small>{copy.delivery}</small>
            <button className="primary" onClick={() => setPanel("order")}>Order on WhatsApp <ArrowRight /></button>
            <button className="continue" onClick={() => setPanel(null)}>Continue shopping</button>
          </div>
        ))}

        {panel === "order" && (count ? <Order summary={[
          copy.greeting, "",
          ...inBag.map(id => `${bag[id]} × ${products[id].name} (${products[id].detail}) — ${price(products[id].price * bag[id]!)}`),
          "", `Subtotal — ${price(total)}`, copy.closing,
        ].join("\n")} /> : empty(copy.bag))}
      </dialog>
    </>
  );
}
