import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/components/legal-page";
import { PHOTO_KEEP_LIMIT } from "@/lib/keep-photos";
import { CONTACT_EMAIL } from "@/lib/legal";
import { JsonLd, buildFaqJsonLd, seoMetadata } from "@/components/json-ld";

export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return seoMetadata("/faq", parent, {
    title: "よくある質問・料金と保存について",
    description: "のこすの料金（無料）、保存できる件数と保存期間、対応するURL、通知の止め方、退会とデータ削除、写真の扱いについてのよくある質問です。",
  });
}

const FAQ_UPDATED = "2026年12月3日";

// 検索エンジン向けの FAQPage（画面の質問と同じ内容を、文字だけで短くまとめたもの）
const FAQ_JSON_LD = buildFaqJsonLd([
  { question: "料金はかかりますか？", answer: "無料で使えます。有料プランはなく、有料プランへの自動移行もありません。" },
  { question: "保存できる件数と保存期間は？", answer: `保存できる車の台数に上限はありません。写真は1台につき${PHOTO_KEEP_LIMIT}枚まで選んで残せます。保存期間に期限はなく、ご自身で削除しないかぎりアカウントに残ります。` },
  { question: "どのサイトの、どんなURLに対応していますか？", answer: "カーセンサー・グーネット・カババ・ヤフオク（自動車の中古車・新車カテゴリ）の、中古車1台ごとの詳細ページのURLに対応しています。一覧や検索結果のページは保存できません。" },
  { question: "LINE通知を止めるには？", answer: "ログイン後の一覧の下にある「LINE通知」のスイッチをオフにします。1台だけ止めるときは、その車の♡を押してお気に入りから外します。" },
  { question: "退会したい・データを消したいときは？", answer: `保存した車は1台ずつ詳細画面から削除できます。一覧の「書き出し・読み込み」にある「保存データをすべて削除する」で、保存したデータをまとめて消すこともできます。退会やアカウントに残る情報の削除は ${CONTACT_EMAIL} へご連絡ください。ご本人であることを確認したうえで削除します。` },
  { question: "掲載ページはどのくらいの頻度で確認しますか？", answer: "保存した車の掲載ページだけを、1台につき1日1回、毎朝7時ごろ（日本時間）から順に確認します。検索結果や、保存していないページは見に行きません。「買った」にした車は、毎朝の確認と通知の対象外です。読み取れなかった日は掲載終了にせず、次の日の朝にもう一度確認します。そのほかに掲載ページを開くのは、ご自身が保存したときと、詳細画面の「掲載を確認する」を押したときだけです。" },
  { question: "写真はどう扱われますか？", answer: "保存のときに選んだ写真を、のこすの保存先にアカウントごとに保管します。写真はご自身のアカウントでだけ見られます（Xで共有した車は、共有ページのURLを知っている人も見られます）。" },
]);

