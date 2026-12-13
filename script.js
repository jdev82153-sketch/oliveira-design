// ====== DADOS DO SUPABASE ======
var SUPABASE_URL = "https://nueobnbloeisvtokjvlg.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_uhnJRJZanyznLybvfIo31Q_V3UuVWIH";
// ===============================

var db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function el(id) {
  return document.getElementById(id);
}

var loginView = el("loginView");
var nameView = el("nameView");
var appView = el("appView");

var userName = "";
var revenueChart = null;

// Mostra apenas uma tela por vez
function showView(view) {
  loginView.classList.add("hidden");
  nameView.classList.add("hidden");
  appView.classList.add("hidden");
  view.classList.remove("hidden");
}

function setMsg(id, text, type) {
  var box = el(id);
  box.textContent = text || "";
  box.className = "msg " + (type || "");
}

// ---------- MOSTRAR / OCULTAR SENHA ----------
el("eyeBtn").onclick = function () {
  var input = el("password");
  var hidden = input.type === "password";
  input.type = hidden ? "text" : "password";
  el("eyeBtn").textContent = hidden ? "Ocultar" : "Mostrar";
};

// ---------- ENTRAR ----------
async function login() {
  var email = el("email").value.trim();
  var password = el("password").value;

  if (!email || !password) {
    setMsg("loginMsg", "Preencha o e-mail e a senha.", "error");
    return;
  }

  var btn = el("loginBtn");
  btn.disabled = true;
  btn.textContent = "Entrando...";
  setMsg("loginMsg", "");

  var result = await db.auth.signInWithPassword({
    email: email,
    password: password
  });

  btn.disabled = false;
  btn.textContent = "Entrar";

  if (result.error) {
    setMsg("loginMsg", "E-mail ou senha incorretos.", "error");
    return;
  }

  el("password").value = "";
  el("nameInput").value = "";
  setMsg("nameMsg", "");
  showView(nameView);
}

el("loginBtn").onclick = login;
el("password").addEventListener("keydown", function (e) {
  if (e.key === "Enter") login();
});

// ---------- ESQUECI A SENHA ----------
el("forgotBtn").onclick = async function () {
  var email = el("email").value.trim();

  if (!email) {
    setMsg("loginMsg", "Digite seu e-mail acima primeiro.", "error");
    return;
  }

  var result = await db.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.href.split("#")[0]
  });

  if (result.error) {
    setMsg("loginMsg", "Não foi possível enviar o e-mail.", "error");
    return;
  }

  setMsg("loginMsg", "Enviamos um link de recuperação para o seu e-mail.", "ok");
};

// ---------- NOME ----------
function continueWithName() {
  var name = el("nameInput").value.trim();

  if (!name) {
    setMsg("nameMsg", "Digite seu nome para continuar.", "error");
    return;
  }

  userName = name;
  openDashboard();
}

el("nameBtn").onclick = continueWithName;
el("nameInput").addEventListener("keydown", function (e) {
  if (e.key === "Enter") continueWithName();
});

// ---------- DASHBOARD ----------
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

function openDashboard() {
  el("greeting").textContent = "Olá, " + userName;
  el("todayText").textContent = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  showView(appView);
  goToPage("dashboard");
  loadRevenueChart();
}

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
  var firstDay = keys[0] + "-01";
  var result = await db.from("sales").select("sale_date, amount").gte("sale_date", firstDay);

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

// ---------- SAIR ----------
el("logoutBtn").onclick = async function () {
  await db.auth.signOut();
  userName = "";
  el("email").value = "";
  setMsg("loginMsg", "");
  closeMenu();
  showView(loginView);
};

// ---------- AO ABRIR O SITE ----------
// Se já estava logado, pede o nome de novo. Se não, mostra o login.
async function start() {
  var result = await db.auth.getSession();

  if (result.data.session) {
    el("nameInput").value = "";
    showView(nameView);
  } else {
    showView(loginView);
  }
}

start();
