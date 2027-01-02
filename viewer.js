// [稼働Ver 作業版 Rev.20] 原点回帰による小細工全廃・縦横中央スクロール復元＆文字切れ・スクロール停止根本根絶統合版

// アプリケーション状態
const viewerState = {
  db: null,
  books: [],
  currentBook: null,
  currentIndex: 0,
  isPlaying: false,
  playbackSpeed: 1.0,
  sentencePause: 0.3, // 句点（丸）での息継ぎ・間隔（秒）
  pauseTimerId: null, // 息継ぎ待機用タイマー
  isVertical: false,
  showIllustration: true, // 挿絵の表示 ON/OFF フラグ
  isCorrectionMode: false, // 校正モード ON/OFF フラグ
  isImmersiveMode: false, // シネマ・イマーシブ（全画面没入）モード
  shelfViewMode: "hierarchy", // "hierarchy" (作者別階層) または "flat" (全作品一覧)
  shelfNav: {
    level: "authors", // "authors" | "works" | "parts"
    currentAuthor: null,
    currentSeriesTitle: null
  },
  audioUrls: new Map(),
  imageUrls: new Map(),
  sentenceOffsets: [], // 各センテンスの開始通算秒数 [0, 3.2, 8.5, ...]
  totalDuration: 0, // 作品全体の総再生秒数
  chatHistory: [], // 対話履歴 [{ sender, text, timestamp }]
  corrections: new Set(), // 校正候補センテンスインデックスのセット
  wakeLock: null, // Screen Wake Lock
  audioCtx: null, // Web Audio Context (バックグラウンド連続再生キープアライブ用)
  currentTheme: "noir", // "noir" | "paper" | "sepia"
  currentFont: "shippori",
  currentSize: "medium",
  currentLine: "normal", // "tight" | "normal" | "loose"
  currentPad: "normal", // "narrow" | "normal" | "wide"
  currentHl: "standard" // "standard" | "subtle"
};

const SPEED_OPTIONS = [0.8, 1.0, 1.25, 1.5];
const PAUSE_OPTIONS = [0.0, 0.3, 0.6, 1.0, 1.5];

// DOM要素参照
const vDom = {
  shelfVerBadge: document.getElementById("shelfVerBadge"),
  shelfView: document.getElementById("shelfView"),
  playerView: document.getElementById("playerView"),
  guideBtn: document.getElementById("guideBtn"),
  guideModal: document.getElementById("guideModal"),
  closeGuideModalBtn: document.getElementById("closeGuideModalBtn"),
  confirmGuideModalBtn: document.getElementById("confirmGuideModalBtn"),
  importBtn: document.getElementById("importBtn"),
  settingsBtn: document.getElementById("settingsBtn"),
  zipFileInput: document.getElementById("zipFileInput"),
  shelfEmptyState: document.getElementById("shelfEmptyState"),
  bookGrid: document.getElementById("bookGrid"),
  shelfBreadcrumbNav: document.getElementById("shelfBreadcrumbNav"),
  shelfBackBtn: document.getElementById("shelfBackBtn"),
  shelfBreadcrumbPath: document.getElementById("shelfBreadcrumbPath"),
  shelfViewModeBtn: document.getElementById("shelfViewModeBtn"),
  shelfViewModeLabel: document.getElementById("shelfViewModeLabel"),
  backToShelfBtn: document.getElementById("backToShelfBtn"),
  bookNavTitle: document.getElementById("bookNavTitle"),
  bookNavAuthor: document.getElementById("bookNavAuthor"),
  bookNavCast: document.getElementById("bookNavCast"),
  chapterBadge: document.getElementById("chapterBadge"),
  charactersBtn: document.getElementById("charactersBtn"),
  toggleCorrectionModeBtn: document.getElementById("toggleCorrectionModeBtn"),
  enterImmersiveBtn: document.getElementById("enterImmersiveBtn"),
  exitImmersiveFab: document.getElementById("exitImmersiveFab"),
  textSettingsBtn: document.getElementById("textSettingsBtn"),
  textSettingsPopover: document.getElementById("textSettingsPopover"),
  closeTextSettingsBtn: document.getElementById("closeTextSettingsBtn"),
  toggleIllustrationBtn: document.getElementById("toggleIllustrationBtn"),
  illustrationBtnText: document.getElementById("illustrationBtnText"),
  popoverOrientationBtn: document.getElementById("popoverOrientationBtn"),
  orientationBtnText: document.getElementById("orientationBtnText"),
  charactersModal: document.getElementById("charactersModal"),
  charactersCloseBtn: document.getElementById("charactersCloseBtn"),
  charactersEraBadge: document.getElementById("charactersEraBadge"),
  charactersEmptyState: document.getElementById("charactersEmptyState"),
  charactersGrid: document.getElementById("charactersGrid"),
  cinemaStage: document.getElementById("cinemaStage"),
  sceneImage: document.getElementById("sceneImage"),
  sceneCaption: document.getElementById("sceneCaption"),
  textStage: document.getElementById("textStage"),
  textContent: document.getElementById("textContent"),
  progressWrapper: document.getElementById("progressWrapper"),
  playerProgressFill: document.getElementById("playerProgressFill"),
  timeCurrent: document.getElementById("timeCurrent"),
  timeTotal: document.getElementById("timeTotal"),
  speedToggleBtn: document.getElementById("speedToggleBtn"),
  pauseToggleBtn: document.getElementById("pauseToggleBtn"),
  prevSentenceBtn: document.getElementById("prevSentenceBtn"),
  playPauseBtn: document.getElementById("playPauseBtn"),
  playIcon: document.getElementById("playIcon"),
  pauseIcon: document.getElementById("pauseIcon"),
  nextSentenceBtn: document.getElementById("nextSentenceBtn"),
  chatTriggerBtn: document.getElementById("chatTriggerBtn"),
  chatModal: document.getElementById("chatModal"),
  chatBackBtn: document.getElementById("chatBackBtn"),
  chatCorrectionBtn: document.getElementById("chatCorrectionBtn"),
  chatCorrectionCount: document.getElementById("chatCorrectionCount"),
  chatCorrectionPanel: document.getElementById("chatCorrectionPanel"),
  panelCorrectionCountBadge: document.getElementById("panelCorrectionCountBadge"),
  correctionItemsList: document.getElementById("correctionItemsList"),
  exportCorrectionJsonBtn: document.getElementById("exportCorrectionJsonBtn"),
  copyCorrectionReportBtn: document.getElementById("copyCorrectionReportBtn"),
  chatInfoBtn: document.getElementById("chatInfoBtn"),
  chatCopyBtn: document.getElementById("chatCopyBtn"),
  chatClearBtn: document.getElementById("chatClearBtn"),
  chatBookInfoPanel: document.getElementById("chatBookInfoPanel"),
  infoPanelTitle: document.getElementById("infoPanelTitle"),
  infoPanelAuthor: document.getElementById("infoPanelAuthor"),
  infoPanelStats: document.getElementById("infoPanelStats"),
  infoPanelScenesList: document.getElementById("infoPanelScenesList"),
  chatMessages: document.getElementById("chatMessages"),
  chatQuickChips: document.getElementById("chatQuickChips"),
  chatInputArea: document.getElementById("chatInputArea"),
  chatInput: document.getElementById("chatInput"),
  chatSendBtn: document.getElementById("chatSendBtn"),
  settingsModal: document.getElementById("settingsModal"),
  settingsCloseBtn: document.getElementById("settingsCloseBtn"),
  geminiApiKeyInput: document.getElementById("geminiApiKeyInput"),
  saveApiKeyBtn: document.getElementById("saveApiKeyBtn"),
  settingsStatusMsg: document.getElementById("settingsStatusMsg"),
  audioPlayer: document.getElementById("viewerAudioPlayer")
};

// 初期化
window.addEventListener("DOMContentLoaded", async () => {
  initViewerVersion();
  initThemeSetting();
  initTypographySettings();
  initIllustrationSetting();
  await initIndexedDB();
  setupEventListeners();
  setupMediaSession();
  setupVisualViewportHandler();
  await loadBooksFromDB();
});

// バージョン表示の初期化（version.jsから取得）
function initViewerVersion() {
  if (vDom.shelfVerBadge) {
    if (window.APP_VERSION_CONFIG) {
      vDom.shelfVerBadge.textContent = window.APP_VERSION_CONFIG.systemVersion;
    } else {
      vDom.shelfVerBadge.textContent = "v1.7.1";
    }
  }
}

// 配色テーマ（🌙漆黒・☀️白紙・☕セピア）の初期化と復元
function initThemeSetting() {
  const savedTheme = localStorage.getItem("aozora_viewer_theme") || "noir";
  applyThemeSkin(savedTheme);
}

function applyThemeSkin(theme) {
  const validThemes = ["noir", "paper", "sepia"];
  const finalTheme = validThemes.includes(theme) ? theme : "noir";

  viewerState.currentTheme = finalTheme;
  localStorage.setItem("aozora_viewer_theme", finalTheme);

  document.documentElement.setAttribute("data-theme", finalTheme);
  document.body.setAttribute("data-theme", finalTheme);

  // ステータスバー / PWA theme-color の動的更新
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    if (finalTheme === "paper") {
      metaThemeColor.setAttribute("content", "#f8f9fa");
    } else if (finalTheme === "sepia") {
      metaThemeColor.setAttribute("content", "#f4ede2");
    } else {
      metaThemeColor.setAttribute("content", "#06080d");
    }
  }

  // ピルボタンのアクティブ状態更新
  document.querySelectorAll(".theme-pill-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-theme") === finalTheme);
  });
}