// JSオフ・視差効果オフでも読めるよう、開閉はネイティブの details / summary だけを使う（クライアントJSなし）
function Item({ id, q, children }: { id: string; q: string; children: React.ReactNode }) {
  return (
    <details id={id} className="group rounded-xl border bg-white shadow-sm" style={{ borderColor: "#F0C8AE" }} data-faq={id}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span>{q}</span>
        <span aria-hidden className="shrink-0 text-base leading-none group-open:rotate-45 motion-safe:transition-transform" style={{ color: "#9C3D12" }}>＋</span>
      </summary>
      <div className="space-y-2 border-t px-4 pt-3 pb-4 text-sm leading-7" style={{ borderColor: "#F7E1D2" }}>{children}</div>
    </details>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-[#FFF1E6] px-1 py-0.5 text-[12px] break-all" style={{ color: "#9C3D12" }}>{children}</code>;
}

export default function FaqPage() {
  return (
    <LegalPage title="よくある質問・料金と保存について" updated={FAQ_UPDATED}>
      <JsonLd data={FAQ_JSON_LD} />
      <Section title="料金と保存について">
        <dl className="grid gap-3 sm:grid-cols-3" data-faq="pricing">
          <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
            <dt className="text-sm font-bold" style={{ color: "#9C3D12" }}>料金</dt>
            <dd className="mt-1 text-xs leading-6" style={{ color: "#57534E" }}>無料で使えます。有料プランはなく、有料プランへの自動移行もありません。</dd>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
            <dt className="text-sm font-bold" style={{ color: "#9C3D12" }}>保存できる件数</dt>
            <dd className="mt-1 text-xs leading-6" style={{ color: "#57534E" }}>保存できる車の台数に上限はありません。写真は1台につき{PHOTO_KEEP_LIMIT}枚まで選んで残せます。</dd>
          </div>
          <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
            <dt className="text-sm font-bold" style={{ color: "#9C3D12" }}>保存期間</dt>
            <dd className="mt-1 text-xs leading-6" style={{ color: "#57534E" }}>期限はありません。ご自身で削除しないかぎり、掲載が終わったあとも文章・写真・メモはアカウントに残ります。自動で消すしくみはありません。</dd>
          </div>
        </dl>
        <p className="text-xs leading-6" style={{ color: "#6B6560" }}>
          価格の推移は、1台につき直近30回分の変化を残します。掲載が続いているかと価格は、毎朝7時ごろに自動で確認します。
        </p>
      </Section>

      <Section title="よくある質問">
        <div className="space-y-2.5">
          <Item id="urls" q="どのサイトの、どんなURLに対応していますか？">
            <p>中古車1台ごとの<strong>詳細ページ</strong>のURLに対応しています。一覧や検索結果のページは保存できません。</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>カーセンサー：<Code>https://www.carsensor.net/usedcar/detail/AU…/index.html</Code>（「AU」で始まる車両番号を含むURL）</li>
              <li>グーネット：<Code>https://www.goo-net.com/usedcar/spread/goo/…/….html</Code></li>
              <li>カババ：<Code>https://www.car-byebuy.com/Trade/Cars/Details/…</Code></li>
              <li>ヤフオク：<Code>https://auctions.yahoo.co.jp/jp/auction/…</Code>（または <Code>page.auctions.yahoo.co.jp</Code>）。自動車の「中古車・新車」カテゴリの出品だけで、バイクや部品は対象外です。</li>
            </ul>
            <p>一覧画面にURLを貼るほか、公式LINE「のこす」に各サイトの共有からURLを送っても保存できます。掲載が終わって中身が消えたページ（カーセンサー・グーネットの掲載終了など）は、価格も写真も取れないため新しくは保存できません。ヤフオクの終了した出品やカババの成約済みページのように内容が残っているページは、そのまま保存できます。</p>
          </Item>

          <Item id="notify" q="LINE通知を止めるには？">
            <p>LINE通知は、LINEとつないだアカウントで、<strong>お気に入り（♡）に入れた車</strong>の値下げや掲載終了が見つかったときだけ、1日1通にまとめて届きます。「買った」にした車は、毎朝の確認と通知の対象外です。</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>すべて止める：ログイン後の一覧の下にある「LINE通知」のスイッチをオフにします。オフにしても、値下げや掲載終了は一覧で確認できます。</li>
              <li>1台だけ止める：その車のカードの♡を押して、お気に入りから外します。</li>
              <li>LINEアプリ側で公式アカウント「のこす」をブロックしても、LINEには届かなくなります。</li>
            </ul>
          </Item>

          <Item id="delete" q="退会したい・データを消したいときは？">
            <p>保存した車は、1台ずつ詳細画面のメニューから「削除」できます。削除すると、その車の文章・メモ・保存した写真がアカウントから消え、Xで共有していた共有ページも止まります。書き出していなければ元に戻せません。</p>
            <p>まとめて消したいときは、ログイン後の一覧の「書き出し・読み込み」にある「保存データをすべて削除する」を使います。注意を読んで「すべて削除」と入力すると、保存した車の記録・メモ・写真・共有ページがすべて消えます（アカウントとLINE連携・通知の設定は残ります）。</p>
            <p>アプリの中には、アカウントそのものを消す（退会する）ボタンはまだありません。退会やアカウントに残る情報の削除を希望される場合は、<Link href="/contact" className="underline" style={{ color: "#9C3D12" }}>お問い合わせ</Link>からご連絡ください（<a href={`mailto:${CONTACT_EMAIL}`} className="underline" style={{ color: "#9C3D12" }}>{CONTACT_EMAIL}</a>）。ご本人であることを確認したうえで削除します（<Link href="/privacy" className="underline" style={{ color: "#9C3D12" }}>プライバシーポリシー</Link>の「開示・訂正・削除のご依頼」）。</p>
            <p>ログアウトしても、保存したデータは消えません。消す前に手元へ残したいときは、一覧の「書き出し・読み込み」から写真ごとファイルに書き出せるほか、車の一覧をCSV（Excelで開けます）でも書き出せます。</p>
          </Item>

          <Item id="photos" q="写真はどう扱われますか？">
            <p>保存のときに選んだ写真（1台につき{PHOTO_KEEP_LIMIT}枚まで）を、掲載ページから取り込んで、のこすの保存先（Cloudflare R2）にアカウントごとに保管します。元の掲載が終わって写真が消えても、のこすに残した写真は見られます。</p>
            <p>写真はご自身のアカウントでだけ見られます。ただし「Xで共有」を使った車は、共有ページのURLを知っている人も写真を見られます（共有はいつでも止められます）。車を削除すると、保存した写真も一緒に消えます。</p>
            <p>掲載の文章と写真の権利は、販売店・出品者と各サイトにあります。個人で見返す目的でお使いください。</p>
          </Item>

          <Item id="fetch-rules" q="掲載ページはどのくらいの頻度で確認しますか？">
            <p><strong>保存した車の掲載ページだけ</strong>を、<strong>1台につき1日1回</strong>、毎朝7時ごろ（日本時間）から順に確認します。検索結果や、保存していないページは見に行きません。</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>「買った」にした車は、毎朝の確認と通知の対象外です。</li>
              <li>読み取れなかった日（通信の不調やサイトの混雑など）は「掲載終了」にはせず、次の日の朝にもう一度確認します。その場ですぐ取り直すことはしません。</li>
              <li>「掲載終了」にするのは、ページに掲載終了と出たときや、ページが消えた（404）とはっきり分かったときだけです。</li>
              <li>このほかに掲載ページを開くのは、ご自身が保存したときと、詳細画面の「掲載を確認する」を押したときだけです。</li>
              <li>最後に自動チェックが動いた時刻は、ログイン後の一覧の「毎朝の自動チェック」に出ます。</li>
            </ul>
          </Item>

          <Item id="ended" q="掲載が終わった車はどう表示されますか？">
            <p>毎朝の確認で掲載終了が見つかると、その時点の価格を「最終価格」（ヤフオクで落札があったときは「落札価格」）として、終了日と一緒に残します。ヤフオクは出品ページの終了日時を、ほかのサイトは終了を見つけた日を「○月○日ごろ終了」と表示します。</p>
          </Item>

          <Item id="age" q="「掲載から○日」と「保存から○日」の違いは？">
            <p>掲載ページに掲載開始の日付が出ているサイト（ヤフオクの開始日時、カババの公開日）は「掲載から○日」と表示します。日付が取れないサイト（カーセンサー・グーネット）や、この機能より前に保存した車は、のこすに保存した日から数えて「保存から○日」と表示します。</p>
          </Item>
        </div>
      </Section>
    </LegalPage>
  );
}
