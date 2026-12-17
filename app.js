const STORE_KEY = "mindvault.v1";
const starter = {
  collections: [
    { id: "c-learning", name: "Learning", color: "#9b8cff" },
    { id: "c-development", name: "Game development", color: "#77b8f2" },
    { id: "c-ideas", name: "Ideas & inspiration", color: "#e6b66e" }
  ],
  notes: [
    { id: "n-1", title: "The power of deliberate practice", body: "Improvement comes from focused practice, clear feedback, and working just beyond your current ability. The goal isn't just more hours — it's better attention during those hours.", collection: "c-learning", tags: ["learning", "growth"], updated: Date.now() - 1000 * 60 * 42 },
    { id: "n-2", title: "Game feel: small details matter", body: "Juice comes from feedback: sound, animation, particles, screen shake, and responsive controls. Every action should feel intentional. Start with the core interaction and make it satisfying.", collection: "c-development", tags: ["gamedev", "design"], updated: Date.now() - 1000 * 60 * 60 * 5 },
    { id: "n-3", title: "A question worth exploring", body: "How can a learning system make the process of connecting ideas feel as rewarding as collecting them? Maybe visual connections and resurfaced notes can encourage curiosity.", collection: "c-ideas", tags: ["questions", "product"], updated: Date.now() - 1000 * 60 * 60 * 24 },
    { id: "n-4", title: "Systems thinking", body: "A system is a set of connected parts that produce a behavior. To understand a problem, look beyond individual parts and examine relationships, feedback loops, and constraints.", collection: "c-learning", tags: ["systems"], updated: Date.now() - 1000 * 60 * 60 * 30 }
  ]
};
let state = loadState();
let currentView = "overview";
let activeCollection = null;
let flashIndex = 0;
let flashRevealed = false;