// 読書設定（フォント・サイズ・行間・余白・ハイライト）の初期化と復元
function initTypographySettings() {
  const savedFont = localStorage.getItem("aozora_viewer_font") || "shippori";
  const savedSize = localStorage.getItem("aozora_viewer_size") || "medium";
  const savedLine = localStorage.getItem("aozora_viewer_line") || "normal";
  const savedPad = localStorage.getItem("aozora_viewer_pad") || "normal";
  const savedHl = localStorage.getItem("aozora_viewer_hl") || "standard";

  applyTypography({
    font: savedFont,
    size: savedSize,
    line: savedLine,
    pad: savedPad,
    hl: savedHl
  });
}

function applyTypography(settings) {
  if (settings.font) {
    viewerState.currentFont = settings.font;
    localStorage.setItem("aozora_viewer_font", settings.font);
    document.body.classList.remove("font-shippori", "font-noto-serif", "font-klee", "font-zen-maru", "font-noto-sans");
    document.body.classList.add(`font-${settings.font}`);
    document.querySelectorAll(".font-item-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-font") === settings.font);
    });
  }

  if (settings.size) {
    viewerState.currentSize = settings.size;
    localStorage.setItem("aozora_viewer_size", settings.size);
    document.body.classList.remove("size-small", "size-medium", "size-large", "size-xlarge");
    document.body.classList.add(`size-${settings.size}`);
    document.querySelectorAll(".size-pill-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-size") === settings.size);
    });
  }

  if (settings.line) {
    viewerState.currentLine = settings.line;
    localStorage.setItem("aozora_viewer_line", settings.line);
    document.body.classList.remove("line-tight", "line-normal", "line-loose");
    document.body.classList.add(`line-${settings.line}`);
    document.querySelectorAll(".line-pill-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-line") === settings.line);
    });
  }

  if (settings.pad) {
    viewerState.currentPad = settings.pad;
    localStorage.setItem("aozora_viewer_pad", settings.pad);
    document.body.classList.remove("pad-narrow", "pad-normal", "pad-wide");
    document.body.classList.add(`pad-${settings.pad}`);
    document.querySelectorAll(".pad-pill-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-pad") === settings.pad);
    });
  }

  if (settings.hl) {
    viewerState.currentHl = settings.hl;
    localStorage.setItem("aozora_viewer_hl", settings.hl);
    document.body.classList.remove("hl-standard", "hl-subtle");
    document.body.classList.add(`hl-${settings.hl}`);
    document.querySelectorAll(".hl-pill-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-hl") === settings.hl);
    });
  }
}

// 挿絵ON/OFF設定の初期化と復元
function initIllustrationSetting() {
  const savedIll = localStorage.getItem("aozora_viewer_illustration");
  viewerState.showIllustration = savedIll !== null ? savedIll === "true" : true;
  applyIllustrationSettingUI();
}

function applyIllustrationSettingUI() {
  const isVisible = viewerState.showIllustration;
  document.body.classList.toggle("hide-illustrations", !isVisible);

  if (vDom.illustrationBtnText) {
    vDom.illustrationBtnText.textContent = isVisible ? "挿絵: 表示" : "挿絵: 非表示";
  }
  if (vDom.toggleIllustrationBtn) {
    vDom.toggleIllustrationBtn.classList.toggle("active", isVisible);
  }
  localStorage.setItem("aozora_viewer_illustration", String(isVisible));
}

function toggleIllustrationSetting() {
  viewerState.showIllustration = !viewerState.showIllustration;
  applyIllustrationSettingUI();
  scrollToActiveSentence();
}

// アプリ内かんたん使い方ガイドモーダル開閉
function openGuideModal() {
  exitImmersiveMode();
  if (vDom.guideModal) vDom.guideModal.classList.add("active");
}

function closeGuideModal() {
  if (vDom.guideModal) vDom.guideModal.classList.remove("active");
}

// シネマ・イマーシブモード（全画面没入鑑賞＆余白100%全域開放）のトグル
function toggleImmersiveMode() {
  viewerState.isImmersiveMode = !viewerState.isImmersiveMode;
  document.body.classList.toggle("immersive-mode", viewerState.isImmersiveMode);
  setTimeout(() => {
    scrollToActiveSentence();
  }, 100);
}

function exitImmersiveMode() {
  if (viewerState.isImmersiveMode) {
    viewerState.isImmersiveMode = false;
    document.body.classList.remove("immersive-mode");
    setTimeout(() => {
      scrollToActiveSentence();
    }, 100);
  }
}

// ===================================================
// 時間フォーマットユーティリティ（mm:ss / h:mm:ss）
// ===================================================
function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

// ===================================================
// IndexedDB ローカルストレージ管理
// ===================================================
function initIndexedDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("AozoraCinemaViewerDB", 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("books")) {
        db.createObjectStore("books", { keyPath: "id" });
      }
    };
    req.onsuccess = (e) => {
      viewerState.db = e.target.result;
      resolve();
    };
    req.onerror = (e) => reject(e);
  });
}

function saveBookToDB(book) {
  return new Promise((resolve, reject) => {
    const tx = viewerState.db.transaction(["books"], "readwrite");
    const store = tx.objectStore("books");
    const req = store.put(book);
    req.onsuccess = () => resolve();
    req.onerror = (e) => reject(e);
  });
}

function getAllBooksFromDB() {
  return new Promise((resolve, reject) => {
    const tx = viewerState.db.transaction(["books"], "readonly");
    const store = tx.objectStore("books");
    const req = store.getAll();
    req.onsuccess = (e) => resolve(e.target.result || []);
    req.onerror = (e) => reject(e);
  });
}

function deleteBookFromDB(id) {
  return new Promise((resolve, reject) => {
    const tx = viewerState.db.transaction(["books"], "readwrite");
    const store = tx.objectStore("books");
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = (e) => reject(e);
  });
}

// ===================================================
// タイトル解析（自然言語 親タイトル＆パート自動抽出パーサー）
// ===================================================
function parseBookTitleHierarchy(rawTitle) {
  if (!rawTitle) return { baseTitle: "無題", partTitle: "" };

  const trimmed = rawTitle.trim();
  const regex = /^(.+?)(?:[\s　・_\-―]+|[（(【\[])(?:第?[0-9０-９一二三四五六七八九十百]+[話章部節回篇編]|パート\s*[0-9０-９]+|その\s*[0-9０-９一二三四五六七八九十百]+|上巻?|中巻?|下巻?|前編?|後編?|前篇?|後篇?|[0-9０-９]+)(?:[\)）】\]]|[\s　・_\-―].*)?$/;

  const match = trimmed.match(regex);
  if (match && match[1]) {
    const base = match[1].trim();
    const part = trimmed.substring(base.length).replace(/^[\s　・_\-―]+/, "");
    return {
      baseTitle: base,
      partTitle: part || trimmed
    };
  }

  return {
    baseTitle: trimmed,
    partTitle: ""
  };
}

