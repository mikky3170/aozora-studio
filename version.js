// [稼働Ver 作業版 Rev.35] スマホビューワー3大配色テーマ（漆黒・白紙・セピア）統合版リビジョン更新

const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.7.0",
  serverRev: "Rev.76",
  studioUIRev: "Rev.29",
  studioJSRev: "Rev.45",
  studioCSSRev: "Rev.25",
  portalHTMLRev: "Rev.25",
  viewerHTMLRev: "Rev.17",
  viewerJSRev: "Rev.16",
  viewerCSSRev: "Rev.17",
  releaseDate: "2027-01-02",
  build: "1.7.0"
};

// グローバルオブジェクトへの展開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}