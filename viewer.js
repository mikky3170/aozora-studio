// [稼働Ver 作業版 Rev.3] 設定モーダル制御・Gemini APIキー端末内永続化＆読後対話即時連動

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
  chatHistory: []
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
  toggleOrientationBtn: document.getElementById("toggleOrientationBtn"),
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
  chatCloseBtn: document.getElementById("chatCloseBtn"),
  chatMessages: document.getElementById("chatMessages"),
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
  await initIndexedDB();
  setupEventListeners();
  setupMediaSession();
  await loadBooksFromDB();
});

// バージョン表示の初期化（version.jsから取得）
function initViewerVersion() {
  if (vDom.shelfVerBadge) {
    if (window.APP_VERSION_CONFIG) {
      vDom.shelfVerBadge.textContent = window.APP_VERSION_CONFIG.systemVersion;
    } else {
      vDom.shelfVerBadge.textContent = "v1.0.0";
    }
  }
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

  // 1文の音声が終了した時のイベント（句点の息継ぎ・ポーズ間隔を適用）
  vDom.audioPlayer.addEventListener("ended", () => {
    clearPauseTimer();

    if (viewerState.currentIndex + 1 < viewerState.currentBook.sentences.length) {
      const pauseMs = Math.round(viewerState.sentencePause * 1000);

      if (pauseMs > 0) {
        // 設定された秒数だけ息継ぎ（沈黙）を挟んでから次の文へ
        viewerState.pauseTimerId = setTimeout(() => {
          viewerState.pauseTimerId = null;
          if (viewerState.isPlaying) {
            playSentence(viewerState.currentIndex + 1);
          }
        }, pauseMs);
      } else {
        // 間隔0秒の場合は即座に次へ
        playSentence(viewerState.currentIndex + 1);
      }
    } else {
      stopPlayback();
      showChatModal(true);
    }
  });

  vDom.chatTriggerBtn.addEventListener("click", () => showChatModal(false));
  vDom.chatCloseBtn.addEventListener("click", hideChatModal);
  vDom.chatSendBtn.addEventListener("click", handleChatSend);
  vDom.chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleChatSend();
  });
}

// 息継ぎ待機タイマーのリセット
function clearPauseTimer() {
  if (viewerState.pauseTimerId) {
    clearTimeout(viewerState.pauseTimerId);
    viewerState.pauseTimerId = null;
  }
}

// ===================================================
// 設定モーダル（Gemini APIキー管理）
// ===================================================
function openSettingsModal() {
  const currentKey = localStorage.getItem("aozora_gemini_api_key") || "";
  if (vDom.geminiApiKeyInput) {
    vDom.geminiApiKeyInput.value = currentKey;
  }
  if (vDom.settingsStatusMsg) {
    vDom.settingsStatusMsg.textContent = "";
  }
  if (vDom.settingsModal) {
    vDom.settingsModal.classList.add("active");
  }
}

function closeSettingsModal() {
  if (vDom.settingsModal) {
    vDom.settingsModal.classList.remove("active");
  }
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

    // 音声ファイルの解凍
    for (const s of meta.sentences) {
      if (s.audio_path && zip.file(s.audio_path)) {
        const audioBlob = await zip.file(s.audio_path).async("blob");
        audioDataMap[s.audio_path] = audioBlob;
      }
    }

    // 挿絵画像の解凍
    for (const sc of meta.scenes) {
      if (sc.image_path && zip.file(sc.image_path)) {
        const imgBlob = await zip.file(sc.image_path).async("blob");
        imageDataMap[sc.image_path] = imgBlob;
      }
    }

    // 表紙カバー用画像の抽出（最初のシーン画像）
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
// 本棚画面の管理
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

    card.innerHTML = `
      <div class="book-cover-wrap">${coverHtml}</div>
      <div class="book-card-info">
        <div class="book-card-title">${escapeHtml(b.title)}</div>
        <div class="book-card-author">${escapeHtml(b.author)}</div>
      </div>
    `;

    card.addEventListener("click", () => openBook(b));
    vDom.bookGrid.appendChild(card);
  });
}

