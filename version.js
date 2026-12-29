// [稼働Ver 作業版 Rev.23] 統一システムバージョン v1.6.6 定義（上部⛶全画面＆復帰ボタン・縦書き物理スペーサー文字欠け根絶・下部バースリム化＆ワイドデッキ統合版）

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.6.6",
  serverRev: "Rev.56",
  studioUIRev: "Rev.21",
  studioJSRev: "Rev.33",
  studioCSSRev: "Rev.21",
  viewerHTMLRev: "Rev.14",
  viewerJSRev: "Rev.14",
  viewerCSSRev: "Rev.15",
  releaseDate: "2026-12-30",
  build: "1.6.6"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}