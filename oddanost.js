javascript:(()=>{try{
  const ID="dk-loyalty-float";
  const STYLE_ID="dk-loyalty-style";
  const POS_KEY="dk_loyalty_panel_pos_v1";

  // ---------- helpers ----------
  const pad2=n=>String(n).padStart(2,"0");
  const fmtDate=d=>`${pad2(d.getDate())}.${pad2(d.getMonth()+1)}.${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;

  const parseCZ=(s)=>{
    const m=s.match(/^(\d{2})\.(\d{2})\.(\d{2,4})\s+(\d{2}):(\d{2}):(\d{2})$/);
    if(!m) return null;
    let dd=+m[1], mm=+m[2]-1, yy=+m[3], HH=+m[4], MM=+m[5], SS=+m[6];
    if(yy<100) yy+=2000;
    return new Date(yy,mm,dd,HH,MM,SS);
  };

  const getServerNow=()=>{
    try{
      const sd=$("#serverDate").text().trim(); // DD/MM/YYYY
      const st=$("#serverTime").text().trim(); // HH:MM:SS
      const m=sd.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      const t=st.match(/^(\d{2}):(\d{2}):(\d{2})$/);
      if(m && t){
        const dd=+m[1], mm=+m[2]-1, yy=+m[3];
        return new Date(yy,mm,dd,+t[1],+t[2],+t[3]);
      }
    }catch(e){}
    return new Date();
  };

  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

  const loadPos=()=>{
    try{
      const raw=localStorage.getItem(POS_KEY);
      if(!raw) return null;
      const p=JSON.parse(raw);
      if(typeof p?.left==="number" && typeof p?.top==="number") return p;
    }catch(e){}
    return null;
  };

  const savePos=(left,top)=>{
    try{
      localStorage.setItem(POS_KEY, JSON.stringify({left,top}));
    }catch(e){}
  };

  // ---------- read speed ----------
  const cfgRaw=localStorage.getItem("world_config");
  if(!cfgRaw) throw new Error("Chybí localStorage.world_config");
  let cfg;
  try{ cfg=JSON.parse(cfgRaw); }catch(e){ throw new Error("world_config není validní JSON"); }
  const speed=parseFloat(cfg?.speed||cfg?.config?.speed);
  if(!speed || isNaN(speed)) throw new Error("Nenalezen world_config.speed");

  // ---------- read loyalty from report ----------
  let loyalty=null;
  const th=$('#attack_results th:contains("Oddanost")');
  if(th.length){
    const txt=th.next("td").text().trim();
    const nums=txt.split(/\s+/).filter(x=>!isNaN(x)).map(Number);
    if(nums.length>=2) loyalty=parseInt(nums[1],10);
    else if(nums.length>=1) loyalty=parseInt(nums[0],10);
  }
  if(loyalty===null || isNaN(loyalty)) throw new Error("Nenašel jsem oddanost v reportu (#attack_results → Oddanost:)");

  // ---------- read battle time ----------
  let battleTime=null;
  const raw=$(".small.grey").parent().text().trim().replace(/\u00A0/g," ");
  if(raw) battleTime=parseCZ(raw);

  if(!battleTime || isNaN(battleTime.getTime())){
    const body=document.body.innerText.replace(/\u00A0/g," ");
    const m=body.match(/Čas\s*boje\s*[:\-]?\s*([0-9]{2}\.[0-9]{2}\.[0-9]{2,4}\s+[0-9]{2}:[0-9]{2}:[0-9]{2})/i)
          || body.match(/Čas\s*[:\-]?\s*([0-9]{2}\.[0-9]{2}\.[0-9]{2,4}\s+[0-9]{2}:[0-9]{2}:[0-9]{2})/i);
    if(m) battleTime=parseCZ(m[1].trim());
  }
  if(!battleTime || isNaN(battleTime.getTime())) throw new Error("Nenašel jsem čas útoku (DD.MM.YYYY HH:MM:SS)");

  // ---------- compute loyalty now ----------
  const now=getServerNow();
  const hours=(now-battleTime)/(1000*60*60);
  if(hours<0) throw new Error("Čas útoku vychází v budoucnosti.");

  const estimated=Math.min(100, loyalty + hours*speed);
  const estimatedFloor=Math.floor(estimated);

  // ---------- estimate nobles needed ----------
  // best = -35, avg = -27.5, worst = -20
  const noblesBest = Math.max(1, Math.ceil(estimatedFloor / 35));
  const noblesAvg  = Math.max(1, Math.ceil(estimatedFloor / 27.5));
  const noblesWorst= Math.max(1, Math.ceil(estimatedFloor / 20));

  const noblesText = (noblesBest===noblesWorst)
    ? `${noblesAvg}`
    : `${noblesAvg} (≈ ${noblesBest}–${noblesWorst})`;

  // ---------- styles (DK-like) ----------
  if(!document.getElementById(STYLE_ID)){
    const st=document.createElement("style");
    st.id=STYLE_ID;
    st.textContent=`
      #${ID}{
        position:fixed;
        width:340px;
        z-index:999999;
        font-family:Verdana,Arial,sans-serif;
        color:#2b2418;
        border:1px solid #8b6b3e;
        border-radius:10px;
        box-shadow:0 10px 26px rgba(0,0,0,.35);
        background:linear-gradient(#f7f0df,#e8d7b5);
        overflow:hidden;
      }
      #${ID} .head{
        cursor:move;
        user-select:none;
        padding:8px 10px;
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        background:linear-gradient(#c8a86a,#b08a4d);
        color:#1f160c;
        font-weight:bold;
        font-size:13px;
        border-bottom:1px solid rgba(0,0,0,.25);
      }
      #${ID} .title{
        display:flex;
        align-items:center;
        gap:8px;
      }
      #${ID} .badge{
        display:inline-block;
        padding:2px 6px;
        font-size:11px;
        border-radius:999px;
        background:rgba(255,255,255,.35);
        border:1px solid rgba(0,0,0,.18);
      }
      #${ID} .close{
        width:26px;
        height:22px;
        border-radius:7px;
        border:1px solid rgba(0,0,0,.25);
        background:rgba(255,255,255,.35);
        cursor:pointer;
        font-weight:bold;
        line-height:18px;
      }
      #${ID} .close:hover{
        background:rgba(255,255,255,.55);
      }
      #${ID} .body{
        padding:10px;
        background:rgba(255,255,255,.35);
      }
      #${ID} .big{
        display:flex;
        align-items:baseline;
        justify-content:space-between;
        padding:8px 10px;
        border:1px solid rgba(0,0,0,.18);
        border-radius:10px;
        background:rgba(255,255,255,.55);
        margin-bottom:10px;
      }
      #${ID} .big .label{
        font-size:12px;
        opacity:.85;
        font-weight:bold;
      }
      #${ID} .big .value{
        font-size:22px;
        font-weight:bold;
      }
      #${ID} table{
        width:100%;
        border-collapse:separate;
        border-spacing:0;
        overflow:hidden;
        border-radius:10px;
        border:1px solid rgba(0,0,0,.18);
        background:rgba(255,255,255,.55);
      }
      #${ID} td{
        padding:7px 8px;
        font-size:12px;
        border-bottom:1px solid rgba(0,0,0,.08);
        vertical-align:top;
      }
      #${ID} tr:last-child td{ border-bottom:none; }
      #${ID} td.k{
        width:44%;
        font-weight:bold;
        color:#3a2c18;
        opacity:.95;
      }
      #${ID} td.v{
        text-align:right;
        font-variant-numeric:tabular-nums;
      }
      #${ID} .foot{
        margin-top:8px;
        font-size:11px;
        opacity:.75;
        text-align:center;
      }
    `;
    document.head.appendChild(st);
  }

  // ---------- create / update panel ----------
  let panel=document.getElementById(ID);

  if(!panel){
    panel=document.createElement("div");
    panel.id=ID;
    panel.innerHTML=`
      <div class="head">
        <div class="title">
          <span>Kalkulačka oddanosti</span>
          <span class="badge">DK</span>
        </div>
        <button class="close" title="Zavřít">✕</button>
      </div>
      <div class="body"></div>
    `;
    document.body.appendChild(panel);

    // Close
    panel.querySelector(".close").addEventListener("click",()=>panel.remove());

    // Position: load or default
    const saved=loadPos();
    if(saved){
      panel.style.left=saved.left+"px";
      panel.style.top=saved.top+"px";
      panel.style.right="auto";
      panel.style.bottom="auto";
    }else{
      panel.style.right="18px";
      panel.style.bottom="18px";
      panel.style.left="auto";
      panel.style.top="auto";
    }

    // Dragging with saved position
    const head=panel.querySelector(".head");
    let dragging=false, startX=0, startY=0, startLeft=0, startTop=0;

    head.addEventListener("mousedown",(e)=>{
      dragging=true;
      const rect=panel.getBoundingClientRect();
      startX=e.clientX;
      startY=e.clientY;
      startLeft=rect.left;
      startTop=rect.top;

      panel.style.left=rect.left+"px";
      panel.style.top=rect.top+"px";
      panel.style.right="auto";
      panel.style.bottom="auto";

      e.preventDefault();
    });

    window.addEventListener("mousemove",(e)=>{
      if(!dragging) return;
      const dx=e.clientX-startX;
      const dy=e.clientY-startY;

      const newLeft=startLeft+dx;
      const newTop=startTop+dy;

      const maxLeft=window.innerWidth-panel.offsetWidth-5;
      const maxTop=window.innerHeight-panel.offsetHeight-5;

      panel.style.left=clamp(newLeft,5,maxLeft)+"px";
      panel.style.top=clamp(newTop,5,maxTop)+"px";
    });

    window.addEventListener("mouseup",()=>{
      if(!dragging) return;
      dragging=false;

      const rect=panel.getBoundingClientRect();
      savePos(Math.round(rect.left), Math.round(rect.top));
    });
  }

  // Update content
  const body=panel.querySelector(".body");
  body.innerHTML=`
    <div class="big">
      <div class="label">Odhadovaná oddanost</div>
      <div class="value">${estimatedFloor}</div>
    </div>

    <table>
      <tr><td class="k">Potřeba šlechticů (odhad)</td><td class="v">${noblesText}</td></tr>
      <tr><td class="k">Oddanost po útoku</td><td class="v">${loyalty}</td></tr>
      <tr><td class="k">Čas útoku</td><td class="v">${fmtDate(battleTime)}</td></tr>
      <tr><td class="k">Serverový čas</td><td class="v">${fmtDate(now)}</td></tr>
      <tr><td class="k">Uběhlo (h)</td><td class="v">${hours.toFixed(2)}</td></tr>
      <tr><td class="k">Rychlost regenerace</td><td class="v">${speed} / hod</td></tr>
    </table>

    <div class="foot">Odhad šlechty počítá pokles 20–35 (průměr 27.5)</div>
  `;

}catch(err){
  alert("Oddanost kalkulačka: " + (err?.message || err));
}})();