function showShelfView() {
  vDom.playerView.classList.remove("active");
  vDom.shelfView.classList.add("active");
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
  viewerState.currentBook = book;
  viewerState.currentIndex = 0;
  viewerState.chatHistory = [];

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

  // 本文センテンスの描画
  renderTextContent(book.sentences);

  showPlayerView();
  playSentence(0);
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
// 再生制御コア
// ===================================================
function playSentence(index) {
  clearPauseTimer();
  const book = viewerState.currentBook;
  if (!book || index < 0 || index >= book.sentences.length) return;

  viewerState.currentIndex = index;
  const sentence = book.sentences[index];

  // ハイライトの更新
  document.querySelectorAll(".viewer-sentence.active-sentence").forEach((el) => {
    el.classList.remove("active-sentence");
  });
  const currentEl = document.getElementById(`v-sentence-${index}`);
  if (currentEl) {
    currentEl.classList.add("active-sentence");
    scrollToActiveSentence();
  }

  // 挿絵の更新（該当文に対応するシーン画像があればシネマスコープに反映）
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
      updateMediaSessionMetadata();
    }).catch((e) => {
      console.warn("Auto-play prevented:", e);
      setPlayState(false);
    });
  } else {
    // 音声がない場合は自動で次へ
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

  // 文に対応する挿絵を検索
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
      }, 250);
      vDom.sceneCaption.textContent = targetScene.caption;
      vDom.sceneCaption.style.display = "block";
    }
  }
}

function scrollToActiveSentence() {
  const el = document.getElementById(`v-sentence-${viewerState.currentIndex}`);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  }
}

function togglePlayPause() {
  if (viewerState.isPlaying) {
    clearPauseTimer();
    vDom.audioPlayer.pause();
    setPlayState(false);
  } else {
    vDom.audioPlayer.play().then(() => {
      setPlayState(true);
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

// 句点での息継ぎ・間隔のトグル切り替え（0.0s → 0.3s → 0.6s → 1.0s → 1.5s）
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
// 読後知的ディスカッション（Gemini対話）
// ===================================================
function showChatModal(autoTrigger = false) {
  vDom.chatModal.classList.add("active");
  if (autoTrigger && viewerState.chatHistory.length === 0) {
    sendGeminiGreeting();
  }
}

function hideChatModal() {
  vDom.chatModal.classList.remove("active");
}

async function sendGeminiGreeting() {
  const book = viewerState.currentBook;
  if (!book) return;

  const greetingMsg = `『${book.title}』（${book.author} 作）の読了、誠にお疲れ様でした。物語の結末や、心に残った登場人物の生き方について、あなたはどう感じられましたか？`;
  appendChatMessage("ai", greetingMsg);
}

async function handleChatSend() {
  const userText = vDom.chatInput.value.trim();
  if (!userText) return;

  appendChatMessage("user", userText);
  vDom.chatInput.value = "";

  const savedApiKey = localStorage.getItem("aozora_gemini_api_key") || "";
  if (!savedApiKey) {
    appendChatMessage(
      "ai",
      "※Gemini APIキーが設定されていません。本棚画面右上の「⚙️（設定）」アイコンからAPIキーを登録すると、読後ディスカッションが行えるようになります。"
    );
    return;
  }

  const thinkingId = appendChatMessage("ai", "思考中...");

  try {
    const book = viewerState.currentBook;
    const prompt = `
あなたは文学の深い造詣を持つ知的な批評家・読書パートナーです。
読者は名作文学『${book.title}』（${book.author} 著）を最後まで朗読で鑑賞し終えました。
読者の以下の感想や疑問に対して、作品のテーマ、歴史的背景、登場人物の倫理観や心理に寄り添いながら、知的で味わい深い対話を日本語で返答してください。

読者の発言:
${userText}
`;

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

    const aiEl = document.getElementById(thinkingId);
    if (aiEl) {
      aiEl.textContent = aiResponse || "通信に失敗しました。もう一度お試しください。";
    }

  } catch (err) {
    const aiEl = document.getElementById(thinkingId);
    if (aiEl) aiEl.textContent = "対話エラー: " + err.message;
  }
}

function appendChatMessage(sender, text) {
  const msgId = `msg_${Date.now()}_${Math.random()}`;
  const el = document.createElement("div");
  el.className = `chat-msg ${sender}-msg`;
  el.id = msgId;
  el.textContent = text;
  vDom.chatMessages.appendChild(el);
  vDom.chatMessages.scrollTop = vDom.chatMessages.scrollHeight;
  return msgId;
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