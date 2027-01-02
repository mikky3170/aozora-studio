// [稼働Ver 作業版 Rev.38] v1.7.1縦書きインライン軸高さ伝播完全整流化＆全画面下部空白根本根絶統合版

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.7.1",
  serverRev: "Rev.76",
  studioUIRev: "Rev.29",
  studioJSRev: "Rev.45",
  studioCSSRev: "Rev.25",
  portalHTMLRev: "Rev.25",
  viewerHTMLRev: "Rev.18",
  viewerJSRev: "Rev.18",
  viewerCSSRev: "Rev.20",
  releaseDate: "2027-01-02",
  build: "1.7.1"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}