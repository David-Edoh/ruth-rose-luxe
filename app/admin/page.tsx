"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, Check, LogOut, Pencil, Plus, Trash2 } from "lucide-react";
import { copyFields, copyKeys, price, sections, type Store } from "../catalog";
import styles from "./admin.module.css";

type Access = { store?: Store; setup?: boolean; error?: string };
type Tab = "Products" | "Lookbook" | "Website text";
const tabs: Tab[] = ["Products","Lookbook","Website text"];

function PhotoField({source}: {source?: string}) {
  const [preview,setPreview] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); },[preview]);
  return (
    <label className={styles.photo}>
      {(preview || source) && <Image src={preview || source!} width={118} height={118} unoptimized alt="" />}
      Product photo
      <input name="photo" type="file" required={!source} accept="image/jpeg,image/webp,image/png"
        onChange={event => {
          const file = event.target.files?.[0];
          setPreview(file ? URL.createObjectURL(file) : "");
        }} />
      <small>JPG, PNG or WebP up to 4 MB</small>
    </label>
  );
}

export default function Admin() {
  const [access,setAccess] = useState<Access>();
  const [busy,setBusy] = useState(false);
  const [tab,setTab] = useState<Tab>("Products");
  const [editing,setEditing] = useState<string | null>(null);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [query,setQuery] = useState("");
  const store = access?.store;
  const item = editing && store ? store.products[editing] : undefined;

  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/admin",{cache:"no-store", signal:abort.signal})
      .then(response => response.json()).then(setAccess)
      .catch(() => { if (!abort.signal.aborted) setAccess({error:"Couldn’t load the dashboard. Refresh to try again."}); });
    return () => abort.abort();
  },[]);

  function navigate(next: Tab, id: string | null = null) {
    setTab(next);
    setEditing(id);
    setError("");
    setMessage("");
    window.scrollTo(0,0);
  }

  async function save(action: string, form = new FormData()) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    form.set("action",action);
    if (store) form.set("revision",String(store.revision));
    try {
      const response = await fetch("/api/admin",{
        method:"POST", headers:{"X-Store-Admin":"1"}, body:form,
      });
      const data: Access = await response.json();
      if (response.status === 401) setAccess({});
      if (!response.ok) {
        setError(data.error || "Couldn’t save. Try again.");
        return;
      }
      setAccess(data);
      if (action === "logout" || !store) navigate("Products");
      else {
        if (action === "product" || action === "delete") {
          navigate("Products");
          setQuery("");
        }
        setMessage(action === "delete" ? "Product deleted" : "Changes saved to the shop");
      }
    } catch {
      setError("Couldn’t complete the request. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  function submit(action: string) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      if (action === "setup" && form.get("password") !== form.get("repeat")) {
        setError("Passwords do not match.");
        return;
      }
      form.delete("repeat");
      save(action,form);
    };
  }

  const logo = <Image src="/ruth-rose-luxe.png" alt="Ruth Rose Luxe" width={98} height={85} unoptimized />;
  const notice = error ? <div className={styles.error} role="alert">{error}</div> :
    message && <div className={styles.success} role="status"><Check size={17} />{message}</div>;
  const saveButton = <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>;

  if (!store) return (
    <main className={styles.owner}>
      <div className={styles.login}>
        {logo}
        <h1>{access?.setup ? "Set your password" : "Owner sign in"}</h1>
        {!access ? <p>Loading…</p> : access.error ? <p>{access.error}</p> :
          <form method="post" onSubmit={submit(access.setup ? "setup" : "login")}>
            {access.setup && <p>Choose a password of at least 14 characters for your local dashboard.</p>}
            <label>Password<input type="password" name="password" required minLength={access.setup ? 14 : 1}
              maxLength={256} autoComplete={access.setup ? "new-password" : "current-password"} /></label>
            {access.setup && <label>Confirm password<input type="password" name="repeat" required autoComplete="new-password" /></label>}
            {notice}
            <button className="primary" disabled={busy}>{access.setup ? "Create password" : "Sign in"}</button>
            {!access.setup && <Link href="/admin/reset">Forgot password?</Link>}
          </form>}
        <Link href="/"><ArrowLeft size={16} /> Back to shop</Link>
      </div>
    </main>
  );

  const products = Object.entries(store.products);
  const matches = products.filter(([,p]) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const used = store.looks.filter(look => look.picks.includes(editing || "-"));
  return (
    <main className={styles.owner}>
      <div className={styles.bar}>
        {logo}
        <a href="/" target="_blank" rel="noreferrer">View shop <ArrowUpRight size={17}/></a>
        <button disabled={busy} onClick={() => save("logout")}><LogOut size={17}/> Sign out</button>
      </div>
      <div className={styles.shell}>
        <h1>Store dashboard</h1>
        <div className={styles.tabs}>
          {tabs.map(name => <button key={name} aria-pressed={name === tab} disabled={busy}
            onClick={() => navigate(name)}>{name}</button>)}
          <Link href="/admin/password" prefetch={false}>Change password</Link>
        </div>
        {notice}
        {tab === "Products" && editing === null && <>
          <div className={styles.tools}>
            <input type="search" placeholder="Search products" aria-label="Search products" value={query}
              onChange={event => setQuery(event.target.value)} />
            <button className="primary" onClick={() => navigate("Products","")}><Plus size={18} />Add product</button>
          </div>
          <div className={styles.list}>
            {!matches.length && <p>No products found.</p>}
            {matches.map(([id,product]) => (
              <button key={id} onClick={() => navigate("Products",id)} aria-label={`Edit ${product.name}`}>
                <Image src={product.image || `/products/${id}.webp`} width={70} height={70} unoptimized alt="" />
                <span>{product.name}<small>{sections[product.category]}</small></span>
                <span>{price(product.price)}</span><Pencil size={17} />
              </button>
            ))}
          </div>
        </>}

        {tab === "Products" && editing !== null && (
          <form className={styles.sheet} onSubmit={submit("product")}>
            <button className={styles.back} type="button" onClick={() => navigate("Products")}><ArrowLeft size={17}/> All products</button>
            <h2>{item ? "Edit product" : "New product"}</h2>
            <input type="hidden" name="id" value={editing} />
            <PhotoField source={item ? item.image || `/products/${editing}.webp` : undefined} />
            <label>Product name<input name="name" defaultValue={item?.name} required maxLength={48}/></label>
            <div className={styles.pair}>
              <label>Category<select name="category" defaultValue={item?.category}>
                <option value="extensions">Hair Extensions</option>
                <option value="ponytails">Ponytails</option>
                <option value="accessories">Accessories</option>
              </select></label>
              <label>Price in naira<input type="number" name="price" min={1} max={999999999} required defaultValue={item?.price}/></label>
            </div>
            <label>Length, colour or pack size<input name="detail" defaultValue={item?.detail} required maxLength={90}/></label>
            <label>Description<textarea rows={4} name="description" defaultValue={item?.description} required maxLength={800}/></label>
            {used.length > 0 && <small>Shown in {used.map(l => l.title).join(", ")}. Deleting this product will clear its lookbook slots.</small>}
            <div className={styles.actions}>
              {saveButton}
              {item && <button type="button" disabled={busy} onClick={() => {
                if (window.confirm(`Delete ${item.name} from the shop and lookbook? This can’t be undone.`)) {
                  const data = new FormData();
                  data.set("id",editing);
                  save("delete",data);
                }
              }}><Trash2 size={17} />Delete product</button>}
            </div>
          </form>
        )}

        {tab === "Lookbook" && <>
          <p>Only the product worn by the model is highlighted. The other picks stay available to shop.</p>
          <div className={styles.looks}>
            {store.looks.map(look => (
              <form className={styles.sheet} key={look.id} onSubmit={submit("look")}>
                <Image src={`/looks/${look.id}.webp`} width={108} height={150} unoptimized alt={look.title} />
                <input type="hidden" name="id" value={look.id} />
                <label>Look name<input name="title" defaultValue={look.title} maxLength={24} required /></label>
                {["Worn by model","Related product 1","Related product 2"].map((label,i) =>
                  <label key={label}>{label}
                    <select name="picks" defaultValue={look.picks[i]}>
                      <option value="">None</option>
                      {products.map(([id,product]) => <option value={id} key={id}>{product.name}</option>)}
                    </select>
                  </label>
                )}
                {saveButton}
              </form>
            ))}
          </div>
        </>}

        {tab === "Website text" &&
          <form className={styles.sheet} onSubmit={submit("copy")}>
            <h2>Website text</h2>
            <p>Keep the headline short so it fits alongside the model on phones.</p>
            {copyKeys.map(key => {
              const [label,maxLength] = copyFields[key];
              const props = {name:key,defaultValue:store.copy[key],required:true,maxLength};
              return <label key={key}>{label}
                {maxLength >= 80 ? <textarea {...props} rows={2}/> : <input {...props}/>}
              </label>;
            })}
            {saveButton}
          </form>}
      </div>
    </main>
  );
}
