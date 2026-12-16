"use strict";
/* Atelier des Bribes v1.0 — données 100 % locales, analyse hors ligne,
   IA en ligne uniquement en option avec la clé de l'utilisatrice. */

const STORAGE_KEY = "atelier-des-bribes-v1";

const STOP_NAMES = new Set([
  "Je","Tu","Il","Elle","On","Nous","Vous","Ils","Elles","Le","La","Les","Un","Une","Des","Du","De",
  "Mais","Et","Ou","Donc","Car","Ni","Que","Qui","Quoi","Dont","Où","Quand","Puis","Alors","Ensuite",
  "Enfin","Pourtant","Cependant","Soudain","Pendant","Après","Avant","Dans","Sur","Sous","Chez","Pour",
  "Avec","Sans","Vers","Depuis","Comme","Si","Ce","Cet","Cette","Ces","Mon","Ma","Mes","Ton","Ta","Tes",
  "Son","Sa","Ses","Notre","Nos","Votre","Vos","Leur","Leurs","Chapitre","Partie","Prologue","Épilogue",
  "Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche",
  "Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre",
  "Monsieur","Madame","Mademoiselle","Docteur","Bonjour","Merci","Oui","Non","Peut-être"
]);

const STOP_WORDS = new Set((
  "avec dans pour sans sous chez vers depuis pendant avant après comme mais donc alors ensuite enfin " +
  "cette celui celle ceux elles nous vous leur leurs notre votre être avoir fait faire plus moins très " +
  "trop peu beaucoup aussi déjà encore toujours jamais souvent parfois ici là-bas où quand comment " +
  "pourquoi parce puisque tandis alors que qui quoi dont lequel laquelle aux des les une est sont était " +
  "étaient fut furent suis sommes êtes ont avait avaient aura auront serait seraient peut peuvent pouvait " +
  "veut veulent voulait doit doivent devait aller venir dire voir savoir pouvoir vouloir devoir mettre " +
  "prendre donner tenir laisser suivre sentir montrer entendre répondre regarder aimer vivre mourir ouvrir " +
  "fermer entrer sortir monter descendre tomber rester devenir passer demander tenir porter parler penser " +
  "petit grande grand petite jeune vieux vieille nouveau nouvelle premier première dernier dernière autre " +
  "même seul seule tout toute tous toutes chaque aucun aucune certain certaine quelque quelques plusieurs " +
  "rien personne quelqu chose choses jour nuit matin soir moment temps heure année main yeux tête coeur " +
  "corps voix porte fenêtre chambre maison rue ville village ciel terre vent pluie soleil lune étoile"
).split(/\s+/));

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function stripAccents(s){ return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(); }
function titleOf(b){ return (b.title && b.title.trim()) || (b.text.trim().split(/\s+/).slice(0,6).join(" ") + "…"); }

/* ---------- Détection des prénoms ---------- */
function detectNamesInText(text){
  const found = new Map();
  if(!text) return found;
  const re = /[\p{Lu}][\p{Ll}]+(?:[-'][\p{Lu}][\p{Ll}]+)?|[\p{Lu}]{2,}(?:-[\p{Lu}]{2,})?/gu;
  let m;
  while((m = re.exec(text)) !== null){
    const raw = m[0];
    // Un prénom écrit TOUT EN MAJUSCULES (BERNARD, BOB) est un signal fort :
    // on le normalise en « Bernard », « Bob ».
    const allCaps = raw === raw.toUpperCase() && raw !== raw.toLowerCase();
    const name = allCaps
      ? raw.split("-").map(part => part.charAt(0) + part.slice(1).toLowerCase()).join("-")
      : raw;
    if(STOP_NAMES.has(name)) continue;
    // Début de phrase ? On regarde le caractère significatif précédent.
    let i = m.index - 1;
    while(i >= 0 && (text[i] === " " || text[i] === "\t")) i--;
    const prev = i >= 0 ? text[i] : "";
    const sentenceStart = i < 0 || ".!?…\n:;«\"“".includes(prev);
    const rec = found.get(name) || { total:0, mid:0, strong:0 };
    rec.total++;
    if(!sentenceStart) rec.mid++;
    if(allCaps) rec.strong++;
    found.set(name, rec);
  }
  // Retenir : vu au milieu d'une phrase, au moins 2 fois en début de phrase,
  // ou prénom fréquent connu.
  for(const [name, rec] of [...found]){
    if(rec.mid === 0 && rec.strong === 0 && rec.total < 2 && !COMMON_NAMES.has(name.split("-")[0])) found.delete(name);
  }
  return found;
}

/* Prénoms fréquents : retenus même en début de phrase. */
const COMMON_NAMES = new Set((
  "Léa Emma Jade Louise Alice Ambre Rose Anna Lina Chloé Mia Léna Julia Inès Agathe Jeanne " +
  "Camille Sarah Manon Clara Zoé Eva Adèle Suzanne Margaux Iris Violette Madeleine Colette " +
  "Marie Sophie Nathalie Isabelle Céline Julie Élodie Aurélie Pauline Anaïs Émilie Lucie " +
  "Gabriel Raphaël Louis Noah Jules Adam Arthur Lucas Hugo Nathan Ethan Maël Liam Paul " +
  "Antoine Thomas Alexandre Nicolas Julien Pierre Jean François Michel Philippe Laurent " +
  "Olivier Stéphane David Christophe Sébastien Mathieu Vincent Guillaume Maxime Hugo " +
  "Finn Liam Noah Éthan Sacha Aaron Timéo Gabin Louis Raphaël Jules Adam Arthur " +
  "Bernard Gérard Alain Patrick Daniel Jacques Henri René André Muse Georges Robert Marcel " +
  "Roger Guy Christian Francis Bruno Thierry Éric Frédéric Pascal Denis Gilles Yves Joël Serge " +
  "Dominique Patricia Martine Catherine Françoise Monique Brigitte Véronique Sandrine Valérie " +
  "Corinne Christine Béatrice Hélène Anne Claire Bob Tom Sam Léo Max Ben Dan Kim"
).split(/\s+/));

function keywordsOf(text){
  const words = stripAccents(text || "").match(/[a-z][a-z'-]{3,}/g) || [];
  const set = new Set();
  for(const w of words){
    const clean = w.replace(/^[-']+|[-']+$/g,"");
    if(clean.length >= 5 && !STOP_WORDS.has(clean)) set.add(clean);
  }
  return set;
}

function levenshtein(a,b){
  const dp = Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
  for(let j=0;j<=b.length;j++) dp[0][j]=j;
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++){
    dp[i][j] = Math.min(dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1] + (a[i-1]===b[j-1]?0:1));
  }
  return dp[a.length][b.length];
}

/* ---------- État ---------- */
let state = loadState();
let currentView = "bribes";
let activeTag = null;
let editingId = null;
let currentPerson = null;

function defaultState(){
  return { bribes:[], ignoredNames:[], manualNames:[], nameNotes:{},
           settings:{ author:"", aiProvider:"gemini", aiKey:"", aiModel:"" },
           lastAiAnalysis:"" };
}
function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return { ...base, ...parsed, settings:{ ...base.settings, ...(parsed.settings||{}) } };
  }catch(e){ return defaultState(); }
}
function saveState(){
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch(e){ toast("Stockage plein : exporte une sauvegarde dans les Réglages."); }
}
function sortedByOrder(){ return [...state.bribes].sort((a,b)=>a.order-b.order); }
function normalizeOrder(){ sortedByOrder().forEach((b,i)=>{ b.order=i; }); }

