import type { Source } from "@/lib/sites";

export type Fact = {
  label: string;
  value: string;
};

export type TableSection = {
  id: string;
  title: string;
  columns: string[];
  rows: { label: string; values: string[] }[];
};

// 見出し付きの長文（カババの「車両のポイント」など）。任意項目
export type TextSection = {
  title: string;
  text: string;
};

export type EquipmentGroup = {
  category: string;
  items: { name: string; equipped: boolean }[];
};

export type ParsedPhoto = {
  url: string;
  caption: string;
  category: string;
};

export type ParsedListing = {
  source?: Source;
  id: string;
  sourceUrl: string;
  title: string;
  maker: string;
  model: string;
  // カーセンサーのメーカー・車種コード（任意。掲載ページのパンくず等から。古い保存には無い）
  csMakerCode?: string;
  csModelCode?: string;
  color: string;
  totalPrice: string;
  basePrice: string;
  priceYen: number | null;
  expenseNote: string;
  highlights: Fact[];
  sections: TableSection[];
  equipment: EquipmentGroup[];
  photos: ParsedPhoto[];
  photosTruncated: boolean;
  shopName: string;
  shopAddress: string;
  shopUrl: string;
  qualityComment: string;
  textSections?: TextSection[];
  // 成約済み・掲載終了のページから読み取った場合 true（保存すると「掲載終了」扱い）
  ended?: boolean;
  // 掲載サイトが出している掲載開始日時（ISO）。取れるサイトだけ（ヤフオク=開始日時、カババ=公開日）
  listedAt?: string;
  // 掲載サイトが出している終了日時（ISO）。ヤフオクの終了日時
  endedAt?: string;
  // 掲載中の終了予定日時（ISO）。ヤフオクの終了予定。終了前リマインドに使う
  endsAt?: string;
  // 終了したときの価格の見出しと価格（ヤフオク: 落札価格／最終価格（落札なし））
  finalLabel?: string;
  finalPrice?: string;
};

// 掲載終了を見つけたときに残す記録。任意項目（古い保存データには無い）
export type EndInfo = {
  // 終了日時（ISO）。exact=true は掲載サイトの終了日時、false はのこすが終了を確認した日時
  at: string;
  exact: boolean;
  // 終了時の価格（表示用の文字列と円）
  price: string;
  priceYen: number | null;
  // 価格の見出し（落札価格／最終価格 など）
  label: string;
};

export type WatchStatus = "watching" | "contacted" | "passed" | "bought";

export type Availability = "live" | "ended" | "unknown";

export type MemoEntry = {
  at: string;
  text: string;
};

// 商談・現車確認（任意。古い保存データには無い）
export type ChecklistItem = {
  id: string;
  label: string;
  checked: boolean;
};

export type DealerChannel = "phone" | "email" | "visit" | "line" | "other";

export type DealerLogItem = {
  id: string;
  at: string;
  channel: DealerChannel;
  note: string;
};

export type PricePoint = {
  at: string;
  priceYen: number | null;
  totalPrice: string;
};

export type ArchiveRecord = {
  id: string;
  source?: Source;
  sourceUrl: string;
  savedAt: string;
  updatedAt: string;
  lastCheckedAt: string;
  checkAttemptAt?: string;
  // 毎朝の確認で続けて読み取れなかった回数（任意。読めたら消す）
  checkFailCount?: number;
  availability: Availability;
  priceHistory?: PricePoint[];
  watchStatus: WatchStatus;
  // お気に入り（ハート）。任意項目
  favorite?: boolean;
  // 掲載サイトの掲載開始日時（ISO）。取れたサイトだけ。任意項目
  listedAt?: string;
  // 掲載終了の記録（最終価格と終了日）。任意項目
  endInfo?: EndInfo;
  // 掲載中の終了予定日時（ISO）。取れたサイトだけ。任意項目
  endsAt?: string;
  memo: string;
  memoEntries?: MemoEntry[];
  // 「買った」にしたときの掲載内容（マイカー。任意）
  myCar?: import("@/lib/my-car").MyCarSnapshot;
  // 見積もりの記録（手入力。任意）
  estimates?: import("@/lib/estimate-log").EstimateEntry[];
  // 自分の評価（星1〜5。任意）
  rating?: number;
  // 自由なタグ（任意。古い保存には無い）
  tags?: string[];
  // この車だけの「○円以上下がったときだけLINE通知」（円。任意。無いときは通知の条件の共通設定に従う＝これまでと同じ）
  notifyMinDropYen?: number;
  // 現車確認チェック・販売店への連絡履歴（任意）
  inspectionChecklist?: ChecklistItem[];
  dealerLogs?: DealerLogItem[];
  title: string;
  maker: string;
  model: string;
  // カーセンサーのメーカー・車種コード（任意。掲載ページのパンくず等から。古い保存には無い）
  csMakerCode?: string;
  csModelCode?: string;
  color: string;
  totalPrice: string;
  basePrice: string;
  priceYen: number | null;
  expenseNote: string;
  highlights: Fact[];
  sections: TableSection[];
  equipment: EquipmentGroup[];
  shopName: string;
  shopAddress: string;
  shopUrl: string;
  qualityComment: string;
  textSections?: TextSection[];
  photoCount: number;
  photoTotal: number;
  photosTruncated: boolean;
  savedPhotos: SavedPhoto[];
};

export type SavedPhoto = {
  caption: string;
  category: string;
};

export const WATCH_STATUSES: { id: WatchStatus; label: string }[] = [
  { id: "watching", label: "検討中" },
  { id: "contacted", label: "問い合わせた" },
  { id: "passed", label: "見送り" },
  { id: "bought", label: "買った" },
];

export function watchLabel(status: WatchStatus): string {
  return WATCH_STATUSES.find((item) => item.id === status)?.label ?? "検討中";
}
