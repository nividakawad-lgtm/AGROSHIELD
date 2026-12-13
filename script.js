/* AGROSHIELD foundation v1.0
   Static GitHub Pages application. No Firebase or server-side storage.
   Records are stored only in this browser using localStorage. */
"use strict";

const STORE = {
  crops: "agroshield_crops_v1",
  soils: "agroshield_soils_v1",
  activities: "agroshield_activities_v1",
  calendar: "agroshield_calendar_v1",
  tracker: "agroshield_tracker_v1"
};

const cropCatalog = [
  {name:"Tomato",emoji:"🍅",type:"Vegetable",description:"Monitor leaf spots, wilting, fruit damage and sucking pests. Use clean seedlings and good field sanitation."},
  {name:"Rice",emoji:"🌾",type:"Cereal",description:"Monitor leaf damage, stem symptoms and water conditions. Use locally recommended varieties and balanced nutrients."},
  {name:"Maize",emoji:"🌽",type:"Cereal",description:"Inspect whorls, leaves and stems regularly. Timely monitoring helps detect pest and disease problems early."},
  {name:"Chilli",emoji:"🌶️",type:"Vegetable",description:"Check leaves and shoots for curling, discolouration and pest activity. Avoid unnecessary pesticide applications."},
  {name:"Cotton",emoji:"☁️",type:"Commercial crop",description:"Scout regularly for boll damage and sucking pests. Follow local integrated pest management advice."},
  {name:"Potato",emoji:"🥔",type:"Vegetable",description:"Use healthy seed tubers and monitor foliage for spots, blight-like symptoms and insect damage."},
  {name:"Groundnut",emoji:"🥜",type:"Oilseed",description:"Monitor leaf health and soil moisture. Crop rotation and field sanitation are useful preventive practices."},
  {name:"Ragi",emoji:"🌱",type:"Millet",description:"Use suitable local varieties and monitor crop growth, weeds and visible disease symptoms."},
  {name:"Sugarcane",emoji:"🎋",type:"Commercial crop",description:"Use healthy planting material and monitor stalks and leaves for borer or disease symptoms."},
  {name:"Onion",emoji:"🧅",type:"Vegetable",description:"Inspect leaves for spotting, drying and thrips-like damage. Maintain appropriate field drainage."},
  {name:"Coconut",emoji:"🥥",type:"Plantation",description:"Inspect fronds, crown and nuts periodically. Seek local expert advice for serious palm health issues."},
  {name:"Arecanut",emoji:"🌴",type:"Plantation",description:"Monitor palms for visible disease symptoms and ensure suitable drainage and nutrient management."}
];

const trackerPractices = [
  ["Use compost or well-decomposed organic manure","Support soil organic matter and structure."],
  ["Practise crop rotation where suitable","Avoid repeatedly growing the same crop in the same field."],
  ["Monitor crops before taking pest-control action","Record pest levels and identify the cause first."],
  ["Conserve water and prevent runoff","Use irrigation carefully and maintain field drainage."],
  ["Encourage beneficial organisms","Protect natural enemies and avoid unnecessary broad-spectrum pesticide use."],
  ["Maintain field sanitation","Remove and manage diseased plant material appropriately."]
];

