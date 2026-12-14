(() => {
  const API = String(window.ZENITH_API_URL || "").replace(/\/$/, "");
  const $ = (id) => document.getElementById(id);
  const state = { dossiers: [], reports: [], status: null };
  const date = (value) => value ? new Date(value).toLocaleString("fr-FR", {dateStyle:"short",timeStyle:"short"}) : "—";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const setState = (id, value, good) => { const el=$(id); el.textContent=value; el.className="state "+(good===true?"good":good===false?"bad":""); };
  async function get(path) {
    if (!API) throw new Error("URL API non configurée");
    const response = await fetch(API + path, {headers:{Accept:"application/json"}});
    if (!response.ok) throw new Error("API indisponible ("+response.status+")");
    return response.json();
  }
  function dossierRow(d) {
    return '<tr data-status="'+esc(d.status)+'"><td><span class="ref">'+esc(d.reference)+'</span></td><td>'+esc(d.title)+'</td><td>'+esc(d.person||"Non renseigné")+'</td><td>'+date(d.created_at)+'</td><td><span class="status-pill '+(d.status==="closed"?"closed":"")+'">'+(d.status==="closed"?"Clôturé":"Ouvert")+'</span></td></tr>';
  }
  function renderDossiers() {
    const q=($("dossier-search")?.value||"").toLowerCase(), f=$("dossier-filter")?.value||"all";
    const rows=state.dossiers.filter(d=>(f==="all"||d.status===f)&&[d.reference,d.title,d.person].join(" ").toLowerCase().includes(q));
    $("dossier-rows").innerHTML=rows.length?rows.map(dossierRow).join(""):'<tr><td colspan="5" class="empty">Aucun dossier correspondant.</td></tr>';
  }
  function renderReports() {
    const q=($("report-search")?.value||"").toLowerCase(), f=$("report-filter")?.value||"all";
    const rows=state.reports.filter(r=>(f==="all"||r.category===f)&&[r.reference,r.title,r.description,r.author].join(" ").toLowerCase().includes(q));
    $("report-list").innerHTML=rows.length?rows.map(r=>'<article class="report-card"><div class="report-kind">'+esc(r.category)+'</div><div><h4>'+esc(r.title)+' <span class="ref">/ '+esc(r.reference)+'</span></h4><p>'+esc(r.description)+'</p><p>Rédigé par '+esc(r.author||"Personnel non renseigné")+'</p></div><div class="report-date">'+date(r.created_at)+'</div></article>').join(""):'<div class="empty-card">Aucun rapport correspondant.</div>';
  }
  async function loadAll() {
    $("refresh").textContent="Actualisation…";
    try {
      const [status,dossiers,reports]=await Promise.all([get("/api/status"),get("/api/dossiers"),get("/api/rapports")]);
      state.status=status; state.dossiers=dossiers.items||[]; state.reports=reports.items||[];
      $("connection-label").textContent="Passerelle connectée"; $("connection-dot").className="pulse good";
      setState("api-state","OPÉRATIONNELLE",true); setState("bot-state",status.bot?.ready?"CONNECTÉ":"EN ATTENTE",!!status.bot?.ready); setState("db-state",status.database?"CONNECTÉ":"INDISPONIBLE",!!status.database);
      $("metric-open").textContent=state.dossiers.filter(x=>x.status==="open").length;
      $("metric-reports").textContent=state.reports.length;
      const latest=[...state.dossiers,...state.reports].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))[0];
      $("metric-last").textContent=latest?date(latest.created_at):"Aucune";
      $("dossier-count").textContent=state.dossiers.length;
      const recent=[...state.dossiers.map(d=>({...d,kind:"DOSSIER",subject:d.title})),...state.reports.map(r=>({...r,kind:"RAPPORT",subject:r.title,status:"archived"}))].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,6);
      $("recent-rows").innerHTML=recent.length?recent.map(x=>'<tr><td class="ref">'+esc(x.reference)+'</td><td>'+x.kind+'</td><td>'+esc(x.subject)+'</td><td>'+date(x.created_at)+'</td><td><span class="status-pill '+(x.status==="closed"?"closed":"")+'">'+(x.status==="open"?"Ouvert":x.status==="closed"?"Clôturé":"Archivé")+'</span></td></tr>').join(""):'<tr><td colspan="5" class="empty">Aucune entrée enregistrée.</td></tr>';
      renderDossiers(); renderReports();
    } catch (error) {
      $("connection-label").textContent="Passerelle indisponible"; $("connection-dot").className="pulse bad";
      setState("api-state","HORS LIGNE",false); setState("bot-state","NON VÉRIFIÉ",false); setState("db-state","NON VÉRIFIÉ",false);
      $("recent-rows").innerHTML='<tr><td colspan="5" class="empty">'+esc(error.message)+'. Les données seront affichées lorsque le bot sera lancé.</td></tr>';
      $("dossier-rows").innerHTML='<tr><td colspan="5" class="empty">API indisponible.</td></tr>';
      $("report-list").innerHTML='<div class="empty-card">API indisponible.</div>';
    } finally { $("refresh").textContent="Actualiser ↻"; }
  }
  function navigate(view) {
    document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id==="view-"+view));
    document.querySelectorAll(".nav-link").forEach(x=>x.classList.toggle("active",x.dataset.view===view));
    const titles={overview:["Centre de supervision","VUE GÉNÉRALE"],dossiers:["Dossiers de suivi","REGISTRE CENTRAL"],reports:["Rapports d'activité","ARCHIVES"],protocol:["Référentiel","DOCUMENTATION"]};
    $("page-title").textContent=titles[view][0]; $("crumb").textContent=titles[view][1];
  }
  document.querySelectorAll(".nav-link").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();navigate(a.dataset.view);history.replaceState(null,"","#"+a.dataset.view);}));
  $("refresh").addEventListener("click",loadAll); $("reload-dossiers").addEventListener("click",loadAll); $("reload-reports").addEventListener("click",loadAll);
  ["dossier-search","dossier-filter"].forEach(id=>$(id).addEventListener("input",renderDossiers));
  ["report-search","report-filter"].forEach(id=>$(id).addEventListener("input",renderReports));
  function tick(){ $("clock").textContent=new Date().toLocaleTimeString("fr-FR"); }
  tick(); setInterval(tick,1000); loadAll(); setInterval(loadAll,60000);
  const initial=location.hash.slice(1); if(["dossiers","reports","protocol"].includes(initial)) navigate(initial);
})();