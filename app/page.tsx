import type { Metadata } from "next";
import { LibraryLazy } from "@/components/library-lazy";
import { canonicalMetadata } from "@/components/json-ld";

export const metadata: Metadata = {
  ...canonicalMetadata("/"),
};

export default function HomePage() {
  return <LibraryLazy lineReady={Boolean(process.env.LINE_CHANNEL_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN)} />;
}
