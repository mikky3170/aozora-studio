// [稼働Ver 作業版 Rev.13] バージョン一元管理定義（server.py Rev.40 / app.js Rev.29 / index.html Rev.20 同期版）

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.5.0",
  serverRev: "Rev.40",
  studioUIRev: "Rev.20",
  studioJSRev: "Rev.29",
  studioCSSRev: "Rev.20",
  viewerHTMLRev: "Rev.7",
  viewerJSRev: "Rev.7",
  viewerCSSRev: "Rev.8",
  releaseDate: "2026-12-25",
  build: "1.5.0"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}