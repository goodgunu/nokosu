import { headers } from "next/headers";
import type { Metadata, ResolvingMetadata } from "next";

type JsonLdValue = Record<string, unknown> | Record<string, unknown>[];

export type JsonLdProps = {
  data: JsonLdValue;
};

/**
 * JSON-LD を安全に出します（`</script>` をエスケープ）。
 * <JsonLd data={buildWebApplicationJsonLd({ ... })} />
 */
export function JsonLd({ data }: JsonLdProps) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export type OrganizationJsonLdOptions = {
  name: string;
  url: string;
  email?: string;
  logo?: string;
  description?: string;
};

export function buildOrganizationJsonLd(options: OrganizationJsonLdOptions) {
  const data: Record<string, unknown> = {
    "@type": "Organization",
    name: options.name,
    url: options.url,
  };
  if (options.email) data.email = options.email;
  if (options.logo) data.logo = options.logo;
  if (options.description) data.description = options.description;
  return data;
}

export type WebApplicationJsonLdOptions = {
  name: string;
  url: string;
  description: string;
  applicationCategory?: string;
  operatingSystem?: string;
  inLanguage?: string;
  price?: string;
  priceCurrency?: string;
  publisher?: { name: string; url: string };
};

export function buildWebApplicationJsonLd(options: WebApplicationJsonLdOptions) {
  const data: Record<string, unknown> = {
    "@type": "WebApplication",
    name: options.name,
    url: options.url,
    description: options.description,
    applicationCategory: options.applicationCategory ?? "UtilitiesApplication",
    operatingSystem: options.operatingSystem ?? "Web",
    inLanguage: options.inLanguage ?? "ja",
    offers: {
      "@type": "Offer",
      price: options.price ?? "0",
      priceCurrency: options.priceCurrency ?? "JPY",
    },
  };
  if (options.publisher) {
    data.publisher = { "@type": "Organization", name: options.publisher.name, url: options.publisher.url };
  }
  return data;
}

export type SiteJsonLdOptions = OrganizationJsonLdOptions & WebApplicationJsonLdOptions;

/** Organization と WebApplication を 1 つの @graph にまとめます。 */
export function buildSiteJsonLd(options: SiteJsonLdOptions) {
  return {
    "@context": "https://schema.org",
    "@graph": [buildOrganizationJsonLd(options), buildWebApplicationJsonLd(options)],
  };
}

export type FaqJsonLdItem = {
  question: string;
  answer: string;
};

/**
 * FAQPage 用の JSON-LD。ページ側で質問と回答を渡してください。
 *
 * <JsonLd data={buildFaqJsonLd([{ question: "料金はかかりますか？", answer: "無料で使えます。" }])} />
 */
export function buildFaqJsonLd(items: readonly FaqJsonLdItem[], options?: { url?: string }) {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
  if (options?.url) data.url = options.url;
  return data;
}

/** 各ページの metadata に添える canonical。例: `export const metadata = { title: "...", ...canonicalMetadata("/faq") }` */
export function canonicalMetadata(path: string): { alternates: { canonical: string } } {
  return { alternates: { canonical: path } };
}

/**
 * 親レイアウトの Open Graph を保ったまま、canonical と og:url をそのページのパスに揃えます。
 * Next.js では openGraph はセグメントごとに置き換わるため、url だけを書くと画像などが落ちます。
 *
 * 例: `export async function generateMetadata(_, parent) { return seoMetadata("/faq", parent, { title: "..." }); }`
 */
export async function seoMetadata(path: string, parent: ResolvingMetadata, extra: Metadata = {}): Promise<Metadata> {
  const parentOg = (await parent).openGraph;
  return {
    ...extra,
    alternates: { canonical: path, ...extra.alternates },
    openGraph: {
      ...(parentOg as Metadata["openGraph"]),
      ...extra.openGraph,
      url: path,
    },
  };
}

/**
 * リクエストのパスが分かるときだけ <link rel="canonical"> を出します。
 * ルートの metadata に固定の "/" を置くと、下のページまでトップを指してしまうため使いません。
 */
export async function CanonicalLink({ metadataBase }: { metadataBase: string }) {
  const headerList = await headers();
  const raw =
    headerList.get("x-invoke-path") ??
    headerList.get("x-matched-path") ??
    headerList.get("next-url") ??
    headerList.get("x-url");
  if (!raw) return null;
  let path = raw;
  if (/^https?:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      return null;
    }
  }
  path = path.replace(/\.rsc$/, "").replace(/\?.*$/, "");
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.startsWith("/_next") || path.includes("..")) return null;
  const href = new URL(path, metadataBase).toString();
  return <link rel="canonical" href={href} />;
}
