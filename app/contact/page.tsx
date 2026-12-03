import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/components/legal-page";
import { seoMetadata } from "@/components/json-ld";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/legal";

export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return seoMetadata("/contact", parent, {
    title: "お問い合わせ",
    description: "のこすのお問い合わせ窓口です。運営者情報、対応目安、メールでのご連絡方法をご案内します。フォームは設けていません。",
  });
}

const CONTACT_UPDATED = "2026年12月3日";

function mailTo(subject?: string, body?: string) {
  if (!subject) return `mailto:${CONTACT_EMAIL}`;
  const query = [`subject=${encodeURIComponent(subject)}`];
  if (body) query.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}?${query.join("&")}`;
}

const TEMPLATES = [
  {
    label: "不具合の報告",
    subject: "【のこす】不具合の報告",
    body: "発生したこと：\n\n使っている端末・ブラウザ（わかれば）：\n\n発生した日時（わかれば）：\n",
  },
  {
    label: "退会・データ削除のご依頼",
    subject: "【のこす】退会・データ削除のご依頼",
    body: "退会、またはアカウントに残る情報の削除を希望します。\n\nご本人確認のため、のこすに登録しているメールアドレスやログイン方法（わかれば）をご記入ください。\n",
  },
  {
    label: "機能のご要望・その他",
    subject: "【のこす】機能のご要望・その他",
    body: "ご要望やご質問をご記入ください。\n",
  },
] as const;

export default function ContactPage() {
  return (
    <LegalPage title="お問い合わせ" updated={CONTACT_UPDATED}>
      <Section title="運営者情報">
        <p>本サービスは、{OPERATOR_NAME}（以下「運営者」）が個人で運営しています。</p>
        <p>
          運営者: {OPERATOR_NAME}
          <br />
          メール: <a href={mailTo()} className="underline break-all" style={{ color: "#9C3D12" }}>{CONTACT_EMAIL}</a>
        </p>
      </Section>

      <Section title="対応目安">
        <p>個人で運営しているため、通常は数日以内を目安にお返事します。内容によっては、お時間をいただく場合があります。</p>
      </Section>

      <Section title="メールでのお問い合わせ">
        <p>下のリンクから、ご利用のメールアプリが開きます。お問い合わせ用の入力フォームは設けていません。</p>
        <p>
          メールアドレス（テキストでもご確認いただけます）:{" "}
          <a href={mailTo()} className="underline break-all" style={{ color: "#9C3D12" }}>{CONTACT_EMAIL}</a>
        </p>
        <p>
          <a
            href={mailTo("【のこす】お問い合わせ", "お問い合わせ内容をご記入ください。\n")}
            className="motion-press inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-bold text-white"
            style={{ background: "#E4682C" }}
          >
            メールアプリを開く
          </a>
        </p>
        <p style={{ color: "#6B6560" }}>よくある用件では、件名と本文のひな形が入ったリンクもご利用いただけます。わかる範囲で書き加えて送信してください。</p>
        <ul className="space-y-2">
          {TEMPLATES.map((item) => (
            <li key={item.label}>
              <a
                href={mailTo(item.subject, item.body)}
                className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
                style={{ color: "#9C3D12" }}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="お問い合わせの前に">
        <p>
          料金、保存できる件数と保存期間、対応するURL、通知の止め方、退会とデータ削除、写真の扱いについては、<Link href="/faq" className="font-bold underline underline-offset-4" style={{ color: "#9C3D12" }}>よくある質問・料金と保存について</Link>でもご案内しています。
        </p>
      </Section>
    </LegalPage>
  );
}