// ===================================================
// イベントリスナー
// ===================================================
function setupEventListeners() {
  // アプリ内使い方ガイドボタン＆閉じる操作
  if (vDom.guideBtn) {
    vDom.guideBtn.addEventListener("click", openGuideModal);
  }
  if (vDom.closeGuideModalBtn) {
    vDom.closeGuideModalBtn.addEventListener("click", closeGuideModal);
  }
  if (vDom.confirmGuideModalBtn) {
    vDom.confirmGuideModalBtn.addEventListener("click", closeGuideModal);
  }
  if (vDom.guideModal) {
    vDom.guideModal.addEventListener("click", (e) => {
      if (e.target === vDom.guideModal) closeGuideModal();
    });
  }

  vDom.importBtn.addEventListener("click", () => vDom.zipFileInput.click());
  vDom.zipFileInput.addEventListener("change", handleZipFileSelect);

  if (vDom.settingsBtn) {
    vDom.settingsBtn.addEventListener("click", openSettingsModal);
  }
  if (vDom.settingsCloseBtn) {
    vDom.settingsCloseBtn.addEventListener("click", closeSettingsModal);
  }
  if (vDom.saveApiKeyBtn) {
    vDom.saveApiKeyBtn.addEventListener("click", saveGeminiApiKey);
  }

  // 階層ナビゲーション操作
  if (vDom.shelfBackBtn) {
    vDom.shelfBackBtn.addEventListener("click", handleShelfNavigateUp);
  }
  if (vDom.shelfViewModeBtn) {
    vDom.shelfViewModeBtn.addEventListener("click", toggleShelfViewMode);
  }

  // 読書・表示設定パレット（Aa）
  if (vDom.textSettingsBtn) {
    vDom.textSettingsBtn.addEventListener("click", openTextSettings);
  }
  if (vDom.closeTextSettingsBtn) {
    vDom.closeTextSettingsBtn.addEventListener("click", closeTextSettings);
  }
  if (vDom.textSettingsPopover) {
    vDom.textSettingsPopover.addEventListener("click", (e) => {
      if (e.target === vDom.textSettingsPopover) closeTextSettings();
    });
  }

  // 配色テーマ選択イベント（🌙漆黒 / ☀️白紙 / ☕セピア）
  document.querySelectorAll(".theme-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const theme = btn.getAttribute("data-theme");
      applyThemeSkin(theme);
    });
  });

  // 挿絵ON/OFF
  if (vDom.toggleIllustrationBtn) {
    vDom.toggleIllustrationBtn.addEventListener("click", toggleIllustrationSetting);
  }

  // 縦書き/横書き切替
  if (vDom.popoverOrientationBtn) {
    vDom.popoverOrientationBtn.addEventListener("click", toggleOrientation);
  }

  // 登場人物モーダル
  if (vDom.charactersBtn) {
    vDom.charactersBtn.addEventListener("click", showCharactersModal);
  }
  if (vDom.charactersCloseBtn) {
    vDom.charactersCloseBtn.addEventListener("click", hideCharactersModal);
  }
  if (vDom.charactersModal) {
    vDom.charactersModal.addEventListener("click", (e) => {
      if (e.target === vDom.charactersModal) hideCharactersModal();
    });
  }

  // シネマ・イマーシブモード（全画面没入）の専用制御
  if (vDom.enterImmersiveBtn) {
    vDom.enterImmersiveBtn.addEventListener("click", toggleImmersiveMode);
  }
  if (vDom.exitImmersiveFab) {
    vDom.exitImmersiveFab.addEventListener("click", exitImmersiveMode);
  }

  // フォント・サイズ・行間・余白・ハイライト選択イベント
  document.querySelectorAll(".font-item-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTypography({ font: btn.getAttribute("data-font") });
    });
  });
  document.querySelectorAll(".size-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTypography({ size: btn.getAttribute("data-size") });
    });
  });
  document.querySelectorAll(".line-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTypography({ line: btn.getAttribute("data-line") });
    });
  });
  document.querySelectorAll(".pad-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTypography({ pad: btn.getAttribute("data-pad") });
    });
  });
  document.querySelectorAll(".hl-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyTypography({ hl: btn.getAttribute("data-hl") });
    });
  });

  // プレイヤーから本棚へ戻る
  vDom.backToShelfBtn.addEventListener("click", () => {
    exitImmersiveMode();
    stopPlayback();
    showShelfView();
  });

  // 校正モード ON/OFF 切替
  if (vDom.toggleCorrectionModeBtn) {
    vDom.toggleCorrectionModeBtn.classList.toggle("active", viewerState.isCorrectionMode);
    vDom.toggleCorrectionModeBtn.addEventListener("click", toggleCorrectionMode);
  }

  // 再生操作デッキ
  vDom.playPauseBtn.addEventListener("click", togglePlayPause);
  vDom.prevSentenceBtn.addEventListener("click", () => skipSentence(-1));
  vDom.nextSentenceBtn.addEventListener("click", () => skipSentence(1));

  vDom.speedToggleBtn.addEventListener("click", togglePlaybackSpeed);
  if (vDom.pauseToggleBtn) {
    vDom.pauseToggleBtn.addEventListener("click", togglePauseInterval);
  }

  vDom.progressWrapper.addEventListener("click", handleProgressClick);

  // 音声再生中のリアルタイム時間・プログレスバー追従
  vDom.audioPlayer.addEventListener("timeupdate", updateRealtimePlaybackProgress);

  // 1文の音声が終了した時のイベント
  vDom.audioPlayer.addEventListener("ended", () => {
    clearPauseTimer();

    if (viewerState.currentIndex + 1 < viewerState.currentBook.sentences.length) {
      const pauseMs = Math.round(viewerState.sentencePause * 1000);

      if (pauseMs > 0) {
        viewerState.pauseTimerId = setTimeout(() => {
          viewerState.pauseTimerId = null;
          if (viewerState.isPlaying) {
            playSentence(viewerState.currentIndex + 1);
          }
        }, pauseMs);
      } else {
        playSentence(viewerState.currentIndex + 1);
      }
    } else {
      stopPlayback();
      showChatModal(true);
    }
  });

  // 文学サロン（チャット）の操作
  vDom.chatTriggerBtn.addEventListener("click", () => {
    exitImmersiveMode();
    showChatModal(false);
  });
  if (vDom.chatBackBtn) {
    vDom.chatBackBtn.addEventListener("click", hideChatModal);
  }
  vDom.chatSendBtn.addEventListener("click", () => handleChatSend());
  vDom.chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleChatSend();
  });

  // 作品カルテトグル（📜ボタン）
  if (vDom.chatInfoBtn) {
    vDom.chatInfoBtn.addEventListener("click", toggleBookInfoPanel);
  }

  // 校正メモパネルトグル＆アクション
  if (vDom.chatCorrectionBtn) {
    vDom.chatCorrectionBtn.addEventListener("click", toggleCorrectionPanel);
  }
  if (vDom.exportCorrectionJsonBtn) {
    vDom.exportCorrectionJsonBtn.addEventListener("click", exportCorrectionsToJSON);
  }
  if (vDom.copyCorrectionReportBtn) {
    vDom.copyCorrectionReportBtn.addEventListener("click", copyCorrectionReportText);
  }

  // 読書ノート操作
  if (vDom.chatCopyBtn) {
    vDom.chatCopyBtn.addEventListener("click", handleCopyChatLog);
  }
  if (vDom.chatClearBtn) {
    vDom.chatClearBtn.addEventListener("click", handleClearChatLog);
  }

  // クイック分析チップス
  if (vDom.chatQuickChips) {
    vDom.chatQuickChips.addEventListener("click", (e) => {
      const btn = e.target.closest(".quick-chip-btn");
      if (btn) {
        const type = btn.getAttribute("data-type");
        handleQuickChipAction(type);
      }
    });
  }
}

// ===================================================
// 校正モード ON/OFF トグル制御
// ===================================================
function toggleCorrectionMode() {
  viewerState.isCorrectionMode = !viewerState.isCorrectionMode;
  applyCorrectionModeUI();
}

function applyCorrectionModeUI() {
  const isCorr = viewerState.isCorrectionMode;

  if (vDom.toggleCorrectionModeBtn) {
    vDom.toggleCorrectionModeBtn.classList.toggle("active", isCorr);
    const label = vDom.toggleCorrectionModeBtn.querySelector(".corr-toggle-text");
    if (label) label.textContent = isCorr ? "校正中" : "校正";
  }

  if (vDom.playerView) {
    vDom.playerView.classList.toggle("correction-mode", isCorr);
  }
  if (vDom.textStage) {
    vDom.textStage.classList.toggle("correction-mode", isCorr);
  }
}

// 読書設定パレットの開閉
function openTextSettings() {
  exitImmersiveMode();
  if (vDom.textSettingsPopover) vDom.textSettingsPopover.classList.add("active");
}
function closeTextSettings() {
  if (vDom.textSettingsPopover) vDom.textSettingsPopover.classList.remove("active");
}

// 息継ぎ待機タイマーのリセット
function clearPauseTimer() {
  if (viewerState.pauseTimerId) {
    clearTimeout(viewerState.pauseTimerId);
    viewerState.pauseTimerId = null;
  }
}

// ===================================================
// Screen Wake Lock API（画面自動スリープ防止）
// ===================================================
async function requestWakeLock() {
  if ("wakeLock" in navigator && !viewerState.wakeLock) {
    try {
      viewerState.wakeLock = await navigator.wakeLock.request("screen");
      viewerState.wakeLock.addEventListener("release", () => {
        viewerState.wakeLock = null;
      });
    } catch (e) {
      console.warn("Screen Wake Lock could not be obtained:", e);
    }
  }
}

function releaseWakeLock() {
  if (viewerState.wakeLock) {
    viewerState.wakeLock.release().catch(() => {});
    viewerState.wakeLock = null;
  }
}

// ===================================================
// バックグラウンド連続再生キープアライブ（Web Audio API）
// ===================================================
function initAudioContextKeepAlive() {
  if (!viewerState.audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      viewerState.audioCtx = new AudioContextClass();
    }
  }
  if (viewerState.audioCtx && viewerState.audioCtx.state === "suspended") {
    viewerState.audioCtx.resume();
  }
}

// ===================================================
// VisualViewport API（ソフトウェアキーボード追従）
// ===================================================
function setupVisualViewportHandler() {
  if (!window.visualViewport || !vDom.chatInputArea) return;

  const handleResize = () => {
    if (!vDom.chatModal.classList.contains("active")) return;
    const offset = window.innerHeight - window.visualViewport.height;
    if (offset > 50) {
      vDom.chatInputArea.style.transform = `translateY(-${offset}px)`;
    } else {
      vDom.chatInputArea.style.transform = "translateY(0px)";
    }
  };

  window.visualViewport.addEventListener("resize", handleResize);
  window.visualViewport.addEventListener("scroll", handleResize);
}

// ===================================================
// 設定モーダル（Gemini APIキー管理）
// ===================================================
function openSettingsModal() {
  const currentKey = localStorage.getItem("aozora_gemini_api_key") || "";
  if (vDom.geminiApiKeyInput) vDom.geminiApiKeyInput.value = currentKey;
  if (vDom.settingsStatusMsg) vDom.settingsStatusMsg.textContent = "";
  if (vDom.settingsModal) vDom.settingsModal.classList.add("active");
}

function closeSettingsModal() {
  if (vDom.settingsModal) vDom.settingsModal.classList.remove("active");
}

function saveGeminiApiKey() {
  const key = vDom.geminiApiKeyInput ? vDom.geminiApiKeyInput.value.trim() : "";
  localStorage.setItem("aozora_gemini_api_key", key);

  if (vDom.settingsStatusMsg) {
    vDom.settingsStatusMsg.textContent = key ? "APIキーを正常に保存しました。" : "APIキーを解除しました。";
    vDom.settingsStatusMsg.style.color = "#10b981";
  }

  setTimeout(() => {
    closeSettingsModal();
  }, 700);
}