function loadState() {
  try { const saved = JSON.parse(localStorage.getItem(STORE_KEY)); if (saved && Array.isArray(saved.notes) && Array.isArray(saved.collections)) return saved; } catch(e) {}
  return structuredClone(starter);
}
function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function escapeHTML(value="") { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function collectionName(id) { return state.collections.find(c=>c.id===id)?.name || "Unsorted"; }
function formatDate(ts) { const d = new Date(ts); const diff = Date.now()-ts; if(diff<3600000) return `${Math.max(1,Math.floor(diff/60000))}m ago`; if(diff<86400000) return `${Math.floor(diff/3600000)}h ago`; return d.toLocaleDateString(undefined,{month:"short",day:"numeric"}); }
function showToast(message) { const t=document.getElementById("toast"); t.textContent=message; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),2300); }
function openModal(id) { const m=document.getElementById(id); m.classList.add("open"); m.setAttribute("aria-hidden","false"); }
function closeModal(id) { const m=document.getElementById(id); m.classList.remove("open"); m.setAttribute("aria-hidden","true"); }
function openNote(note=null) {
  document.getElementById("noteForm").reset();
  document.getElementById("noteId").value = note?.id || "";
  document.getElementById("noteTitle").value = note?.title || "";
  document.getElementById("noteBody").value = note?.body || "";
  document.getElementById("noteTags").value = note?.tags?.join(", ") || "";
  populateCollectionSelect(note?.collection);
  document.getElementById("modalTitle").textContent = note ? "Edit note" : "New note";
  openModal("noteModal");
  setTimeout(()=>document.getElementById("noteTitle").focus(),80);
}
function populateCollectionSelect(selected) {
  const select=document.getElementById("noteCollection");
  select.innerHTML='<option value="">Unsorted</option>'+state.collections.map(c=>`<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`).join("");
  select.value=selected || "";
}
function renderSidebar() {
  document.getElementById("notesNavCount").textContent=state.notes.length;
  document.getElementById("collectionNav").innerHTML=state.collections.map(c=>`<button class="collection-link" data-collection="${escapeHTML(c.id)}"><span class="collection-color" style="background:${escapeHTML(c.color)}"></span>${escapeHTML(c.name)}</button>`).join("");
}
function renderStats() {
  const words=state.notes.reduce((n,x)=>n,(0)); // overwritten below for readability
  const wordCount=state.notes.reduce((n,x)=>n,(0));
  const totalWords=state.notes.reduce((sum,n)=>sum+((n.title+" "+n.body).trim().match(/\S+/g)||[]).length,0);
  document.getElementById("statNotes").textContent=state.notes.length;
  document.getElementById("statConnections").textContent=state.notes.reduce((sum,n)=>sum+(n.links?.length||0),0);
  document.getElementById("statCollections").textContent=state.collections.length;
  document.getElementById("statWords").textContent=totalWords.toLocaleString();
}
function renderOverview() {
  const recent=[...state.notes].sort((a,b)=>b.updated-a.updated).slice(0,4);
  document.getElementById("recentNotes").innerHTML=recent.length?recent.map(n=>`<div class="note-row" data-note="${escapeHTML(n.id)}"><div class="note-symbol">▤</div><div class="note-info"><strong>${escapeHTML(n.title)}</strong><p>${escapeHTML(n.body||"No additional text")} · ${escapeHTML(collectionName(n.collection))}</p></div><span class="note-date">${formatDate(n.updated)}</span></div>`).join(""):`<div class="empty-state"><strong>Your page is ready for ideas.</strong>Create your first note to start building your second brain.</div>`;
  const c=state.collections[0];
  document.getElementById("continueLearning").innerHTML=c?`<div class="learning-card"><div class="learning-top"><span class="learning-title">${escapeHTML(c.name)}</span><span class="learning-chip">COLLECTION</span></div><p>${state.notes.filter(n=>n.collection===c.id).length} notes gathered here. Keep adding useful ideas and revisit them often.</p><div class="progress-label"><span>Collection activity</span><span>${state.notes.filter(n=>n.collection===c.id).length} notes</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.min(100,Math.max(8,state.notes.filter(n=>n.collection===c.id).length*18))}%"></div></div><div class="learning-bottom"><span>Keep your curiosity active</span><button data-collection="${escapeHTML(c.id)}">Open collection →</button></div></div>`:`<div class="empty-state">Create a collection to organize your notes.</div>`;
  renderGraphPreview();
}
function renderGraphPreview() {
  const names=state.notes.slice(0,5).map(n=>n.title);
  const host=document.getElementById("graphPreview");
  if(!names.length) return;
  const positions=[[13,19],[72,18],[20,70],[73,70],[47,8]];
  host.innerHTML='<div class="graph-lines"></div>'+names.map((name,i)=>`<span class="graph-node" style="left:${positions[i][0]}%;top:${positions[i][1]}%">${escapeHTML(name.length>19?name.slice(0,19)+"…":name)}</span>`).join("")+'<span class="graph-node node-center">Your ideas</span>';
}
function setActiveNav(view) {
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
}
function renderView(view) {
  currentView=view; activeCollection=null; setActiveNav(view);
  const content=document.getElementById("content");
  const titles={overview:"Overview",notes:"All notes",collections:"Collections",graph:"Knowledge graph",flashcards:"Flashcards"};
  document.getElementById("breadcrumbCurrent").textContent=titles[view]||"Workspace";
  if(view==="overview") { content.innerHTML=overviewMarkup(); renderOverview(); bindDynamic(); return; }
  if(view==="notes") renderNotes();
  if(view==="collections") renderCollections();
  if(view==="graph") renderGraph();
  if(view==="flashcards") renderFlashcards();
  bindDynamic();
}
function overviewMarkup() {
 return `<div class="welcome-row"><div><p class="eyebrow"><span class="pulse"></span> YOUR KNOWLEDGE, CONNECTED</p><h1>Good afternoon<span class="title-period">.</span></h1><p class="subtitle">A little progress every day adds up to something remarkable.</p></div><button class="primary-btn" id="heroNewNote">＋ Create a note</button></div><div class="stats-grid"><article class="stat-card"><div class="stat-icon purple">▤</div><div class="stat-label">Total notes</div><div class="stat-value" id="statNotes">0</div><div class="stat-foot">Your knowledge library</div></article><article class="stat-card"><div class="stat-icon blue">⌘</div><div class="stat-label">Connections</div><div class="stat-value" id="statConnections">0</div><div class="stat-foot">Links between ideas</div></article><article class="stat-card"><div class="stat-icon amber">▣</div><div class="stat-label">Collections</div><div class="stat-value" id="statCollections">0</div><div class="stat-foot">Organized your way</div></article><article class="stat-card"><div class="stat-icon green">◷</div><div class="stat-label">Words captured</div><div class="stat-value" id="statWords">0</div><div class="stat-foot">Ideas worth keeping</div></article></div><div class="dashboard-grid"><section class="panel recent-panel"><div class="panel-heading"><div><p class="eyebrow">KEEP THINKING</p><h2>Recently captured</h2></div><button class="text-button" data-goto="notes">View all →</button></div><div id="recentNotes" class="recent-list"></div></section><section class="panel focus-panel"><div class="panel-heading"><div><p class="eyebrow">PICK UP WHERE YOU LEFT OFF</p><h2>Continue learning</h2></div></div><div id="continueLearning"></div></section></div><section class="panel graph-preview-panel"><div class="panel-heading"><div><p class="eyebrow">SEE THE BIGGER PICTURE</p><h2>Your knowledge network</h2><p class="panel-subtitle">Ideas become more powerful when they connect.</p></div><button class="text-button" data-goto="graph">Explore graph →</button></div><div class="graph-preview" id="graphPreview"></div></section><footer class="footer-note">✳ MindVault <span>·</span> A space for curious minds.</footer>`;
}
function renderNotes(filter="") {
  const q=filter.toLowerCase();
  const notes=[...state.notes].filter(n=>!activeCollection||n.collection===activeCollection).filter(n=>(n.title+" "+n.body+" "+(n.tags||[]).join(" ")).toLowerCase().includes(q)).sort((a,b)=>b.updated-a.updated);
  document.getElementById("content").innerHTML=`<div class="view-header"><div><p class="eyebrow">YOUR KNOWLEDGE LIBRARY</p><h1>${activeCollection?escapeHTML(collectionName(activeCollection)):"All notes"}</h1><p>${notes.length} ${notes.length===1?"note":"notes"} · Everything worth remembering, in one place.</p></div><button class="primary-btn" id="heroNewNote">＋ New note</button></div><div class="notes-toolbar"><input class="text-input" id="localNoteSearch" placeholder="Filter notes..." value="${escapeHTML(filter)}"/><select class="text-input" id="sortNotes" style="max-width:150px"><option value="newest">Recently updated</option><option value="oldest">Oldest first</option><option value="az">Title A–Z</option></select></div><div class="note-grid" id="noteGrid">${notes.length?notes.map(noteCard).join(""):'<div class="empty-state"><strong>No notes found.</strong>Try another search or create a new note.</div>'}</div>`;
  document.getElementById("localNoteSearch").addEventListener("input",e=>renderNotes(e.target.value));
}
function noteCard(n) { return `<article class="note-card" data-note="${escapeHTML(n.id)}"><div class="note-card-top"><span>${escapeHTML(collectionName(n.collection))}</span><span>${formatDate(n.updated)}</span></div><h3>${escapeHTML(n.title)}</h3><p>${escapeHTML(n.body||"An empty note. Add your thoughts...")}</p><div>${(n.tags||[]).slice(0,3).map(t=>`<span class="tag">#${escapeHTML(t)}</span>`).join("")}</div></article>`; }
function renderCollections() {
 document.getElementById("content").innerHTML=`<div class="view-header"><div><p class="eyebrow">GROUP IDEAS INTO TOPICS</p><h1>Collections</h1><p>Give related thoughts a place to live.</p></div><button class="primary-btn" id="addCollectionHero">＋ New collection</button></div><div class="collection-grid">${state.collections.map(c=>`<article class="collection-card" data-collection="${escapeHTML(c.id)}"><span class="collection-color" style="background:${escapeHTML(c.color)}"></span><span style="font-size:9px;color:#858a98">COLLECTION</span><h3>${escapeHTML(c.name)}</h3><p>${state.notes.filter(n=>n.collection===c.id).length} notes</p></article>`).join("")||'<div class="empty-state">No collections yet. Create one to organize your knowledge.</div>'}</div>`;
}
function renderGraph() {
 const notes=state.notes.slice(0,12), count=notes.length;
 const coords=[[48,44],[18,20],[75,18],[18,72],[76,73],[48,9],[48,82],[30,45],[68,46],[32,12],[87,45],[12,48]];
 const lines=notes.map((n,i)=>{const p=coords[i];return i?`<span style="position:absolute;left:${Math.min(48,p[0])}%;top:${Math.min(44,p[1])}%;width:${Math.abs(48-p[0])}%;height:${Math.abs(44-p[1])}%;border-top:1px solid #70649e66;transform:rotate(${Math.atan2(p[1]-44,p[0]-48)*180/Math.PI}deg);transform-origin:left"></span>`:""}).join("");
 document.getElementById("content").innerHTML=`<div class="view-header"><div><p class="eyebrow">MAKE CONNECTIONS</p><h1>Knowledge graph</h1><p>A visual map of the ideas you're collecting.</p></div><span class="learning-chip">${count} NODES</span></div><div class="graph-full">${lines}${notes.map((n,i)=>`<button class="graph-node" data-note="${escapeHTML(n.id)}" style="left:${coords[i][0]}%;top:${coords[i][1]}%">${escapeHTML(n.title.length>20?n.title.slice(0,20)+"…":n.title)}</button>`).join("")}${!count?'<div class="empty-state">Add notes to begin building your knowledge graph.</div>':""}</div><p class="panel-subtitle" style="margin-top:12px">Select any node to open its note. Connections are a visual starting point; explicit note linking is coming soon.</p>`;
}
function renderFlashcards() {
 const notes=state.notes.filter(n=>n.body.trim());
 if(!notes.length){document.getElementById("content").innerHTML=`<div class="view-header"><div><p class="eyebrow">REMEMBER WHAT MATTERS</p><h1>Flashcards</h1><p>Turn your notes into quick review prompts.</p></div></div><div class="empty-state">Add notes with content to start reviewing.</div>`;return;}
 flashIndex=flashIndex%notes.length;
 const n=notes[flashIndex];
 document.getElementById("content").innerHTML=`<div class="view-header"><div><p class="eyebrow">KNOWLEDGE RETENTION</p><h1>Flashcards</h1><p>Review your notes one idea at a time.</p></div><span class="learning-chip">${flashIndex+1} / ${notes.length}</span></div><div class="flashcard"><small>${flashRevealed?"THE NOTE":"RECALL THE IDEA"}</small><h2>${escapeHTML(n.title)}</h2><p>${flashRevealed?escapeHTML(n.body):"Think about what you remember. When you're ready, reveal the note."}</p></div><div class="flash-controls"><button class="secondary-btn" id="prevCard">← Previous</button><button class="primary-btn" id="revealCard">${flashRevealed?"Hide answer":"Reveal answer"}</button><button class="secondary-btn" id="nextCard">Next →</button></div>`;
 document.getElementById("prevCard").onclick=()=>{flashIndex=(flashIndex-1+notes.length)%notes.length;flashRevealed=false;renderFlashcards()};
 document.getElementById("nextCard").onclick=()=>{flashIndex=(flashIndex+1)%notes.length;flashRevealed=false;renderFlashcards()};
 document.getElementById("revealCard").onclick=()=>{flashRevealed=!flashRevealed;renderFlashcards()};
}
function bindDynamic() {
 document.querySelectorAll("[data-note]").forEach(el=>el.addEventListener("click",()=>{const note=state.notes.find(n=>n.id===el.dataset.note);if(note)openNote(note)}));
 document.querySelectorAll("[data-goto]").forEach(el=>el.addEventListener("click",()=>renderView(el.dataset.goto)));
 document.querySelectorAll("[data-collection]").forEach(el=>el.addEventListener("click",()=>{activeCollection=el.dataset.collection;setActiveNav("notes");renderNotes()}));
 const hero=document.getElementById("heroNewNote");if(hero)hero.onclick=()=>openNote();
 const add=document.getElementById("addCollectionHero");if(add)add.onclick=()=>openModal("collectionModal");
}
function refresh() { renderSidebar();renderStats(); if(currentView==="overview"){renderOverview()} }
document.getElementById("noteForm").addEventListener("submit",e=>{
 e.preventDefault();
 const id=document.getElementById("noteId").value;
 const note={id:id||"n-"+Date.now(),title:document.getElementById("noteTitle").value.trim(),body:document.getElementById("noteBody").value.trim(),collection:document.getElementById("noteCollection").value,tags:document.getElementById("noteTags").value.split(",").map(x=>x.trim()).filter(Boolean),updated:Date.now()};
 if(id){const i=state.notes.findIndex(n=>n.id===id);if(i>=0)state.notes[i]=note}else state.notes.push(note);
 saveState();closeModal("noteModal");refresh();showToast(id?"Note updated":"Note saved to your vault");if(currentView==="notes")renderNotes();
});
document.getElementById("collectionForm").addEventListener("submit",e=>{
 e.preventDefault();const name=document.getElementById("collectionName").value.trim();if(!name)return;
 if(state.collections.some(c=>c.name.toLowerCase()===name.toLowerCase())){showToast("That collection already exists");return}
 const colors=["#9b8cff","#77b8f2","#e6b66e","#7bd7ad","#e28fa8"];
 state.collections.push({id:"c-"+Date.now(),name,color:colors[state.collections.length%colors.length]});saveState();closeModal("collectionModal");document.getElementById("collectionForm").reset();refresh();if(currentView==="collections")renderCollections();showToast("Collection created");
});
document.getElementById("newNoteBtn").onclick=()=>openNote();
document.getElementById("heroNewNote").onclick=()=>openNote();
document.getElementById("addCollectionBtn").onclick=()=>openModal("collectionModal");
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>closeModal(b.dataset.close));
document.querySelectorAll(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id)}));
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>renderView(b.dataset.view)));
document.getElementById("searchInput").addEventListener("input",e=>{renderView("notes");const local=document.getElementById("localNoteSearch");if(local){local.value=e.target.value;renderNotes(e.target.value)}});
document.getElementById("helpBtn").onclick=()=>showToast("Tip: Press N to create a note. Your notes save automatically on this device.");
document.getElementById("profileButton").onclick=()=>showToast("MindVault demo workspace · Data is stored locally.");
document.addEventListener("keydown",e=>{if((e.key.toLowerCase()==="n")&&!["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();openNote()}if(e.key==="Escape")document.querySelectorAll(".modal-backdrop.open").forEach(m=>closeModal(m.id));if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();document.getElementById("searchInput").focus()}});
renderSidebar();renderStats();renderOverview();
