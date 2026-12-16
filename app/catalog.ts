export const instagram = "https://www.instagram.com/ruthroseluxe/";
export const reelUrl = (code: string) => `https://www.instagram.com/reel/${code}/`;
export const defaultReelCover = "/ruth-rose-luxe.png";
export type Reel = { code: string; title: string; image: string };
// This former default Reel only offers “Watch on Instagram” in the embed.
export const instagramOnlyReel = "DfZ70EHIPrQ";

export function parseReelLink(url: string, videos: Reel[], editing?: string) {
  const code = /^https:\/\/(?:www\.)?instagram\.com\/(?:ruthroseluxe\/)?(?:reels?|p)\/([\w-]{5,32})\/?(?:[?#].*)?$/i.exec(url.trim())?.[1];
  if (!code) return {error:"Paste a public Instagram Reel link."};
  if (code === instagramOnlyReel) return {error:"This Reel only plays on Instagram. Choose one that plays on the website."};
  if (code !== editing && videos.some(video => video.code === code))
    return {error:"That Reel is already in the carousel."};
  return {code};
}

const reels: Reel[] = [
  ["DgEof50IWbT", "Sharon’s look"],
  ["Df2aGeQomj-", "The braided bun"],
  ["DfpzGO2ouFT", "Hair transformation"],
  ["Dge2u6GMo8W", "A braider’s order"],
  ["DfhHZN2omIR", "Orders & reviews", defaultReelCover],
  ["DgWq-hIoDBr", "Pack an order with us"],
].map(([code, title, image]) => ({ code, title, image: image || `/reels/${code}.jpg` }));

export const sections = {
  home: "Home",
  shop: "Shop All",
  extensions: "Hair Extensions",
  ponytails: "Ponytails",
  accessories: "Accessories",
  videos: "Testimonials",
};
export type Section = keyof typeof sections;

export type Product = {
  image?: string;
  name: string;
  category: Exclude<Section, "shop" | "home" | "videos">;
  price: number;
  detail: string;
  description: string;
};

// Sample catalogue. Prices are in naira and refer to the whole item or set.
const products = {
  wave: {
    name: "Body Wave Bundles", category: "extensions", price: 85000,
    detail: "22″ · Natural Black · 3 bundles",
    description: "Loose, glossy waves with a soft S-shaped curl. Wear the bundles together for fullness from the part to the ends.",
  },
  pony: {
    name: "Sleek Ponytail", category: "ponytails", price: 25000,
    detail: "24″ · Jet Black · Wrap-around",
    description: "A long, straight ponytail with a smooth finish. Wrap the extra section around the base to hide the tie.",
  },
  curl: {
    name: "Kinky Curly Bundles", category: "extensions", price: 90000,
    detail: "20″ · Espresso · 3 bundles",
    description: "Defined, close curls in a rich brown shade. Separate the ringlets gently with your fingers for extra volume.",
  },
  straight: {
    name: "Silky Straight Bundles", category: "extensions", price: 80000,
    detail: "24″ · Jet Black · 3 bundles",
    description: "Smooth, straight lengths with a glossy finish. Pair with a centre part for a sleek, even fall on both sides.",
  },
  braid: {
    name: "Braided Ponytail", category: "ponytails", price: 18500,
    detail: "28″ · Dark Brown · Wrap-around",
    description: "A long, ready-braided ponytail with a wrapped base and loose ends. Attach to your own ponytail for an instant change of length.",
  },
  puff: {
    name: "Curly Puff Ponytail", category: "ponytails", price: 16500,
    detail: "12″ · Natural Black · Drawstring",
    description: "A full puff of tight curls. Fit the base over your bun and pull the drawstring snug to secure it.",
  },
  scrunchies: {
    name: "Satin Scrunchie Duo", category: "accessories", price: 4500,
    detail: "Rose Pink · Set of 2",
    description: "Two soft satin scrunchies for gathering your hair into a loose ponytail or bun.",
  },
  clip: {
    name: "Rose Claw Clip", category: "accessories", price: 5500,
    detail: "Blush Pink · Large",
    description: "A pearly pink claw clip with curved teeth for securing a twist or sweeping back the top layer of your hair.",
  },
  bonnet: {
    name: "Luxe Satin Bonnet", category: "accessories", price: 7500,
    detail: "Rose Pink · One size",
    description: "A roomy satin bonnet with a gathered stretch band. Tuck your hair inside before bed to keep your style in place overnight.",
  },
} satisfies Record<string, Product>;

export type ProductId = string;

const looks = [
  { id: "wave", title: "Body Wave", picks: ["wave", "clip", "bonnet"] },
  { id: "pony", title: "Sleek Ponytail", picks: ["pony", "braid", "scrunchies"] },
  { id: "curl", title: "Kinky Curly", picks: ["curl", "puff", "bonnet"] },
  { id: "straight", title: "Silky Straight", picks: ["straight", "scrunchies", "clip"] },
];

export function price(amount: number) {
  return "₦" + amount.toLocaleString("en-NG");
}

export const copyFields = {
  first: ["Headline · first line", 14, "Your crown"],
  second: ["Headline · second line", 14, "deserves"],
  accent: ["Headline · italic line", 14, "the finest."],
  intro: ["Introduction", 80, "Premium hair extensions,\nponytails and accessories."],
  action: ["Collection button", 20, "Shop Collection"],
  rail: ["Lookbook heading", 24, "Shop the Look"],
  community: ["Instagram heading", 40, "Luxe in real life"],
  search: ["Search prompt", 48, "Search hair and accessories"],
  wishlist: ["Empty wishlist", 100, "Tap the heart on a product to save it here."],
  bag: ["Empty bag", 100, "Your shopping bag is empty."],
  delivery: ["Delivery note", 180, "Delivery and payment are arranged with Ruth Rose Luxe on WhatsApp."],
  greeting: ["WhatsApp greeting", 90, "Hi Ruth Rose Luxe! I’d like to order"],
  closing: ["WhatsApp closing", 120, "Please confirm availability and delivery options."],
  footer: ["Footer", 65, "Ruth Rose Luxe · Abuja, Nigeria"],
} as const;
export type CopyKey = keyof typeof copyFields;
export const copyKeys = Object.keys(copyFields) as CopyKey[];
export type Store = {
  products: Record<ProductId, Product>;
  looks: typeof looks;
  reels: Reel[];
  copy: Record<CopyKey, string>;
  revision: number;
};
export const defaults: Store = {
  products, looks, reels, revision: 0,
  copy: Object.fromEntries(copyKeys.map(key => [key, copyFields[key][2]])) as Store["copy"],
};

export function whatsapp(summary: string) {
  return "https://wa.me/2348066893151?text=" + encodeURIComponent(summary);
}
