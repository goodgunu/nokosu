import type { Metadata } from "next";
import { ShareTargetScreen } from "@/components/share-target-screen";
import { sharedListingUrl } from "@/lib/share-target";

export const metadata: Metadata = {
  title: "共有から保存",
  robots: { index: false, follow: false },
};

export default async function ShareTargetPage({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; text?: string; url?: string }>;
}) {
  const params = await searchParams;
  return <ShareTargetScreen listingUrl={sharedListingUrl(params)} />;
}
