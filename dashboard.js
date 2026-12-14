// ====== DADOS DO SUPABASE ======
var SUPABASE_URL = "https://nueobnbloeisvtokjvlg.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_uhnJRJZanyznLybvfIo31Q_V3UuVWIH";
// ===============================

var db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function el(id) {
  return document.getElementById(id);
}

var revenueChart = null;
var currentUserName = "";
var settings = {
  agency_name: "",
  admin_name: "",
  logo_path: null,
  show_summary: true,
  animations: true
};
var logoUrl = "";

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

  currentUserName = name;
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
  clients: "pageClients",
  sales: "pageSales",
  finance: "pageFinance",
  goals: "pageGoals",
  prompts: "pagePrompts",
  portfolio: "pagePortfolio",
  settings: "pageSettings"
};

function goToPage(page) {
  var items = document.querySelectorAll(".nav-item[data-page]");
  for (var i = 0; i < items.length; i++) {
    items[i].classList.toggle("active", items[i].getAttribute("data-page") === page);
  }

  el("pageTitle").textContent = pageNames[page];

  for (var key in pageBoxes) {
    el(pageBoxes[key]).classList.add("hidden");
  }
  el("pageSoon").classList.add("hidden");

  if (pageBoxes[page]) {
    el(pageBoxes[page]).classList.remove("hidden");
  } else {
    el("pageSoon").classList.remove("hidden");
    el("soonTitle").textContent = pageNames[page];
  }

  if (page === "dashboard") loadRevenueChart();
  if (page === "clients") loadClients();
  if (page === "sales") loadSales();
  if (page === "finance") loadFinance();
  if (page === "goals") loadGoals();
  if (page === "prompts") loadPrompts();
  if (page === "portfolio") loadPortfolio();
  if (page === "settings") loadSettingsPage();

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

// ---------- NOTIFICAÇÃO LATERAL ----------
var toastShown = false;
var toastTimer = null;

function showToast(title, line1, line2) {
  el("toastTitle").textContent = title;
  el("toastLine1").textContent = line1;
  el("toastLine2").textContent = line2;
  el("toast").classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 9000);
}

function hideToast() {
  el("toast").classList.remove("show");
}

el("toastClose").onclick = hideToast;

