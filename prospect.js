// ===== PROSPECÇÃO: busca empresas no Google Places =====
// Usa a função "places-search" do Supabase (a chave do Google fica lá, não aqui).
// Precisa ser carregado DEPOIS do dashboard.js e do extras.js.

pageNames.prospect = "Prospecção";
pageBoxes.prospect = "pageProspect";

var prospectOriginalGoToPage = goToPage;
goToPage = function (page) {
  prospectOriginalGoToPage(page);
  if (page === "prospect") openProspectPage();
};

var prospectPlaces = [];
var prospectToken = null;
var prospectQuery = "";
var prospectSaved = {};
var prospectBusy = false;

(function addProspectStyle() {
  var st = document.createElement("style");
  st.textContent =
    ".prospect-link{display:inline-block;text-decoration:none;text-align:center}" +
    ".prospect-link a{color:inherit}" +
    "#prospectMore{margin:14px 0}";
  document.head.appendChild(st);
})();

function openProspectPage() {
  var list = el("prospectTypeOptions");
  if (list && list.children.length === 0) {
    ["pizzaria", "sorveteria", "restaurante", "barbearia", "salão de beleza",
     "loja de roupas", "clínica", "academia", "confeitaria"].forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      list.appendChild(opt);
    });
  }
  renderProspect();
}

function safeUrl(url) {
  return /^https?:\/\//i.test(String(url || "")) ? url : "";
}

function whatsappLink(phone) {
  var digits = String(phone || "").replace(/\D/g, "");
  // Celular brasileiro: DDD + 9 + 8 dígitos
  if (digits.length === 11 && digits.charAt(2) === "9") return "https://wa.me/55" + digits;
  return "";
}

async function prospectErrorText(error) {
  try {
    if (error.context && error.context.json) {
      var body = await error.context.json();
      if (body && body.error) return body.error;
    }
  } catch (e) {}
  if (error.context && error.context.status === 404) {
    return "A função places-search ainda não foi criada no Supabase.";
  }
  return "Não foi possível buscar agora. Tente de novo.";
}

async function runProspect(more) {
  if (prospectBusy) return;

  if (!more) {
    var type = el("prospectType").value.trim();
    var city = el("prospectCity").value.trim();
    if (!type) {
      el("prospectMsg").textContent = "Digite o tipo de negócio, por exemplo: pizzaria.";
      return;
    }
    prospectQuery = city ? type + " em " + city : type;
  }

  prospectBusy = true;
  el("prospectMsg").textContent = "";
  el("prospectInfo").textContent = "Buscando...";
  el("prospectSearch").disabled = true;
  el("prospectMore").disabled = true;

  var res = await db.functions.invoke("places-search", {
    body: { query: prospectQuery, pageToken: more ? prospectToken : undefined }
  });

  prospectBusy = false;
  el("prospectSearch").disabled = false;
  el("prospectMore").disabled = false;

  if (res.error || !res.data || res.data.error) {
    el("prospectInfo").textContent = "";
    el("prospectMsg").textContent = res.error
      ? await prospectErrorText(res.error)
      : (res.data && res.data.error) || "Não foi possível buscar agora.";
    return;
  }

  if (!more) prospectPlaces = [];
  var known = {};
  prospectPlaces.forEach(function (p) { known[p.id] = true; });
  (res.data.places || []).forEach(function (p) {
    if (!known[p.id]) prospectPlaces.push(p);
  });

  prospectToken = res.data.nextPageToken || null;
  renderProspect();
}

