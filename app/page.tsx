import { Suspense } from "react";
import { connection } from "next/server";
import { readStore } from "./lib/database";
import Storefront from "./storefront";

async function Shop() {
  await connection();
  return <Storefront store={await readStore()} />;
}

export default function Home() {
  return <Suspense fallback={<div className="loading">Ruth Rose Luxe</div>}><Shop /></Suspense>;
}
