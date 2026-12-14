// ===== EQUIPE: online agora, chat e reuniões =====
// Este arquivo usa as funções do dashboard.js (db, el, makeEl, showToast...).
// Ele precisa ser carregado DEPOIS do dashboard.js.

pageNames.team = "Equipe";
pageBoxes.team = "pageTeam";

var currentPageName = "dashboard";
var originalGoToPage = goToPage;

goToPage = function (page) {
  currentPageName = page;
  originalGoToPage(page);
  if (page === "team") openTeamPage();
};

var onlineNames = [];
var isBoss = false;
var teamStarted = false;
var presenceChannel = null;
var shownChatIds = {};

// ---------- INÍCIO ----------
function startTeam() {
  if (teamStarted) return;
  teamStarted = true;

  // Só o Jao marca reunião e manda aviso
  isBoss = currentUserName.toLowerCase() === "jao";
  el("meetingForm").classList.toggle("hidden", !isBoss);

  // Quem está online (Presence)
  presenceChannel = db.channel("online-users", {
    config: { presence: { key: currentUserName } }
  });

  presenceChannel.on("presence", { event: "sync" }, function () {
    onlineNames = Object.keys(presenceChannel.presenceState());
    renderOnline();
  });

  presenceChannel.subscribe(function (status) {
    if (status === "SUBSCRIBED") {
      presenceChannel.track({ name: currentUserName, at: new Date().toISOString() });
    }
  });

  // Mensagens e reuniões em tempo real
  db.channel("team-db")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, onNewChat)
    .on("postgres_changes", { event: "*", schema: "public", table: "meetings" }, onMeetingChange)
    .subscribe();
}

var waitForUser = setInterval(function () {
  if (currentUserName) {
    clearInterval(waitForUser);
    startTeam();
  }
}, 300);

// ---------- ONLINE ----------
function renderOnline() {
  var count = onlineNames.length;
  el("onlineBadge").textContent = "🟢 " + count + " online";
  el("onlineBadge").title = onlineNames.join(", ");
  el("onlineList").textContent = count > 0
    ? "Online agora: " + onlineNames.join(", ")
    : "";
}

// ---------- PÁGINA EQUIPE ----------
function openTeamPage() {
  renderOnline();
  loadChat();
  loadMeetings();
}

// ---------- AVISO NO CANTO (some em 3 segundos) ----------
var toastTimer = null;
function notify(title, line1, line2) {
  showToast(title, line1, line2);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    try { el("toastClose").click(); } catch (e) {}
  }, 3000);
}

// ---------- POP-UP DE REUNIÃO (aparece após 4s sem mexer no site) ----------
var IDLE_MS = 4000;
var lastActivity = Date.now();
var pendingMeetings = [];
var meetingPopupOpen = false;

["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel", "click"].forEach(function (ev) {
  document.addEventListener(ev, function () { lastActivity = Date.now(); }, true);
});

(function addMeetingPopupStyle() {
  var st = document.createElement("style");
  st.textContent =
    ".meet-pop{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;z-index:99999;padding:16px}" +
    ".meet-pop-box{background:#1b1b1f;color:#fff;border:1px solid #3a3a42;border-radius:16px;padding:24px;max-width:420px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.5)}" +
    ".meet-pop-tag{font-size:13px;opacity:.7;margin-bottom:6px}" +
    ".meet-pop-title{font-size:22px;font-weight:700;margin-bottom:8px}" +
    ".meet-pop-line{font-size:15px;opacity:.9;margin-bottom:6px}" +
    ".meet-pop-actions{display:flex;gap:10px;margin-top:18px}" +
    ".meet-pop-actions button{flex:1}";
  document.head.appendChild(st);
})();

function queueMeetingPopup(m) {
  pendingMeetings.push(m);
}

setInterval(function () {
  if (meetingPopupOpen || pendingMeetings.length === 0) return;
  if (Date.now() - lastActivity < IDLE_MS) return;
  showMeetingPopup(pendingMeetings.shift());
}, 500);

function showMeetingPopup(m) {
  meetingPopupOpen = true;

  var overlay = makeEl("div", "meet-pop");
  var box = makeEl("div", "meet-pop-box");

  box.appendChild(makeEl("div", "meet-pop-tag", (m.created_by || "Jao") + " marcou uma reunião"));
  box.appendChild(makeEl("div", "meet-pop-title", m.title));
  box.appendChild(makeEl("div", "meet-pop-line", formatMeetingDate(m.meeting_at)));
  if (m.notes) box.appendChild(makeEl("div", "meet-pop-line", "Aviso: " + m.notes));

  var actions = makeEl("div", "meet-pop-actions");
  var yes = makeEl("button", "btn-orange", "Entrar");
  var no = makeEl("button", "btn-ghost", "Não entrar");
  actions.appendChild(yes);
  actions.appendChild(no);
  box.appendChild(actions);

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  function close() {
    overlay.remove();
    meetingPopupOpen = false;
    lastActivity = Date.now();
  }

  yes.onclick = function () {
    close();
    notify("Você entrou na reunião", m.title, formatMeetingDate(m.meeting_at));
  };
  no.onclick = close;
}

// ---------- CHAT ----------
function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function scrollChat() {
  var box = el("chatBox");
  box.scrollTop = box.scrollHeight;
}