// ===================================================
// ZIPパッケージの解凍とインポート
// ===================================================
async function handleZipFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  vDom.importBtn.disabled = true;
  vDom.importBtn.textContent = "解凍・保存中...";

  try {
    const zip = await JSZip.loadAsync(file);
    const bookJsonFile = zip.file("book.json");
    if (!bookJsonFile) throw new Error("package.zip 内に book.json が見つかりません。");

    const metaText = await bookJsonFile.async("text");
    const meta = json_parse_safe(metaText);

    const bookId = `book_${Date.now()}`;
    const audioDataMap = {};
    const imageDataMap = {};

    for (const s of (meta.sentences || [])) {
      if (s.audio_path && zip.file(s.audio_path)) {
        const audioBlob = await zip.file(s.audio_path).async("blob");
        audioDataMap[s.audio_path] = audioBlob;
      }
    }

    for (const sc of (meta.scenes || [])) {
      if (sc.image_path && zip.file(sc.image_path)) {
        const imgBlob = await zip.file(sc.image_path).async("blob");
        imageDataMap[sc.image_path] = imgBlob;
      }
    }

    const charactersList = Array.isArray(meta.characters) ? meta.characters : [];
    for (const ch of charactersList) {
      if (ch.image_path && zip.file(ch.image_path)) {
        const charImgBlob = await zip.file(ch.image_path).async("blob");
        imageDataMap[ch.image_path] = charImgBlob;
      }
    }

    let coverBlob = null;
    if (meta.scenes && meta.scenes.length > 0 && meta.scenes[0].image_path) {
      coverBlob = imageDataMap[meta.scenes[0].image_path] || null;
    }

    let charName = (meta.character_name || "").trim();
    if (!charName && meta.speaker_id) {
      const defaultSpkMap = {
        2: "四国めたん", 13: "青山龍星", 11: "玄野武宏", 52: "雀松朱司",
        107: "東北ずん子", 109: "東北イタコ", 122: "暁記ミタマ", 20: "もち子さん",
        10: "雨晴はう", 9: "波音リツ", 14: "冥鳴ひまり", 61: "中国うさぎ",
        12: "白上虎太郎", 21: "剣崎雌雄"
      };
      charName = defaultSpkMap[meta.speaker_id] || "";
    }

    const bookRecord = {
      id: bookId,
      title: meta.title,
      author: meta.author || "未詳",
      character_name: charName,
      speaker_id: meta.speaker_id || 2,
      total_sentences: meta.total_sentences || (meta.sentences ? meta.sentences.length : 0),
      total_duration: typeof meta.total_duration === "number" ? meta.total_duration : 0.0,
      sentences: meta.sentences || [],
      scenes: meta.scenes || [],
      characters: charactersList,
      era_setting: meta.era_setting || "",
      audioData: audioDataMap,
      imageData: imageDataMap,
      coverBlob: coverBlob,
      lastIndex: 0,
      corrections: [],
      chatHistory: [],
      createdAt: Date.now()
    };

    await saveBookToDB(bookRecord);
    await loadBooksFromDB();
    openBook(bookRecord);

  } catch (err) {
    alert("読み込みエラー: " + err.message);
  } finally {
    vDom.importBtn.disabled = false;
    vDom.importBtn.innerHTML = `
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
      </svg>
      <span>本を追加</span>
    `;
    vDom.zipFileInput.value = "";
  }
}

// ===================================================
// 多階層スマート本棚管理（作者別・作品別・パート別）
// ===================================================
async function loadBooksFromDB() {
  viewerState.books = await getAllBooksFromDB();
  renderShelf();
}

function toggleShelfViewMode() {
  viewerState.shelfViewMode = viewerState.shelfViewMode === "hierarchy" ? "flat" : "hierarchy";
  viewerState.shelfNav.level = "authors";
  viewerState.shelfNav.currentAuthor = null;
  viewerState.shelfNav.currentSeriesTitle = null;
  renderShelf();
}

function handleShelfNavigateUp() {
  if (viewerState.shelfNav.level === "parts") {
    viewerState.shelfNav.level = "works";
    viewerState.shelfNav.currentSeriesTitle = null;
  } else if (viewerState.shelfNav.level === "works") {
    viewerState.shelfNav.level = "authors";
    viewerState.shelfNav.currentAuthor = null;
  }
  renderShelf();
}

function renderShelf() {
  vDom.bookGrid.innerHTML = "";
  renderBreadcrumbs();

  if (viewerState.books.length === 0) {
    vDom.shelfEmptyState.style.display = "block";
    return;
  }
  vDom.shelfEmptyState.style.display = "none";

  if (viewerState.shelfViewMode === "flat") {
    viewerState.books.forEach((b) => renderSingleBookCard(b, vDom.bookGrid));
    return;
  }

  if (viewerState.shelfNav.level === "authors") {
    renderAuthorsLevel();
    return;
  }

  if (viewerState.shelfNav.level === "works") {
    renderAuthorWorksLevel(viewerState.shelfNav.currentAuthor);
    return;
  }

  if (viewerState.shelfNav.level === "parts") {
    renderSeriesPartsLevel(viewerState.shelfNav.currentAuthor, viewerState.shelfNav.currentSeriesTitle);
    return;
  }
}

function renderBreadcrumbs() {
  if (!vDom.shelfBreadcrumbPath) return;

  const isFlat = viewerState.shelfViewMode === "flat";
  if (vDom.shelfViewModeLabel) {
    vDom.shelfViewModeLabel.textContent = isFlat ? "作者別" : "全作品";
  }

  if (isFlat) {
    vDom.shelfBackBtn.style.display = "none";
    vDom.shelfBreadcrumbPath.innerHTML = '<span class="crumb-item active">全作品一覧</span>';
    return;
  }

  const nav = viewerState.shelfNav;
  let html = '<span class="crumb-item" id="crumbRoot">本棚 (作者一覧)</span>';

  if (nav.level === "authors") {
    vDom.shelfBackBtn.style.display = "none";
    vDom.shelfBreadcrumbPath.innerHTML = '<span class="crumb-item active">作者一覧</span>';
    return;
  }

  vDom.shelfBackBtn.style.display = "flex";

  if (nav.level === "works") {
    html += `<span class="crumb-separator">&gt;</span><span class="crumb-item active">${escapeHtml(nav.currentAuthor)}</span>`;
  } else if (nav.level === "parts") {
    html += `<span class="crumb-separator">&gt;</span><span class="crumb-item" id="crumbAuthor">${escapeHtml(nav.currentAuthor)}</span>`;
    html += `<span class="crumb-separator">&gt;</span><span class="crumb-item active">${escapeHtml(nav.currentSeriesTitle)}</span>`;
  }

  vDom.shelfBreadcrumbPath.innerHTML = html;

  const rootCrumb = document.getElementById("crumbRoot");
  if (rootCrumb) {
    rootCrumb.addEventListener("click", () => {
      nav.level = "authors";
      nav.currentAuthor = null;
      nav.currentSeriesTitle = null;
      renderShelf();
    });
  }

  const authorCrumb = document.getElementById("crumbAuthor");
  if (authorCrumb) {
    authorCrumb.addEventListener("click", () => {
      nav.level = "works";
      nav.currentSeriesTitle = null;
      renderShelf();
    });
  }
}

function renderAuthorsLevel() {
  const authorMap = new Map();

  viewerState.books.forEach((b) => {
    const author = b.author || "未詳";
    if (!authorMap.has(author)) {
      authorMap.set(author, []);
    }
    authorMap.get(author).push(b);
  });

  const sortedAuthors = Array.from(authorMap.keys()).sort((a, b) => a.localeCompare(b, "ja"));

  sortedAuthors.forEach((author) => {
    const bList = authorMap.get(author);
    const card = document.createElement("div");
    card.className = "author-card";

    card.innerHTML = `
      <div class="author-card-icon">${escapeHtml(author.charAt(0))}</div>
      <div class="author-card-name">${escapeHtml(author)}</div>
      <div class="author-card-footer">
        <span class="author-card-count">${bList.length} 作品</span>
        <span class="author-card-arrow">&gt;</span>
      </div>
    `;

    card.addEventListener("click", () => {
      viewerState.shelfNav.currentAuthor = author;
      viewerState.shelfNav.level = "works";
      renderShelf();
    });

    vDom.bookGrid.appendChild(card);
  });
}

function renderAuthorWorksLevel(author) {
  const authorBooks = viewerState.books.filter((b) => (b.author || "未詳") === author);
  if (authorBooks.length === 0) {
    viewerState.shelfNav.level = "authors";
    renderShelf();
    return;
  }

  const seriesMap = new Map();
  authorBooks.forEach((b) => {
    const { baseTitle } = parseBookTitleHierarchy(b.title);
    if (!seriesMap.has(baseTitle)) {
      seriesMap.set(baseTitle, []);
    }
    seriesMap.get(baseTitle).push(b);
  });

  seriesMap.forEach((booksInSeries, baseTitle) => {
    if (booksInSeries.length > 1) {
      const folderCard = document.createElement("div");
      folderCard.className = "book-card is-series-folder";

      let coverHtml = `<div class="book-cover-placeholder">${escapeHtml(baseTitle.charAt(0))}</div>`;
      const firstWithCover = booksInSeries.find((b) => b.coverBlob);
      if (firstWithCover && firstWithCover.coverBlob) {
        const coverUrl = URL.createObjectURL(firstWithCover.coverBlob);
        coverHtml = `<img src="${coverUrl}" alt="${escapeHtml(baseTitle)}">`;
      }

      folderCard.innerHTML = `
        <div class="series-folder-badge">📁 全${booksInSeries.length}部</div>
        <div class="book-cover-wrap">${coverHtml}</div>
        <div class="book-card-info">
          <div class="book-card-title">${escapeHtml(baseTitle)}</div>
          <div class="book-card-footer">
            <span class="book-card-author">${escapeHtml(author)}</span>
            <span class="book-card-bookmark-badge">シリーズ</span>
          </div>
        </div>
      `;

      folderCard.addEventListener("click", () => {
        viewerState.shelfNav.currentSeriesTitle = baseTitle;
        viewerState.shelfNav.level = "parts";
        renderShelf();
      });

      vDom.bookGrid.appendChild(folderCard);
    } else {
      renderSingleBookCard(booksInSeries[0], vDom.bookGrid);
    }
  });
}