function readStore(key, fallback=[]) {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { showToast("Could not save. Browser storage may be full or disabled."); return false; }
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}
function addActivity(title, detail) {
  const items = readStore(STORE.activities);
  items.unshift({id:Date.now(),title,detail,date:new Date().toISOString()});
  writeStore(STORE.activities, items.slice(0,40));
  renderActivity();
  updateStats();
}
function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
}
function navigate(page) {
  const target = document.getElementById(`page-${page}`);
  if (!target) return;
  document.querySelectorAll(".page").forEach(section => section.classList.remove("active-page"));
  target.classList.add("active-page");
  document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.page === page));
  const activeNav = document.querySelector(`.nav-item[data-page="${page}"]`);
  document.getElementById("breadcrumbTitle").textContent = activeNav ? activeNav.textContent.trim() : page;
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
  if (page === "reports") renderHistory();
  if (page === "calendar") renderCalendar();
  if (page === "tracker") renderTracker();
  if (page === "admin") updateStats();
}
function setupNavigation() {
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      navigate(button.dataset.page);
    });
  });
  document.getElementById("menuToggle").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
  document.addEventListener("click", event => {
    const sidebar = document.getElementById("sidebar");
    if (window.innerWidth <= 760 && sidebar.classList.contains("open") && !sidebar.contains(event.target) && !event.target.closest("#menuToggle")) sidebar.classList.remove("open");
  });
  document.getElementById("notificationButton").addEventListener("click", () => showToast("You are all caught up. New alerts will appear here."));
}
function renderActivity() {
  const list = document.getElementById("activityList");
  const items = readStore(STORE.activities).slice(0,5);
  if (!items.length) {
    list.innerHTML = `<div class="empty-state"><span>◷</span><strong>No activity yet</strong><p>Your soil analyses, crop checks and saved records will appear here.</p></div>`;
    return;
  }
  list.innerHTML = items.map(item => `<div class="list-row"><div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)} · ${formatDate(item.date)}</small></div></div>`).join("");
}
function updateStats() {
  const crops = readStore(STORE.crops), soils = readStore(STORE.soils), activities = readStore(STORE.activities), tracker = readStore(STORE.tracker);
  document.getElementById("cropCount").textContent = crops.length;
  document.getElementById("soilCount").textContent = soils.length;
  document.getElementById("checkCount").textContent = activities.filter(a => /crop|disease|image/i.test(a.title)).length;
  document.getElementById("taskCount").textContent = tracker.length;
  document.getElementById("adminCrops").textContent = crops.length;
  document.getElementById("adminSoils").textContent = soils.length;
  document.getElementById("adminActivities").textContent = activities.length;
}
function renderCrops(filter="") {
  const grid = document.getElementById("cropGrid");
  const items = cropCatalog.filter(c => `${c.name} ${c.type}`.toLowerCase().includes(filter.toLowerCase()));
  const saved = readStore(STORE.crops);
  document.getElementById("cropLibraryCount").textContent = `${saved.length} saved · ${items.length} shown`;
  grid.innerHTML = items.map(crop => {
    const isSaved = saved.includes(crop.name);
    return `<article class="crop-card"><div class="crop-emoji">${crop.emoji}</div><h3>${crop.name}</h3><p>${crop.description}</p><button class="${isSaved?"saved":""}" data-save-crop="${escapeHTML(crop.name)}">${isSaved?"✓ Saved":"＋ Save crop"}</button></article>`;
  }).join("") || `<div class="empty-state">No crops match your search.</div>`;
  grid.querySelectorAll("[data-save-crop]").forEach(button => button.addEventListener("click", () => {
    const name = button.dataset.saveCrop;
    let list = readStore(STORE.crops);
    if (list.includes(name)) list = list.filter(item => item !== name); else list.push(name);
    writeStore(STORE.crops,list);
    renderCrops(document.getElementById("cropSearch").value);
    updateStats();
    addActivity(list.includes(name)?"Crop saved":"Crop removed",name);
    showToast(list.includes(name)?`${name} added to your crops`:`${name} removed`);
  }));
}
function interpretSoil(data) {
  const ph = Number(data.ph);
  let phText = ph < 5.5 ? "Acidic" : ph <= 7.5 ? "Within a commonly suitable range for many crops" : "Alkaline";
  let phAdvice = ph < 5.5 ? "Some crops may be affected by soil acidity. Confirm with a soil laboratory or local soil specialist before considering amendments." :
    ph > 7.5 ? "Some nutrients may become less available in alkaline soil. Use crop-specific advice and a laboratory recommendation." :
    "This pH range is commonly suitable for many crops, but ideal values differ by crop and soil conditions.";
  return {phText,phAdvice};
}
function setupSoilForm() {
  document.getElementById("soilForm").addEventListener("submit", event => {
    event.preventDefault();
    const data = {
      id:Date.now(),name:document.getElementById("soilName").value.trim(),
      ph:document.getElementById("soilPH").value,
      carbon:document.getElementById("soilCarbon").value,
      n:document.getElementById("soilN").value,
      p:document.getElementById("soilP").value,
      k:document.getElementById("soilK").value,
      type:document.getElementById("soilType").value,
      date:new Date().toISOString()
    };
    if (!data.name || data.ph === "" || Number(data.ph)<0 || Number(data.ph)>14) {
      showToast("Enter a report name and a valid pH from 0 to 14."); return;
    }
    const soils = readStore(STORE.soils);
    soils.unshift(data);
    if (!writeStore(STORE.soils,soils.slice(0,30))) return;
    const result = interpretSoil(data);
    document.getElementById("soilResult").innerHTML = `<div class="result-data"><h4>${escapeHTML(data.name)}</h4><div class="result-line"><span>Soil pH</span><strong>${escapeHTML(data.ph)} · ${result.phText}</strong></div><div class="result-line"><span>Organic carbon</span><strong>${data.carbon?escapeHTML(data.carbon)+"%":"Not provided"}</strong></div><div class="result-line"><span>Soil type</span><strong>${escapeHTML(data.type||"Not provided")}</strong></div><div class="result-line"><span>N · P · K</span><strong>${[data.n||"—",data.p||"—",data.k||"—"].map(escapeHTML).join(" · ")}</strong></div><div class="result-advice"><strong>Educational interpretation</strong><br>${result.phAdvice}<br><br>NPK values cannot be classified reliably without units, extraction method, crop and regional laboratory standards. Please use the laboratory's interpretation and local agricultural advice.</div><p class="small-note">Saved on this device · ${formatDate(data.date)}</p></div>`;
    addActivity("Soil report saved",data.name);
    updateStats();
    showToast("Soil report analysed and saved on this device.");
    event.target.reset();
  });
}
function setupDiseaseUpload() {
  const input = document.getElementById("plantImage");
  const previewWrap = document.getElementById("imagePreviewWrap");
  const preview = document.getElementById("imagePreview");
  const button = document.getElementById("analyseImageButton");
  let currentURL = null;
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { showToast("Please select an image file."); input.value=""; return; }
    if (file.size > 10*1024*1024) { showToast("Image is larger than 10 MB. Choose a smaller image."); input.value=""; return; }
    if (currentURL) URL.revokeObjectURL(currentURL);
    currentURL = URL.createObjectURL(file);
    preview.src = currentURL;
    previewWrap.classList.remove("hidden");
    button.disabled = false;
    button.style.opacity = "1";
    showToast("Image selected. AI model integration is a later stage.");
  });
  document.getElementById("removeImage").addEventListener("click", () => {
    input.value="";
    if (currentURL) URL.revokeObjectURL(currentURL);
    currentURL=null; preview.src=""; previewWrap.classList.add("hidden"); button.disabled=true;
  });
  button.addEventListener("click", () => {
    const crop = document.getElementById("diseaseCrop").value;
    if (!crop) { showToast("Please select the crop first."); return; }
    document.getElementById("diseaseResult").innerHTML = `<div class="result-placeholder"><span class="large-result-icon">✓</span><strong>Image prepared successfully</strong><p>Your ${escapeHTML(crop)} image is ready. The validated AI model will be connected in the disease-detection development stage. No disease prediction has been fabricated.</p></div>`;
    addActivity("Crop image prepared",`${crop} photo selected`);
    showToast("Image is ready for the AI integration stage.");
  });
}
function renderCalendar() {
  const list = document.getElementById("calendarList");
  const items = readStore(STORE.calendar).sort((a,b)=>a.date.localeCompare(b.date));
  list.innerHTML = items.length ? items.map(item=>`<div class="list-row"><div><strong>${escapeHTML(item.title)}</strong><small>${formatDate(item.date)}</small></div><button data-delete-calendar="${item.id}">Delete</button></div>`).join("") : `<div class="empty-state"><strong>No planned activities</strong><p>Add a crop monitoring task above.</p></div>`;
  list.querySelectorAll("[data-delete-calendar]").forEach(btn=>btn.addEventListener("click",()=>{writeStore(STORE.calendar,readStore(STORE.calendar).filter(x=>x.id!==Number(btn.dataset.deleteCalendar)));renderCalendar();showToast("Calendar activity deleted.");}));
}
function setupCalendar() {
  const dateInput=document.getElementById("calendarDate");
  dateInput.value=new Date().toISOString().slice(0,10);
  document.getElementById("calendarForm").addEventListener("submit",event=>{
    event.preventDefault();
    const title=document.getElementById("calendarActivity").value.trim(),date=dateInput.value;
    if(!title||!date)return;
    const list=readStore(STORE.calendar);list.push({id:Date.now(),title,date});
    writeStore(STORE.calendar,list);event.target.reset();dateInput.value=new Date().toISOString().slice(0,10);renderCalendar();addActivity("Calendar activity added",title);showToast("Activity added to your calendar.");
  });
}
function renderTracker() {
  const saved=readStore(STORE.tracker);
  document.getElementById("trackerGrid").innerHTML=trackerPractices.map((item,index)=>`<label class="tracker-item"><input type="checkbox" data-tracker="${index}" ${saved.includes(index)?"checked":""}><span><strong>${item[0]}</strong><small>${item[1]}</small></span></label>`).join("");
  document.querySelectorAll("[data-tracker]").forEach(box=>box.addEventListener("change",()=>{
    let list=readStore(STORE.tracker),index=Number(box.dataset.tracker);
    list=box.checked?[...new Set([...list,index])]:list.filter(x=>x!==index);
    writeStore(STORE.tracker,list);updateStats();addActivity(box.checked?"Organic practice completed":"Organic practice unchecked",trackerPractices[index][0]);showToast("Organic tracker updated.");
  }));
}
function renderHistory() {
  const list=document.getElementById("historyList"),items=readStore(STORE.activities);
  list.innerHTML=items.length?items.map(item=>`<div class="list-row"><div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)} · ${formatDate(item.date)}</small></div></div>`).join(""):`<div class="empty-state"><strong>No saved activity</strong><p>Your actions will be listed here.</p></div>`;
}
function setupHistory() {
  document.getElementById("clearHistory").addEventListener("click",()=>{
    if(!confirm("Clear activity history from this browser?"))return;
    writeStore(STORE.activities,[]);renderHistory();renderActivity();updateStats();showToast("Activity history cleared.");
  });
}
function init() {
  document.getElementById("todayDate").textContent=new Date().toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  setupNavigation();setupSoilForm();setupDiseaseUpload();setupCalendar();setupHistory();
  document.getElementById("cropSearch").addEventListener("input",event=>renderCrops(event.target.value));
  document.getElementById("weatherButton").addEventListener("click",()=>showToast("Live weather API will be configured in the weather integration stage."));
  renderCrops();renderActivity();renderCalendar();renderTracker();updateStats();
}
document.addEventListener("DOMContentLoaded",init);
