import { ListingScreen } from "@/components/listing-screen";

export default async function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pick?: string; highlight?: string }>;
}) {
  const { id } = await params;
  const { pick, highlight } = await searchParams;
  return <ListingScreen id={id} startPicking={pick === "1"} highlight={Boolean(highlight)} />;
}
