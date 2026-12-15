import type { Metadata } from "next";
import PasswordForm from "../password/password-form";

export const metadata: Metadata = {
  title: "Reset owner password | Ruth Rose Luxe",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPage() {
  return <PasswordForm recovery />;
}