/* ---------- Personnages & liens ---------- */
function bribeNames(b){
  const names = new Set(detectNamesInText(b.text).keys());
  for(const n of state.manualNames){
    if(new RegExp("(^|[^\\p{L}])"+n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"([^\\p{L}]|$)","iu").test(b.text)) names.add(n);
  }
  for(const n of state.ignoredNames) names.delete(n);
  return names;
}
function getPeople(){
  const map = new Map();
  for(const b of state.bribes){
    for(const name of bribeNames(b)){
      if(!map.has(name)) map.set(name,{ name, count:0, bribes:[], relations:new Map() });
      const p = map.get(name); p.count++; p.bribes.push(b.id);
    }
  }
  for(const n of state.manualNames){
    if(!map.has(n) && !state.ignoredNames.includes(n))
      map.set(n,{ name:n, count:0, bribes:[], relations:new Map() });
  }
  for(const b of state.bribes){
    const names = [...bribeNames(b)];
    for(const a of names) for(const c of names){
      if(a===c || !map.has(a)) continue;
      const rel = map.get(a).relations;
      rel.set(c,(rel.get(c)||0)+1);
    }
  }
  return [...map.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name,"fr"));
}
/* Lieux repérés : noms de lieux connus dans les textes + étiquettes.
   Même principe que les personnages : des règles, pas de compréhension. */
const PLACE_NOUNS = {
  gare:"Gare", phare:"Phare", foret:"Forêt", village:"Village", maison:"Maison",
  chateau:"Château", ecole:"École", hopital:"Hôpital", cafe:"Café", plage:"Plage",
  montagne:"Montagne", riviere:"Rivière", pont:"Pont", rue:"Rue", marche:"Marché",
  eglise:"Église", auberge:"Auberge", bibliotheque:"Bibliothèque", jardin:"Jardin",
  port:"Port", ile:"Île", grotte:"Grotte", tour:"Tour", palais:"Palais", ferme:"Ferme",
  moulin:"Moulin", lac:"Lac", mer:"Mer", plaine:"Plaine", vallee:"Vallée",
  colline:"Colline", desert:"Désert", cimetiere:"Cimetière", theatre:"Théâtre",
  musee:"Musée", hotel:"Hôtel", restaurant:"Restaurant", boulangerie:"Boulangerie",
  librairie:"Librairie", quai:"Quai", place:"Place", parc:"Parc", bois:"Bois",
  champ:"Champ", prairie:"Prairie", falaise:"Falaise", cascade:"Cascade",
  fontaine:"Fontaine", abbaye:"Abbaye", manoir:"Manoir", cabane:"Cabane",
  atelier:"Atelier", prison:"Prison", temple:"Temple", chapelle:"Chapelle",
  ruines:"Ruines", source:"Source", cave:"Cave", grenier:"Grenier", cuisine:"Cuisine",
  chambre:"Chambre", salon:"Salon", couloir:"Couloir", escalier:"Escalier"
};
function extractPlaces(text){
  const flat = " " + stripAccents(text||"").replace(/[^a-z]+/g," ") + " ";
  const found = [];
  for(const [stem,label] of Object.entries(PLACE_NOUNS)){
    if(flat.includes(" "+stem+" ") || flat.includes(" "+stem+"s ")) found.push(label);
  }
  return found;
}
function getPlaces(){
  const map = new Map();
  const add = (name, bribe, fromTag) => {
    if(!map.has(name)) map.set(name,{ name, bribes:new Set(), fromTag:false });
    const p = map.get(name); p.bribes.add(bribe.id); if(fromTag) p.fromTag = true;
  };
  for(const b of state.bribes){
    for(const place of extractPlaces(b.text)) add(place, b, false);
    for(const tag of (b.tags||[])){
      const label = PLACE_NOUNS[stripAccents(tag)] ||
        (tag.charAt(0).toUpperCase() + tag.slice(1));
      add(label, b, true);
    }
  }
  return [...map.values()]
    .map(p=>({ name:p.name, count:p.bribes.size, bribes:[...p.bribes], fromTag:p.fromTag }))
    .sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name,"fr"));
}
function linkScore(a,b){
  const namesA = bribeNames(a), namesB = bribeNames(b);
  const sharedNames = [...namesA].filter(n=>namesB.has(n));
  const sharedTags = (a.tags||[]).filter(t=>(b.tags||[]).includes(t));
  const kwA = keywordsOf(a.text), kwB = keywordsOf(b.text);
  const sharedKw = [...kwA].filter(w=>kwB.has(w));
  return { score: sharedNames.length*3 + sharedTags.length*2 + Math.min(sharedKw.length,5),
           sharedNames, sharedTags, sharedKw };
}
function computeAnalysis(){
  const bribes = sortedByOrder();
  const people = getPeople();
  const links = [];
  const linkedIds = new Set();
  for(let i=0;i<bribes.length;i++) for(let j=i+1;j<bribes.length;j++){
    const l = linkScore(bribes[i], bribes[j]);
    if(l.score >= 3){
      links.push({ a:bribes[i], b:bribes[j], ...l });
      linkedIds.add(bribes[i].id); linkedIds.add(bribes[j].id);
    }
  }
  links.sort((x,y)=>y.score-x.score);
  const orphans = bribes.length > 1 ? bribes.filter(b=>!linkedIds.has(b.id)) : [];
  const duplicates = [];
  for(let i=0;i<bribes.length;i++) for(let j=i+1;j<bribes.length;j++){
    const A = keywordsOf(bribes[i].text), B = keywordsOf(bribes[j].text);
    if(A.size < 4 || B.size < 4) continue;
    const inter = [...A].filter(w=>B.has(w)).length;
    const jaccard = inter / (A.size + B.size - inter);
    if(jaccard >= 0.45) duplicates.push({ a:bribes[i], b:bribes[j], pct:Math.round(jaccard*100) });
  }
  const similarNames = [];
  for(let i=0;i<people.length;i++) for(let j=i+1;j<people.length;j++){
    const d = levenshtein(stripAccents(people[i].name), stripAccents(people[j].name));
    if(d > 0 && d <= 2) similarNames.push([people[i].name, people[j].name]);
  }
  // Ordre suggéré : chaîne gloutonne suivant les liens les plus forts.
  const suggested = [];
  if(bribes.length){
    const remaining = new Set(bribes.map(b=>b.id));
    let current = bribes.find(b=>b.pinned) || bribes[0];
    suggested.push(current); remaining.delete(current.id);
    while(remaining.size){
      let best = null, bestScore = -1;
      for(const b of bribes){
        if(!remaining.has(b.id)) continue;
        const s = linkScore(current,b).score;
        if(s > bestScore){ bestScore = s; best = b; }
      }
      suggested.push(best); remaining.delete(best.id); current = best;
    }
  }
  const words = bribes.reduce((n,b)=>n + (b.text.trim()? b.text.trim().split(/\s+/).length : 0), 0);
  const tags = [...new Set(bribes.flatMap(b=>b.tags||[]))].sort((a,b)=>a.localeCompare(b,"fr"));
  return { bribes, people, links, orphans, duplicates, similarNames, suggested, words, tags };
}

