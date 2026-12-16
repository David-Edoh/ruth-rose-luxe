import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { copyFields, copyKeys, parseReelLink, type Product, type Store } from "../../catalog";
import { configured, InputError, readStore, saveStore } from "../../lib/database";
import { instagramCover } from "../../lib/instagram-cover";
import {
  authorized, canInitialize, changePassword, checkResetLink, localSetup,
  ownerKey, resetPassword, signIn, signOut,
} from "../../lib/owner";

const respond = (data: object, status = 200) =>
  Response.json(data, {status, headers: {"Cache-Control":"no-store"}});

function field(form: FormData, name: string, max: number) {
  const value = form.get(name);
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new InputError(`Check ${name}. Enter up to ${max} characters.`);
  return value.trim();
}

function passwordField(form: FormData, name: string) {
  const value = form.get(name);
  if (typeof value !== "string") throw new InputError("Complete all password fields.");
  return value;
}

async function upload(file: File) {
  if (file.size > 4_000_000) throw new InputError("Choose a photo under 4 MB.");
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {limitInputPixels: 25000000});
    if (!["jpeg","webp","png"].includes((await image.metadata()).format)) throw new Error();
    const bytes = await image.rotate().resize(900,900,{fit:"inside", withoutEnlargement:true})
      .webp({quality:85}).toBuffer();
    return { id: randomUUID(), bytes };
  } catch {
    throw new InputError("Choose a valid JPG, PNG or WebP photo up to 25 megapixels.");
  }
}

async function edit(store: Store, form: FormData, action: string) {
  if (String(store.revision) !== form.get("revision"))
    throw new InputError("The shop has changed. Refresh to see the latest version.");

  if (action === "copy") {
    for (const key of copyKeys) store.copy[key] = field(form,key,copyFields[key][1]);
    await saveStore(store);
    return;
  }
  const id = String(form.get("id") ?? "");
  if (action === "reel" || action === "deleteReel") {
    const index = store.reels.findIndex(reel => reel.code === id);
    const old = store.reels[index];
    if ((id || action === "deleteReel") && !old) throw new InputError("Video no longer available.");
    if (action === "deleteReel") {
      store.reels.splice(index, 1);
      await saveStore(store, undefined, old.image);
      return;
    }
    const title = field(form, "title", 42);
    const url = field(form, "url", 1000);
    const {code, error} = parseReelLink(url, store.reels, id);
    if (!code) throw new InputError(error);
    const file = form.get("photo");
    const photo = file instanceof File && file.size ? await upload(file) : undefined;
    if (!photo && old?.code !== code) throw new InputError("Wait for the Instagram cover or upload a photo.");
    const image = photo ? "/media/" + photo.id : old.image;
    const reel = {code, title, image};
    if (old) store.reels[index] = reel;
    else store.reels.unshift(reel);
    await saveStore(store, photo, old?.image !== image ? old?.image : undefined);
    return;
  }
  if (action === "look") {
    const look = store.looks.find(item => item.id === id);
    if (!look) throw new InputError("Choose a valid look.");
    look.title = field(form,"title",24);
    const picks = form.getAll("picks").map(String);
    const selected = picks.filter(Boolean);
    if (picks.length !== 3 || selected.some(key => !Object.hasOwn(store.products,key)) ||
      new Set(selected).size !== selected.length) throw new InputError("Choose different products for each slot.");
    look.picks = picks;
    await saveStore(store);
    return;
  }
  if (id && !Object.hasOwn(store.products,id)) throw new InputError("Product no longer available.");
  const oldImage = store.products[id]?.image;
  if (action === "delete" && id) {
    delete store.products[id];
    for (const look of store.looks) look.picks = look.picks.map(key => key === id ? "" : key);
    await saveStore(store, undefined, oldImage);
    return;
  }
  if (action !== "product") throw new InputError("Unknown action.");
  const category = field(form,"category",20);
  if (category !== "extensions" && category !== "ponytails" && category !== "accessories")
    throw new InputError("Choose a category.");
  const price = Number(field(form,"price",9));
  if (!Number.isSafeInteger(price) || price < 1 || price > 999999999)
    throw new InputError("Enter a positive whole price in naira.");
  const product: Product = {
    name:field(form,"name",48), category, price, detail:field(form,"detail",90),
    description:field(form,"description",800), image:oldImage,
  };
  const file = form.get("photo");
  const photo = file instanceof File && file.size ? await upload(file) : undefined;
  if (photo) product.image = "/media/" + photo.id;
  if (!id && !photo) throw new InputError("Add a product photo.");
  store.products[id || randomUUID()] = product;
  await saveStore(store,photo,photo ? oldImage : undefined);
}

export async function GET(request: Request) {
  // Read the host at request time. Never prerender a dashboard response.
  request.headers.get("host");
  if (!configured) return respond({error:"Configure Turso on the server to enable the dashboard."},503);
  const key = await ownerKey();
  if (!key && !canInitialize(request)) {
    return respond({error:"Set an initial ADMIN_PASSWORD of 14–256 characters on the server."},503);
  }
  return respond(await authorized(key) ? {store:await readStore()} : {setup:!key && localSetup(request)});
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null" || new URL(origin).host !== request.headers.get("host") ||
      request.headers.get("x-store-admin") !== "1") return respond({error:"Invalid request."},403);
  if (Number(request.headers.get("content-length")) > 4_250_000)
    return respond({error:"Choose a photo under 4 MB."},413);
  if (!configured) return respond({error:"Owner access is not configured."},503);
  try {
    const key = await ownerKey();
    const form = await request.formData();
    const action = field(form,"action",20);
    if (action === "logout") {
      await signOut(key);
      return respond({setup:false});
    }
    if (action === "login" || action === "setup") {
      if (!key && !canInitialize(request)) return respond({error:"Owner access is not configured."},503);
      if (action === "setup" && (key || !localSetup(request))) {
        return respond({error:"Owner setup is unavailable."},403);
      }
      await signIn(key, passwordField(form,"password"), action === "setup");
      return respond({store:await readStore()});
    }
    if (action === "checkResetLink") {
      await checkResetLink(key, passwordField(form,"token"));
      return respond({valid:true});
    }
    if (action === "resetPassword") {
      await resetPassword(key, passwordField(form,"token"), passwordField(form,"next"), passwordField(form,"repeat"));
      return respond({changed:true});
    }
    if (!await authorized(key)) return respond({error:"Session expired. Sign in again."},401);
    if (action === "reelCover") {
      const {code, error} = parseReelLink(field(form, "url", 1000), []);
      if (!code) throw new InputError(error);
      try {
        return await instagramCover(code, request.signal);
      } catch {
        return respond({error:"Instagram didn’t return a cover. Try again or upload a photo."}, 422);
      }
    }
    if (action === "changePassword") {
      await changePassword(key, passwordField(form,"current"), passwordField(form,"next"), passwordField(form,"repeat"));
      return respond({changed:true});
    }
    const store = await readStore();
    await edit(store,form,action);
    return respond({store});
  } catch (error) {
    if (error instanceof InputError) return respond({error:error.message},400);
    return respond({error:"Couldn’t complete the request. Refresh and try again."},500);
  }
}
