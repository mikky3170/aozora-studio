// [稼働Ver 作業版 Rev.17] バージョン一元管理定義（v1.6.1 / server.py Rev.52 / app.js Rev.31 / viewer Rev.9-10 完全同期版）

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.6.1",
  serverRev: "Rev.52",
  studioUIRev: "Rev.21",
  studioJSRev: "Rev.31",
  studioCSSRev: "Rev.21",
  viewerHTMLRev: "Rev.9",
  viewerJSRev: "Rev.9",
  viewerCSSRev: "Rev.10",
  releaseDate: "2026-12-27",
  build: "1.6.1"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}