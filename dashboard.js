// ====== DADOS DO SUPABASE ======
var SUPABASE_URL = "https://nueobnbloeisvtokjvlg.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_uhnJRJZanyznLybvfIo31Q_V3UuVWIH";
// ===============================

var db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function el(id) {
  return document.getElementById(id);
}

var revenueChart = null;

// ---------- PROTEÇÃO ----------
// Sem login, volta para a tela de login.
async function checkAccess() {
  var session = null;

  try {
    var result = await db.auth.getSession();
    session = result.data.session;
  } catch (e) {
    session = null;
  }

  if (!session) {
    window.location.href = "index.html";
    return false;
  }
  return true;
}

// ---------- TOPO ----------
function setupHeader() {
  var name = "";
  try {
    name = sessionStorage.getItem("userName") || "";
  } catch (e) {}

  // Sem nome, volta para pedir o nome
  if (!name) {
    window.location.href = "index.html";
    return false;
  }

  el("greeting").textContent = "Olá, " + name;
  el("todayText").textContent = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  return true;
}

// ---------- MENU ----------
var pageNames = {
  dashboard: "Dashboard",
  sales: "Vendas",
  clients: "Clientes",
  finance: "Financeiro",
  goals: "Metas mensais",
  prompts: "Biblioteca de prompts",
  portfolio: "Portfólio",
  settings: "Configurações"
};

function closeMenu() {
  el("sidebar").classList.remove("open");
  el("overlay").classList.remove("show");
}

var pageBoxes = {
  dashboard: "pageDashboard",
  clients: "pageClients"
};

function goToPage(page) {
  var items = document.querySelectorAll(".nav-item[data-page]");
  for (var i = 0; i < items.length; i++) {
    items[i].classList.toggle("active", items[i].getAttribute("data-page") === page);
  }

  el("pageTitle").textContent = pageNames[page];

  el("pageDashboard").classList.add("hidden");
  el("pageClients").classList.add("hidden");
  el("pageSoon").classList.add("hidden");

  if (pageBoxes[page]) {
    el(pageBoxes[page]).classList.remove("hidden");
  } else {
    el("pageSoon").classList.remove("hidden");
    el("soonTitle").textContent = pageNames[page];
  }

  if (page === "clients") loadClients();

  closeMenu();
}

var navItems = document.querySelectorAll(".nav-item[data-page]");
for (var n = 0; n < navItems.length; n++) {
  navItems[n].onclick = function () {
    goToPage(this.getAttribute("data-page"));
  };
}

el("menuBtn").onclick = function () {
  el("sidebar").classList.add("open");
  el("overlay").classList.add("show");
};
el("overlay").onclick = closeMenu;

// ---------- SAIR ----------
el("logoutBtn").onclick = async function () {
  try {
    await db.auth.signOut();
  } catch (e) {}
  try {
    sessionStorage.removeItem("userName");
  } catch (e) {}
  window.location.href = "index.html";
};

// ---------- GRÁFICO DE FATURAMENTO ----------
// Lê a tabela "sales" (colunas: sale_date e amount).
// Enquanto a tabela não existir, o gráfico aparece zerado.
async function loadRevenueChart() {
  var labels = [];
  var keys = [];
  var totals = [];
  var now = new Date();

  for (var i = 5; i >= 0; i--) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var month = String(d.getMonth() + 1).padStart(2, "0");
    keys.push(d.getFullYear() + "-" + month);
    labels.push(
      d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") +
        "/" + String(d.getFullYear()).slice(2)
    );
    totals.push(0);
  }

  var note = "";
  var result = await db.from("sales").select("sale_date, amount").gte("sale_date", keys[0] + "-01");

  if (result.error) {
    note = "Os valores aparecem aqui assim que a página de Vendas for criada.";
  } else {
    var any = false;
    for (var r = 0; r < result.data.length; r++) {
      var idx = keys.indexOf(String(result.data[r].sale_date).slice(0, 7));
      if (idx >= 0) {
        totals[idx] += Number(result.data[r].amount) || 0;
        any = true;
      }
    }
    if (!any) note = "Nenhuma venda registrada nos últimos 6 meses.";
  }

  el("chartNote").textContent = note;

  if (revenueChart) revenueChart.destroy();

  revenueChart = new Chart(el("revenueChart"), {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "Faturamento",
        data: totals,
        backgroundColor: "#f97316",
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (c) {
              return c.parsed.y.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: "#8a8a8a" }
        },
        y: {
          beginAtZero: true,
          grid: { color: "#2a2a2a" },
          ticks: {
            color: "#8a8a8a",
            callback: function (v) {
              return "R$ " + v.toLocaleString("pt-BR");
            }
          }
        }
      }
    }
  });
}

// ---------- CLIENTES ----------
var clients = [];
var editingId = null;

function makeEl(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("pt-BR");
}

