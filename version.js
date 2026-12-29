// [稼働Ver 作業版 Rev.21] 統一システムバージョン v1.6.4 定義（タイトル視覚ヒエラルキー・上部Aa集約・挿絵ON/OFF・下部再生デッキ2段分離・文学サロン途中切れ根絶統合版）

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.6.4",
  serverRev: "Rev.56",
  studioUIRev: "Rev.21",
  studioJSRev: "Rev.33",
  studioCSSRev: "Rev.21",
  viewerHTMLRev: "Rev.12",
  viewerJSRev: "Rev.11",
  viewerCSSRev: "Rev.12",
  releaseDate: "2026-12-28",
  build: "1.6.4"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}