/* ---------- Portrait automatique d'un personnage ----------
   Hors ligne : on relit les phrases qui parlent du personnage et on
   classe ce qui décrit son physique et son caractère. L'appli cite
   ses propres phrases, elle n'invente rien. */
const PHYSICAL_STEMS = [
  "cheveux","yeux","regard","sourire","visage","peau","taille","barbe","moustache",
  "lunettes","cicatrice","tatouage","fossette","rousseur","blond","brun","roux","rousse",
  "boucl","raide","fris","longs","courts","verts","bleus","marron","noirs","gris",
  "pale","bronze","mince","muscl","grand","petit","elance","trapu","rond","fin",
  "mains","voix","demarche","allure","silhouette","ans","agee","vieux","vieille","jeune"
];
const TRAIT_STEMS = [
  "timid","courageu","brave","peur","anxieu","joyeu","triste","coler","doux","douce",
  "gentil","mechant","drole","serieu","reveur","reveuse","curieu","fier","fiere","jalou",
  "patient","impatient","discret","bavard","solitaire","genereu","egoiste","loyal",
  "menteur","menteuse","honnete","sensible","tetu","obstine","calme","nerveu","impulsif",
  "prudent","audacieu","melancolique","optimiste","pessimiste","mysterieu","charmant",
  "lent","lente","admir","retard","distrait","ponctuel","froid","froide","chaleureu","protecteur","protectrice","independant","fragile",
  "fort","forte","faible","malin","maligne","naif","naive","sage","rebelle","tendre",
  "dur","dure","amer","amere","heureu","malheureu","inquiet","rassur","confiant","mefiant"
];

const STEM_LABELS = { boucl:"bouclés", brun:"brun·e", petit:"petit·e", grand:"grand·e",
  pale:"pâle", bronze:"bronzé·e", muscl:"musclé·e", elance:"élancé·e", agee:"âgé·e",
  timid:"timide", courageu:"courageux·se", anxieu:"anxieux·se", joyeu:"joyeux·se",
  coler:"colérique", mechant:"méchant·e", drole:"drôle", serieu:"sérieux·se",
  reveur:"rêveur·se", reveuse:"rêveuse", curieu:"curieux·se", fier:"fier·ère",
  jalou:"jaloux·se", genereu:"généreux·se", egoiste:"égoïste", honnete:"honnête",
  tetu:"têtu·e", obstine:"obstiné·e", nerveu:"nerveux·se", audacieu:"audacieux·se",
  mysterieu:"mystérieux·se", chaleureu:"chaleureux·se", independant:"indépendant·e",
  fort:"fort·e", malin:"malin·e", naif:"naïf·ve", tendre:"tendre", dur:"dur·e",
  amer:"amer·ère", heureu:"heureux·se", malheureu:"malheureux·se", inquiet:"inquiet·ète",
  rassur:"rassurant·e", mefiant:"méfiant·e", protecteur:"protecteur·rice" };
