import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { ogCardData, type OgCardData } from "@/lib/share-og";
import { getShare, getSharePhoto } from "@/lib/store";

export const runtime = "nodejs";

type Context = { params: Promise<{ sid: string }> };

const WIDTH = 1200;
const HEIGHT = 630;
const PHOTO_LIMIT_BYTES = 3_000_000;
const OG_TYPES = new Set(["image/jpeg", "image/png"]);
const CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

let fontPromise: Promise<Buffer> | null = null;
// 日本語の文字化け（豆腐）を防ぐため、同梱した Noto Sans CJK JP Bold（JIS第1・第2水準の部分集合）を使う
function loadFont(): Promise<Buffer> {
  fontPromise ??= readFile(path.join(process.cwd(), "lib", "fonts", "NotoSansJP-Bold-subset.otf"));
  return fontPromise;
}

function Card({ data, photo }: { data: OgCardData; photo: string | null }) {
  const orange = "#E4682C";
  return (
    <div style={{ width: WIDTH, height: HEIGHT, display: "flex", flexDirection: "column", background: "#FFF7F0", fontFamily: "NotoJP" }}>
      <div style={{ display: "flex", alignItems: "center", height: 84, padding: "0 48px", background: orange, color: "#FFFFFF", fontSize: 44, fontWeight: 700 }}>のこす</div>
      <div style={{ display: "flex", flex: 1 }}>
        <div style={{ display: "flex", width: 520, height: HEIGHT - 84, background: photo ? "#1C1917" : "#FCD9C2", alignItems: "center", justifyContent: "center" }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" width={520} height={HEIGHT - 84} style={{ width: 520, height: HEIGHT - 84, objectFit: "cover" }} />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", color: "#7A2E0B", fontSize: 40, fontWeight: 700 }}>
              <div style={{ display: "flex", fontSize: 96 }}>のこす</div>
              <div style={{ display: "flex", marginTop: 12 }}>保存した中古車</div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "32px 44px", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {data.badges.length > 0 && (
              <div style={{ display: "flex", marginBottom: 14 }}>
                {data.badges.map((badge) => (
                  <div
                    key={badge.kind}
                    style={{ display: "flex", padding: "6px 18px", borderRadius: 999, fontSize: 28, fontWeight: 700, color: "#FFFFFF", background: badge.kind === "drop" ? "#15803D" : "#57534E", marginRight: 12 }}
                  >
                    {badge.text}
                  </div>
                ))}
              </div>
            )}
            {data.maker && <div style={{ display: "flex", fontSize: 30, color: "#7A2E0B", fontWeight: 700 }}>{data.maker}</div>}
            <div style={{ display: "flex", fontSize: data.title.length > 18 ? 42 : 54, fontWeight: 700, color: "#1C1917", lineHeight: 1.25, marginTop: 4 }}>{data.title}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {data.facts.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", marginBottom: 14 }}>
                {data.facts.map((fact) => (
                  <div key={fact} style={{ display: "flex", fontSize: 26, fontWeight: 700, color: "#7A2E0B", background: "#FFFFFF", border: "2px solid #F0C8AE", borderRadius: 12, padding: "4px 14px", marginRight: 10, marginBottom: 8 }}>
                    {fact}
                  </div>
                ))}
              </div>
            )}
            {data.price && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontSize: 28, color: "#57534E", fontWeight: 700 }}>{data.priceLabel}</div>
                <div style={{ display: "flex", fontSize: data.price.length > 9 ? 72 : 92, fontWeight: 700, color: orange, lineHeight: 1.1 }}>{data.price}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

async function render(data: OgCardData, photo: string | null, font: Buffer): Promise<ArrayBuffer> {
  return new ImageResponse(<Card data={data} photo={photo} />, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [{ name: "NotoJP", data: font, weight: 700, style: "normal" }],
  }).arrayBuffer();
}

// ログイン不要（SNSのクローラーが取りに来る）。共有IDを知っている人だけが見られる
export async function GET(_request: Request, context: Context) {
  const { sid } = await context.params;
  const share = await getShare(sid);
  if (!share) return new Response("共有ページが見つかりません。", { status: 404 });
  const data = ogCardData(share.listing);
  const font = await loadFont();

  let photo: string | null = null;
  if (share.listing.photoCount > 0) {
    const stored = await getSharePhoto(share.id, share.listing.coverIndex).catch(() => null);
    if (stored && OG_TYPES.has(stored.type) && stored.bytes.byteLength <= PHOTO_LIMIT_BYTES) {
      photo = `data:${stored.type};base64,${Buffer.from(stored.bytes).toString("base64")}`;
    }
  }

  let png: ArrayBuffer;
  try {
    png = await render(data, photo, font);
  } catch {
    // 写真が読めなかったときは、写真なしのカードにする
    try {
      png = await render(data, null, font);
    } catch {
      return new Response("画像を作れませんでした。", { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  }
  return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": CACHE, "X-Content-Type-Options": "nosniff" } });
}
