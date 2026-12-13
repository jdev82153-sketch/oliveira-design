// ====== COLE AQUI OS DADOS DO SEU SUPABASE ======
// Supabase > Project Settings > API
var SUPABASE_URL = "https://nueobnbloeisvtokjvlg.supabase.co";
var SUPABASE_ANON_KEY = "sb_publishable_uhnJRJZanyznLybvfIo31Q_V3UuVWIH";
// =================================================

var db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function el(id) {
  return document.getElementById(id);
}

var loginView = el("loginView");
var nameView = el("nameView");
var welcomeView = el("welcomeView");

// Mostra apenas uma tela por vez
function showView(view) {
  loginView.classList.add("hidden");
  nameView.classList.add("hidden");
  welcomeView.classList.add("hidden");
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

  el("welcomeText").textContent = "Bem-vindo, " + name;
  showView(welcomeView);
}

el("nameBtn").onclick = continueWithName;
el("nameInput").addEventListener("keydown", function (e) {
  if (e.key === "Enter") continueWithName();
});

// ---------- SAIR ----------
el("logoutBtn").onclick = async function () {
  await db.auth.signOut();
  el("email").value = "";
  setMsg("loginMsg", "");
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