function stemLabel(w){ return STEM_LABELS[w] || w; }
function splitSentences(text){
  const parts = String(text||"").replace(/\s+/g," ").match(/[^.!?…]+[.!?…]+["»']?|[^.!?…]+$/g) || [];
  return parts.map(s=>s.trim()).filter(s=>s.length > 2);
}
function extractPortrait(name, bribes){
  const physical = [], character = [], physWords = new Set(), traitWords = new Set();
  const nameRe = new RegExp("(^|[^\\p{L}])"+name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"([^\\p{L}]|$)","iu");
  for(const b of bribes){
    // Bribe consacrée à un seul personnage : même les phrases sans son
    // prénom (« 80 ans et très lent… ») parlent de lui.
    const here = detectNamesInText((b.title||"")+" "+b.text);
    const solo = here.size === 1 && [...here.keys()][0].toLowerCase() === name.toLowerCase();
    for(const sentence of splitSentences(b.text)){
      if(!solo && !nameRe.test(sentence)) continue;
      const words = stripAccents(sentence).match(/[a-z]+/g) || [];
      // Racine en début de mot (« admir » → admiratif), mais jamais au
      // milieu (« tendre » ne doit pas sortir de « attendre ») ; les
      // racines courtes ou ambiguës exigent le mot exact.
      const matchStem = stem => words.some(w =>
        (stem.length <= 4 || stem === "regard") ? w === stem : w.startsWith(stem));
      const phys = PHYSICAL_STEMS.filter(matchStem);
      const traits = TRAIT_STEMS.filter(matchStem);
      if(phys.length){ physical.push(sentence); phys.forEach(w=>physWords.add(w)); }
      if(traits.length){ character.push(sentence); traits.forEach(w=>traitWords.add(w)); }
    }
  }
  return { physical:[...new Set(physical)].slice(0,6),
           character:[...new Set(character)].slice(0,6),
           physWords:[...physWords], traitWords:[...traitWords] };
}
function portraitHtml(name){
  const p = extractPortrait(name, state.bribes);
  if(!p.physical.length && !p.character.length){
    return `<div class="portrait-box"><h3>Portrait repéré dans tes bribes</h3>
      <p class="hint">Pas encore de description repérée pour ${esc(name)}. Dès que tes bribes parleront de son physique (cheveux, yeux, taille…) ou de son caractère (timide, courageux, drôle…), ce portrait se remplira tout seul.</p></div>`;
  }
  let h = `<div class="portrait-box"><h3>Portrait repéré dans tes bribes</h3>`;
  if(p.physical.length){
    h += `<h3>Physique</h3>` +
      p.physWords.map(w=>`<span class="trait-chip phys">${esc(stemLabel(w))}</span>`).join("") +
      p.physical.map(s=>`<blockquote>${esc(s)}</blockquote>`).join("");
  }
  if(p.character.length){
    h += `<h3>Caractère</h3>` +
      p.traitWords.map(w=>`<span class="trait-chip">${esc(stemLabel(w))}</span>`).join("") +
      p.character.map(s=>`<blockquote>${esc(s)}</blockquote>`).join("");
  }
  return h + `</div>`;
}

/* ---------- Rendu ---------- */
function $(id){ return document.getElementById(id); }
function toast(msg){
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._timer); toast._timer = setTimeout(()=>{ t.hidden = true; }, 2600);
}
function showView(view){
  currentView = view;
  document.querySelectorAll(".view").forEach(v=>{ v.hidden = v.id !== "view-"+view; });
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active", t.dataset.view===view));
  render();
  window.scrollTo({top:0});
}
function render(){
  const author = state.settings.author.trim();
  $("subtitle").textContent = author
    ? "Bonjour " + author + " — tes fragments d'histoire, reliés entre eux."
    : "Tes fragments d'histoire, reliés entre eux.";
  if(currentView==="bribes") renderBribes();
  else if(currentView==="personnages") renderPeople();
  else if(currentView==="fil") renderFil();
  else if(currentView==="analyse") renderAnalysis();
  else if(currentView==="reglages") renderSettings();
}
function metaHtml(b){
  const names = [...bribeNames(b)];
  let h = "";
  if(b.chapter) h += `<span class="chapter-tag">${esc(b.chapter)}</span>`;
  h += names.map(n=>`<span class="name-tag">${esc(n)}</span>`).join("");
  h += (b.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join("");
  return h;
}
function renderBribes(){
  const q = stripAccents($("search").value.trim());
  const allTags = [...new Set(state.bribes.flatMap(b=>b.tags||[]))].sort((a,b)=>a.localeCompare(b,"fr"));
  $("tag-filter").innerHTML = allTags.map(t=>
    `<button type="button" class="chip ${activeTag===t?"active":""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
  document.querySelectorAll("#tag-filter .chip").forEach(c=>c.addEventListener("click",()=>{
    activeTag = activeTag===c.dataset.tag ? null : c.dataset.tag; renderBribes();
  }));
  let list = [...state.bribes].sort((a,b)=>(b.pinned-a.pinned) || (b.updated-a.updated));
  if(activeTag) list = list.filter(b=>(b.tags||[]).includes(activeTag));
  if(q) list = list.filter(b=>stripAccents(b.title+" "+b.text+" "+(b.tags||[]).join(" ")).includes(q));
  $("bribes-empty").hidden = state.bribes.length !== 0;
  $("bribes-list").innerHTML = list.map(b=>`
    <article class="bribe-card" data-id="${b.id}">
      <h3>${esc(titleOf(b))}</h3>
      <p class="bribe-text clamped">${esc(b.text)}</p>
      <div class="meta">${metaHtml(b)}
        <button type="button" class="pin-btn" data-pin="${b.id}" aria-label="Épingler">${b.pinned?"📌":"📍"}</button>
      </div>
    </article>`).join("") ||
    (state.bribes.length ? `<div class="empty"><p>Aucune bribe ne correspond à cette recherche.</p></div>` : "");
  document.querySelectorAll(".bribe-card").forEach(card=>{
    card.addEventListener("click",e=>{
      if(e.target.closest("[data-pin]")) return;
      openEditor(card.dataset.id);
    });
  });
  document.querySelectorAll("[data-pin]").forEach(btn=>btn.addEventListener("click",()=>{
    const b = state.bribes.find(x=>x.id===btn.dataset.pin);
    if(b){ b.pinned = !b.pinned; saveState(); renderBribes(); }
  }));
}
function renderPeople(){
  const people = getPeople();
  $("people-empty").hidden = people.length !== 0;
  $("people-list").innerHTML = people.map(p=>{
    const rel = [...p.relations.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(r=>r[0]).join(", ");
    return `<button type="button" class="person-row" data-person="${esc(p.name)}">
      <span class="avatar">${esc(p.name.charAt(0))}</span>
      <span class="grow"><strong>${esc(p.name)}</strong><br>
      <span class="count">${p.count} bribe${p.count>1?"s":""}${rel?" · souvent avec "+esc(rel):""}</span></span>
      <span aria-hidden="true">›</span></button>`;
  }).join("");
  document.querySelectorAll("[data-person]").forEach(el=>
    el.addEventListener("click",()=>openPerson(el.dataset.person)));
  const places = getPlaces();
  $("places-list").innerHTML = places.map(p=>`
    <button type="button" class="person-row" data-place="${esc(p.name)}">
      <span class="avatar place-avatar">⌂</span>
      <span class="grow"><strong>${esc(p.name)}</strong><br>
      <span class="count">${p.count} bribe${p.count>1?"s":""}${p.fromTag?" · étiquette":" · repéré dans les textes"}</span></span>
      <span aria-hidden="true">›</span></button>`).join("") ||
    `<p class="hint">Aucun lieu repéré pour l'instant.</p>`;
  document.querySelectorAll("[data-place]").forEach(el=>
    el.addEventListener("click",()=>openPlace(el.dataset.place)));
}
let currentPlace = null;
function openPlace(name){
  currentPlace = name; currentPerson = null;
  const p = getPlaces().find(x=>x.name===name);
  const bribes = p ? p.bribes.map(id=>state.bribes.find(b=>b.id===id)).filter(Boolean) : [];
  const stem = stripAccents(name);
  const sentences = [];
  for(const b of bribes){
    for(const s of splitSentences(b.text)){
      if(stripAccents(s).includes(stem)) sentences.push(s);
    }
  }
  $("person-title").textContent = name;
  $("person-meta").textContent = `${bribes.length} bribe${bribes.length>1?"s":""} dans ce lieu ou sur ce thème`;
  $("person-portrait").innerHTML = sentences.length
    ? `<div class="portrait-box"><h3>Ce que tes bribes en disent</h3>${
        [...new Set(sentences)].slice(0,6).map(s=>`<blockquote>${esc(s)}</blockquote>`).join("")}</div>`
    : `<div class="portrait-box"><h3>Ce que tes bribes en disent</h3>
       <p class="hint">Repéré via tes étiquettes : les descriptions apparaîtront ici quand tes phrases nommeront ce lieu.</p></div>`;
  $("person-ai").hidden = true;
  $("person-ignore").hidden = true;
  $("person-notes").value = state.nameNotes["lieu:"+name] || "";
  $("person-bribes").innerHTML = bribes.map(b=>`
    <article class="bribe-card" data-person-bribe="${b.id}">
      <h3>${esc(titleOf(b))}</h3><p class="bribe-text clamped">${esc(b.text)}</p>
    </article>`).join("") || `<p class="hint">Pas encore de bribe ici.</p>`;
  document.querySelectorAll("[data-person-bribe]").forEach(el=>el.addEventListener("click",()=>{
    $("person-overlay").hidden = true; openEditor(el.dataset.personBribe);
  }));
  $("person-overlay").hidden = false;
}
function renderFil(){
  const list = sortedByOrder();
  $("fil-list").innerHTML = list.map((b,i)=>`
    <div class="fil-row">
      <div class="fil-num">${i+1}</div>
      <div class="fil-body" data-open="${b.id}">
        <h3>${esc(titleOf(b))}</h3>
        <p>${esc(b.text)}</p>
        <div class="meta">${metaHtml(b)}</div>
      </div>
      <div class="fil-arrows">
        <button type="button" data-move="-1" data-id="${b.id}" aria-label="Monter" ${i===0?"disabled":""}>↑</button>
        <button type="button" data-move="1" data-id="${b.id}" aria-label="Descendre" ${i===list.length-1?"disabled":""}>↓</button>
      </div>
    </div>`).join("") ||
    `<div class="empty"><p class="empty-title">Le fil est vide.</p><p>Ajoute des bribes, elles prendront place ici dans l'ordre de ton histoire.</p></div>`;
  document.querySelectorAll("[data-move]").forEach(btn=>btn.addEventListener("click",()=>{
    const ordered = sortedByOrder();
    const idx = ordered.findIndex(b=>b.id===btn.dataset.id);
    const swap = idx + Number(btn.dataset.move);
    if(swap < 0 || swap >= ordered.length) return;
    [ordered[idx].order, ordered[swap].order] = [ordered[swap].order, ordered[idx].order];
    normalizeOrder(); saveState(); renderFil();
  }));
  document.querySelectorAll("[data-open]").forEach(el=>
    el.addEventListener("click",()=>openEditor(el.dataset.open)));
}
function assembledText(){
  const list = sortedByOrder();
  let out = "", lastChapter = null;
  for(const b of list){
    if(b.chapter && b.chapter !== lastChapter){ out += "\n\n" + b.chapter + "\n"; lastChapter = b.chapter; }
    if(b.title && b.title.trim()) out += "\n" + b.title.trim() + "\n";
    out += "\n" + b.text.trim() + "\n";
  }
  return out.trim();
}
function renderAnalysis(){
  const a = computeAnalysis();
  const el = $("analysis");
  if(!a.bribes.length){
    el.innerHTML = `<div class="empty"><p class="empty-title">Rien à analyser pour l'instant.</p>
      <p>Écris quelques bribes : l'appli reliera les personnages, les lieux et les idées entre eux.</p></div>`;
    return;
  }
  const sameOrder = a.suggested.every((b,i)=>b.id===a.bribes[i].id);
  el.innerHTML = `
    <div class="stats">
      <div class="stat"><b>${a.bribes.length}</b><span>bribes</span></div>
      <div class="stat"><b>${a.words}</b><span>mots</span></div>
      <div class="stat"><b>${a.people.length}</b><span>personnages</span></div>
      <div class="stat"><b>${a.tags.length}</b><span>étiquettes</span></div>
    </div>
    <div class="card"><h2>Liens entre bribes</h2>
      ${a.links.length ? `<ul class="analysis-list">${a.links.slice(0,12).map(l=>
        `<li><strong>${esc(titleOf(l.a))}</strong> ↔ <strong>${esc(titleOf(l.b))}</strong>
         <span class="hint">(${[...l.sharedNames, ...l.sharedTags].map(esc).join(", ") || "idées proches"})</span></li>`).join("")}</ul>`
        : `<p class="hint">Aucun lien fort pour l'instant : des prénoms ou des étiquettes en commun relieront tes fragments.</p>`}
    </div>
    <div class="card"><h2>Ordre suggéré</h2>
      <p class="hint">En suivant les liens les plus forts de bribe en bribe :</p>
      <ol class="analysis-list">${a.suggested.map(b=>`<li>${esc(titleOf(b))}</li>`).join("")}</ol>
      ${sameOrder ? `<p class="hint">C'est déjà l'ordre de ton fil.</p>`
        : `<button id="btn-apply-order" class="btn btn-gold" type="button">Appliquer cet ordre au fil</button>`}
    </div>
    ${a.orphans.length ? `<div class="card"><h2>Bribes isolées</h2>
      <p class="hint">Aucun lien repéré avec le reste — peut-être un personnage ou un lieu à relier, ou une idée pour plus tard :</p>
      <ul class="analysis-list">${a.orphans.map(b=>`<li>${esc(titleOf(b))}</li>`).join("")}</ul></div>` : ""}
    ${a.duplicates.length ? `<div class="card"><h2>Possibles doublons</h2>
      <ul class="analysis-list">${a.duplicates.map(d=>
        `<li><strong>${esc(titleOf(d.a))}</strong> et <strong>${esc(titleOf(d.b))}</strong> se ressemblent à ${d.pct} %.</li>`).join("")}</ul></div>` : ""}
    ${a.similarNames.length ? `<div class="card"><h2>Prénoms proches</h2>
      <p class="hint">Même personnage avec deux orthographes, ou deux personnages distincts ?</p>
      <ul class="analysis-list">${a.similarNames.map(([x,y])=>`<li>${esc(x)} / ${esc(y)}</li>`).join("")}</ul></div>` : ""}
    ${a.people.length ? `<div class="card"><h2>Personnages et relations</h2>
      <ul class="analysis-list">${a.people.map(p=>{
        const rel = [...p.relations.entries()].sort((x,y)=>y[1]-x[1]).map(r=>`${esc(r[0])} (${r[1]})`).join(", ");
        return `<li><strong>${esc(p.name)}</strong> — ${p.count} bribe${p.count>1?"s":""}${rel?" · croise "+rel:""}</li>`;
      }).join("")}</ul></div>` : ""}`;
  const apply = $("btn-apply-order");
  if(apply) apply.addEventListener("click",()=>{
    if(!confirm("Remplacer l'ordre du fil par l'ordre suggéré ? Tes textes ne changent pas.")) return;
    a.suggested.forEach((b,i)=>{ b.order = i; });
    saveState(); toast("Ordre appliqué au fil."); renderAnalysis();
  });
  if(state.lastAiAnalysis){
    const r = $("ai-result"); r.hidden = false; r.textContent = state.lastAiAnalysis;
  }
}
function renderSettings(){
  $("set-author").value = state.settings.author;
  $("set-ai-provider").value = state.settings.aiProvider;
  $("set-ai-key").value = state.settings.aiKey;
  $("set-ai-model").value = state.settings.aiModel;
  $("set-ai-model").placeholder = state.settings.aiProvider==="openai" ? "gpt-4o-mini (par défaut)" : "gemini-2.5-flash (par défaut)";
  $("ai-status").textContent = state.settings.aiKey
    ? "Clé enregistrée sur ce téléphone : le bouton IA de l'onglet Analyse est actif."
    : "Aucune clé : l'analyse hors ligne reste entièrement disponible.";
}

/* ---------- Éditeur de bribe ---------- */
function openEditor(id){
  editingId = id || null;
  const b = id ? state.bribes.find(x=>x.id===id) : null;
  $("editor-title").textContent = b ? "Modifier la bribe" : "Nouvelle bribe";
  $("ed-title").value = b ? b.title : "";
  $("ed-text").value = b ? b.text : "";
  $("ed-tags").value = b ? (b.tags||[]).join(", ") : "";
  $("ed-chapter").value = b ? (b.chapter||"") : "";
  $("ed-delete").hidden = !b;
  $("editor-overlay").hidden = false;
  setTimeout(()=>$("ed-text").focus(), 60);
}
function closeEditor(){ $("editor-overlay").hidden = true; editingId = null; }
function saveEditor(){
  const text = $("ed-text").value.trim();
  if(!text){ toast("Écris au moins quelques mots."); return; }
  const data = {
    title: $("ed-title").value.trim(), text,
    tags: $("ed-tags").value.split(",").map(t=>t.trim().toLowerCase()).filter(Boolean),
    chapter: $("ed-chapter").value.trim(), updated: Date.now()
  };
  if(editingId){
    Object.assign(state.bribes.find(b=>b.id===editingId), data);
    toast("Bribe enregistrée.");
  }else{
    state.bribes.push({ id:uid(), pinned:false, order:state.bribes.length, created:Date.now(), ...data });
    toast("Bribe ajoutée à ton histoire.");
  }
  normalizeOrder(); saveState(); closeEditor(); render();
}

/* ---------- Fiche personnage ---------- */
function openPerson(name){
  currentPerson = name; currentPlace = null;
  $("person-ai").hidden = false;
  $("person-ignore").hidden = false;
  const p = getPeople().find(x=>x.name===name);
  $("person-title").textContent = name;
  const rel = p ? [...p.relations.entries()].sort((a,b)=>b[1]-a[1]).map(r=>r[0]).join(", ") : "";
  $("person-meta").textContent = p
    ? `${p.count} bribe${p.count>1?"s":""}${rel?" · souvent avec "+rel:""}`
    : "";
  $("person-portrait").innerHTML = portraitHtml(name);
  $("person-notes").value = state.nameNotes[name] || "";
  const bribes = p ? p.bribes.map(id=>state.bribes.find(b=>b.id===id)).filter(Boolean) : [];
  $("person-bribes").innerHTML = bribes.map(b=>`
    <article class="bribe-card" data-person-bribe="${b.id}">
      <h3>${esc(titleOf(b))}</h3><p class="bribe-text clamped">${esc(b.text)}</p>
    </article>`).join("") || `<p class="hint">Pas encore de bribe avec ce prénom.</p>`;
  document.querySelectorAll("[data-person-bribe]").forEach(el=>el.addEventListener("click",()=>{
    $("person-overlay").hidden = true; openEditor(el.dataset.personBribe);
  }));
  $("person-overlay").hidden = false;
}
function closePerson(saveNotes){
  if(saveNotes && currentPerson){
    state.nameNotes[currentPerson] = $("person-notes").value;
    saveState();
  }
  if(saveNotes && currentPlace){
    state.nameNotes["lieu:"+currentPlace] = $("person-notes").value;
    saveState();
  }
  $("person-overlay").hidden = true; currentPerson = null; currentPlace = null; render();
}

/* ---------- Export / import ---------- */
function download(filename, content, type){
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 2000);
}
async function copyText(text, okMsg){
  try{ await navigator.clipboard.writeText(text); toast(okMsg); }
  catch(e){
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove(); toast(okMsg);
  }
}

/* ---------- IA en option ---------- */
function aiDossier(){
  const a = computeAnalysis();
  const lines = [
    "Voici les bribes d'une histoire en cours d'écriture. Analyse-les sans réécrire le texte de l'auteure.",
    "Réponds en français, de façon claire et bienveillante, avec ces sections :",
    "1. Résumé de l'histoire telle qu'on la comprend",
    "2. Chronologie / ordre de lecture proposé (en citant les numéros de bribes)",
    "3. Personnages, relations et ce qu'on sait d'eux",
    "4. Incohérences ou points à clarifier",
    "5. Questions ouvertes et fils narratifs en attente",
    "6. Idées de transitions entre bribes qui se suivent mal",
    "",
    "PERSONNAGES REPÉRÉS : " + (a.people.map(p=>p.name+" ("+p.count+" bribes)").join(", ") || "aucun"),
    ""
  ];
  a.bribes.forEach((b,i)=>{
    lines.push(`--- Bribe ${i+1}${b.chapter?" ["+b.chapter+"]":""}${b.title?" : "+b.title:""}${(b.tags||[]).length?" (étiquettes : "+b.tags.join(", ")+")":""}`);
    lines.push(b.text.trim(), "");
  });
  return lines.join("\n");
}
async function callAi(prompt){
  const { aiProvider, aiKey, aiModel } = state.settings;
  let text = "";
  if(aiProvider === "openai"){
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method:"POST",
      headers:{ "Content-Type":"application/json", "Authorization":"Bearer "+aiKey },
      body: JSON.stringify({ model: aiModel || "gpt-4o-mini",
        messages:[{ role:"user", content: prompt }] })
    });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error?.message || ("Erreur "+res.status));
    text = data.choices?.[0]?.message?.content || "";
  }else{
    const model = aiModel || "gemini-2.5-flash";
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent", {
      method:"POST",
      headers:{ "Content-Type":"application/json", "x-goog-api-key": aiKey },
      body: JSON.stringify({ contents:[{ parts:[{ text: prompt }] }] })
    });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error?.message || ("Erreur "+res.status));
    text = (data.candidates?.[0]?.content?.parts || []).map(p=>p.text||"").join("");
  }
  if(!text.trim()) throw new Error("Réponse vide de l'IA.");
  return text.trim();
}
async function personAiPortrait(){
  if(!currentPerson) return;
  if(!state.settings.aiKey){
    toast("Aucune clé IA : le portrait hors ligne ci-dessus reste actif. Ajoute une clé dans les Réglages pour aller plus loin.");
    return;
  }
  const name = currentPerson;
  const mine = state.bribes.filter(b=>bribeNames(b).has(name));
  if(!mine.length){ toast("Pas encore de bribe avec "+name+"."); return; }
  const btn = $("person-ai");
  btn.disabled = true; btn.textContent = "Portrait IA en cours…";
  try{
    const prompt = [
      "Voici les bribes d'une histoire où apparaît le personnage « "+name+" ».",
      "Dresse son portrait en français, uniquement à partir de ces textes, sans rien inventer :",
      "Physique / Caractère / Relations / Ce qu'on ne sait pas encore.",
      "Si un aspect n'est pas décrit, écris-le simplement.",
      "",
      ...mine.map((b,i)=>"--- Bribe "+(i+1)+"\n"+b.text.trim())
    ].join("\n");
    const portrait = await callAi(prompt);
    const notes = $("person-notes");
    notes.value = (notes.value.trim() ? notes.value.trim()+"\n\n" : "") +
      "Portrait IA du "+new Date().toLocaleDateString("fr-FR")+" :\n"+portrait;
    state.nameNotes[name] = notes.value; saveState();
    toast("Portrait IA ajouté aux notes de "+name+".");
  }catch(e){
    toast("Portrait IA impossible : "+e.message);
  }finally{
    btn.disabled = false; btn.textContent = "Portrait IA (si clé ajoutée)";
  }
}
async function runAi(){
  if(!state.bribes.length){ toast("Ajoute d'abord quelques bribes."); return; }
  const { aiProvider, aiKey, aiModel } = state.settings;
  if(!aiKey){
    toast("Aucune clé IA : ajoute-la dans les Réglages, ou copie le dossier pour une IA.");
    showView("reglages"); return;
  }
  const btn = $("btn-ai-run"), result = $("ai-result");
  btn.disabled = true; btn.textContent = "Analyse en cours…";
  result.hidden = false; result.textContent = "L'IA lit tes bribes…";
  try{
    state.lastAiAnalysis = await callAi(aiDossier()); saveState();
    result.textContent = state.lastAiAnalysis;
    toast("Analyse IA terminée.");
  }catch(e){
    result.textContent = "L'analyse IA a échoué : " + e.message +
      "\n\nVérifie ta connexion, ta clé et le modèle dans les Réglages. Tes bribes, elles, sont intactes sur ton téléphone.";
  }finally{
    btn.disabled = false; btn.textContent = "Analyser avec l'IA";
  }
}

/* ---------- Exemple ---------- */
function loadExample(){
  const now = Date.now();
  const ex = [
    { title:"La lettre", chapter:"Chapitre 1", tags:["gare","secret"],
      text:"Léa, petite brune aux cheveux bouclés et aux yeux verts, trouva la lettre sous le banc de la gare, entre deux trains. Léa était timide, mais courageuse quand il le fallait. L'enveloppe portait son prénom, écrit à l'encre bleue. Quand Léa leva les yeux, le quai était vide, mais elle eut la certitude que Noah venait de partir." },
    { title:"", chapter:"Chapitre 1", tags:["gare","nuit"],
      text:"Noah, grand et discret, sa barbe de trois jours lui donnant l'air fatigué, attendait près de l'horloge de la gare. La nuit tombait sur les voies. Il serrait le billet de Léa dans sa poche, sans oser l'appeler. Si Léa lisait la lettre, tout changerait." },
    { title:"Le phare", chapter:"Chapitre 2", tags:["mer","phare"],
      text:"Trois jours plus tard, Léa monta les marches du phare avec sa grand-mère Rose. Rose lui raconta que Noah y venait chaque été, enfant, pour regarder les bateaux. Léa comprit que la lettre parlait de cet endroit." },
    { title:"", chapter:"Chapitre 2", tags:["mer","secret"],
      text:"Rose, vieille dame au sourire doux et au regard vif, garda le silence un long moment. Rose était honnête, alors Rose avoua le secret : la lettre n'était pas de Noah, mais de son père, disparu l'année de ses dix ans. Léa sentit le vent du large lui fouetter le visage." },
    { title:"Retour", chapter:"", tags:["gare"],
      text:"Le train du retour entra en gare au petit matin. Léa chercha Noah du regard, la lettre pliée dans son manteau. Cette fois, elle saurait quoi lui dire." }
  ];
  ex.forEach((e,i)=>state.bribes.push({ id:uid(), pinned:i===0, order:state.bribes.length,
    created:now+i, updated:now+i, ...e }));
  normalizeOrder(); saveState(); render();
  toast("Exemple chargé : va voir les Personnages et l'Analyse.");
}

/* ---------- Initialisation ---------- */
function init(){
  document.querySelectorAll(".tab").forEach(t=>
    t.addEventListener("click",()=>showView(t.dataset.view)));
  $("btn-add-top").addEventListener("click",()=>openEditor(null));
  $("search").addEventListener("input",renderBribes);
  $("btn-example").addEventListener("click",loadExample);
  $("ed-save").addEventListener("click",saveEditor);
  $("ed-cancel").addEventListener("click",closeEditor);
  $("ed-delete").addEventListener("click",()=>{
    if(!editingId) return;
    if(!confirm("Supprimer définitivement cette bribe ?")) return;
    state.bribes = state.bribes.filter(b=>b.id!==editingId);
    normalizeOrder(); saveState(); closeEditor(); render(); toast("Bribe supprimée.");
  });
  $("editor-overlay").addEventListener("click",e=>{ if(e.target.id==="editor-overlay") closeEditor(); });
  $("btn-manual-name").addEventListener("click",()=>{
    const name = $("manual-name").value.trim();
    if(!name) return;
    const clean = name.charAt(0).toUpperCase() + name.slice(1);
    if(!state.manualNames.includes(clean)) state.manualNames.push(clean);
    state.ignoredNames = state.ignoredNames.filter(n=>n!==clean);
    $("manual-name").value = ""; saveState(); renderPeople(); toast(clean+" ajouté aux personnages.");
  });
  $("person-close").addEventListener("click",()=>closePerson(true));
  $("person-ai").addEventListener("click",personAiPortrait);
  $("person-ignore").addEventListener("click",()=>{
    if(!currentPerson) return;
    if(!confirm("Retirer « "+currentPerson+" » des personnages ? Tes textes ne changent pas.")) return;
    if(!state.ignoredNames.includes(currentPerson)) state.ignoredNames.push(currentPerson);
    state.manualNames = state.manualNames.filter(n=>n!==currentPerson);
    saveState(); closePerson(false); toast("Personnage retiré de la liste.");
  });
  $("person-overlay").addEventListener("click",e=>{ if(e.target.id==="person-overlay") closePerson(true); });
  $("btn-assembled").addEventListener("click",()=>{
    const box = $("assembled");
    const list = sortedByOrder();
    let html = "", lastChapter = null;
    for(const b of list){
      if(b.chapter && b.chapter !== lastChapter){ html += `<h2>${esc(b.chapter)}</h2>`; lastChapter = b.chapter; }
      if(b.title && b.title.trim()) html += `<h3>${esc(b.title.trim())}</h3>`;
      html += `<p>${esc(b.text.trim())}</p>`;
    }
    box.innerHTML = html || "<p>Rien à lire pour l'instant.</p>";
    box.hidden = !box.hidden;
    if(!box.hidden) box.scrollIntoView({behavior:"smooth"});
  });
  $("btn-export-txt").addEventListener("click",()=>{
    if(!state.bribes.length){ toast("Aucune bribe à exporter."); return; }
    download("mon-histoire.txt", assembledText(), "text/plain;charset=utf-8");
    toast("Texte assemblé exporté.");
  });
  $("btn-copy-txt").addEventListener("click",()=>{
    if(!state.bribes.length){ toast("Aucune bribe à copier."); return; }
    copyText(assembledText(), "Texte copié.");
  });
  $("btn-ai-run").addEventListener("click",runAi);
  $("btn-ai-copy").addEventListener("click",()=>{
    if(!state.bribes.length){ toast("Ajoute d'abord quelques bribes."); return; }
    copyText(aiDossier(), "Dossier copié : colle-le dans l'IA de ton choix.");
  });
  $("btn-save-author").addEventListener("click",()=>{
    state.settings.author = $("set-author").value.trim();
    saveState(); render(); toast("Prénom enregistré.");
  });
  $("btn-backup").addEventListener("click",()=>{
    download("atelier-des-bribes-sauvegarde.json", JSON.stringify(state,null,2), "application/json");
    $("backup-status").textContent = "Sauvegarde exportée le " + new Date().toLocaleString("fr-FR") + ". Garde ce fichier en lieu sûr.";
  });
  $("import-file").addEventListener("change",async e=>{
    const file = e.target.files[0];
    if(!file) return;
    try{
      const parsed = JSON.parse(await file.text());
      if(!parsed || !Array.isArray(parsed.bribes)) throw new Error("format inconnu");
      if(!confirm("Importer cette sauvegarde remplacera les bribes actuelles de ce téléphone. Continuer ?")) return;
      const base = defaultState();
      state = { ...base, ...parsed, settings:{ ...base.settings, ...(parsed.settings||{}) } };
      normalizeOrder(); saveState(); render();
      $("backup-status").textContent = "Sauvegarde importée : " + state.bribes.length + " bribes restaurées.";
      toast("Sauvegarde importée.");
    }catch(err){
      $("backup-status").textContent = "Import impossible : ce fichier n'est pas une sauvegarde valide.";
    }finally{ e.target.value = ""; }
  });
  $("btn-save-ai").addEventListener("click",()=>{
    state.settings.aiProvider = $("set-ai-provider").value;
    state.settings.aiKey = $("set-ai-key").value.trim();
    state.settings.aiModel = $("set-ai-model").value.trim();
    saveState(); renderSettings(); toast("Réglages IA enregistrés.");
  });
  $("btn-clear-ai").addEventListener("click",()=>{
    state.settings.aiKey = ""; saveState(); renderSettings(); toast("Clé IA effacée.");
  });
  $("set-ai-provider").addEventListener("change",()=>{
    state.settings.aiProvider = $("set-ai-provider").value; renderSettings();
  });
  // Bandeau d'installation : seulement dans Safari, pas dans l'appli installée.
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  if(!standalone && /iPhone|iPad|iPod/.test(navigator.userAgent) && !localStorage.getItem("bribes-install-dismissed")){
    $("install-banner").hidden = false;
  }
  $("install-close").addEventListener("click",()=>{
    $("install-banner").hidden = true;
    localStorage.setItem("bribes-install-dismissed","1");
  });
  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
  render();
}

if(typeof document !== "undefined"){
  document.addEventListener("DOMContentLoaded", init);
}
if(typeof module !== "undefined" && module.exports){
  module.exports = { detectNamesInText, keywordsOf, levenshtein, stripAccents, extractPortrait, splitSentences, extractPlaces };
}