function renderProspect() {
  var onlyPhone = el("prospectOnlyPhone").checked;
  var noSite = el("prospectNoSite").checked;
  var list = el("prospectList");
  list.innerHTML = "";

  var shown = prospectPlaces.filter(function (p) {
    if (p.status === "CLOSED_PERMANENTLY") return false;
    if (onlyPhone && !p.phone) return false;
    if (noSite && p.website) return false;
    return true;
  });

  if (prospectPlaces.length === 0) {
    if (!el("prospectInfo").textContent || el("prospectInfo").textContent === "Buscando...") {
      el("prospectInfo").textContent = prospectBusy ? "Buscando..." : "";
    }
  } else {
    el("prospectInfo").textContent =
      shown.length + (shown.length === 1 ? " empresa" : " empresas") +
      " para \"" + prospectQuery + "\". Cada busca e cada \"ver mais\" contam na cota do Google.";
  }

  el("prospectMore").classList.toggle("hidden", !prospectToken);

  shown.forEach(function (p, i) {
    var card = makeEl("div", "client-card");
    card.style.animationDelay = Math.min(i, 10) * 50 + "ms";

    card.appendChild(makeEl("div", "client-name", p.name));
    if (p.address) card.appendChild(makeEl("div", "client-company", p.address));

    var info = makeEl("div", "client-info");
    info.appendChild(makeEl("span", "", p.phone ? "Telefone: " + p.phone : "Sem telefone"));

    var site = safeUrl(p.website);
    if (site) {
      var siteSpan = makeEl("span", "", "Site: ");
      var a = makeEl("a", "", site.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 40));
      a.href = site;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      siteSpan.appendChild(a);
      info.appendChild(siteSpan);
    } else {
      info.appendChild(makeEl("span", "", "Sem site"));
    }

    if (p.rating) {
      info.appendChild(makeEl("span", "", "★ " + String(p.rating).replace(".", ",") + " (" + p.ratings + " avaliações)"));
    }
    card.appendChild(info);

    var actions = makeEl("div", "client-actions");

    var saveBtn = makeEl("button", "btn-orange", prospectSaved[p.id] ? "Salvo ✓" : "Salvar como cliente");
    saveBtn.disabled = !!prospectSaved[p.id];
    saveBtn.onclick = function () { saveProspect(p, saveBtn); };
    actions.appendChild(saveBtn);

    var wa = whatsappLink(p.phone);
    if (wa) {
      var waBtn = makeEl("a", "btn-ghost prospect-link", "WhatsApp");
      waBtn.href = wa;
      waBtn.target = "_blank";
      waBtn.rel = "noopener noreferrer";
      actions.appendChild(waBtn);
    }

    var maps = safeUrl(p.maps);
    if (maps) {
      var mapsBtn = makeEl("a", "btn-ghost prospect-link", "Abrir no Maps");
      mapsBtn.href = maps;
      mapsBtn.target = "_blank";
      mapsBtn.rel = "noopener noreferrer";
      actions.appendChild(mapsBtn);
    }

    card.appendChild(actions);
    list.appendChild(card);
  });
}

async function saveProspect(p, btn) {
  btn.disabled = true;
  btn.textContent = "Salvando...";

  // Evita duplicar quem já é cliente
  var exists = await db.from("clients").select("id").eq("name", p.name).limit(1);
  if (!exists.error && exists.data && exists.data.length > 0) {
    prospectSaved[p.id] = true;
    btn.textContent = "Já é cliente";
    return;
  }

  var result = await db.from("clients").insert({
    name: p.name,
    phone: p.phone || null
  });

  if (result.error) {
    btn.disabled = false;
    btn.textContent = "Salvar como cliente";
    el("prospectMsg").textContent = "Não foi possível salvar este cliente. Tente de novo.";
    return;
  }

  el("prospectMsg").textContent = "";
  prospectSaved[p.id] = true;
  btn.textContent = "Salvo ✓";
}

el("prospectSearch").onclick = function () { runProspect(false); };
el("prospectMore").onclick = function () { runProspect(true); };
["prospectType", "prospectCity"].forEach(function (id) {
  el(id).addEventListener("keydown", function (e) {
    if (e.key === "Enter") runProspect(false);
  });
});
["prospectOnlyPhone", "prospectNoSite"].forEach(function (id) {
  el(id).addEventListener("change", renderProspect);
});
