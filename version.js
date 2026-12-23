// [稼働Ver 作業版 Rev.5] バージョン定義をv1.3.0に更新（極上UI・厳選5書体・バックグラウンド連続再生＆しおり統合）

/**
 * 青空文庫 VOICEVOX 文学スタジオ & 極上朗読シネマビューワー
 * システム全体共通バージョン定義
 */
const APP_VERSION_CONFIG = {
  appTitle: "青空文庫 VOICEVOX 文学スタジオ",
  systemVersion: "v1.3.0",
  serverRev: "v1.3.0",
  studioUIRev: "v1.3.0",
  studioJSRev: "v1.3.0",
  viewerRev: "v1.3.0",
  releaseDate: "2026-12",
  build: "1.3.0"
};

// ブラウザ環境（window）およびサーバー・モジュール環境（Node.js / Pythonパース用）への公開
if (typeof window !== "undefined") {
  window.APP_VERSION_CONFIG = APP_VERSION_CONFIG;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = APP_VERSION_CONFIG;
}