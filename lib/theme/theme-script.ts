// 最初の描画の前に <html> へ "dark" クラスを付ける、とても小さなスクリプト（外部ファイルなし・インライン）。
// app/layout.tsx の <body> の先頭で <script dangerouslySetInnerHTML={{ __html: themeScript(KEY) }} /> として使います。
// これで、ダーク設定の人にも白い画面が一瞬出ません。端末の設定が変わった時・別タブで変えた時も追いかけます。

export function themeScript(storageKey: string): string {
  const key = JSON.stringify(storageKey);
  return `(function(){try{var k=${key},d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: dark)");function a(){var p=null;try{p=localStorage.getItem(k)}catch(e){}if(p!=="light"&&p!=="dark")p="system";var dk=p==="dark"||(p==="system"&&m.matches);d.classList.toggle("dark",dk);d.setAttribute("data-theme-pref",p)}a();window.__nkApplyTheme=a;if(m.addEventListener)m.addEventListener("change",a);window.addEventListener("storage",function(e){if(e.key===k)a()})}catch(e){}})();`;
}
