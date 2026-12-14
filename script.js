// ====== DADOS DO SUPABASE ======
var SUPABASE_URL = "https://nueobnbloeisvtokjvlg.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_uhnJRJZanyznLybvfIo31Q_V3UuVWIH";
var DOMINIO = "@oliveira.app";
// ===============================

var db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function el(id) {
  return document.getElementById(id);
}

function setMsg(id, text, type) {
  var box = el(id);
  box.textContent = text || "";
  box.className = "msg " + (type || "");
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function irParaDashboard(nome) {
  try {
    sessionStorage.setItem("userName", capitalizar(nome));
  } catch (e) {}
  window.location.href = "dashboard.html";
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
  var nome = el("email").value.trim().toLowerCase();
  var password = el("password").value;

  if (!nome || !password) {
    setMsg("loginMsg", "Preencha o nome e a senha.", "error");
    return;
  }

  var btn = el("loginBtn");
  btn.disabled = true;
  btn.textContent = "Entrando...";
  setMsg("loginMsg", "");

  var result = await db.auth.signInWithPassword({
    email: nome + DOMINIO,
    password: password
  });

  btn.disabled = false;
  btn.textContent = "Entrar";

  if (result.error) {
    setMsg("loginMsg", "Nome ou senha incorretos.", "error");
    return;
  }

  el("password").value = "";
  irParaDashboard(nome);
}

el("loginBtn").onclick = login;
el("password").addEventListener("keydown", function (e) {
  if (e.key === "Enter") login();
});
el("email").addEventListener("keydown", function (e) {
  if (e.key === "Enter") login();
});

// ---------- AO ABRIR O SITE ----------
// Se já estava logado, entra direto no dashboard.
async function start() {
  try {
    var result = await db.auth.getSession();

    if (result.data.session) {
      var nome = result.data.session.user.email.split("@")[0];
      irParaDashboard(nome);
    }
  } catch (e) {
    // se der erro, continua mostrando o login
  }
}

start();
