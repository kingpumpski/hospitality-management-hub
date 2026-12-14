import type { Metadata } from "next";
import { UpdatePasswordExperience } from "@/components/update-password-experience";

export const metadata: Metadata = {
  title: "Set a new password | GHOP",
  robots: { index: false, follow: false },
};

export default function UpdatePasswordPage() {
  return <UpdatePasswordExperience />;
}
