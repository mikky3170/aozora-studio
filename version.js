// [稼働Ver 作業版 Rev.19] 統一システムバージョン v1.6.2 定義（朗読キャラクター名スマート表示・メタデータ完全同期版）

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.6.2",
  serverRev: "Rev.56",
  studioUIRev: "Rev.21",
  studioJSRev: "Rev.33",
  studioCSSRev: "Rev.21",
  viewerHTMLRev: "Rev.9",
  viewerJSRev: "Rev.10",
  viewerCSSRev: "Rev.11",
  releaseDate: "2026-12-27",
  build: "1.6.2"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}