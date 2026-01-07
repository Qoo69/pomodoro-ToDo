const API = "http://127.0.0.1:8000";

let remainingSeconds = 25 * 60;
let timerId = null;
let isBreak = false;
let showDone = false;
let totalSeconds = 25 * 60;

// 現在選択中のタスク
let currentTaskId = null;
let currentTaskTitle = "";

// 画面表示用（簡易ログ）
let taskLog = {}; // { title: totalMinutes }

// --- UI共通 ---

function updateDisplay() {
  const m = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const s = String(remainingSeconds % 60).padStart(2, "0");
  document.getElementById("time").textContent = `${m}:${s}`;
  const pct = Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100));
document.getElementById("progressBar").style.width = `${pct}%`;
}

function setModeLabel() {
  const el = document.getElementById("modeLabel");
  if (!el) return;
  el.textContent = isBreak ? "休憩中" : "作業中";
}

function setCurrentTask(title) {
  const el = document.getElementById("currentTask");
  el.textContent = title ? `現在のタスク：${title}` : "未選択";
}

function playSound() {
  // mp3 を frontend フォルダに置いてください
  const audio = new Audio("成功音.mp3");
  audio.play().catch(() => {
    // ブラウザによってはユーザー操作がないと鳴らせない場合があります
  });
}

function renderLog() {
  const ul = document.getElementById("log");
  ul.innerHTML = "";
  for (const t in taskLog) {
    const li = document.createElement("li");
    li.textContent = `${t} : ${taskLog[t]} 分`;
    ul.appendChild(li);
  }
}

// --- タスク一覧 ---
loadTodayStats();
async function loadTasks() {
  const res = await fetch(`${API}/tasks`);
  const tasks = await res.json();

  const ul = document.getElementById("taskList");
  ul.innerHTML = "";

  // showDone が false: 未完了のみ / true: 完了済みのみ
  const filteredTasks = tasks.filter(t => showDone ? t.is_done : !t.is_done);

  // 件数表示（taskCountがある場合だけ）
  const countEl = document.getElementById("taskCount");
  if (countEl) countEl.textContent = `（${filteredTasks.length} 件）`;

  // 0件のときの表示
  if (filteredTasks.length === 0) {
    const li = document.createElement("li");
    li.textContent = showDone ? "完了済みタスクはありません" : "未完了タスクはありません";
    ul.appendChild(li);
    return;
  }

  filteredTasks.forEach(task => {
    const li = document.createElement("li");

    const row = document.createElement("div");
    row.className = "task-row";

    const title = document.createElement("span");
    title.textContent = task.title + (task.is_done ? " ✅" : "");
    title.style.cursor = "pointer";
    title.onclick = () => selectTask(task.id, task.title, li);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    // 未完了タブのときだけ「完了」ボタンを表示
    if (!showDone) {
      const doneBtn = document.createElement("button");
      doneBtn.className = "small-btn";
      doneBtn.textContent = "完了";
      doneBtn.onclick = async (e) => {
        e.stopPropagation();
        await fetch(`${API}/tasks/${task.id}/done`, { method: "PUT" });

        if (currentTaskId === task.id) {
          currentTaskId = null;
          currentTaskTitle = "";
          setCurrentTask("");
          document.getElementById("currentTaskTime").textContent = "合計作業時間：0 分";
        }
        await loadTasks();
      };
      actions.appendChild(doneBtn);
    }

      if (showDone) {
        const undoBtn = document.createElement("button");
        undoBtn.className = "small-btn";
        undoBtn.textContent = "戻す";
        undoBtn.onclick = async (e) => {
          e.stopPropagation();
          await fetch(`${API}/tasks/${task.id}/undone`, { method: "PUT" });
          await loadTasks();
        };
        actions.appendChild(undoBtn);
      }

    // 削除ボタン（両タブ共通）
    const delBtn = document.createElement("button");
    delBtn.className = "small-btn";
    delBtn.textContent = "削除";
    delBtn.onclick = async (e) => {
      e.stopPropagation();
      await fetch(`${API}/tasks/${task.id}`, { method: "DELETE" });

      if (currentTaskId === task.id) {
        currentTaskId = null;
        currentTaskTitle = "";
        setCurrentTask("");
        document.getElementById("currentTaskTime").textContent = "合計作業時間：0 分";
      }
      await loadTasks();
    };
    actions.appendChild(delBtn);

    row.appendChild(title);
    row.appendChild(actions);
    li.appendChild(row);

    ul.appendChild(li);
  });
}

function clearSelectedStyle() {
  document.querySelectorAll("#taskList li").forEach(li => {
    li.classList.remove("task-selected");
  });
}

function selectTask(id, title, liEl) {
  currentTaskId = id;
  currentTaskTitle = title;
  setCurrentTask(title);

  clearSelectedStyle();
  liEl.classList.add("task-selected");

  loadTaskTime(id);
}

