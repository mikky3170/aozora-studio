// [稼働Ver 作業版 Rev.22] 統一システムバージョン v1.6.5 定義（行間・余白・ハイライト切替・イマーシブモード・再生デッキゆったり配置・カルテ刷新統合版）

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.6.5",
  serverRev: "Rev.56",
  studioUIRev: "Rev.21",
  studioJSRev: "Rev.33",
  studioCSSRev: "Rev.21",
  viewerHTMLRev: "Rev.13",
  viewerJSRev: "Rev.12",
  viewerCSSRev: "Rev.13",
  releaseDate: "2026-12-28",
  build: "1.6.5"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}