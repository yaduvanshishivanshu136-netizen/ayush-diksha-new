const $ = (s) => document.querySelector(s);
const gate = $("#gate"), app = $("#app");
let siteData = null;
let musicPlaying = false;

async function api(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Request failed");
  return body;
}
function setVideo(player, placeholder, download, item) {
  if (!item?.url) { player.classList.add("hidden"); placeholder.classList.remove("hidden"); if(download)download.classList.add("hidden"); return; }
  player.src = item.url; player.classList.remove("hidden"); placeholder.classList.add("hidden");
  if (download) { download.href = item.url; download.classList.remove("hidden"); download.setAttribute("download", item.name || "anniversary-video.mp4"); }
}
async function unlock() {
  try {
    await api("/api/unlock", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({password:$("#site-password").value}) });
    gate.classList.add("hidden"); app.classList.remove("hidden");
    burstFlowers(55);
    await loadSite();
    setTimeout(() => $("#home").scrollIntoView({behavior:"smooth"}), 500);
  } catch (e) { $("#gate-error").textContent = e.message; }
}
$("#unlock-form").addEventListener("submit", e => { e.preventDefault(); unlock(); });

async function loadSite() {
  siteData = await api("/api/public");
  const s = siteData.settings;
  $("#welcome-title").innerHTML = `${escapeHTML(s.welcomeMessage || "Happy Anniversary, Dikshu!").replace(/,\s*/g,",<br>")}`;
  $("#final-letter").textContent = s.finalLetter || "";
  $("#scratch-message").textContent = s.scratchMessage || "I LOVE YOU DIKSHU ❤️";
  setVideo($("#anniversary-player"), $("#anniversary-empty"), $("#anniversary-download"), s.anniversaryVideo);
  setVideo($("#cinema-player"), $("#cinema-empty"), null, s.cinemaVideo);
  renderMemories(siteData.memories || []);
  if (s.music?.url) {
    $("#background-music").src = s.music.url;
    $("#background-music").load();
    $("#music-toggle").classList.add("music-ready");
  }
  initScratch();
}
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function renderMemories(items) {
  const grid = $("#memory-grid");
  if (!items.length) { grid.innerHTML = `<div class="empty-state">Your memories will bloom here 🌷<small>Upload photos and videos from the admin dashboard.</small></div>`; return; }
  grid.innerHTML = items.map((m,i) => `<article class="memory-card" style="--tilt:${i%2?1.2:-1.2}deg">
    ${m.type==="video" ? `<video class="memory-media" src="${m.url}" controls playsinline preload="metadata"></video>` : `<img class="memory-media" src="${m.url}" alt="${escapeHTML(m.title)}" loading="lazy" data-open="${m.url}">`}
    <h3 class="memory-title">${escapeHTML(m.title)}</h3><p class="memory-caption">${escapeHTML(m.caption||"A little moment to keep forever.")}</p></article>`).join("");
  grid.querySelectorAll("[data-open]").forEach(img => img.addEventListener("click", () => openLightbox(img.dataset.open,"image")));
}
function openLightbox(src,type) {
  const content=$("#lightbox-content");
  content.innerHTML=type==="video"?`<video src="${src}" controls autoplay playsinline></video>`:`<img src="${src}" alt="Memory">`;
  $("#lightbox").classList.remove("hidden");
}
$("#lightbox-close").addEventListener("click",()=>$("#lightbox").classList.add("hidden"));
$("#lightbox").addEventListener("click",e=>{if(e.target.id==="lightbox")$("#lightbox").classList.add("hidden");});

$("#music-toggle").addEventListener("click", async () => {
  const audio=$("#background-music");
  if (!audio.src) { alert("Ayush hasn't added the background song yet."); return; }
  try {
    if (audio.paused) { await audio.play(); musicPlaying=true; $("#music-toggle").innerHTML="♫ <span>Music on</span>"; }
    else { audio.pause(); musicPlaying=false; $("#music-toggle").innerHTML="♫ <span>Music</span>"; }
  } catch { $("#music-toggle").innerHTML="♫ <span>Tap to play</span>"; }
});

