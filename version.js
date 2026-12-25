// [稼働Ver 作業版 Rev.11] v1.5.0 多階層スマート本棚＆校正モード分離・文学サロンUI最適化統合

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.5.0",
  serverRev: "Rev.34",
  studioUIRev: "Rev.19",
  studioJSRev: "Rev.27",
  studioCSSRev: "Rev.20",
  viewerHTMLRev: "Rev.7",
  viewerJSRev: "Rev.7",
  viewerCSSRev: "Rev.8",
  releaseDate: "2026-12-25",
  build: "1.5.0"
};

// ブラウザ環境（window）およびサーバー・モジュール環境（Node.js / Pythonパース用）への公開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}