// --- タスク追加（Swaggerなしで追加できるようにする） ---
// 注意：バックエンドが「title: str を query で受ける」実装だと、このまま動きます。
// もし「JSON body で受ける」実装なら、後述の修正案に切り替えます。

async function addTask() {
  const input = document.getElementById("newTaskInput");
  const msg = document.getElementById("addTaskMsg");
  const title = input.value.trim();

  if (!title) { msg.textContent = "タスク名を入力してください"; return; }

  msg.textContent = "追加中…";

  try {
    const res = await fetch(`${API}/tasks?title=${encodeURIComponent(title)}`, { method: "POST" });
    if (!res.ok) {
      msg.textContent = `追加に失敗しました（HTTP ${res.status}）`;
      return;
    }
    input.value = "";
    msg.textContent = "追加しました";
    await loadTasks();
  } catch (e) {
    msg.textContent = "追加に失敗しました（CORS/接続エラーの可能性）";
    console.error(e);
  }
}

function updateTabs() {
  document.getElementById("tabActive").classList.toggle("tab-selected", !showDone);
  document.getElementById("tabDone").classList.toggle("tab-selected", showDone);
}

document.getElementById("tabActive").onclick = async () => {
  showDone = false;
  updateTabs();
  await loadTasks();
};

document.getElementById("tabDone").onclick = async () => {
  showDone = true;
  updateTabs();
  await loadTasks();
};

// 初期タブ見た目
updateTabs();

// --- 合計時間 ---

async function loadTaskTime(taskId) {
  const res = await fetch(`${API}/tasks/${taskId}/time`);
  const data = await res.json();
  document.getElementById("currentTaskTime").textContent =
    `合計作業時間：${data.total_minutes} 分`;
}

// --- 実績 ---
async function loadTodayStats() {
  const res = await fetch(`${API}/stats/today`);
  const stats = await res.json();

  const ul = document.getElementById("log");
  ul.innerHTML = "";

  if (!stats.length) {
    const li = document.createElement("li");
    li.textContent = "今日の記録はまだありません";
    ul.appendChild(li);
    return;
  }

  stats.forEach(item => {
    const li = document.createElement("li");
    li.textContent = `${item.title} : ${item.minutes} 分`;
    ul.appendChild(li);
  });
}

// --- タイマー ---

function startCountdown() {
  if (timerId) return;

  timerId = setInterval(() => {
    remainingSeconds--;
    updateDisplay();

    if (remainingSeconds <= 0) {
      clearInterval(timerId);
      timerId = null;
      onTimeUp();
    }
  }, 1000);
}

function showToast(text) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = text;
  el.classList.add("show");
  // 3秒後に消す
  setTimeout(() => el.classList.remove("show"), 3000);
}

async function onTimeUp() {
  // まず音（失敗しても止めない）
  playSound();

  if (!isBreak) {
    // 作業→休憩へ切り替え（alertより先に必ず実行）
    isBreak = true;
    setModeLabel();
    showToast("作業終了！休憩開始 ☕");

    const brk = Number(document.getElementById("breakInput").value);
    totalSeconds = brk * 60;
    remainingSeconds = brk * 60;
    updateDisplay();
    startCountdown();

  } else {
    // 休憩→作業へ戻る（ここでは自動で作業開始はしない設計）
    isBreak = false;
    setModeLabel();
    showToast("休憩終了！作業に戻りましょう 💪");

    // 作業に戻る時に自動で再スタートしたいなら、ここで work をセットして startCountdown() します
    // const work = Number(document.getElementById("workInput").value);
    // totalSeconds = work * 60;
    // remainingSeconds = work * 60;
    // updateDisplay();
    // startCountdown();
  }

  // バックエンド停止＆実績更新（止まってもUIは動くように try/catch）
  try {
    await fetch(`${API}/timer/stop`, { method: "POST" });
    await loadTodayStats();
  } catch (e) {
    console.error(e);
  }
}


document.getElementById("startBtn").onclick = async () => {
  
  if (!currentTaskId) {
    alert("タスク一覧からタスクを選択してください");
    return;
  }

  const work = Number(document.getElementById("workInput").value);
  const brk  = Number(document.getElementById("breakInput").value);

  totalSeconds = work * 60;
  isBreak = false;
  setModeLabel();

  await fetch(`${API}/timer/start?task_id=${currentTaskId}&work_minutes=${work}&break_minutes=${brk}`, {
    method: "POST"
  });
  
  remainingSeconds = work * 60;
  updateDisplay();
  startCountdown();
};

document.getElementById("stopBtn").onclick = async () => {
  await fetch(`${API}/timer/stop`, { method: "POST" });
  clearInterval(timerId);
  timerId = null;
};

// ボタンイベント
document.getElementById("addTaskBtn").onclick = addTask;

// 初期表示
setCurrentTask("");
updateDisplay();
loadTasks();