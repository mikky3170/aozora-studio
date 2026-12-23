// [稼働Ver 作業版 Rev.5] 局所スクロール刷新・しおり自動レジューム・WakeLock・バックグラウンド連続再生・5書体＆サイズパレット・VisualViewport追従統合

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
  audioUrls: new Map(),
  imageUrls: new Map(),
  chatHistory: [], // 対話履歴 [{ sender, text, timestamp }]
  wakeLock: null, // Screen Wake Lock
  audioCtx: null, // Web Audio Context (バックグラウンド連続再生キープアライブ用)
  currentFont: "shippori",
  currentSize: "medium"
};

const SPEED_OPTIONS = [0.8, 1.0, 1.25, 1.5];
const PAUSE_OPTIONS = [0.0, 0.3, 0.6, 1.0, 1.5];

// DOM要素参照
const vDom = {
  shelfVerBadge: document.getElementById("shelfVerBadge"),
  shelfView: document.getElementById("shelfView"),
  playerView: document.getElementById("playerView"),
  importBtn: document.getElementById("importBtn"),
  settingsBtn: document.getElementById("settingsBtn"),
  zipFileInput: document.getElementById("zipFileInput"),
  shelfEmptyState: document.getElementById("shelfEmptyState"),
  bookGrid: document.getElementById("bookGrid"),
  backToShelfBtn: document.getElementById("backToShelfBtn"),
  bookNavTitle: document.getElementById("bookNavTitle"),
  bookNavAuthor: document.getElementById("bookNavAuthor"),
  textSettingsBtn: document.getElementById("textSettingsBtn"),
  toggleOrientationBtn: document.getElementById("toggleOrientationBtn"),
  textSettingsPopover: document.getElementById("textSettingsPopover"),
  closeTextSettingsBtn: document.getElementById("closeTextSettingsBtn"),
  cinemaStage: document.getElementById("cinemaStage"),
  sceneImage: document.getElementById("sceneImage"),
  sceneCaption: document.getElementById("sceneCaption"),
  textStage: document.getElementById("textStage"),
  textContent: document.getElementById("textContent"),
  progressWrapper: document.getElementById("progressWrapper"),
  playerProgressFill: document.getElementById("playerProgressFill"),
  currentSentenceNum: document.getElementById("currentSentenceNum"),
  totalSentenceNum: document.getElementById("totalSentenceNum"),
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
  chatCloseBtn: document.getElementById("chatCloseBtn"),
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
  initTypographySettings();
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
      vDom.shelfVerBadge.textContent = "v1.3.0";
    }
  }
}

// 読書設定（フォント・サイズ）の初期化と復元
function initTypographySettings() {
  const savedFont = localStorage.getItem("aozora_viewer_font") || "shippori";
  const savedSize = localStorage.getItem("aozora_viewer_size") || "medium";
  applyTypography(savedFont, savedSize);
}

