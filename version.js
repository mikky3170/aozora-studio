// [稼働Ver 作業版 Rev.2] バージョン定義をv1.0.0に統一

/**
 * 青空文庫 VOICEVOX 文学スタジオ & 極上朗読シネマビューワー
 * システム全体共通バージョン定義
 */
const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.0.0",
  serverRev: "v1.0.0",
  studioUIRev: "v1.0.0",
  studioJSRev: "v1.0.0",
  viewerRev: "v1.0.0",
  releaseDate: "2026-12",
  build: "1.0.0"
};

// ブラウザ環境（window）およびサーバー・モジュール環境（Node.js / Pythonパース用）への公開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}