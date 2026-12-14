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
  clients: "pageClients",
  sales: "pageSales"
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
// Vendas canceladas não entram na soma.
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
  var result = await db.from("sales").select("sale_date, amount, payment_status").gte("sale_date", keys[0] + "-01");

  if (result.error) {
    note = "Não foi possível carregar as vendas.";
  } else {
    var any = false;
    for (var r = 0; r < result.data.length; r++) {
      if (result.data[r].payment_status === "cancelado") continue;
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

  shown.forEach(function (s) {
    var card = makeEl("div", "client-card");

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

// ---------- INÍCIO ----------
async function start() {
  var ok = await checkAccess();
  if (!ok) return;
  if (!setupHeader()) return;
  loadRevenueChart();
}

start();
