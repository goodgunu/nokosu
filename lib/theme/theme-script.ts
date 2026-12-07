// 最初の描画の前に <html> へ "dark" クラスと文字の大きさ（data-text-size）を付ける、とても小さなスクリプト（インライン）。
// app/layout.tsx の <body> の先頭で <script dangerouslySetInnerHTML={{ __html: themeScript(KEY) }} /> として使います。
// これで、ダーク設定の人にも白い画面が一瞬出ず、文字の大きさが後から変わって画面がずれることもありません。
// 端末の設定が変わった時・別タブで変えた時も追いかけます。文字の大きさは「KEY-text」に保存します。

export function themeScript(storageKey: string): string {
  const key = JSON.stringify(storageKey);
  const textKey = JSON.stringify(`${storageKey}-text`);
  return `(function(){try{var k=${key},t=${textKey},d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: dark)");function g(x){try{return localStorage.getItem(x)}catch(e){return null}}function a(){var p=g(k);if(p!=="light"&&p!=="dark")p="system";var dk=p==="dark"||(p==="system"&&m.matches);d.classList.toggle("dark",dk);d.setAttribute("data-theme-pref",p);var s=g(t);if(s!=="l"&&s!=="xl")s="m";d.setAttribute("data-text-size",s)}a();window.__nkApplyTheme=a;if(m.addEventListener)m.addEventListener("change",a);window.addEventListener("storage",function(e){if(e.key===k||e.key===t)a()})}catch(e){}})();`;
}
