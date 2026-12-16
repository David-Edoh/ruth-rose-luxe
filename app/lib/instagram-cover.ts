import "server-only";
import sharp from "sharp";
import { reelUrl } from "../catalog";

// Read only the public sharing metadata and its image. Never forward cookies,
// follow redirects, or let the submitted link specify the request host.
async function read(url: string, signal: AbortSignal, limit: number, headOnly = false) {
  const response = await fetch(url, {signal, redirect:"error", cache:"no-store"});
  if (!response.ok || !response.body) throw new Error("Instagram unavailable");
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw new Error("Response too large");
      const chunk = Buffer.from(value);
      chunks.push(chunk);
      if (headOnly && chunk.includes("</head>")) break;
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks);
}

export async function instagramCover(code: string, requestSignal: AbortSignal) {
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(8000)]);
  const page = await read(reelUrl(code), signal, 1_500_000, true);
  const head = page.toString("utf8").split("</head>", 1)[0];
  const tags = head.match(/<meta\b[^>]*>/gi) ?? [];
  function property(name: string) {
    const tag = tags.find(tag => tag.includes('property="' + name + '"'));
    return tag?.match(/\bcontent="([^"]+)"/i)?.[1].replace(/&(?:amp|#38|#x26);/gi, "&");
  }

  // Login prompts and generic error pages can carry Instagram's own artwork.
  const permalink = property("og:url");
  const cover = property("og:image");
  if (!permalink || !cover || new URL(permalink).pathname.split("/").filter(Boolean).at(-1) !== code)
    throw new Error("No cover for this Reel");
  const image = new URL(cover);
  if (image.protocol !== "https:" || image.username || image.password || image.port ||
      !/\.(cdninstagram\.com|fbcdn\.net)$/.test(image.hostname))
    throw new Error("Unexpected image source");
  const bytes = await read(image.href, signal, 4_000_000);
  const {format} = await sharp(bytes, {limitInputPixels:25_000_000}).metadata();
  if (!["jpeg", "webp", "png"].includes(format)) throw new Error("Unsupported image");
  return new Response(new Uint8Array(bytes), {headers:{
    "Content-Type":"image/" + format, "Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff",
  }});
}