function renderSeriesPartsLevel(author, baseTitle) {
  const parts = viewerState.books.filter((b) => {
    const isSameAuthor = (b.author || "未詳") === author;
    const { baseTitle: bBase } = parseBookTitleHierarchy(b.title);
    return isSameAuthor && bBase === baseTitle;
  });

  if (parts.length === 0) {
    viewerState.shelfNav.level = "works";
    renderShelf();
    return;
  }

  parts.sort((a, b) => a.title.localeCompare(b.title, "ja"));
  parts.forEach((b) => renderSingleBookCard(b, vDom.bookGrid));
}

function renderSingleBookCard(b, container) {
  const card = document.createElement("div");
  card.className = "book-card";

  let coverHtml = `<div class="book-cover-placeholder">${escapeHtml(b.title.charAt(0))}</div>`;
  if (b.coverBlob) {
    const coverUrl = URL.createObjectURL(b.coverBlob);
    coverHtml = `<img src="${coverUrl}" alt="${escapeHtml(b.title)}">`;
  }

  const lastIdx = typeof b.lastIndex === "number" ? b.lastIndex : 0;
  const total = b.sentences ? b.sentences.length : 1;
  const pct = Math.min(100, Math.round(((lastIdx + 1) / total) * 100));

  const corrCount = Array.isArray(b.corrections) ? b.corrections.length : 0;
  const corrBadge = corrCount > 0 ? `<span class="book-card-corr-badge">⚠️ ${corrCount}件</span>` : "";

  const castBadge = b.character_name
    ? `<span class="book-card-cast-badge" title="朗読: ${escapeHtml(b.character_name)}">🎙️ ${escapeHtml(b.character_name)}</span>`
    : "";

  card.innerHTML = `
    <button class="book-card-delete-btn" data-id="${b.id}" data-title="${escapeHtml(b.title)}" title="本棚から削除">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
      </svg>
    </button>
    <div class="book-cover-wrap">${coverHtml}</div>
    <div class="book-card-progress-bar">
      <div class="book-card-progress-fill" style="width: ${pct}%;"></div>
    </div>
    <div class="book-card-info">
      <div class="book-card-title">${escapeHtml(b.title)}</div>
      <div class="book-card-meta-row">
        <span class="book-card-author">${escapeHtml(b.author)}</span>
        ${castBadge}
      </div>
      <div class="book-card-footer">
        <div class="book-card-badges">
          ${corrBadge}
        </div>
        <span class="book-card-bookmark-badge">${pct}% 読了</span>
      </div>
    </div>
  `;

  const delBtn = card.querySelector(".book-card-delete-btn");
  delBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    handleDeleteBook(b.id, b.title);
  });

  card.addEventListener("click", () => openBook(b));
  container.appendChild(card);
}

async function handleDeleteBook(id, title) {
  const confirmed = confirm(`『${title}』を本棚から完全に削除しますか？\n（音声・挿絵・校正メモ・読書ノートも安全に消去されます）`);
  if (!confirmed) return;

  try {
    await deleteBookFromDB(id);
    if (viewerState.currentBook && viewerState.currentBook.id === id) {
      stopPlayback();
      cleanupBlobUrls();
      viewerState.currentBook = null;
    }
    await loadBooksFromDB();
  } catch (err) {
    alert("削除に失敗しました: " + err.message);
  }
}

function showShelfView() {
  exitImmersiveMode();
  vDom.playerView.classList.remove("active");
  vDom.shelfView.classList.add("active");
  loadBooksFromDB();
}

function showPlayerView() {
  vDom.shelfView.classList.remove("active");
  vDom.playerView.classList.add("active");
}

// ===================================================
// 読書画面の起動とレンダリング
// ===================================================
function openBook(book) {
  clearPauseTimer();
  initAudioContextKeepAlive();
  viewerState.currentBook = book;
  viewerState.chatHistory = Array.isArray(book.chatHistory) ? [...book.chatHistory] : [];
  viewerState.corrections = new Set(Array.isArray(book.corrections) ? book.corrections : []);

  buildSentenceTimeOffsets(book);

  const resumeIndex = (typeof book.lastIndex === "number" && book.lastIndex >= 0 && book.lastIndex < book.sentences.length)
    ? book.lastIndex
    : 0;

  cleanupBlobUrls();
  for (const path in book.audioData) {
    viewerState.audioUrls.set(path, URL.createObjectURL(book.audioData[path]));
  }
  for (const path in book.imageData) {
    viewerState.imageUrls.set(path, URL.createObjectURL(book.imageData[path]));
  }

  vDom.bookNavTitle.textContent = book.title;
  vDom.bookNavAuthor.textContent = book.author || "未詳";

  if (vDom.bookNavCast) {
    if (book.character_name) {
      vDom.bookNavCast.textContent = `🎙️ ${book.character_name}`;
      vDom.bookNavCast.style.display = "inline-flex";
    } else {
      vDom.bookNavCast.style.display = "none";
    }
  }

  if (vDom.timeTotal) {
    vDom.timeTotal.textContent = formatDuration(viewerState.totalDuration);
  }

  renderBookInfoPanel(book);
  renderTextContent(book.sentences);
  updateCorrectionBadgeCount();
  applyCorrectionModeUI();
  applyIllustrationSettingUI();
  renderChatMessagesFromHistory();

  showPlayerView();
  playSentence(resumeIndex);
}

function buildSentenceTimeOffsets(book) {
  viewerState.sentenceOffsets = [];
  let accum = 0.0;

  const sentences = book.sentences || [];
  for (let i = 0; i < sentences.length; i++) {
    viewerState.sentenceOffsets.push(accum);
    const dur = typeof sentences[i].duration === "number" && sentences[i].duration > 0
      ? sentences[i].duration
      : Math.max(1.5, (sentences[i].reading_text || "").length * 0.18);
    accum += dur;
  }

  viewerState.totalDuration = typeof book.total_duration === "number" && book.total_duration > 0
    ? book.total_duration
    : accum;
}

function cleanupBlobUrls() {
  viewerState.audioUrls.forEach((url) => URL.revokeObjectURL(url));
  viewerState.audioUrls.clear();
  viewerState.imageUrls.forEach((url) => URL.revokeObjectURL(url));
  viewerState.imageUrls.clear();
}

// 本文レンダリング（縦書き物理エッジスペーサー注入により文字欠け根本根絶）
function renderTextContent(sentences) {
  vDom.textContent.innerHTML = "";

  // 1. スクロール開始端（縦書き右端）用 物理スペーサー
  const startSpacer = document.createElement("div");
  startSpacer.className = "v-edge-spacer";
  startSpacer.setAttribute("aria-hidden", "true");
  vDom.textContent.appendChild(startSpacer);

  // 2. センテンス要素の生成と配置
  sentences.forEach((s) => {
    const el = document.createElement("div");
    el.className = "viewer-sentence";
    el.id = `v-sentence-${s.index}`;
    if (viewerState.corrections.has(s.index)) {
      el.classList.add("has-correction");
    }

    el.innerHTML = `
      <div class="sentence-text-body">${s.display_text}</div>
      <button class="sentence-corr-btn ${viewerState.corrections.has(s.index) ? 'marked' : ''}" data-index="${s.index}" title="この文の読み方を校正候補にチェック">
        <span class="corr-icon">⚠️</span>
      </button>
    `;

    el.querySelector(".sentence-text-body").addEventListener("click", (e) => {
      e.stopPropagation();
      clearPauseTimer();
      playSentence(s.index);
    });

    el.querySelector(".sentence-corr-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSentenceCorrection(s.index);
    });

    vDom.textContent.appendChild(el);
  });

  // 3. スクロール終端（縦書き左端）用 物理スペーサー（ブラウザのpadding切り捨てバグをボックスモデルで完全防止）
  const endSpacer = document.createElement("div");
  endSpacer.className = "v-edge-spacer";
  endSpacer.setAttribute("aria-hidden", "true");
  vDom.textContent.appendChild(endSpacer);
}

async function toggleSentenceCorrection(index) {
  if (viewerState.corrections.has(index)) {
    viewerState.corrections.delete(index);
  } else {
    viewerState.corrections.add(index);
  }

  const el = document.getElementById(`v-sentence-${index}`);
  if (el) {
    el.classList.toggle("has-correction", viewerState.corrections.has(index));
    const btn = el.querySelector(".sentence-corr-btn");
    if (btn) btn.classList.toggle("marked", viewerState.corrections.has(index));
  }

  if (viewerState.currentBook) {
    viewerState.currentBook.corrections = Array.from(viewerState.corrections);
    await saveBookToDB(viewerState.currentBook);
  }

  updateCorrectionBadgeCount();
  if (vDom.chatCorrectionPanel && vDom.chatCorrectionPanel.classList.contains("active")) {
    renderCorrectionPanel();
  }
}