function burstFlowers(count=35) {
  const symbols=["✿","❀","♡","✦","🌸"];
  for(let i=0;i<count;i++){
    const el=document.createElement("span");el.className="confetti";el.textContent=symbols[Math.floor(Math.random()*symbols.length)];
    el.style.left=Math.random()*100+"vw";el.style.color=["#e88fb4","#f3b7ce","#c97a9d","#f7d8e5"][i%4];
    el.style.setProperty("--duration",(3+Math.random()*3)+"s");el.style.animationDelay=(Math.random()*.8)+"s";
    $("#confetti-layer").append(el);setTimeout(()=>el.remove(),7000);
  }
}
$("#blow-candles").addEventListener("click",()=>{
  document.querySelectorAll(".candle").forEach((c,i)=>{
    c.classList.add("out");
    c.style.animationDelay = `${i*90}ms`;
  });
  $("#cake-message").textContent="Wish made! Now cut your cake together. ✨";
  burstFlowers(35);
});
$("#cake-cut").addEventListener("click",()=>{
  const cake=$(".cake");
  if(!cake.classList.contains("cut")){
    cake.classList.add("cut");
    $("#cake-message").textContent="A slice of sweetness, made just for you. Happy Anniversary! 💗";
    burstFlowers(32);
  } else {
    cake.classList.remove("cut");
    void cake.offsetWidth;
    cake.classList.add("cut");
    burstFlowers(14);
  }
});

let puzzleImage=null,puzzleOrder=[0,1,2,3,4,5,6,7,8],puzzleMoves=0;
const puzzle=$("#puzzle");
$("#puzzle-file").addEventListener("change",e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(puzzleImage)URL.revokeObjectURL(puzzleImage);
  puzzleImage=URL.createObjectURL(file);drawPuzzle();
  $("#shuffle-puzzle").disabled=false;$("#puzzle-status").textContent="Photo ready!";
});
function drawPuzzle(){
  puzzle.innerHTML="";
  puzzleOrder.forEach((piece,pos)=>{
    const b=document.createElement("button");b.className="puzzle-tile";b.setAttribute("aria-label",`Puzzle piece ${piece+1}`);
    b.style.backgroundImage=`url("${puzzleImage}")`;
    b.style.backgroundPosition=`${(piece%3)*50}% ${Math.floor(piece/3)*50}%`;
    b.addEventListener("click",()=>{if(pos===piece)return;const other=puzzleOrder.indexOf(pos);[puzzleOrder[pos],puzzleOrder[other]]=[puzzleOrder[other],puzzleOrder[pos]];puzzleMoves++;drawPuzzle();});
    puzzle.append(b);
  });
  if(puzzleOrder.every((v,i)=>v===i))$("#puzzle-status").textContent=`Solved in ${puzzleMoves} moves! You did it, Dikshu! 💗`;
}
$("#shuffle-puzzle").addEventListener("click",()=>{
  do { puzzleOrder=[0,1,2,3,4,5,6,7,8]; for(let i=8;i>0;i--){const j=Math.floor(Math.random()*(i+1));[puzzleOrder[i],puzzleOrder[j]]=[puzzleOrder[j],puzzleOrder[i]];} } while(puzzleOrder.every((v,i)=>v===i));
  puzzleMoves=0;$("#puzzle-status").textContent="Find the right order.";drawPuzzle();
});

let scratchReady=false;
function initScratch(){
  const canvas=$("#scratch-canvas"),ctx=canvas.getContext("2d");
  const rect=canvas.getBoundingClientRect(),dpr=Math.max(1,window.devicePixelRatio||1);
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
  ctx.scale(dpr,dpr);
  const gradient=ctx.createLinearGradient(0,0,rect.width,rect.height);
  gradient.addColorStop(0,"#ed9fbd");gradient.addColorStop(1,"#d977a0");
  ctx.fillStyle=gradient;ctx.fillRect(0,0,rect.width,rect.height);
  ctx.fillStyle="#fff";ctx.font="600 15px DM Sans";ctx.textAlign="center";ctx.fillText("SCRATCH HERE ♡",rect.width/2,rect.height/2);
  ctx.globalCompositeOperation="destination-out";
  let drawing=false;
  const point=e=>{const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
  const scratch=e=>{if(!drawing)return;const p=point(e);ctx.beginPath();ctx.arc(p.x,p.y,19,0,Math.PI*2);ctx.fill();};
  canvas.onpointerdown=e=>{drawing=true;canvas.setPointerCapture(e.pointerId);scratch(e);};
  canvas.onpointermove=scratch;canvas.onpointerup=()=>drawing=false;canvas.onpointercancel=()=>drawing=false;
  scratchReady=true;
}
$("#reset-scratch").addEventListener("click",initScratch);
$("#feedback-form").addEventListener("submit",async e=>{
  e.preventDefault();const fd=new FormData(e.currentTarget);
  const payload={rating:fd.get("rating"),favourite:fd.get("favourite"),message:fd.get("message")};
  try{const result=await api("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});$("#feedback-status").textContent=result.message;e.currentTarget.reset();burstFlowers(12);}
  catch(err){$("#feedback-status").textContent=err.message;}
});
window.addEventListener("resize",()=>{if(scratchReady&&app.classList.contains("hidden")===false)initScratch();});