// ---------- GRÁFICO DE FATURAMENTO ----------
// Barras laranja: já recebido (pago). Barras cinza: a receber (pendente).
// Vendas canceladas não entram na soma.
async function loadRevenueChart() {
  loadRanking();

  var labels = [];
  var keys = [];
  var paid = [];
  var pending = [];
  var now = new Date();

  for (var i = 5; i >= 0; i--) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var month = String(d.getMonth() + 1).padStart(2, "0");
    keys.push(d.getFullYear() + "-" + month);
    labels.push(
      d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") +
        "/" + String(d.getFullYear()).slice(2)
    );
    paid.push(0);
    pending.push(0);
  }

  var note = "";
  var count = 0;
  var totalPaid = 0;
  var totalPending = 0;

  var result = await db.from("sales").select("sale_date, amount, payment_status").gte("sale_date", keys[0] + "-01");

  if (result.error) {
    note = "Não foi possível carregar as vendas.";
  } else {
    for (var r = 0; r < result.data.length; r++) {
      var sale = result.data[r];
      if (sale.payment_status === "cancelado") continue;

      var idx = keys.indexOf(String(sale.sale_date).slice(0, 7));
      if (idx < 0) continue;

      var amount = Number(sale.amount) || 0;
      count++;

      if (sale.payment_status === "pago") {
        paid[idx] += amount;
        totalPaid += amount;
      } else {
        pending[idx] += amount;
        totalPending += amount;
      }
    }
    if (count === 0) note = "Nenhuma venda registrada nos últimos 6 meses.";
  }

  el("chartNote").textContent = note;

  if (revenueChart) revenueChart.destroy();

  var motion = settings.animations !== false;

  var stagger = function (ctx) {
    return ctx.type === "data" && ctx.mode === "default" ? ctx.dataIndex * 140 : 0;
  };

  revenueChart = new Chart(el("revenueChart"), {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Recebido",
          data: paid,
          backgroundColor: "#f97316",
          borderRadius: 4,
          animation: motion ? { duration: 1800, easing: "easeOutBounce", delay: stagger } : false
        },
        {
          label: "A receber",
          data: pending,
          backgroundColor: "rgba(138, 138, 138, 0.45)",
          borderRadius: 4,
          animation: motion ? { duration: 900, easing: "easeOutQuart", delay: stagger } : false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: motion ? { duration: 1800, easing: "easeOutBounce", delay: stagger } : false,
      plugins: {
        legend: {
          display: true,
          labels: { color: "#8a8a8a", boxWidth: 12 }
        },
        tooltip: {
          callbacks: {
            label: function (c) {
              return c.dataset.label + ": " + c.parsed.y.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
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

  // Notificação com o resumo (aparece uma vez por visita)
  if (!result.error && count > 0 && !toastShown && settings.show_summary !== false) {
    toastShown = true;
    setTimeout(function () {
      showToast(
        "Resumo dos últimos 6 meses",
        "Você registrou " + count + (count === 1 ? " venda" : " vendas") + ", somando " + formatMoney(totalPaid + totalPending) + ".",
        "Recebido: " + formatMoney(totalPaid) + " · A receber: " + formatMoney(totalPending)
      );
    }, 1000);
  }
}

// ---------- RANKING DE VENDEDORES ----------
// Conta as vendas do mês atual (sem as canceladas). Reinicia todo mês.
async function loadRanking() {
  var key = todayString().slice(0, 7);
  var people = [
    { id: "jao", name: "Jao", total: 0, count: 0 },
    { id: "gustavo", name: "Gustavo", total: 0, count: 0 },
    { id: "rian", name: "Rian", total: 0, count: 0 }
  ];

  el("rankNote").textContent =
    "Ranking de " + monthLabel(key) + ". Reinicia todo mês. Vendas canceladas não contam.";

  var result = await db
    .from("sales")
    .select("seller, amount, sale_date, payment_status")
    .gte("sale_date", key + "-01");

  var box = el("rankList");
  box.innerHTML = "";

  if (result.error) {
    el("rankNote").textContent = "Não foi possível carregar o ranking.";
    return;
  }

  result.data.forEach(function (s) {
    if (s.payment_status === "cancelado") return;
    if (String(s.sale_date).slice(0, 7) !== key) return;
    var who = String(s.seller || "").toLowerCase();
    people.forEach(function (p) {
      if (p.id === who) {
        p.total += Number(s.amount) || 0;
        p.count++;
      }
    });
  });

  people.sort(function (a, b) {
    return b.total - a.total || b.count - a.count;
  });

  var top = people[0].total;
  var medals = ["🥇", "🥈", "🥉"];

  people.forEach(function (p, i) {
    var row = makeEl("div", "rank-row");
    var head = makeEl("div", "rank-top");
    head.appendChild(makeEl("span", "", medals[i] + " " + p.name));
    head.appendChild(makeEl("b", "", formatMoney(p.total) + " · " + p.count + (p.count === 1 ? " venda" : " vendas")));
    row.appendChild(head);

    var bar = makeEl("div", "rank-bar");
    var fill = makeEl("div", "rank-fill");
    bar.appendChild(fill);
    row.appendChild(bar);
    box.appendChild(row);

    var pct = top > 0 ? Math.round((p.total / top) * 100) : 0;
    setTimeout(function () { fill.style.width = pct + "%"; }, 80);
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

  shown.forEach(function (c, i) {
    var card = makeEl("div", "client-card");
    card.style.animationDelay = Math.min(i, 10) * 50 + "ms";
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
    box.appendChild(makeEl("p", "muted", "Não foi possível carregar o histórico."));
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

// ---------- VENDAS ----------
var sales = [];
var salesClients = [];
var salesLoadError = false;
var editingSaleId = null;

var statusNames = {
  pendente: "Pendente",
  pago: "Pago",
  cancelado: "Cancelado"
};

function todayString() {
  var d = new Date();
  var month = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

// Aceita "1500", "1500,50" e "1.500,50"
function parseMoney(text) {
  var s = String(text).trim();
  if (s.indexOf(",") !== -1) {
    s = s.replace(/\./g, "").replace(",", ".");
  }
  var n = parseFloat(s);
  return isNaN(n) ? null : n;
}

function clientNameById(id) {
  for (var i = 0; i < salesClients.length; i++) {
    if (salesClients[i].id === id) return salesClients[i].name;
  }
  return "Cliente removido";
}

async function loadSales() {
  el("salesMsg").textContent = "Carregando...";

  var results = await Promise.all([
    db.from("sales").select("*").order("sale_date", { ascending: false }).order("created_at", { ascending: false }),
    db.from("clients").select("id, name").order("name")
  ]);

  if (results[0].error || results[1].error) {
    sales = [];
    salesClients = [];
    salesLoadError = true;
  } else {
    sales = results[0].data;
    salesClients = results[1].data;
    salesLoadError = false;
  }

  fillSaleSelects();
  renderSales();
}

function addOption(select, value, label) {
  var opt = document.createElement("option");
  opt.value = value;
  opt.textContent = label;
  select.appendChild(opt);
}

function fillSaleSelects() {
  var filterClient = el("filterClient");
  var filterService = el("filterService");
  var saleClient = el("saleClient");
  var keepClient = filterClient.value;
  var keepService = filterService.value;

  filterClient.innerHTML = "";
  filterService.innerHTML = "";
  saleClient.innerHTML = "";
  el("serviceOptions").innerHTML = "";

  addOption(filterClient, "", "Todos");
  addOption(filterService, "", "Todos");
  addOption(saleClient, "", "Escolha o cliente");

  salesClients.forEach(function (c) {
    addOption(filterClient, c.id, c.name);
    addOption(saleClient, c.id, c.name);
  });

  var services = [];
  sales.forEach(function (s) {
    if (s.service && services.indexOf(s.service) === -1) services.push(s.service);
  });
  services.sort();

  services.forEach(function (name) {
    addOption(filterService, name, name);
    var opt = document.createElement("option");
    opt.value = name;
    el("serviceOptions").appendChild(opt);
  });

  filterClient.value = keepClient;
  filterService.value = keepService;
}

function renderSales() {
  var term = el("saleSearch").value.trim().toLowerCase();
  var fClient = el("filterClient").value;
  var fService = el("filterService").value;
  var fStatus = el("filterStatus").value;
  var fFrom = el("filterFrom").value;
  var fTo = el("filterTo").value;

  var list = el("salesList");
  list.innerHTML = "";

  var shown = sales.filter(function (s) {
    if (fClient && s.client_id !== fClient) return false;
    if (fService && s.service !== fService) return false;
    if (fStatus && s.payment_status !== fStatus) return false;
    if (fFrom && s.sale_date < fFrom) return false;
    if (fTo && s.sale_date > fTo) return false;

    var text = [s.service, clientNameById(s.client_id), s.notes].join(" ").toLowerCase();
    return text.indexOf(term) !== -1;
  });

  var total = 0;
  shown.forEach(function (s) {
    if (s.payment_status !== "cancelado") total += Number(s.amount) || 0;
  });

  el("salesSummary").textContent =
    shown.length + (shown.length === 1 ? " venda" : " vendas") +
    " · Total (sem canceladas): " + formatMoney(total);

  if (salesLoadError) {
    el("salesMsg").textContent = "Não foi possível carregar as vendas.";
  } else if (shown.length === 0) {
    el("salesMsg").textContent = sales.length === 0
      ? "Nenhuma venda cadastrada ainda."
      : "Nenhuma venda encontrada.";
  } else {
    el("salesMsg").textContent = "";
  }

  shown.forEach(function (s, i) {
    var card = makeEl("div", "client-card");
    card.style.animationDelay = Math.min(i, 10) * 50 + "ms";

    var top = makeEl("div", "sale-top");
    var left = makeEl("div");
    left.appendChild(makeEl("div", "client-name", s.service));
    left.appendChild(makeEl("div", "client-company", clientNameById(s.client_id)));
    top.appendChild(left);
    top.appendChild(makeEl("div", "sale-amount", formatMoney(s.amount)));
    card.appendChild(top);

    var info = makeEl("div", "client-info");
    info.appendChild(makeEl("span", "", "Data: " + formatSaleDate(s.sale_date)));
    if (s.payment_method) info.appendChild(makeEl("span", "", "Pagamento: " + s.payment_method));
    if (s.seller) info.appendChild(makeEl("span", "", "Vendedor: " + s.seller));
    if (s.notes) info.appendChild(makeEl("span", "", "Obs.: " + s.notes));
    card.appendChild(info);

    card.appendChild(makeEl("span", "badge badge-" + s.payment_status, statusNames[s.payment_status] || s.payment_status));

    var actions = makeEl("div", "client-actions");

    var editBtn = makeEl("button", "btn-ghost", "Editar");
    editBtn.onclick = function () { openSaleForm(s); };

    var deleteBtn = makeEl("button", "btn-danger", "Excluir");
    deleteBtn.onclick = function () { deleteSale(s); };

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    card.appendChild(actions);

    list.appendChild(card);
  });
}

// Pesquisa e filtros
["saleSearch", "filterClient", "filterService", "filterStatus", "filterFrom", "filterTo"].forEach(function (id) {
  el(id).addEventListener("input", renderSales);
  el(id).addEventListener("change", renderSales);
});

el("clearFilters").onclick = function () {
  el("saleSearch").value = "";
  el("filterClient").value = "";
  el("filterService").value = "";
  el("filterStatus").value = "";
  el("filterFrom").value = "";
  el("filterTo").value = "";
  renderSales();
};

// Janela de cadastro / edição
function openSaleForm(sale) {
  editingSaleId = sale ? sale.id : null;
  el("saleModalTitle").textContent = sale ? "Editar venda" : "Nova venda";
  el("saleClient").value = sale ? sale.client_id : "";
  el("saleService").value = sale ? sale.service || "" : "";
  el("saleAmount").value = sale ? String(sale.amount).replace(".", ",") : "";
  el("saleDate").value = sale ? sale.sale_date : todayString();
  el("saleMethod").value = sale ? sale.payment_method || "" : "";
  el("saleStatus").value = sale ? sale.payment_status : "pendente";
  el("saleNotes").value = sale ? sale.notes || "" : "";

  el("saleFormMsg").textContent = salesClients.length === 0
    ? "Cadastre um cliente antes de registrar uma venda."
    : "";

  el("saleModal").classList.remove("hidden");
}

function closeSaleForm() {
  el("saleModal").classList.add("hidden");
}

el("newSaleBtn").onclick = function () { openSaleForm(null); };
el("saleCancel").onclick = closeSaleForm;

el("saleSave").onclick = async function () {
  var clientId = el("saleClient").value;
  var service = el("saleService").value.trim();
  var amount = parseMoney(el("saleAmount").value);
  var date = el("saleDate").value;

  if (!clientId) {
    el("saleFormMsg").textContent = "Escolha o cliente.";
    return;
  }
  if (!service) {
    el("saleFormMsg").textContent = "Digite o serviço contratado.";
    return;
  }
  if (amount === null || amount < 0) {
    el("saleFormMsg").textContent = "Digite um valor válido.";
    return;
  }
  if (!date) {
    el("saleFormMsg").textContent = "Escolha a data da venda.";
    return;
  }

  var data = {
    client_id: clientId,
    service: service,
    amount: amount,
    sale_date: date,
    payment_method: el("saleMethod").value || null,
    payment_status: el("saleStatus").value,
    notes: el("saleNotes").value.trim() || null
  };

  // Guarda quem fez a venda (só nas vendas novas)
  if (!editingSaleId) data.seller = currentUserName;

  var btn = el("saleSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var result;
  if (editingSaleId) {
    result = await db.from("sales").update(data).eq("id", editingSaleId);
  } else {
    result = await db.from("sales").insert(data);
  }

  btn.disabled = false;
  btn.textContent = "Salvar";

  if (result.error) {
    el("saleFormMsg").textContent = "Não foi possível salvar. Tente de novo.";
    return;
  }

  closeSaleForm();
  loadSales();
};

// Excluir
async function deleteSale(sale) {
  if (!confirm("Excluir a venda de " + clientNameById(sale.client_id) + " (" + sale.service + ")?")) return;

  var result = await db.from("sales").delete().eq("id", sale.id);

  if (result.error) {
    alert("Não foi possível excluir esta venda.");
    return;
  }

  loadSales();
}

// ---------- DATAS (ajuda) ----------
function pad2(n) {
  return String(n).padStart(2, "0");
}

function monthStartString() {
  var d = new Date();
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-01";
}

function monthEndString() {
  var d = new Date();
  var last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return last.getFullYear() + "-" + pad2(last.getMonth() + 1) + "-" + pad2(last.getDate());
}

function monthLabel(key) {
  var p = key.split("-");
  return new Date(Number(p[0]), Number(p[1]) - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric"
  });
}

// ---------- FINANCEIRO ----------
// Vendas pagas contam como receita recebida direto da tabela de vendas
// (não são copiadas), então nada é contado duas vezes.
var finSales = [];
var finTx = [];
var finClients = [];
var finLoadError = false;
var finDatesSet = false;
var txType = "despesa";
var editingTxId = null;

var defaultExpenseCategories = [
  "Software e assinaturas",
  "Impostos",
  "Marketing e anúncios",
  "Equipamentos",
  "Internet e telefone",
  "Aluguel",
  "Freelancers",
  "Outros"
];

async function loadFinance() {
  el("finMsg").textContent = "Carregando...";

  if (!finDatesSet) {
    el("finFrom").value = monthStartString();
    el("finTo").value = monthEndString();
    finDatesSet = true;
  }

  var results = await Promise.all([
    db.from("transactions").select("*"),
    db.from("sales").select("id, client_id, service, amount, sale_date, payment_status"),
    db.from("clients").select("id, name")
  ]);

  if (results[0].error || results[1].error || results[2].error) {
    finTx = [];
    finSales = [];
    finClients = [];
    finLoadError = true;
  } else {
    finTx = results[0].data;
    finSales = results[1].data;
    finClients = results[2].data;
    finLoadError = false;
  }

  fillFinanceCategories();
  renderFinance();
}

function financeEntries() {
  var names = {};
  finClients.forEach(function (c) { names[c.id] = c.name; });

  var list = [];

  finSales.forEach(function (s) {
    list.push({
      kind: "sale",
      id: s.id,
      type: "receita",
      title: s.service,
      sub: names[s.client_id] || "Cliente removido",
      category: "Venda",
      amount: Number(s.amount) || 0,
      date: s.sale_date,
      status: s.payment_status,
      notes: null
    });
  });

  finTx.forEach(function (t) {
    list.push({
      kind: "tx",
      id: t.id,
      type: t.type,
      title: t.description,
      sub: t.category || "",
      category: t.category || "",
      amount: Number(t.amount) || 0,
      date: t.transaction_date,
      status: t.payment_status,
      notes: t.notes,
      raw: t
    });
  });

  return list;
}

function fillFinanceCategories() {
  var select = el("finCategory");
  var keep = select.value;
  select.innerHTML = "";
  addOption(select, "", "Todas");

  var seen = [];
  if (finSales.length) seen.push("Venda");
  finTx.forEach(function (t) {
    if (t.category && seen.indexOf(t.category) === -1) seen.push(t.category);
  });
  seen.sort();
  seen.forEach(function (name) { addOption(select, name, name); });
  select.value = keep;

  var options = defaultExpenseCategories.slice();
  finTx.forEach(function (t) {
    if (t.category && options.indexOf(t.category) === -1) options.push(t.category);
  });
  el("txCategoryOptions").innerHTML = "";
  options.forEach(function (name) {
    var opt = document.createElement("option");
    opt.value = name;
    el("txCategoryOptions").appendChild(opt);
  });
}

function renderFinance() {
  var from = el("finFrom").value;
  var to = el("finTo").value;
  var fType = el("finType").value;
  var fStatus = el("finStatus").value;
  var fCategory = el("finCategory").value;
  var term = el("finSearch").value.trim().toLowerCase();

  var all = financeEntries();

  // Período
  var inPeriod = all.filter(function (e) {
    return (!from || e.date >= from) && (!to || e.date <= to);
  });

  // Cartões de resumo
  var income = 0, expense = 0, receivable = 0, payable = 0;
  inPeriod.forEach(function (e) {
    if (e.status === "cancelado") return;
    if (e.type === "receita") {
      if (e.status === "pago") income += e.amount;
      else receivable += e.amount;
    } else {
      if (e.status === "pago") expense += e.amount;
      else payable += e.amount;
    }
  });

  var profit = income - expense;
  var balance = profit + receivable - payable;

  el("statIncome").textContent = formatMoney(income);
  el("statExpense").textContent = formatMoney(expense);
  el("statProfit").textContent = formatMoney(profit);
  el("statBalance").textContent = formatMoney(balance);
  el("statReceivable").textContent = formatMoney(receivable);
  el("statPayable").textContent = formatMoney(payable);
  el("statProfit").classList.toggle("neg", profit < 0);
  el("statBalance").classList.toggle("neg", balance < 0);

  el("finPeriod").textContent =
    "Período: " + (from ? formatSaleDate(from) : "início") + " até " + (to ? formatSaleDate(to) : "hoje");

  renderFinanceReport(all);

  // Lista
  var shown = inPeriod.filter(function (e) {
    if (fType && e.type !== fType) return false;
    if (fStatus && e.status !== fStatus) return false;
    if (fCategory && e.category !== fCategory) return false;
    var text = [e.title, e.sub, e.category, e.notes].join(" ").toLowerCase();
    return text.indexOf(term) !== -1;
  });

  shown.sort(function (a, b) {
    if (a.date === b.date) return 0;
    return a.date < b.date ? 1 : -1;
  });

  var list = el("finList");
  list.innerHTML = "";

  if (finLoadError) {
    el("finMsg").textContent = "Não foi possível carregar o financeiro.";
  } else if (shown.length === 0) {
    el("finMsg").textContent = all.length === 0
      ? "Nenhum lançamento ainda."
      : "Nenhum lançamento neste filtro.";
  } else {
    el("finMsg").textContent = "";
  }

  shown.forEach(function (e, i) {
    var card = makeEl("div", "client-card");
    card.style.animationDelay = Math.min(i, 10) * 50 + "ms";

    var top = makeEl("div", "sale-top");
    var left = makeEl("div");
    left.appendChild(makeEl("div", "client-name", e.title));
    if (e.sub) left.appendChild(makeEl("div", "client-company", e.sub));
    top.appendChild(left);
    top.appendChild(makeEl(
      "div",
      "sale-amount " + (e.type === "receita" ? "in" : "out"),
      (e.type === "receita" ? "+ " : "- ") + formatMoney(e.amount)
    ));
    card.appendChild(top);

    var info = makeEl("div", "client-info");
    info.appendChild(makeEl("span", "", (e.type === "receita" ? "Receita" : "Despesa") + " · " + formatSaleDate(e.date)));
    if (e.kind === "sale") info.appendChild(makeEl("span", "", "Origem: Vendas (edite na página de Vendas)"));
    if (e.notes) info.appendChild(makeEl("span", "", "Obs.: " + e.notes));
    card.appendChild(info);

    card.appendChild(makeEl("span", "badge badge-" + e.status, statusNames[e.status] || e.status));

    if (e.kind === "tx") {
      var actions = makeEl("div", "client-actions");

      if (e.status === "pendente") {
        var paidBtn = makeEl("button", "btn-ghost", e.type === "receita" ? "Marcar como recebido" : "Marcar como pago");
        paidBtn.onclick = function () { markTransactionPaid(e.raw); };
        actions.appendChild(paidBtn);
      }

      var editBtn = makeEl("button", "btn-ghost", "Editar");
      editBtn.onclick = function () { openTxForm(e.raw.type, e.raw); };

      var deleteBtn = makeEl("button", "btn-danger", "Excluir");
      deleteBtn.onclick = function () { deleteTransaction(e.raw); };

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);
      card.appendChild(actions);
    }

    list.appendChild(card);
  });
}

// Relatório mensal: últimos 12 meses (só valores já pagos)
function renderFinanceReport(all) {
  var box = el("finReport");
  box.innerHTML = "";

  var now = new Date();
  var rows = 0;

  for (var i = 0; i < 12; i++) {
    var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var key = d.getFullYear() + "-" + pad2(d.getMonth() + 1);
    var income = 0;
    var expense = 0;

    all.forEach(function (e) {
      if (e.status !== "pago" || String(e.date).slice(0, 7) !== key) return;
      if (e.type === "receita") income += e.amount;
      else expense += e.amount;
    });

    if (income === 0 && expense === 0 && i !== 0) continue;

    var profit = income - expense;
    var row = makeEl("div", "history-row");
    var left = makeEl("div");
    left.appendChild(makeEl("span", "", monthLabel(key)));
    left.appendChild(makeEl("small", "", "Receitas " + formatMoney(income) + " · Despesas " + formatMoney(expense)));
    row.appendChild(left);
    row.appendChild(makeEl("b", profit < 0 ? "neg" : "pos", formatMoney(profit)));
    box.appendChild(row);
    rows++;
  }

  if (rows === 0) box.appendChild(makeEl("p", "muted", "Sem movimentações ainda."));
}

["finFrom", "finTo", "finType", "finStatus", "finCategory", "finSearch"].forEach(function (id) {
  el(id).addEventListener("input", renderFinance);
  el(id).addEventListener("change", renderFinance);
});

// Janela de receita / despesa
function openTxForm(type, tx) {
  txType = type;
  editingTxId = tx ? tx.id : null;

  el("txModalTitle").textContent =
    (tx ? "Editar " : "Nova ") + (type === "receita" ? "receita" : "despesa");
  el("txDescription").value = tx ? tx.description || "" : "";
  el("txCategory").value = tx ? tx.category || "" : "";
  el("txAmount").value = tx ? String(tx.amount).replace(".", ",") : "";
  el("txDate").value = tx ? tx.transaction_date : todayString();
  el("txStatus").value = tx ? tx.payment_status : "pago";
  el("txNotes").value = tx ? tx.notes || "" : "";
  el("txFormMsg").textContent = "";
  el("txModal").classList.remove("hidden");
  el("txDescription").focus();
}

function closeTxForm() {
  el("txModal").classList.add("hidden");
}

el("newIncomeBtn").onclick = function () { openTxForm("receita", null); };
el("newExpenseBtn").onclick = function () { openTxForm("despesa", null); };
el("txCancel").onclick = closeTxForm;

el("txSave").onclick = async function () {
  var description = el("txDescription").value.trim();
  var amount = parseMoney(el("txAmount").value);
  var date = el("txDate").value;

  if (!description) {
    el("txFormMsg").textContent = "Digite a descrição.";
    return;
  }
  if (amount === null || amount < 0) {
    el("txFormMsg").textContent = "Digite um valor válido.";
    return;
  }
  if (!date) {
    el("txFormMsg").textContent = "Escolha a data.";
    return;
  }

  var data = {
    type: txType,
    description: description,
    category: el("txCategory").value.trim() || null,
    amount: amount,
    transaction_date: date,
    payment_status: el("txStatus").value,
    notes: el("txNotes").value.trim() || null
  };

  var btn = el("txSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var result;
  if (editingTxId) {
    result = await db.from("transactions").update(data).eq("id", editingTxId);
  } else {
    result = await db.from("transactions").insert(data);
  }

  btn.disabled = false;
  btn.textContent = "Salvar";

  if (result.error) {
    el("txFormMsg").textContent = "Não foi possível salvar. Tente de novo.";
    return;
  }

  closeTxForm();
  loadFinance();
};

async function markTransactionPaid(tx) {
  var result = await db.from("transactions").update({ payment_status: "pago" }).eq("id", tx.id);
  if (result.error) {
    alert("Não foi possível atualizar o pagamento.");
    return;
  }
  loadFinance();
}

async function deleteTransaction(tx) {
  if (!confirm("Excluir o lançamento " + tx.description + "?")) return;

  var result = await db.from("transactions").delete().eq("id", tx.id);
  if (result.error) {
    alert("Não foi possível excluir este lançamento.");
    return;
  }
  loadFinance();
}

// ---------- METAS MENSAIS ----------
var goals = [];
var goalSales = [];
var goalsLoadError = false;

async function loadGoals() {
  el("goalsMsg").textContent = "Carregando...";

  var results = await Promise.all([
    db.from("goals").select("*").order("month", { ascending: false }),
    db.from("sales").select("amount, sale_date, payment_status")
  ]);

  if (results[0].error || results[1].error) {
    goals = [];
    goalSales = [];
    goalsLoadError = true;
  } else {
    goals = results[0].data;
    goalSales = results[1].data;
    goalsLoadError = false;
  }

  if (!el("goalMonth").value) {
    el("goalMonth").value = todayString().slice(0, 7);
  }

  renderGoals();
}

function achievedFor(key) {
  var total = 0;
  goalSales.forEach(function (s) {
    if (s.payment_status === "cancelado") return;
    if (String(s.sale_date).slice(0, 7) === key) total += Number(s.amount) || 0;
  });
  return total;
}

function renderGoals() {
  var currentKey = todayString().slice(0, 7);
  var current = null;

  goals.forEach(function (g) {
    if (String(g.month).slice(0, 7) === currentKey) current = g;
  });

  el("goalCurrentTitle").textContent = "Meta de " + monthLabel(currentKey);

  if (goalsLoadError) {
    el("goalCurrentMsg").textContent = "Não foi possível carregar as metas.";
    el("goalCurrentBox").classList.add("hidden");
  } else if (!current) {
    el("goalCurrentMsg").textContent =
      "Você ainda não definiu a meta deste mês. Já alcançado em vendas: " + formatMoney(achievedFor(currentKey)) + ".";
    el("goalCurrentBox").classList.add("hidden");
  } else {
    var target = Number(current.target_amount);
    var achieved = achievedFor(currentKey);
    var percent = target > 0 ? Math.round((achieved / target) * 100) : 0;

    el("goalCurrentMsg").textContent = achieved >= target ? "Meta batida. Parabéns!" : "";
    el("goalTarget").textContent = formatMoney(target);
    el("goalAchieved").textContent = formatMoney(achieved);
    el("goalMissing").textContent = formatMoney(Math.max(0, target - achieved));
    el("goalPercent").textContent = percent + "%";
    el("goalCurrentBox").classList.remove("hidden");

    var bar = el("goalBar");
    bar.style.width = "0";
    bar.classList.toggle("done", achieved >= target);
    setTimeout(function () { bar.style.width = Math.min(100, percent) + "%"; }, 80);
  }

  // Histórico
  var list = el("goalsList");
  list.innerHTML = "";

  if (goalsLoadError) {
    el("goalsMsg").textContent = "";
  } else if (goals.length === 0) {
    el("goalsMsg").textContent = "Nenhuma meta definida ainda.";
  } else {
    el("goalsMsg").textContent = "";
  }

  goals.forEach(function (g, i) {
    var key = String(g.month).slice(0, 7);
    var target = Number(g.target_amount);
    var achieved = achievedFor(key);
    var percent = target > 0 ? Math.round((achieved / target) * 100) : 0;

    var card = makeEl("div", "client-card");
    card.style.animationDelay = Math.min(i, 10) * 50 + "ms";

    var top = makeEl("div", "sale-top");
    var left = makeEl("div");
    left.appendChild(makeEl("div", "client-name", monthLabel(key)));
    left.appendChild(makeEl("div", "client-company", "Meta " + formatMoney(target)));
    top.appendChild(left);
    top.appendChild(makeEl("div", "sale-amount " + (achieved >= target ? "in" : ""), percent + "%"));
    card.appendChild(top);

    var info = makeEl("div", "client-info");
    info.appendChild(makeEl("span", "", "Alcançado: " + formatMoney(achieved)));
    if (achieved < target) info.appendChild(makeEl("span", "", "Faltou: " + formatMoney(target - achieved)));
    card.appendChild(info);

    var progress = makeEl("div", "progress");
    var fill = makeEl("div", "progress-fill" + (achieved >= target ? " done" : ""));
    progress.appendChild(fill);
    card.appendChild(progress);
    setTimeout(function () { fill.style.width = Math.min(100, percent) + "%"; }, 80);

    var actions = makeEl("div", "client-actions");

    var editBtn = makeEl("button", "btn-ghost", "Editar");
    editBtn.onclick = function () {
      el("goalMonth").value = key;
      el("goalAmount").value = String(target).replace(".", ",");
      el("goalFormMsg").textContent = "";
      el("goalAmount").focus();
    };

    var deleteBtn = makeEl("button", "btn-danger", "Excluir");
    deleteBtn.onclick = function () { deleteGoal(g, key); };

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    card.appendChild(actions);

    list.appendChild(card);
  });
}

el("goalSave").onclick = async function () {
  var month = el("goalMonth").value;
  var amount = parseMoney(el("goalAmount").value);

  if (!month) {
    el("goalFormMsg").textContent = "Escolha o mês.";
    return;
  }
  if (amount === null || amount <= 0) {
    el("goalFormMsg").textContent = "Digite um valor de meta maior que zero.";
    return;
  }

  var btn = el("goalSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var result = await db.from("goals").upsert(
    { month: month + "-01", target_amount: amount },
    { onConflict: "month" }
  );

  btn.disabled = false;
  btn.textContent = "Salvar meta";

  if (result.error) {
    el("goalFormMsg").textContent = "Não foi possível salvar a meta. Tente de novo.";
    return;
  }

  el("goalFormMsg").textContent = "";
  el("goalAmount").value = "";
  loadGoals();
};

async function deleteGoal(goal, key) {
  if (!confirm("Excluir a meta de " + monthLabel(key) + "?")) return;

  var result = await db.from("goals").delete().eq("id", goal.id);
  if (result.error) {
    alert("Não foi possível excluir esta meta.");
    return;
  }
  loadGoals();
}

// ---------- IMAGENS (ajuda) ----------
// Reduz a imagem antes de enviar (mais rápido e economiza espaço)
function resizeImage(file, maxSize) {
  return new Promise(function (resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();

    img.onload = function () {
      var scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      var w = Math.round(img.width * scale);
      var h = Math.round(img.height * scale);
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;

      var type = file.type === "image/png" ? "image/png" : "image/jpeg";
      var ctx = canvas.getContext("2d");
      if (type === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);

      canvas.toBlob(function (blob) {
        URL.revokeObjectURL(url);
        if (blob) resolve({ blob: blob, type: type });
        else reject(new Error("Falha ao preparar a imagem."));
      }, type, 0.88);
    };

    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem."));
    };

    img.src = url;
  });
}

function newFileName(type) {
  var id = window.crypto && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(16).slice(2);
  return id + (type === "image/png" ? ".png" : ".jpg");
}

async function uploadImage(bucket, file, maxSize) {
  var prepared = await resizeImage(file, maxSize);
  var path = newFileName(prepared.type);

  var result = await db.storage.from(bucket).upload(path, prepared.blob, {
    contentType: prepared.type,
    upsert: false
  });

  if (result.error) throw new Error("Falha no envio da imagem.");
  return path;
}

async function removeImage(bucket, path) {
  if (!path) return;
  try {
    await db.storage.from(bucket).remove([path]);
  } catch (e) {}
}

// Links temporários (os arquivos são privados)
async function signedUrlMap(bucket, paths) {
  var map = {};
  var list = paths.filter(function (p) { return !!p; });
  if (list.length === 0) return map;

  var result = await db.storage.from(bucket).createSignedUrls(list, 3600);
  if (!result.error && result.data) {
    result.data.forEach(function (item) {
      if (item.signedUrl) map[item.path] = item.signedUrl;
    });
  }
  return map;
}

// Mostra a imagem escolhida antes de salvar
function showFilePreview(input, previewEl, onFile) {
  input.addEventListener("change", function () {
    var file = input.files && input.files[0];
    if (!file) return;
    previewEl.src = URL.createObjectURL(file);
    previewEl.classList.remove("hidden");
    onFile(file);
  });
}

// ---------- VISUALIZADOR DE IMAGEM ----------
function openViewer(opts) {
  el("viewerImg").src = opts.url || "";
  el("viewerImg").classList.toggle("hidden", !opts.url);
  el("viewerTitle").textContent = opts.title || "";
  el("viewerMeta").textContent = opts.meta || "";
  el("viewerDesc").textContent = opts.desc || "";

  var box = el("viewerActions");
  box.innerHTML = "";

  (opts.actions || []).forEach(function (a) {
    var btn = makeEl("button", a.cls, a.label);
    btn.onclick = function () {
      closeViewer();
      a.run();
    };
    box.appendChild(btn);
  });

  var close = makeEl("button", "btn-ghost", "Fechar");
  close.onclick = closeViewer;
  box.appendChild(close);

  el("viewerModal").classList.remove("hidden");
}

function closeViewer() {
  el("viewerModal").classList.add("hidden");
}

el("viewerModal").onclick = function (e) {
  if (e.target === el("viewerModal")) closeViewer();
};

// ---------- BIBLIOTECA DE PROMPTS ----------
var promptCategories = [
  "Pizzarias",
  "Sorveterias",
  "Restaurantes",
  "Barbearias",
  "Salões de beleza",
  "Lojas de roupas",
  "Clínicas",
  "Academias",
  "Confeitarias",
  "Outros segmentos"
];

var prompts = [];
var promptImages = {};
var promptsLoadError = false;
var editingPromptId = null;
var editingPromptPath = null;
var promptFile = null;
var promptRemove = false;

// Saudação pelo relógio do aparelho
function greetingText() {
  var hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

function fillSelect(select, items, firstLabel) {
  var keep = select.value;
  select.innerHTML = "";
  if (firstLabel !== null) addOption(select, "", firstLabel);
  items.forEach(function (name) { addOption(select, name, name); });
  select.value = keep;
}

async function loadPrompts() {
  el("promptGreeting").textContent = greetingText() + (currentUserName ? ", " + currentUserName : "");
  el("promptsMsg").textContent = "Carregando...";

  var result = await db.from("prompts").select("*").order("created_at", { ascending: false });

  if (result.error) {
    prompts = [];
    promptsLoadError = true;
    promptImages = {};
  } else {
    prompts = result.data;
    promptsLoadError = false;
    promptImages = await signedUrlMap("prompt-references", prompts.map(function (p) { return p.reference_image_path; }));
  }

  fillSelect(el("promptFilterCategory"), promptCategories, "Todas");
  fillSelect(el("promptCategory"), promptCategories, null);
  renderPrompts();
}

function copyText(text, btn) {
  function done() {
    var old = btn.textContent;
    btn.textContent = "Copiado!";
    setTimeout(function () { btn.textContent = old; }, 1500);
  }

  function fallback() {
    var area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(area);
    done();
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}

function renderPrompts() {
  var term = el("promptSearch").value.trim().toLowerCase();
  var cat = el("promptFilterCategory").value;
  var list = el("promptsList");
  list.innerHTML = "";

  var shown = prompts.filter(function (p) {
    if (cat && p.category !== cat) return false;
    var text = [p.title, p.description, p.content].join(" ").toLowerCase();
    return text.indexOf(term) !== -1;
  });

  if (promptsLoadError) {
    el("promptsMsg").textContent = "Não foi possível carregar os prompts.";
  } else if (shown.length === 0) {
    el("promptsMsg").textContent = prompts.length === 0
      ? "Nenhum prompt salvo ainda."
      : "Nenhum prompt encontrado.";
  } else {
    el("promptsMsg").textContent = "";
  }

  shown.forEach(function (p, i) {
    var card = makeEl("div", "client-card");
    card.style.animationDelay = Math.min(i, 10) * 50 + "ms";

    var top = makeEl("div", "prompt-top");
    var main = makeEl("div", "prompt-main");
    main.appendChild(makeEl("div", "client-name", p.title));
    main.appendChild(makeEl("span", "badge badge-pendente", p.category));
    if (p.description) main.appendChild(makeEl("p", "muted", p.description));
    top.appendChild(main);

    var url = promptImages[p.reference_image_path];
    if (url) {
      var img = document.createElement("img");
      img.className = "thumb";
      img.src = url;
      img.alt = "Imagem de referência";
      img.loading = "lazy";
      img.onclick = function () {
        openViewer({ url: url, title: p.title, meta: "Imagem de referência", desc: "", actions: [] });
      };
      top.appendChild(img);
    }
    card.appendChild(top);

    var content = makeEl("div", "prompt-content clamp", p.content);
    content.title = "Toque para ver tudo";
    content.onclick = function () { content.classList.toggle("clamp"); };
    card.appendChild(content);

    card.appendChild(makeEl("p", "muted", "Criado em " + formatDate(p.created_at)));

    var actions = makeEl("div", "client-actions");

    var copyBtn = makeEl("button", "btn-orange", "Copiar prompt");
    copyBtn.onclick = function () { copyText(p.content, copyBtn); };

    var editBtn = makeEl("button", "btn-ghost", "Editar");
    editBtn.onclick = function () { openPromptForm(p); };

    var deleteBtn = makeEl("button", "btn-danger", "Excluir");
    deleteBtn.onclick = function () { deletePrompt(p); };

    actions.appendChild(copyBtn);
    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    card.appendChild(actions);

    list.appendChild(card);
  });
}

el("promptSearch").addEventListener("input", renderPrompts);
el("promptFilterCategory").addEventListener("change", renderPrompts);

showFilePreview(el("promptImage"), el("promptPreview"), function (file) {
  promptFile = file;
  promptRemove = false;
  el("promptRemoveImage").classList.remove("hidden");
});

el("promptRemoveImage").onclick = function () {
  promptFile = null;
  promptRemove = true;
  el("promptImage").value = "";
  el("promptPreview").classList.add("hidden");
  el("promptRemoveImage").classList.add("hidden");
};

function openPromptForm(p) {
  editingPromptId = p ? p.id : null;
  editingPromptPath = p ? p.reference_image_path : null;
  promptFile = null;
  promptRemove = false;

  el("promptModalTitle").textContent = p ? "Editar prompt" : "Novo prompt";
  el("promptTitle").value = p ? p.title : "";
  el("promptCategory").value = p ? p.category : promptCategories[0];
  el("promptDescription").value = p ? p.description || "" : "";
  el("promptContent").value = p ? p.content : "";
  el("promptImage").value = "";
  el("promptFormMsg").textContent = "";

  var url = p ? promptImages[p.reference_image_path] : "";
  if (url) {
    el("promptPreview").src = url;
    el("promptPreview").classList.remove("hidden");
    el("promptRemoveImage").classList.remove("hidden");
  } else {
    el("promptPreview").classList.add("hidden");
    el("promptRemoveImage").classList.add("hidden");
  }

  el("promptModal").classList.remove("hidden");
  el("promptTitle").focus();
}

function closePromptForm() {
  el("promptModal").classList.add("hidden");
}

el("newPromptBtn").onclick = function () {
  fillSelect(el("promptCategory"), promptCategories, null);
  openPromptForm(null);
};
el("promptCancel").onclick = closePromptForm;

el("promptSave").onclick = async function () {
  var title = el("promptTitle").value.trim();
  var content = el("promptContent").value.trim();

  if (!title) {
    el("promptFormMsg").textContent = "Digite o título.";
    return;
  }
  if (!content) {
    el("promptFormMsg").textContent = "Digite o conteúdo do prompt.";
    return;
  }

  var btn = el("promptSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var newPath = null;
  if (promptFile) {
    try {
      newPath = await uploadImage("prompt-references", promptFile, 1600);
    } catch (e) {
      el("promptFormMsg").textContent = e.message;
      btn.disabled = false;
      btn.textContent = "Salvar";
      return;
    }
  }

  var data = {
    title: title,
    category: el("promptCategory").value,
    description: el("promptDescription").value.trim() || null,
    content: content
  };
  if (newPath) data.reference_image_path = newPath;
  else if (promptRemove) data.reference_image_path = null;

  var result;
  if (editingPromptId) {
    result = await db.from("prompts").update(data).eq("id", editingPromptId);
  } else {
    result = await db.from("prompts").insert(data);
  }

  btn.disabled = false;
  btn.textContent = "Salvar";

  if (result.error) {
    if (newPath) removeImage("prompt-references", newPath);
    el("promptFormMsg").textContent = "Não foi possível salvar. Tente de novo.";
    return;
  }

  if ((newPath || promptRemove) && editingPromptPath) {
    removeImage("prompt-references", editingPromptPath);
  }

  closePromptForm();
  loadPrompts();
};

async function deletePrompt(p) {
  if (!confirm("Excluir o prompt " + p.title + "?")) return;

  var result = await db.from("prompts").delete().eq("id", p.id);
  if (result.error) {
    alert("Não foi possível excluir este prompt.");
    return;
  }

  removeImage("prompt-references", p.reference_image_path);
  loadPrompts();
}

// ---------- PORTFÓLIO ----------
var projectCategories = [
  "Posts para Instagram",
  "Stories",
  "Identidade visual",
  "Logotipos",
  "Cardápios",
  "Banners",
  "Artes promocionais",
  "Outros"
];

var projects = [];
var projectImages = {};
var projectsLoadError = false;
var editingProjectId = null;
var editingProjectPath = null;
var projectFile = null;

async function loadPortfolio() {
  el("portfolioMsg").textContent = "Carregando...";

  var result = await db.from("portfolio_projects").select("*").order("created_at", { ascending: false });

  if (result.error) {
    projects = [];
    projectsLoadError = true;
    projectImages = {};
  } else {
    projects = result.data;
    projectsLoadError = false;
    projectImages = await signedUrlMap("portfolio", projects.map(function (p) { return p.image_path; }));
  }

  fillSelect(el("projectFilterCategory"), projectCategories, "Todas");
  fillSelect(el("projectCategory"), projectCategories, null);
  renderPortfolio();
}

function renderPortfolio() {
  var term = el("projectSearch").value.trim().toLowerCase();
  var cat = el("projectFilterCategory").value;
  var gallery = el("gallery");
  gallery.innerHTML = "";

  var shown = projects.filter(function (p) {
    if (cat && p.category !== cat) return false;
    var text = [p.name, p.client_name, p.description].join(" ").toLowerCase();
    return text.indexOf(term) !== -1;
  });

  el("portfolioCount").textContent = projects.length + (projects.length === 1 ? " projeto" : " projetos");

  if (projectsLoadError) {
    el("portfolioMsg").textContent = "Não foi possível carregar o portfólio.";
  } else if (shown.length === 0) {
    el("portfolioMsg").textContent = projects.length === 0
      ? "Nenhum projeto cadastrado ainda."
      : "Nenhum projeto encontrado.";
  } else {
    el("portfolioMsg").textContent = "";
  }

  shown.forEach(function (p, i) {
    var item = makeEl("button", "gallery-item");
    item.style.animationDelay = Math.min(i, 10) * 50 + "ms";

    var url = projectImages[p.image_path];
    if (url) {
      var img = document.createElement("img");
      img.src = url;
      img.alt = p.name;
      img.loading = "lazy";
      item.appendChild(img);
    } else {
      item.appendChild(makeEl("div", "gallery-empty"));
    }

    var info = makeEl("div", "gallery-info");
    info.appendChild(makeEl("b", "", p.name));
    info.appendChild(makeEl("small", "", p.category + (p.client_name ? " · " + p.client_name : "")));
    item.appendChild(info);

    item.onclick = function () {
      openViewer({
        url: url,
        title: p.name,
        meta: p.category + (p.client_name ? " · Cliente: " + p.client_name : "") + " · " + formatDate(p.created_at),
        desc: p.description || "",
        actions: [
          { label: "Editar", cls: "btn-ghost", run: function () { openProjectForm(p); } },
          { label: "Excluir", cls: "btn-danger", run: function () { deleteProject(p); } }
        ]
      });
    };

    gallery.appendChild(item);
  });
}

el("projectSearch").addEventListener("input", renderPortfolio);
el("projectFilterCategory").addEventListener("change", renderPortfolio);

showFilePreview(el("projectImage"), el("projectPreview"), function (file) {
  projectFile = file;
});

function openProjectForm(p) {
  editingProjectId = p ? p.id : null;
  editingProjectPath = p ? p.image_path : null;
  projectFile = null;

  el("projectModalTitle").textContent = p ? "Editar projeto" : "Novo projeto";
  el("projectName").value = p ? p.name : "";
  el("projectCategory").value = p ? p.category : projectCategories[0];
  el("projectClient").value = p ? p.client_name || "" : "";
  el("projectDescription").value = p ? p.description || "" : "";
  el("projectImage").value = "";
  el("projectFormMsg").textContent = "";

  var url = p ? projectImages[p.image_path] : "";
  if (url) {
    el("projectPreview").src = url;
    el("projectPreview").classList.remove("hidden");
  } else {
    el("projectPreview").classList.add("hidden");
  }

  el("projectModal").classList.remove("hidden");
}

function closeProjectForm() {
  el("projectModal").classList.add("hidden");
}

el("newProjectBtn").onclick = function () {
  fillSelect(el("projectCategory"), projectCategories, null);
  openProjectForm(null);
};
el("projectCancel").onclick = closeProjectForm;

el("projectSave").onclick = async function () {
  var name = el("projectName").value.trim();

  if (!name) {
    el("projectFormMsg").textContent = "Digite o nome do projeto.";
    return;
  }
  if (!editingProjectId && !projectFile) {
    el("projectFormMsg").textContent = "Escolha a imagem do projeto.";
    return;
  }

  var btn = el("projectSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  var newPath = null;
  if (projectFile) {
    try {
      newPath = await uploadImage("portfolio", projectFile, 1600);
    } catch (e) {
      el("projectFormMsg").textContent = e.message;
      btn.disabled = false;
      btn.textContent = "Salvar";
      return;
    }
  }

  var data = {
    name: name,
    category: el("projectCategory").value,
    client_name: el("projectClient").value.trim() || null,
    description: el("projectDescription").value.trim() || null
  };
  if (newPath) data.image_path = newPath;

  var result;
  if (editingProjectId) {
    result = await db.from("portfolio_projects").update(data).eq("id", editingProjectId);
  } else {
    result = await db.from("portfolio_projects").insert(data);
  }

  btn.disabled = false;
  btn.textContent = "Salvar";

  if (result.error) {
    if (newPath) removeImage("portfolio", newPath);
    el("projectFormMsg").textContent = "Não foi possível salvar. Tente de novo.";
    return;
  }

  if (newPath && editingProjectPath) removeImage("portfolio", editingProjectPath);

  closeProjectForm();
  loadPortfolio();
};

async function deleteProject(p) {
  if (!confirm("Excluir o projeto " + p.name + "?")) return;

  var result = await db.from("portfolio_projects").delete().eq("id", p.id);
  if (result.error) {
    alert("Não foi possível excluir este projeto.");
    return;
  }

  removeImage("portfolio", p.image_path);
  loadPortfolio();
}

// ---------- CONFIGURAÇÕES ----------
var logoFile = null;

// Carrega as configurações e aplica no sistema (nome, logo, preferências)
async function loadAppSettings() {
  try {
    var result = await db.from("settings").select("*").eq("id", 1).maybeSingle();
    if (!result.error && result.data) {
      settings = {
        agency_name: result.data.agency_name || "",
        admin_name: result.data.admin_name || "",
        logo_path: result.data.logo_path || null,
        show_summary: result.data.show_summary !== false,
        animations: result.data.animations !== false
      };
    }
  } catch (e) {}

  logoUrl = "";
  if (settings.logo_path) {
    var map = await signedUrlMap("agency-assets", [settings.logo_path]);
    logoUrl = map[settings.logo_path] || "";
  }

  applySettings();
}

function applySettings() {
  el("agencyName").textContent = settings.agency_name;
  document.title = (settings.agency_name || "Oliveira Design") + " | Dashboard";
  if (logoUrl) el("sideLogo").src = logoUrl;
  document.body.classList.toggle("no-motion", settings.animations === false);
}

async function loadSettingsPage() {
  el("setAgencyName").value = settings.agency_name;
  el("setAdminName").value = settings.admin_name;
  el("setShowSummary").checked = settings.show_summary !== false;
  el("setAnimations").checked = settings.animations !== false;
  el("setLogo").value = "";
  logoFile = null;
  el("settingsMsg").textContent = "";
  el("passMsg").textContent = "";

  if (logoUrl) {
    el("logoPreview").src = logoUrl;
    el("logoPreview").classList.remove("hidden");
  } else {
    el("logoPreview").classList.add("hidden");
  }

  try {
    var session = await db.auth.getSession();
    el("setAdminEmail").value = session.data.session
      ? session.data.session.user.email.split("@")[0]
      : "";
  } catch (e) {}
}

showFilePreview(el("setLogo"), el("logoPreview"), function (file) {
  logoFile = file;
});

function setSettingsMsg(text, ok) {
  el("settingsMsg").textContent = text;
  el("settingsMsg").className = "form-msg" + (ok ? " ok" : "");
}

el("settingsSave").onclick = async function () {
  var btn = el("settingsSave");
  btn.disabled = true;
  btn.textContent = "Salvando...";
  setSettingsMsg("", false);

  var newLogoPath = settings.logo_path;

  if (logoFile) {
    try {
      newLogoPath = await uploadImage("agency-assets", logoFile, 800);
    } catch (e) {
      setSettingsMsg(e.message, false);
      btn.disabled = false;
      btn.textContent = "Salvar configurações";
      return;
    }
  }

  var data = {
    id: 1,
    agency_name: el("setAgencyName").value.trim() || null,
    admin_name: el("setAdminName").value.trim() || null,
    logo_path: newLogoPath,
    show_summary: el("setShowSummary").checked,
    animations: el("setAnimations").checked,
    updated_at: new Date().toISOString()
  };

  var result = await db.from("settings").upsert(data, { onConflict: "id" });

  btn.disabled = false;
  btn.textContent = "Salvar configurações";

  if (result.error) {
    if (logoFile) removeImage("agency-assets", newLogoPath);
    setSettingsMsg("Não foi possível salvar. Tente de novo.", false);
    return;
  }

  if (logoFile && settings.logo_path) removeImage("agency-assets", settings.logo_path);

  logoFile = null;
  await loadAppSettings();
  setSettingsMsg("Configurações salvas.", true);
};

// Alterar senha
el("passSave").onclick = async function () {
  var p1 = el("newPassword").value;
  var p2 = el("newPassword2").value;

  function msg(text, ok) {
    el("passMsg").textContent = text;
    el("passMsg").className = "form-msg" + (ok ? " ok" : "");
  }

  if (p1.length < 8) {
    msg("A senha precisa ter pelo menos 8 caracteres.", false);
    return;
  }
  if (p1 !== p2) {
    msg("As senhas não são iguais.", false);
    return;
  }

  var btn = el("passSave");
  btn.disabled = true;
  btn.textContent = "Alterando...";

  var result = await db.auth.updateUser({ password: p1 });

  btn.disabled = false;
  btn.textContent = "Alterar senha";

  if (result.error) {
    msg("Não foi possível alterar a senha. Tente de novo.", false);
    return;
  }

  el("newPassword").value = "";
  el("newPassword2").value = "";
  msg("Senha alterada com sucesso.", true);
};

// ---------- INÍCIO ----------
async function start() {
  var ok = await checkAccess();
  if (!ok) return;
  if (!setupHeader()) return;
  await loadAppSettings();
  loadRevenueChart();
}

start();