function addChatBubble(m) {
  if (shownChatIds[m.id]) return;
  shownChatIds[m.id] = true;

  var mine = m.author === currentUserName;
  var bubble = makeEl("div", "chat-msg" + (mine ? " mine" : ""));
  bubble.appendChild(makeEl("div", "chat-author", mine ? "Você" : m.author));
  bubble.appendChild(makeEl("div", "chat-text", m.content));
  bubble.appendChild(makeEl("div", "chat-time", formatTime(m.created_at)));
  el("chatBox").appendChild(bubble);
}

async function loadChat() {
  var result = await db
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  var box = el("chatBox");
  box.innerHTML = "";
  shownChatIds = {};

  if (result.error) {
    el("chatMsg").textContent = "Não foi possível carregar o chat.";
    return;
  }

  el("chatMsg").textContent = result.data.length === 0
    ? "Nenhuma mensagem ainda. Mande a primeira!"
    : "";

  result.data.reverse().forEach(addChatBubble);
  scrollChat();
}

function onNewChat(payload) {
  var m = payload.new;
  addChatBubble(m);
  el("chatMsg").textContent = "";
  scrollChat();

  // Aviso no canto se a pessoa não estiver na página Equipe
  if (m.author !== currentUserName && currentPageName !== "team") {
    notify("Mensagem da equipe", m.author + ": " + String(m.content).slice(0, 90), "Abra a página Equipe para responder.");
  }
}

async function sendChat() {
  var text = el("chatInput").value.trim();
  if (!text) return;

  el("chatInput").value = "";

  var result = await db
    .from("chat_messages")
    .insert({ author: currentUserName, content: text })
    .select()
    .single();

  if (result.error) {
    el("chatMsg").textContent = "Não foi possível enviar. Tente de novo.";
    el("chatInput").value = text;
    return;
  }

  el("chatMsg").textContent = "";
  addChatBubble(result.data);
  scrollChat();
}

el("chatSend").onclick = sendChat;
el("chatInput").addEventListener("keydown", function (e) {
  if (e.key === "Enter") sendChat();
});

// ---------- REUNIÕES ----------
function formatMeetingDate(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function loadMeetings() {
  // Mostra as reuniões futuras e as que começaram há menos de 2 horas
  var since = new Date(Date.now() - 2 * 3600 * 1000).toISOString();

  var result = await db
    .from("meetings")
    .select("*")
    .gte("meeting_at", since)
    .order("meeting_at", { ascending: true });

  var list = el("meetingsList");
  list.innerHTML = "";

  if (result.error) {
    el("meetingsMsg").textContent = "Não foi possível carregar as reuniões.";
    return;
  }

  el("meetingsMsg").textContent = result.data.length === 0
    ? "Nenhuma reunião marcada."
    : "";

  result.data.forEach(function (m) {
    var card = makeEl("div", "client-card");
    card.appendChild(makeEl("div", "client-name", m.title));
    card.appendChild(makeEl("div", "client-company", formatMeetingDate(m.meeting_at)));

    var info = makeEl("div", "client-info");
    if (m.notes) info.appendChild(makeEl("span", "", "Aviso: " + m.notes));
    info.appendChild(makeEl("span", "", "Marcada por " + (m.created_by || "Jao")));
    card.appendChild(info);

    if (isBoss) {
      var actions = makeEl("div", "client-actions");
      var del = makeEl("button", "btn-danger", "Cancelar reunião");
      del.onclick = function () { deleteMeeting(m); };
      actions.appendChild(del);
      card.appendChild(actions);
    }

    list.appendChild(card);
  });
}

function onMeetingChange(payload) {
  if (payload.eventType === "INSERT") {
    var m = payload.new;
    if (m.created_by !== currentUserName) {
      notify(
        (m.created_by || "Jao") + " marcou uma reunião",
        m.title,
        formatMeetingDate(m.meeting_at)
      );
      queueMeetingPopup(m);
    }
  }
  loadMeetings();
}

el("meetingSave").onclick = async function () {
  var title = el("meetingTitle").value.trim();
  var when = el("meetingWhen").value;
  var notes = el("meetingNotes").value.trim();

  if (!title) {
    el("meetingFormMsg").textContent = "Digite o título da reunião.";
    return;
  }
  if (!when) {
    el("meetingFormMsg").textContent = "Escolha o dia e a hora.";
    return;
  }

  var btn = el("meetingSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var result = await db.from("meetings").insert({
    title: title,
    meeting_at: new Date(when).toISOString(),
    notes: notes || null,
    created_by: currentUserName
  });

  btn.disabled = false;
  btn.textContent = "Marcar reunião";

  if (result.error) {
    el("meetingFormMsg").textContent = "Não foi possível marcar. Tente de novo.";
    return;
  }

  el("meetingFormMsg").textContent = "";
  el("meetingTitle").value = "";
  el("meetingWhen").value = "";
  el("meetingNotes").value = "";
  loadMeetings();
};

async function deleteMeeting(m) {
  if (!confirm("Cancelar a reunião " + m.title + "?")) return;

  var result = await db.from("meetings").delete().eq("id", m.id);
  if (result.error) {
    alert("Não foi possível cancelar esta reunião.");
    return;
  }
  loadMeetings();
}