function formatSaleDate(value) {
  return String(value || "").slice(0, 10).split("-").reverse().join("/");
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

async function loadClients() {
  el("clientsMsg").textContent = "Carregando...";

  var result = await db.from("clients").select("*").order("created_at", { ascending: false });

  if (result.error) {
    clients = [];
    el("clientsMsg").textContent = "Não foi possível carregar os clientes.";
  } else {
    clients = result.data;
    el("clientsMsg").textContent = "";
  }

  renderClients();
}

function renderClients() {
  var term = el("clientSearch").value.trim().toLowerCase();
  var list = el("clientsList");
  list.innerHTML = "";

  var shown = clients.filter(function (c) {
    var text = [c.name, c.company, c.phone, c.email, c.instagram].join(" ").toLowerCase();
    return text.indexOf(term) !== -1;
  });

  el("clientsCount").textContent = clients.length + (clients.length === 1 ? " cliente" : " clientes");

  if (shown.length === 0 && !el("clientsMsg").textContent) {
    el("clientsMsg").textContent = clients.length === 0
      ? "Nenhum cliente cadastrado ainda."
      : "Nenhum cliente encontrado.";
  } else if (shown.length > 0 && el("clientsMsg").textContent !== "Carregando...") {
    el("clientsMsg").textContent = "";
  }

  shown.forEach(function (c) {
    var card = makeEl("div", "client-card");
    card.appendChild(makeEl("div", "client-name", c.name));
    if (c.company) card.appendChild(makeEl("div", "client-company", c.company));

    var info = makeEl("div", "client-info");
    if (c.phone) info.appendChild(makeEl("span", "", "Telefone: " + c.phone));
    if (c.email) info.appendChild(makeEl("span", "", "E-mail: " + c.email));
    if (c.instagram) info.appendChild(makeEl("span", "", "Instagram: " + c.instagram));
    info.appendChild(makeEl("span", "", "Cadastrado em " + formatDate(c.created_at)));
    card.appendChild(info);

    var actions = makeEl("div", "client-actions");

    var historyBtn = makeEl("button", "btn-ghost", "Histórico");
    historyBtn.onclick = function () { openHistory(c); };

    var editBtn = makeEl("button", "btn-ghost", "Editar");
    editBtn.onclick = function () { openClientForm(c); };

    var deleteBtn = makeEl("button", "btn-danger", "Excluir");
    deleteBtn.onclick = function () { deleteClient(c); };

    actions.appendChild(historyBtn);
    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    card.appendChild(actions);

    list.appendChild(card);
  });
}

el("clientSearch").addEventListener("input", renderClients);

// Janela de cadastro / edição
function openClientForm(client) {
  editingId = client ? client.id : null;
  el("clientModalTitle").textContent = client ? "Editar cliente" : "Novo cliente";
  el("clientName").value = client ? client.name || "" : "";
  el("clientCompany").value = client ? client.company || "" : "";
  el("clientPhone").value = client ? client.phone || "" : "";
  el("clientEmail").value = client ? client.email || "" : "";
  el("clientInstagram").value = client ? client.instagram || "" : "";
  el("clientFormMsg").textContent = "";
  el("clientModal").classList.remove("hidden");
  el("clientName").focus();
}

function closeClientForm() {
  el("clientModal").classList.add("hidden");
}

el("newClientBtn").onclick = function () { openClientForm(null); };
el("clientCancel").onclick = closeClientForm;

el("clientSave").onclick = async function () {
  var name = el("clientName").value.trim();

  if (!name) {
    el("clientFormMsg").textContent = "Digite o nome do cliente.";
    return;
  }

  var data = {
    name: name,
    company: el("clientCompany").value.trim() || null,
    phone: el("clientPhone").value.trim() || null,
    email: el("clientEmail").value.trim() || null,
    instagram: el("clientInstagram").value.trim() || null
  };

  var btn = el("clientSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var result;
  if (editingId) {
    result = await db.from("clients").update(data).eq("id", editingId);
  } else {
    result = await db.from("clients").insert(data);
  }

  btn.disabled = false;
  btn.textContent = "Salvar";

  if (result.error) {
    el("clientFormMsg").textContent = "Não foi possível salvar. Tente de novo.";
    return;
  }

  closeClientForm();
  loadClients();
};

// Excluir
async function deleteClient(client) {
  if (!confirm("Excluir o cliente " + client.name + "?")) return;

  var result = await db.from("clients").delete().eq("id", client.id);

  if (result.error) {
    alert("Não foi possível excluir este cliente.");
    return;
  }

  loadClients();
}

// Histórico de vendas do cliente
async function openHistory(client) {
  el("historyClient").textContent = client.name;
  var box = el("historyList");
  box.innerHTML = "";
  box.appendChild(makeEl("p", "muted", "Carregando..."));
  el("historyModal").classList.remove("hidden");

  var result = await db
    .from("sales")
    .select("sale_date, amount, service, payment_status")
    .eq("client_id", client.id)
    .order("sale_date", { ascending: false });

  box.innerHTML = "";

  if (result.error) {
    box.appendChild(makeEl("p", "muted", "O histórico aparece aqui assim que a página de Vendas for criada."));
    return;
  }

  if (result.data.length === 0) {
    box.appendChild(makeEl("p", "muted", "Nenhuma venda para este cliente."));
    return;
  }

  result.data.forEach(function (s) {
    var row = makeEl("div", "history-row");
    var left = makeEl("div");
    left.appendChild(makeEl("span", "", s.service || "Venda"));
    left.appendChild(makeEl("small", "", formatSaleDate(s.sale_date) + (s.payment_status ? " · " + s.payment_status : "")));
    row.appendChild(left);
    row.appendChild(makeEl("b", "", formatMoney(s.amount)));
    box.appendChild(row);
  });
}

el("historyClose").onclick = function () {
  el("historyModal").classList.add("hidden");
};

// ---------- INÍCIO ----------
async function start() {
  var ok = await checkAccess();
  if (!ok) return;
  if (!setupHeader()) return;
  loadRevenueChart();
}

start();
