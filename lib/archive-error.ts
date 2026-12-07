// 取り込みに失敗したときの「理由」を4つに分けて、次にどうすればいいかを添える
export type ArchiveErrorReason = "unsupported" | "ended" | "temporary" | "bad-url";

export const ARCHIVE_ERROR_LABEL: Record<ArchiveErrorReason, string> = {
  unsupported: "対応していないサイトです",
  ended: "掲載が終わっています",
  temporary: "いまは読み取れません",
  "bad-url": "URLが違うようです",
};

export const ARCHIVE_ERROR_HINT: Record<ArchiveErrorReason, string> = {
  unsupported: "カーセンサー・グーネット・カババ・ヤフオクの中古車の詳細ページに対応しています。",
  ended: "載っているうちに保存しておくと、終わったあとも記録が残ります。",
  temporary: "サイトの混雑や通信のせいかもしれません。少し時間をおいて、もう一度貼ってください。",
  "bad-url": "一覧や検索結果ではなく、1台の詳細ページのURLをそのまま貼ってください。",
};

const SUPPORTED_HOSTS = ["carsensor.net", "goo-net.com", "car-byebuy.com", "auctions.yahoo.co.jp"];

/** 共有テキスト（「車名 https://…」）が貼られたときは、最初のURLだけを取り出す */
export function pickUrl(input: string): string {
  const text = input.normalize("NFKC").trim();
  const m = text.match(/https?:\/\/[^\s"'<>「」『』（）()]+/i);
  return m ? m[0] : text;
}

function hostOf(input: string): string | null {
  const text = pickUrl(input);
  if (!/^https?:\/\//i.test(text)) return null;
  try {
    return new URL(text).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isSupportedHost(host: string): boolean {
  return SUPPORTED_HOSTS.some((base) => host === base || host.endsWith(`.${base}`));
}

/** 貼ったURLと、サーバーからのメッセージから理由を決める */
export function archiveErrorReason(input: string, message = ""): ArchiveErrorReason {
  const host = hostOf(input);
  if (host == null) return "bad-url";
  if (!isSupportedHost(host)) return "unsupported";
  if (/終了|掲載が終わ/.test(message)) return "ended";
  if (/詳細ページのURL|詳細URL|URLを貼って|一覧ページ|中古車ではない|URLか確認|URLを読み取れません/.test(message)) return "bad-url";
  return "temporary";
}

export function archiveErrorNotice(reason: ArchiveErrorReason, message = ""): string {
  const detail = message && reason === "temporary" ? `（${message.replace(/。$/, "")}）` : "";
  return `${ARCHIVE_ERROR_LABEL[reason]}${detail}。${ARCHIVE_ERROR_HINT[reason]}`;
}
