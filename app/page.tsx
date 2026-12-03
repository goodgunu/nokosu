import type { Metadata } from "next";
import { Library } from "@/components/library";
import { canonicalMetadata } from "@/components/json-ld";

export const metadata: Metadata = {
  ...canonicalMetadata("/"),
};

export default function HomePage() {
  return <Library lineReady={Boolean(process.env.LINE_CHANNEL_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN)} />;
}
