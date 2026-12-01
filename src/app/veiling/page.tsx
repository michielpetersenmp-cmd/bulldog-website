import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bulldog Kerstmarkt", robots: { index: false, follow: true } };

export default function VeilingPage() {
  redirect("/kerstmarkt");
}
