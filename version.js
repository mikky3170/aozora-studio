// [稼働Ver 作業版 Rev.6] バージョンをv1.4.0（近代文学適応型高精度TTS＆スマホ・スタジオ連携校正ループ統合）に更新（2026-12-25）

/**
 * 青空文庫 VOICEVOX 文学スタジオ & 極上朗読シネマビューワー
 * システム全体共通バージョン定義モジュール
 */
const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.4.0",
  serverRev: "Rev.29",
  studioUIRev: "Rev.17",
  studioJSRev: "Rev.25",
  viewerHTMLRev: "Rev.6",
  viewerJSRev: "Rev.6",
  viewerCSSRev: "Rev.7",
  releaseDate: "2026-12-25",
  build: "1.4.0"
};

// ブラウザ環境（window）およびサーバー・モジュール環境（Node.js / Pythonパース用）への公開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}