function updateCorrectionBadgeCount() {
  const count = viewerState.corrections.size;
  if (vDom.chatCorrectionCount) vDom.chatCorrectionCount.textContent = count;
  if (vDom.panelCorrectionCountBadge) vDom.panelCorrectionCountBadge.textContent = `${count} 箇所`;
}

function toggleOrientation() {
  viewerState.isVertical = !viewerState.isVertical;
  if (viewerState.isVertical) {
    vDom.textStage.classList.remove("horizontal");
    vDom.textStage.classList.add("vertical");
    if (vDom.orientationBtnText) vDom.orientationBtnText.textContent = "縦書き";
  } else {
    vDom.textStage.classList.remove("vertical");
    vDom.textStage.classList.add("horizontal");
    if (vDom.orientationBtnText) vDom.orientationBtnText.textContent = "横書き";
  }
  scrollToActiveSentence();
}

function showCharactersModal() {
  if (!vDom.charactersModal) return;
  exitImmersiveMode();
  renderCharactersModal(viewerState.currentBook);
  vDom.charactersModal.classList.add("active");
}

function hideCharactersModal() {
  if (vDom.charactersModal) {
    vDom.charactersModal.classList.remove("active");
  }
}

function renderCharactersModal(book) {
  if (!vDom.charactersGrid || !vDom.charactersEmptyState) return;

  const characters = (book && Array.isArray(book.characters)) ? book.characters : [];
  const era = (book && book.era_setting) ? book.era_setting.trim() : "";

  if (vDom.charactersEraBadge) {
    if (era) {
      vDom.charactersEraBadge.textContent = era;
      vDom.charactersEraBadge.style.display = "inline-block";
    } else {
      vDom.charactersEraBadge.style.display = "none";
    }
  }

  vDom.charactersGrid.innerHTML = "";

  if (characters.length === 0) {
    vDom.charactersEmptyState.style.display = "flex";
    return;
  }
  vDom.charactersEmptyState.style.display = "none";

  characters.forEach((charItem) => {
    const card = document.createElement("div");
    card.className = "character-cinema-card";

    let portraitHtml = "";
    const imgUrl = charItem.image_path ? viewerState.imageUrls.get(charItem.image_path) : "";

    if (imgUrl) {
      portraitHtml = `
        <div class="char-portrait-wrapper">
          <img src="${imgUrl}" alt="${escapeHtml(charItem.name)}" class="char-portrait-img">
          <div class="char-portrait-gradient"></div>
        </div>
      `;
    } else {
      portraitHtml = `
        <div class="char-portrait-placeholder">
          <span class="char-placeholder-icon">👤</span>
        </div>
      `;
    }

    const appearanceHtml = charItem.appearance_in_text
      ? `<div class="char-appearance-text"><strong>【本文描写】</strong> ${escapeHtml(charItem.appearance_in_text)}</div>`
      : "";

    card.innerHTML = `
      ${portraitHtml}
      <div class="char-info-container">
        <div class="char-header-row">
          <h4 class="char-name">${escapeHtml(charItem.name || "人物")}</h4>
        </div>
        ${charItem.role ? `<div class="char-role-text">${escapeHtml(charItem.role)}</div>` : ""}
        ${appearanceHtml}
      </div>
    `;

    vDom.charactersGrid.appendChild(card);
  });
}

function playSentence(index) {
  clearPauseTimer();
  const book = viewerState.currentBook;
  if (!book || index < 0 || index >= book.sentences.length) return;

  viewerState.currentIndex = index;
  const sentence = book.sentences[index];

  book.lastIndex = index;
  saveBookToDB(book).catch(() => {});

  document.querySelectorAll(".viewer-sentence.active-sentence").forEach((el) => {
    el.classList.remove("active-sentence");
  });
  const currentEl = document.getElementById(`v-sentence-${index}`);
  if (currentEl) {
    currentEl.classList.add("active-sentence");
    scrollToActiveSentence();
  }

  updateChapterBadge(sentence);
  updateSceneArtwork(sentence);
  updateStaticPlaybackProgress();

  const audioBlobUrl = viewerState.audioUrls.get(sentence.audio_path);
  if (audioBlobUrl) {
    vDom.audioPlayer.src = audioBlobUrl;
    vDom.audioPlayer.playbackRate = viewerState.playbackSpeed;
    vDom.audioPlayer.play().then(() => {
      setPlayState(true);
      requestWakeLock();
      updateMediaSessionMetadata();
    }).catch((e) => {
      console.warn("Auto-play prevented:", e);
      setPlayState(false);
    });
  } else {
    viewerState.pauseTimerId = setTimeout(() => {
      viewerState.pauseTimerId = null;
      if (viewerState.isPlaying) {
        playSentence(index + 1);
      }
    }, 2000);
  }
}

function updateChapterBadge(sentence) {
  if (!vDom.chapterBadge) return;
  const chapterText = (sentence && sentence.chapter) ? sentence.chapter.trim() : "";

  if (chapterText) {
    vDom.chapterBadge.textContent = `🔖 ${chapterText}`;
    vDom.chapterBadge.style.display = "inline-flex";
  } else {
    vDom.chapterBadge.style.display = "none";
  }
}

function updateStaticPlaybackProgress() {
  const currentBaseSec = viewerState.sentenceOffsets[viewerState.currentIndex] || 0.0;
  const totalSec = viewerState.totalDuration || 1.0;

  if (vDom.timeCurrent) {
    vDom.timeCurrent.textContent = formatDuration(currentBaseSec);
  }
  if (vDom.timeTotal) {
    vDom.timeTotal.textContent = formatDuration(totalSec);
  }

  const pct = Math.min(100, Math.max(0, (currentBaseSec / totalSec) * 100));
  if (vDom.playerProgressFill) {
    vDom.playerProgressFill.style.width = `${pct}%`;
  }
}

function updateRealtimePlaybackProgress() {
  if (!viewerState.isPlaying && vDom.audioPlayer.paused) return;

  const currentBaseSec = viewerState.sentenceOffsets[viewerState.currentIndex] || 0.0;
  const sentenceCurrentTime = vDom.audioPlayer.currentTime || 0.0;
  const totalElapsedSec = currentBaseSec + sentenceCurrentTime;
  const totalSec = viewerState.totalDuration || 1.0;

  if (vDom.timeCurrent) {
    vDom.timeCurrent.textContent = formatDuration(totalElapsedSec);
  }

  const pct = Math.min(100, Math.max(0, (totalElapsedSec / totalSec) * 100));
  if (vDom.playerProgressFill) {
    vDom.playerProgressFill.style.width = `${pct}%`;
  }
}

function updateSceneArtwork(sentence) {
  const book = viewerState.currentBook;
  let targetScene = null;

  for (let i = book.scenes.length - 1; i >= 0; i--) {
    if (sentence.index >= book.scenes[i].target_sentence_index) {
      targetScene = book.scenes[i];
      break;
    }
  }
  if (!targetScene && book.scenes.length > 0) {
    targetScene = book.scenes[0];
  }

  if (targetScene && targetScene.image_path) {
    const imgUrl = viewerState.imageUrls.get(targetScene.image_path);
    if (imgUrl && vDom.sceneImage.src !== imgUrl) {
      vDom.sceneImage.style.opacity = "0.2";
      setTimeout(() => {
        vDom.sceneImage.src = imgUrl;
        vDom.sceneImage.style.opacity = "1";
      }, 200);
      vDom.sceneCaption.textContent = targetScene.caption;
      vDom.sceneCaption.style.display = "block";
    }
  }
}

// 原点回帰：純粋な中央アライメントスクロール（小細工・スナップ計算を全廃し元通りの動作を復元）
function scrollToActiveSentence() {
  if (vDom.chatModal && vDom.chatModal.classList.contains("active")) return;
  if (vDom.charactersModal && vDom.charactersModal.classList.contains("active")) return;

  const el = document.getElementById(`v-sentence-${viewerState.currentIndex}`);
  const stage = vDom.textStage;
  if (!el || !stage) return;

  if (viewerState.isVertical) {
    // 縦書き：アクティブ文を画面中央へ自然にセンタリング
    // （Math.max によるゼロ潰しを全廃し、負の座標もそのまま伝達して確実にスクロールさせる）
    const stageWidth = stage.clientWidth;
    const elOffsetLeft = el.offsetLeft;
    const elWidth = el.offsetWidth;
    const targetLeft = elOffsetLeft - (stageWidth - elWidth) / 2;

    stage.scrollTo({ left: targetLeft, behavior: "smooth" });
  } else {
    // 横書き：アクティブ文を画面中央へ自然にセンタリング
    // （文字切れの原因だった余計なスナップ計算を完全排除し、文全体が必ず上下中央に美しく収まる）
    const stageHeight = stage.clientHeight;
    const elOffsetTop = el.offsetTop;
    const elHeight = el.offsetHeight;
    const targetTop = elOffsetTop - (stageHeight - elHeight) / 2;

    stage.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  }
}

function togglePlayPause() {
  initAudioContextKeepAlive();
  if (viewerState.isPlaying) {
    clearPauseTimer();
    vDom.audioPlayer.pause();
    setPlayState(false);
    releaseWakeLock();
  } else {
    vDom.audioPlayer.play().then(() => {
      setPlayState(true);
      requestWakeLock();
    }).catch(() => {
      if (viewerState.currentBook) {
        playSentence(viewerState.currentIndex);
      }
    });
  }
}

