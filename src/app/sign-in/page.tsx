import type { Metadata } from "next";
import { SignInExperience } from "@/components/sign-in-experience";

export const metadata: Metadata = {
  title: "Sign in | GHOP",
  description: "Securely access your hospitality operations workspace.",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return <SignInExperience />;
}
