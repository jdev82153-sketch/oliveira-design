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
    showToast("Mensagem de " + m.author, String(m.content).slice(0, 90), "Abra a página Equipe para responder.");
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
      showToast(
        (m.created_by || "Jao") + " marcou uma reunião",
        m.title,
        formatMeetingDate(m.meeting_at)
      );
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