function setPlayState(playing) {
  viewerState.isPlaying = playing;
  if (playing) {
    vDom.playIcon.style.display = "none";
    vDom.pauseIcon.style.display = "block";
  } else {
    vDom.playIcon.style.display = "block";
    vDom.pauseIcon.style.display = "none";
  }
}

function stopPlayback() {
  clearPauseTimer();
  vDom.audioPlayer.pause();
  vDom.audioPlayer.currentTime = 0;
  setPlayState(false);
  releaseWakeLock();
}

function skipSentence(delta) {
  clearPauseTimer();
  const newIndex = viewerState.currentIndex + delta;
  if (viewerState.currentBook && newIndex >= 0 && newIndex < viewerState.currentBook.sentences.length) {
    playSentence(newIndex);
  }
}

function togglePlaybackSpeed() {
  const currentIdx = SPEED_OPTIONS.indexOf(viewerState.playbackSpeed);
  const nextIdx = (currentIdx + 1) % SPEED_OPTIONS.length;
  viewerState.playbackSpeed = SPEED_OPTIONS[nextIdx];
  vDom.speedToggleBtn.textContent = `${viewerState.playbackSpeed.toFixed(1)}x`;
  vDom.audioPlayer.playbackRate = viewerState.playbackSpeed;
}

function togglePauseInterval() {
  const currentIdx = PAUSE_OPTIONS.indexOf(viewerState.sentencePause);
  const nextIdx = (currentIdx + 1) % PAUSE_OPTIONS.length;
  viewerState.sentencePause = PAUSE_OPTIONS[nextIdx];
  if (vDom.pauseToggleBtn) {
    vDom.pauseToggleBtn.textContent = `間 ${viewerState.sentencePause.toFixed(1)}s`;
  }
}

function handleProgressClick(e) {
  if (!viewerState.currentBook) return;
  clearPauseTimer();
  const rect = vDom.progressWrapper.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const ratio = Math.max(0, Math.min(1, clickX / rect.width));

  const targetTimeSec = ratio * viewerState.totalDuration;
  let targetIndex = 0;

  for (let i = viewerState.sentenceOffsets.length - 1; i >= 0; i--) {
    if (targetTimeSec >= viewerState.sentenceOffsets[i]) {
      targetIndex = i;
      break;
    }
  }

  playSentence(targetIndex);
}

function setupMediaSession() {
  if (!("mediaSession" in navigator)) return;

  navigator.mediaSession.setActionHandler("play", () => togglePlayPause());
  navigator.mediaSession.setActionHandler("pause", () => togglePlayPause());
  navigator.mediaSession.setActionHandler("previoustrack", () => skipSentence(-1));
  navigator.mediaSession.setActionHandler("nexttrack", () => skipSentence(1));
}

function updateMediaSessionMetadata() {
  if (!("mediaSession" in navigator) || !viewerState.currentBook) return;

  const b = viewerState.currentBook;
  const currentImg = vDom.sceneImage.src || "";
  const artistText = b.character_name ? `${b.author} (朗読: ${b.character_name})` : b.author;

  navigator.mediaSession.metadata = new MediaMetadata({
    title: b.title,
    artist: artistText,
    album: "青空文庫 極上朗読シネマ",
    artwork: currentImg ? [{ src: currentImg, sizes: "768x432", type: "image/jpeg" }] : []
  });
}

function renderBookInfoPanel(book) {
  if (!vDom.chatBookInfoPanel) return;

  vDom.infoPanelTitle.textContent = book.title;

  const narratorPart = book.character_name ? ` ／ 🎙️ 朗読: ${escapeHtml(book.character_name)}` : "";
  vDom.infoPanelAuthor.textContent = `${book.author} 著${narratorPart}`;

  const totalMin = Math.max(1, Math.round(viewerState.totalDuration / 60));
  vDom.infoPanelStats.innerHTML = `
    <span>全 <strong>${book.sentences.length}</strong> 文</span> | 
    <span>挿絵 <strong>${book.scenes.length}</strong> 場面</span> | 
    <span>総朗読 <strong>${formatDuration(viewerState.totalDuration)}</strong> (約${totalMin}分)</span>
  `;

  vDom.infoPanelScenesList.innerHTML = "";
  book.scenes.forEach((sc, idx) => {
    const item = document.createElement("div");
    item.className = "scene-info-item";
    item.innerHTML = `
      <span class="scene-tag">第${idx + 1}景</span>
      <span class="scene-cap">${escapeHtml(sc.caption || "情景")}</span>
    `;
    vDom.infoPanelScenesList.appendChild(item);
  });
}

function toggleBookInfoPanel() {
  if (vDom.chatBookInfoPanel) {
    vDom.chatBookInfoPanel.classList.toggle("active");
    if (vDom.chatCorrectionPanel) vDom.chatCorrectionPanel.classList.remove("active");
  }
}

function toggleCorrectionPanel() {
  if (!vDom.chatCorrectionPanel) return;
  const isActive = vDom.chatCorrectionPanel.classList.toggle("active");
  if (vDom.chatBookInfoPanel) vDom.chatBookInfoPanel.classList.remove("active");
  if (isActive) {
    renderCorrectionPanel();
  }
}

function renderCorrectionPanel() {
  if (!vDom.correctionItemsList || !viewerState.currentBook) return;

  const book = viewerState.currentBook;
  const sortedIndices = Array.from(viewerState.corrections).sort((a, b) => a - b);
  updateCorrectionBadgeCount();

  vDom.correctionItemsList.innerHTML = "";
  if (sortedIndices.length === 0) {
    vDom.correctionItemsList.innerHTML = '<div class="correction-empty-notice">現在チェックされた校正候補はありません。<br>校正モードで「⚠️」ボタンを押すとここに蓄積されます。</div>';
    return;
  }

  sortedIndices.forEach((idx) => {
    const s = book.sentences[idx];
    if (!s) return;

    const item = document.createElement("div");
    item.className = "correction-item-card";
    item.innerHTML = `
      <div class="correction-item-header">
        <span class="corr-item-index">#${s.index + 1}</span>
        <button class="corr-item-del-btn" data-index="${s.index}" title="校正マークを解除">&times;</button>
      </div>
      <div class="correction-item-orig">${s.display_text}</div>
      <div class="correction-item-reading">現状読み: <code>${escapeHtml(s.reading_text)}</code></div>
    `;

    item.querySelector(".corr-item-del-btn").addEventListener("click", () => {
      toggleSentenceCorrection(s.index);
    });

    vDom.correctionItemsList.appendChild(item);
  });
}

function exportCorrectionsToJSON() {
  const book = viewerState.currentBook;
  if (!book || viewerState.corrections.size === 0) {
    alert("書き出す校正候補がありません。");
    return;
  }

  const sortedIndices = Array.from(viewerState.corrections).sort((a, b) => a - b);
  const candidateItems = sortedIndices.map((idx) => {
    const s = book.sentences[idx];
    return {
      index: s.index,
      display_text: s.display_text,
      clean_text: s.display_text.replace(/<[^>]+>/g, "").trim(),
      reading_text: s.reading_text
    };
  });

  const exportData = {
    generator: "AozoraCinemaViewer Mobile",
    exported_at: new Date().toISOString(),
    title: book.title,
    author: book.author,
    character_name: book.character_name || "",
    total_candidates: candidateItems.length,
    candidates: candidateItems
  };

  const jsonStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `correction_${escapeHtml(book.title)}_${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function copyCorrectionReportText() {
  const book = viewerState.currentBook;
  if (!book || viewerState.corrections.size === 0) {
    alert("コピーする校正候補がありません。");
    return;
  }

  const sortedIndices = Array.from(viewerState.corrections).sort((a, b) => a - b);
  const narratorInfo = book.character_name ? ` (朗読: 🎙️ ${book.character_name})` : "";
  const header = `【朗読校正レポート】『${book.title}』（${book.author} 著${narratorInfo}）\nチェック日時: ${new Date().toLocaleString()}\n全 ${sortedIndices.length} 箇所の要検証文\n----------------------------------------\n\n`;

  const body = sortedIndices.map((idx) => {
    const s = book.sentences[idx];
    const clean = s.display_text.replace(/<[^>]+>/g, "").trim();
    return `・#${s.index + 1} 「${clean}」\n  [現状読み]: ${s.reading_text}\n`;
  }).join("\n");

  const fullText = header + body;
  navigator.clipboard.writeText(fullText).then(() => {
    alert("校正レポートをクリップボードにコピーしました！\nPCへ送ってスタジオの検証にご活用ください。");
  }).catch(() => {
    alert("コピーに失敗しました。");
  });
}

function showChatModal(autoTrigger = false) {
  vDom.chatModal.classList.add("active");
  updateCorrectionBadgeCount();
  if (autoTrigger && viewerState.chatHistory.length === 0) {
    sendGeminiGreeting();
  }
}

function hideChatModal() {
  vDom.chatModal.classList.remove("active");
  if (vDom.chatBookInfoPanel) {
    vDom.chatBookInfoPanel.classList.remove("active");
  }
  if (vDom.chatCorrectionPanel) {
    vDom.chatCorrectionPanel.classList.remove("active");
  }
  if (vDom.chatInputArea) {
    vDom.chatInputArea.style.transform = "translateY(0px)";
  }
  scrollToActiveSentence();
}

