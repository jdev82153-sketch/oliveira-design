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

function goToPage(page) {
  var items = document.querySelectorAll(".nav-item[data-page]");
  for (var i = 0; i < items.length; i++) {
    items[i].classList.toggle("active", items[i].getAttribute("data-page") === page);
  }

  el("pageTitle").textContent = pageNames[page];

  if (page === "dashboard") {
    el("pageDashboard").classList.remove("hidden");
    el("pageSoon").classList.add("hidden");
  } else {
    el("pageDashboard").classList.add("hidden");
    el("pageSoon").classList.remove("hidden");
    el("soonTitle").textContent = pageNames[page];
  }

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

// ---------- INÍCIO ----------
async function start() {
  var ok = await checkAccess();
  if (!ok) return;
  if (!setupHeader()) return;
  loadRevenueChart();
}

start();
