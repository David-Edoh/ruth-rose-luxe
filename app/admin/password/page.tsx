import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { configured } from "../../lib/database";
import { authorized, ownerKey } from "../../lib/owner";
import PasswordForm from "./password-form";

async function OwnerSettings() {
  await connection();
  if (!configured || !await authorized(await ownerKey())) redirect("/admin");
  return <PasswordForm />;
}

export default function PasswordPage() {
  return (
    <Suspense fallback={<div className="loading">Ruth Rose Luxe</div>}>
      <OwnerSettings />
    </Suspense>
  );
}