async function sendGeminiGreeting() {
  const book = viewerState.currentBook;
  if (!book) return;

  const greetingMsg = `『${book.title}』（${book.author} 作）の読了、誠にお疲れ様でした。\n\n物語の結末や登場人物の生き方について、あなたはどう感じられましたか？\n下のクイックボタン（**登場人物の整理**や**3分あらすじ**など）からもワンタップでお話しいただけます。`;
  appendAndSaveChatMessage("ai", greetingMsg);
}

function renderChatMessagesFromHistory() {
  vDom.chatMessages.innerHTML = "";
  if (viewerState.chatHistory.length === 0) {
    const welcome = `名作文学『${viewerState.currentBook ? escapeHtml(viewerState.currentBook.title) : ""}』へようこそ。\nこの作品の考察、登場人物の心理、時代背景など、何でも自由にお話しください。`;
    const el = document.createElement("div");
    el.className = "chat-msg ai-msg";
    el.innerHTML = renderMarkdownToHtml(welcome);
    vDom.chatMessages.appendChild(el);
  } else {
    viewerState.chatHistory.forEach((msg) => {
      const el = document.createElement("div");
      el.className = `chat-msg ${msg.sender}-msg`;
      el.innerHTML = msg.sender === "ai" ? renderMarkdownToHtml(msg.text) : escapeHtml(msg.text).replace(/\n/g, "<br>");
      vDom.chatMessages.appendChild(el);
    });
  }
  vDom.chatMessages.scrollTop = vDom.chatMessages.scrollHeight;
}

async function handleQuickChipAction(type) {
  const book = viewerState.currentBook;
  if (!book) return;

  let queryLabel = "";
  let queryPrompt = "";

  if (type === "characters") {
    queryLabel = "👥 主な登場人物と関係性を整理してください。";
    queryPrompt = `この名作『${book.title}』に登場する主要人物の性格、立場、人物相関図を、箇条書き（- ）と太字（**）を使って分かりやすく構造化して整理・解説してください。`;
  } else if (type === "synopsis") {
    queryLabel = "📖 物語の要約（3分あらすじ）を教えてください。";
    queryPrompt = `この名作『${book.title}』の物語の発端・劇的な展開・結末を、3分で深く理解できるように、要点を太字で強調しながら情景豊かに要約してください。`;
  } else if (type === "historical") {
    queryLabel = "⏳ 作品の時代背景や当時の風俗について解説してください。";
    queryPrompt = `この名作『${book.title}』が執筆された時代、または舞台となった時代の歴史的背景、当時の人々の倫理観や風俗文化について、作品の理解が深まるよう詳しく解説してください。`;
  } else if (type === "theme") {
    queryLabel = "💡 著者が込めた深層心理や哲学的テーマは何ですか？";
    queryPrompt = `この名作『${book.title}』を通じて、著者『${book.author}』が読者に問いかけたかった本質的なテーマ、人間の心理の深淵、象徴的なメッセージについて深く考察してください。`;
  }

  await executeChatPipeline(queryLabel, queryPrompt);
}

async function handleChatSend() {
  const userText = vDom.chatInput.value.trim();
  if (!userText) return;

  vDom.chatInput.value = "";
  await executeChatPipeline(userText, userText);
}

async function executeChatPipeline(displayUserText, systemQueryPrompt) {
  const savedApiKey = localStorage.getItem("aozora_gemini_api_key") || "";
  appendAndSaveChatMessage("user", displayUserText);

  if (!savedApiKey) {
    appendAndSaveChatMessage(
      "ai",
      "※Gemini APIキーが設定されていません。\n本棚画面右上の「⚙️（設定）」アイコンからAPIキーを登録すると、文学サロン（読後ディスカッション・登場人物整理・あらすじ等）がすぐにご利用いただけます。"
    );
    return;
  }

  const thinkingId = appendTempThinkingMessage();

  try {
    const book = viewerState.currentBook;
    const prompt = `
あなたは文学の深い造詣を持つ、親切で知性豊かな文学サロンの案内人・読書パートナーです。
読者は名作文学『${book.title}』（${book.author} 著、全${book.sentences.length}文）を朗読シネマで鑑賞しています。

読者の以下の発言・リクエストに対して、作品のテーマ、時代背景、登場人物の心理に寄り添いながら、美しく味わい深い日本語で返答してください。

【出力フォーマット・完結性の厳格ルール】
1. スマホ画面で快適に読めるよう、段落ごとに必ず空行を1行空けてください。
2. 重要なキーワードや登場人物名は **太字** で強調してください。
3. 項目や要点は - 箇条書き を用いて美しく整理してください。
4. 批評家としての上から目線ではなく、文学を愛する良き対話相手として丁寧かつ知的に語りかけてください。
5. 【重要・完全完結義務】思考がどれほど深まっても、必ず指定出力枠内で美しい結論・結びの一文まで完結させてください。絶対に文の途中や思考の途中で切断されたまま出力を終了してはなりません。

読者のリクエスト:
${systemQueryPrompt}
`;

    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
    let aiResponse = "";
    let lastError = null;

    for (const m of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${savedApiKey}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      try {
        const resp = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 2500
            }
          })
        });

        clearTimeout(timeoutId);

        if (resp.ok) {
          const resJson = await resp.json();
          if (resJson.candidates && resJson.candidates.length > 0 && resJson.candidates[0].content) {
            aiResponse = resJson.candidates[0].content.parts[0].text || "";
            if (aiResponse.trim().length > 0) {
              break;
            }
          }
        } else {
          lastError = new Error(`HTTP ${resp.status}`);
        }
      } catch (e) {
        clearTimeout(timeoutId);
        lastError = e;
        continue;
      }
    }

    removeTempThinkingMessage(thinkingId);

    const finalText = aiResponse || (lastError ? `通信が混雑しています。少し時間をおいてもう一度お試しください。（${lastError.message}）` : "通信に失敗しました。もう一度お試しください。");
    appendAndSaveChatMessage("ai", finalText);

  } catch (err) {
    removeTempThinkingMessage(thinkingId);
    appendAndSaveChatMessage("ai", "対話エラーが発生しました: " + err.message);
  }
}

function appendAndSaveChatMessage(sender, text) {
  const msgObj = { sender, text, timestamp: Date.now() };
  viewerState.chatHistory.push(msgObj);

  if (viewerState.currentBook) {
    viewerState.currentBook.chatHistory = viewerState.chatHistory;
    saveBookToDB(viewerState.currentBook).catch(() => {});
  }

  const el = document.createElement("div");
  el.className = `chat-msg ${sender}-msg`;
  el.innerHTML = sender === "ai" ? renderMarkdownToHtml(text) : escapeHtml(text).replace(/\n/g, "<br>");
  vDom.chatMessages.appendChild(el);
  vDom.chatMessages.scrollTop = vDom.chatMessages.scrollHeight;
}

function appendTempThinkingMessage() {
  const tempId = `temp_thinking_${Date.now()}`;
  const el = document.createElement("div");
  el.className = "chat-msg ai-msg";
  el.id = tempId;
  el.textContent = "思考中...";
  vDom.chatMessages.appendChild(el);
  vDom.chatMessages.scrollTop = vDom.chatMessages.scrollHeight;
  return tempId;
}

function removeTempThinkingMessage(tempId) {
  const el = document.getElementById(tempId);
  if (el) el.remove();
}

function handleCopyChatLog() {
  if (viewerState.chatHistory.length === 0) {
    alert("コピーする対話履歴がまだありません。");
    return;
  }

  const book = viewerState.currentBook;
  const header = `【読書ノート】『${book.title}』（${book.author} 著） 文学サロン対話記録\n記録日時: ${new Date().toLocaleString()}\n----------------------------------------\n\n`;
  const body = viewerState.chatHistory.map((m) => {
    const role = m.sender === "user" ? "【読者】" : "【文学サロン】";
    return `${role}\n${m.text}\n`;
  }).join("\n");

  const fullText = header + body;
  navigator.clipboard.writeText(fullText).then(() => {
    alert("対話記録をクリップボードにコピーしました！\nメモ帳などにそのまま貼り付けて保存できます。");
  }).catch(() => {
    alert("クリップボードへのコピーに失敗しました。");
  });
}

async function handleClearChatLog() {
  if (viewerState.chatHistory.length === 0) return;
  const ok = confirm("この作品の対話履歴（読書ノート）をすべて消去して初期化しますか？");
  if (!ok) return;

  viewerState.chatHistory = [];
  if (viewerState.currentBook) {
    viewerState.currentBook.chatHistory = [];
    await saveBookToDB(viewerState.currentBook);
  }
  renderChatMessagesFromHistory();
}

function renderMarkdownToHtml(markdown) {
  if (!markdown) return "";

  let safe = escapeHtml(markdown);

  safe = safe.replace(/^### (.*$)/gim, "<h4>$1</h4>");
  safe = safe.replace(/^#### (.*$)/gim, "<h4>$1</h4>");
  safe = safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

  const lines = safe.split(/\r?\n/);
  let html = "";
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      html += `<li>${line.substring(2)}</li>`;
    } else {
      if (inList) {
        html += "</ul>";
        inList = false;
      }

      if (line === "") {
        continue;
      } else if (line.startsWith("<h4>")) {
        html += line;
      } else {
        html += `<p>${line}</p>`;
      }
    }
  }

  if (inList) {
    html += "</ul>";
  }

  return html;
}

function json_parse_safe(str) {
  try {
    return JSON.parse(str);
  } catch (e) {
    return {};
  }
}

function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}