function applyTypography(font, size) {
  viewerState.currentFont = font;
  viewerState.currentSize = size;
  localStorage.setItem("aozora_viewer_font", font);
  localStorage.setItem("aozora_viewer_size", size);

  // body クラスの更新
  document.body.classList.remove("font-shippori", "font-noto-serif", "font-klee", "font-zen-maru", "font-noto-sans");
  document.body.classList.add(`font-${font}`);

  document.body.classList.remove("size-small", "size-medium", "size-large", "size-xlarge");
  document.body.classList.add(`size-${size}`);

  // パレットのactive状態更新
  document.querySelectorAll(".font-item-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-font") === font);
  });
  document.querySelectorAll(".size-pill-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-size") === size);
  });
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
// イベントリスナー
// ===================================================
function setupEventListeners() {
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

  // 読書設定パレット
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

  // フォント・サイズ選択イベント
  document.querySelectorAll(".font-item-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const font = btn.getAttribute("data-font");
      applyTypography(font, viewerState.currentSize);
    });
  });
  document.querySelectorAll(".size-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const size = btn.getAttribute("data-size");
      applyTypography(viewerState.currentFont, size);
    });
  });

  // プレイヤーから本棚へ戻る
  vDom.backToShelfBtn.addEventListener("click", () => {
    stopPlayback();
    showShelfView();
  });

  vDom.toggleOrientationBtn.addEventListener("click", toggleOrientation);

  vDom.playPauseBtn.addEventListener("click", togglePlayPause);
  vDom.prevSentenceBtn.addEventListener("click", () => skipSentence(-1));
  vDom.nextSentenceBtn.addEventListener("click", () => skipSentence(1));

  vDom.speedToggleBtn.addEventListener("click", togglePlaybackSpeed);
  if (vDom.pauseToggleBtn) {
    vDom.pauseToggleBtn.addEventListener("click", togglePauseInterval);
  }

  vDom.progressWrapper.addEventListener("click", handleProgressClick);

  // 1文の音声が終了した時のイベント（画面消灯時でも止まらない連続再生ロジック）
  vDom.audioPlayer.addEventListener("ended", () => {
    clearPauseTimer();

    if (viewerState.currentIndex + 1 < viewerState.currentBook.sentences.length) {
      const pauseMs = Math.round(viewerState.sentencePause * 1000);

      if (pauseMs > 0) {
        // バックグラウンドでも動作を維持するためタイマー待機
        viewerState.pauseTimerId = setTimeout(() => {
          viewerState.pauseTimerId = null;
          if (viewerState.isPlaying) {
            playSentence(viewerState.currentIndex + 1);
          }
        }, pauseMs);
      } else {
        // 0秒間隔時は同期的に即座に次へ遷移（iOS Safariバックグラウンド完全維持）
        playSentence(viewerState.currentIndex + 1);
      }
    } else {
      stopPlayback();
      showChatModal(true);
    }
  });

  // 文学サロン（チャット）の操作
  vDom.chatTriggerBtn.addEventListener("click", () => showChatModal(false));
  if (vDom.chatBackBtn) {
    vDom.chatBackBtn.addEventListener("click", hideChatModal);
  }
  vDom.chatCloseBtn.addEventListener("click", hideChatModal);
  vDom.chatSendBtn.addEventListener("click", () => handleChatSend());
  vDom.chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleChatSend();
  });

  // 作品カルテトグル
  if (vDom.chatInfoBtn) {
    vDom.chatInfoBtn.addEventListener("click", toggleBookInfoPanel);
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

// 読書設定パレットの開閉
function openTextSettings() {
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
      // ソフトウェアキーボード表示時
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

    for (const s of meta.sentences) {
      if (s.audio_path && zip.file(s.audio_path)) {
        const audioBlob = await zip.file(s.audio_path).async("blob");
        audioDataMap[s.audio_path] = audioBlob;
      }
    }

    for (const sc of meta.scenes) {
      if (sc.image_path && zip.file(sc.image_path)) {
        const imgBlob = await zip.file(sc.image_path).async("blob");
        imageDataMap[sc.image_path] = imgBlob;
      }
    }

    let coverBlob = null;
    if (meta.scenes.length > 0 && meta.scenes[0].image_path) {
      coverBlob = imageDataMap[meta.scenes[0].image_path] || null;
    }

    const bookRecord = {
      id: bookId,
      title: meta.title,
      author: meta.author,
      total_sentences: meta.total_sentences,
      sentences: meta.sentences,
      scenes: meta.scenes,
      audioData: audioDataMap,
      imageData: imageDataMap,
      coverBlob: coverBlob,
      lastIndex: 0, // しおり（前回読んだ位置）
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
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
      </svg>
      <span>本を追加 (.zip)</span>
    `;
    vDom.zipFileInput.value = "";
  }
}

// ===================================================
// 本棚画面の管理（しおり読了率・削除）
// ===================================================
async function loadBooksFromDB() {
  viewerState.books = await getAllBooksFromDB();
  renderShelf();
}

function renderShelf() {
  vDom.bookGrid.innerHTML = "";
  if (viewerState.books.length === 0) {
    vDom.shelfEmptyState.style.display = "block";
    return;
  }

  vDom.shelfEmptyState.style.display = "none";
  viewerState.books.forEach((b) => {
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
        <div class="book-card-footer">
          <span class="book-card-author">${escapeHtml(b.author)}</span>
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
    vDom.bookGrid.appendChild(card);
  });
}

async function handleDeleteBook(id, title) {
  const confirmed = confirm(`『${title}』を本棚から完全に削除しますか？\n（音声・挿絵・読書ノートも安全に消去されます）`);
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
  vDom.playerView.classList.remove("active");
  vDom.shelfView.classList.add("active");
  loadBooksFromDB(); // しおり読了率の最新化
}

function showPlayerView() {
  vDom.shelfView.classList.remove("active");
  vDom.playerView.classList.add("active");
}

// ===================================================
// 読書画面の起動とレンダリング（しおりレジューム機能）
// ===================================================
function openBook(book) {
  clearPauseTimer();
  initAudioContextKeepAlive();
  viewerState.currentBook = book;
  viewerState.chatHistory = Array.isArray(book.chatHistory) ? [...book.chatHistory] : [];

  // しおり位置の復元（前回読んだ位置があればそこから再開）
  const resumeIndex = (typeof book.lastIndex === "number" && book.lastIndex >= 0 && book.lastIndex < book.sentences.length)
    ? book.lastIndex
    : 0;

  // メモリ内 Blob URL の構築
  cleanupBlobUrls();
  for (const path in book.audioData) {
    viewerState.audioUrls.set(path, URL.createObjectURL(book.audioData[path]));
  }
  for (const path in book.imageData) {
    viewerState.imageUrls.set(path, URL.createObjectURL(book.imageData[path]));
  }

  // ナビゲーション表示更新
  vDom.bookNavTitle.textContent = book.title;
  vDom.bookNavAuthor.textContent = book.author;
  vDom.totalSentenceNum.textContent = `/ ${book.sentences.length}文`;

  // 作品カルテ構築
  renderBookInfoPanel(book);

  // 本文センテンス描画
  renderTextContent(book.sentences);

  // 読後対話履歴の描画
  renderChatMessagesFromHistory();

  showPlayerView();
  playSentence(resumeIndex);
}

function cleanupBlobUrls() {
  viewerState.audioUrls.forEach((url) => URL.revokeObjectURL(url));
  viewerState.audioUrls.clear();
  viewerState.imageUrls.forEach((url) => URL.revokeObjectURL(url));
  viewerState.imageUrls.clear();
}

function renderTextContent(sentences) {
  vDom.textContent.innerHTML = "";
  sentences.forEach((s) => {
    const el = document.createElement("div");
    el.className = "viewer-sentence";
    el.id = `v-sentence-${s.index}`;
    el.innerHTML = s.display_text;
    el.addEventListener("click", () => {
      clearPauseTimer();
      playSentence(s.index);
    });
    vDom.textContent.appendChild(el);
  });
}

// 縦読み・横読みのトグル
function toggleOrientation() {
  viewerState.isVertical = !viewerState.isVertical;
  if (viewerState.isVertical) {
    vDom.textStage.classList.remove("horizontal");
    vDom.textStage.classList.add("vertical");
    vDom.toggleOrientationBtn.textContent = "横";
  } else {
    vDom.textStage.classList.remove("vertical");
    vDom.textStage.classList.add("horizontal");
    vDom.toggleOrientationBtn.textContent = "縦";
  }
  scrollToActiveSentence();
}

// ===================================================
// 再生制御コア（局所スクロール＆しおり自動記憶）
// ===================================================
function playSentence(index) {
  clearPauseTimer();
  const book = viewerState.currentBook;
  if (!book || index < 0 || index >= book.sentences.length) return;

  viewerState.currentIndex = index;
  const sentence = book.sentences[index];

  // しおり（現在位置）をIndexedDBに自動更新
  book.lastIndex = index;
  saveBookToDB(book).catch(() => {});

  // ハイライトの更新
  document.querySelectorAll(".viewer-sentence.active-sentence").forEach((el) => {
    el.classList.remove("active-sentence");
  });
  const currentEl = document.getElementById(`v-sentence-${index}`);
  if (currentEl) {
    currentEl.classList.add("active-sentence");
    // 純粋な局所コンテナスクロール（scrollIntoViewの暴走を完全阻止）
    scrollToActiveSentence();
  }

  // 挿絵の更新
  updateSceneArtwork(sentence);

  // プログレスバー更新
  const pct = ((index + 1) / book.sentences.length) * 100;
  vDom.playerProgressFill.style.width = `${pct}%`;
  vDom.currentSentenceNum.textContent = `#${index + 1}`;

  // 音声の再生
  const audioBlobUrl = viewerState.audioUrls.get(sentence.audio_path);
  if (audioBlobUrl) {
    vDom.audioPlayer.src = audioBlobUrl;
    vDom.audioPlayer.playbackRate = viewerState.playbackSpeed;
    vDom.audioPlayer.play().then(() => {
      setPlayState(true);
      requestWakeLock(); // 再生中の画面スリープ防止を要求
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

// 【局所スクロール刷新】window/bodyを1pxも巻き込まない純粋な親コンテナ計算
function scrollToActiveSentence() {
  // 文学サロン（チャット）が開いている最中は本文スクロールを完全スキップ
  if (vDom.chatModal && vDom.chatModal.classList.contains("active")) {
    return;
  }

  const el = document.getElementById(`v-sentence-${viewerState.currentIndex}`);
  const stage = vDom.textStage;
  if (!el || !stage) return;

  if (viewerState.isVertical) {
    // 縦書きモード（横スクロール）
    const stageWidth = stage.clientWidth;
    const elOffsetLeft = el.offsetLeft;
    const elWidth = el.offsetWidth;
    const targetScrollLeft = elOffsetLeft - (stageWidth / 2) + (elWidth / 2);
    stage.scrollTo({ left: targetScrollLeft, behavior: "smooth" });
  } else {
    // 横書きモード（縦スクロール）
    const stageHeight = stage.clientHeight;
    const elOffsetTop = el.offsetTop;
    const elHeight = el.offsetHeight;
    const targetScrollTop = elOffsetTop - (stageHeight / 2) + (elHeight / 2);
    stage.scrollTo({ top: targetScrollTop, behavior: "smooth" });
  }
}

function togglePlayPause() {
  initAudioContextKeepAlive();
  if (viewerState.isPlaying) {
    clearPauseTimer();
    vDom.audioPlayer.pause();
    setPlayState(false);
    releaseWakeLock(); // 一時停止時はスリープ防止解除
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
  const targetIndex = Math.floor(ratio * viewerState.currentBook.sentences.length);
  playSentence(targetIndex);
}

// ===================================================
// バックグラウンド・ロック画面再生（MediaSession API）
// ===================================================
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

  navigator.mediaSession.metadata = new MediaMetadata({
    title: b.title,
    artist: b.author,
    album: "青空文庫 極上朗読シネマ",
    artwork: currentImg ? [{ src: currentImg, sizes: "768x432", type: "image/jpeg" }] : []
  });
}

// ===================================================
// 作品カルテ（基本情報オーバーレイ）
// ===================================================
function renderBookInfoPanel(book) {
  if (!vDom.chatBookInfoPanel) return;

  vDom.infoPanelTitle.textContent = book.title;
  vDom.infoPanelAuthor.textContent = `${book.author} 著`;

  const estMinutes = Math.max(1, Math.round((book.sentences.length * 6) / 60));
  vDom.infoPanelStats.innerHTML = `
    <span>全 <strong>${book.sentences.length}</strong> 文</span> | 
    <span>挿絵 <strong>${book.scenes.length}</strong> 場面</span> | 
    <span>朗読 約 <strong>${estMinutes}</strong> 分</span>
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
  }
}

// ===================================================
// 読後知的ディスカッション（文学サロン＆読書ノート）
// ===================================================
function showChatModal(autoTrigger = false) {
  vDom.chatModal.classList.add("active");
  if (autoTrigger && viewerState.chatHistory.length === 0) {
    sendGeminiGreeting();
  }
}

function hideChatModal() {
  vDom.chatModal.classList.remove("active");
  if (vDom.chatBookInfoPanel) {
    vDom.chatBookInfoPanel.classList.remove("active");
  }
  if (vDom.chatInputArea) {
    vDom.chatInputArea.style.transform = "translateY(0px)";
  }
  // 閉じた際に本文ハイライト位置を正しく復元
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

// クイック分析アクション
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

// Gemini API対話パイプライン（厳格固定モデルのみ使用）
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

【出力フォーマットの厳格ルール】
1. スマホ画面で快適に読めるよう、段落ごとに必ず空行を1行空けてください。
2. 重要なキーワードや登場人物名は **太字** で強調してください。
3. 項目や要点は - 箇条書き を用いて美しく整理してください。
4. 批評家としての上から目線ではなく、文学を愛する良き対話相手として丁寧かつ知的に語りかけてください。

読者のリクエスト:
${systemQueryPrompt}
`;

    // 厳格指定固定モデル（第1優先: gemini-3.5-flash-lite / 第2優先: gemini-flash-lite-latest）
    const models = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
    let aiResponse = "";

    for (const m of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${savedApiKey}`;
      try {
        const resp = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.7 }
          })
        });
        if (resp.ok) {
          const resJson = await resp.json();
          aiResponse = resJson.candidates[0].content.parts[0].text;
          break;
        }
      } catch (e) {
        continue;
      }
    }

    removeTempThinkingMessage(thinkingId);

    const finalText = aiResponse || "通信に失敗しました。時間をおいてもう一度お試しください。";
    appendAndSaveChatMessage("ai", finalText);

  } catch (err) {
    removeTempThinkingMessage(thinkingId);
    appendAndSaveChatMessage("ai", "対話エラーが発生しました: " + err.message);
  }
}

// 対話メッセージ追加＆IndexedDB永続化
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

// 読書ノート（対話ログコピー）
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

// 対話履歴リセット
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

// 美しい文学Markdownレンダラー（XSSエスケープ済み）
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

// 安全なJSONパース
function json_parse_safe(str) {
  try {
    return JSON.parse(str);
  } catch (e) {
    return {};
  }
}

// XSS防止エスケープ
function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}