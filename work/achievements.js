const achievementGroups=[
  ["闯关历程",[
    ["begin","初入江湖","铜","在战斗中升到 2 级",2,"gate"],
    ["guard","过山门","铜","击败守山客",1,"door"],
    ["iron","破铁衣","铜","击败铁衣客",1,"shield"],
    ["stars","摘飞星","银","击败飞星使",1,"star"],
    ["half","半程问剑","银","单局击败第 5 波首领",5,"five"],
    ["win","十波尽破","金","通关十波",10,"land"]
  ]],
  ["割草战绩",[
    ["kills100","一剑开道","铜","单局击败 100 名敌人",100,"reeds"],
    ["kills1000","千人破阵","银","单局击败 1,000 名敌人",1000,"banner"],
    ["chain50","势如破竹","银","打出一次 50 连斩",50,"bamboo"],
    ["chain100","百斩不断","金","打出一次 100 连斩",100,"rays"],
    ["ultimate30","一招清场","银","单次大招击败至少 30 名敌人",30,"split"],
    ["ultimateBoss","一剑收官","银","用大招击败首领",1,"crown"]
  ]],
  ["三派绝技",[
    ["sword4","藏锋出鞘","铜","一道蓄势剑气贯穿至少 4 名敌人",4,"sheath","hidden"],
    ["bleed30","血落成线","银","藏锋单局以流血伤害击败 30 名敌人",30,"blood","hidden"],
    ["returnCut","一线断岳","金","同一道「一线断岳」在去程和回程都命中敌人",1,"peaks","hidden"],
    ["rush5","踏阵而入","铜","一次轻功重斩命中至少 5 名敌人",5,"boot","charge"],
    ["leech100","刀口夺生","银","血战单局靠吸血实际回复 100 点气血",100,"lifeBlade","charge"],
    ["finish20","斩旗收阵","金","单局斩杀 20 名敌人，其中至少 1 名精英",20,"fallenFlag","charge"],
    ["poison5","初试蛇息","铜","给同一名敌人叠满 5 层毒",5,"snake","venom"],
    ["spread10","一传十","银","一条传染链传到 10 名不同敌人",10,"roots","venom"],
    ["mist8","万蛊连城","金","同一片「万蛊连城」毒雾给 8 名不同敌人挂毒",8,"city","venom"]
  ]],
  ["武学构筑",[
    ["sword5","剑谱初成","铜","任一流派的基础剑法升到五重",5,"book"],
    ["slots8","八诀在身","银","同时装备 8 门战斗武学",8,"eight"],
    ["firstFusion","首炉合招","铜","合成任意一门武学",1,"forge"],
    ["windThunder","风雷同席","金","同一局合成「风雨卷山」和「雷龙破阵」",2,"storm"],
    ["threeSchools","三脉贯通","金","跨局分别合成三派专属合招",3,"three"]
  ]],
  ["高手挑战",[
    ["guardClean","闲庭过阵","银","对阵守山客期间全程无伤并获胜",1,"shoe"],
    ["ironOpening","铁衣有隙","银","在铁衣客的收招破绽内击败他",1,"crack"],
    ["starsClean","星下无痕","金","无伤躲过飞星使半血后的二段剑星和紧接的锁星落地",1,"orbit"],
    ["lastStand","绝境问剑","金","击败第 10 波首领时气血低于 15%",1,"sun"]
  ]]
];
const achievements=Object.fromEntries(achievementGroups.flatMap(([,rows])=>rows.map(
  ([id,name,grade,detail,goal,motif,school])=>[id,{id,name,grade,detail,goal,motif,school}])));
const recordKey="shanhe-wenjian-achievements-v1";
function readAchievementRecord(){
  try{
    const raw=JSON.parse(localStorage.getItem(recordKey)||"{}");
    return {unlocked:raw.unlocked??{},best:raw.best??{},schools:raw.schools??{},
      featured:Array.isArray(raw.featured)?raw.featured.filter(id=>achievements[id]&&raw.unlocked?.[id]).slice(0,3):[]};
  }catch(_){return {unlocked:{},best:{},schools:{},featured:[]};}
}
const achievementRecord=readAchievementRecord();
let achievementDirty=false,achievementSaveAt=0;
function saveAchievements(){
  if(!achievementDirty)return;
  try{localStorage.setItem(recordKey,JSON.stringify(achievementRecord));achievementDirty=false;}catch(_){}
}
function freshAchievements(){
  return {newBadges:[],queue:[],toast:null,hurt:0,bossHurt:null,bleedKills:0,healed:0,executes:0,
    eliteExecute:false,fusions:new Set()};
}
function achievementProgress(id,value,eligible=true){
  if(achievementRecord.unlocked[id])return;
  const badge=achievements[id];
  const progress=Math.min(badge.goal,value);
  if(progress>(achievementRecord.best[id]??0)){
    achievementRecord.best[id]=progress;achievementDirty=true;
  }
  if(!eligible||value<badge.goal)return;
  achievementRecord.unlocked[id]=Date.now();
  const run=game.achievementRun;
  run.newBadges.push(id);run.queue.push(id);achievementDirty=true;saveAchievements();
}
function achievementFusion(id){
  const run=game.achievementRun;
  run.fusions.add(id);
  achievementProgress("firstFusion",1);
  achievementProgress("windThunder",Number(run.fusions.has("windRain"))+Number(run.fusions.has("thunderDragon")));
  const school=schoolArts[id].school;
  if(school&&!achievementRecord.schools[school]){
    achievementRecord.schools[school]=true;achievementDirty=true;
    achievementProgress("threeSchools",Object.keys(achievementRecord.schools).length);
  }
}
function achievementDefeat(e){
  const run=game.achievementRun;
  achievementProgress("kills100",game.kills);achievementProgress("kills1000",game.kills);
  achievementProgress("chain50",game.chain);achievementProgress("chain100",game.chain);
  if(e.defeatCause==="bleed")achievementProgress("bleed30",++run.bleedKills);
  if(e.defeatCause==="execute"){
    run.executes++;run.eliteExecute ||=e.kind==="elite";
    achievementProgress("finish20",run.executes,run.eliteExecute);
  }
  if(e.kind!=="boss")return;
  const wave=game.wave;
  if(wave<=3)achievementProgress(["guard","iron","stars"][wave-1],1);
  achievementProgress("half",wave);
  if(wave===1&&run.bossHurt!==null&&run.bossHurt===run.hurt)achievementProgress("guardClean",1);
  if(wave===2&&e.recoverUntil>game.time)achievementProgress("ironOpening",1);
  if(wave===10&&game.hero.hp/game.hero.max<.15)achievementProgress("lastStand",1);
}
const badgeLines={
  gate:[[-22,21,-22,-5,22,-5,22,21],[-29,-9,0,-24,29,-9],[-8,24,0,16,8,24]],
  door:[[-22,22,-22,-18,22,-18,22,22],[-3,-17,5,-6,-5,4,5,11,-3,21],[-16,3,-10,3],[10,3,16,3]],
  shield:[[0,-26,23,-17,19,9,0,25,-19,9,-23,-17,0,-26],[6,-18,-7,-5,5,3,-6,15]],
  star:[[-23,24,13,-11],[4,-11,17,-11,18,2],[17,-28,21,-19,30,-17,21,-13,17,-5,14,-13,5,-17,14,-19,17,-28]],
  five:[[-28,19,-20,2,-14,9,-7,-15,0,3,7,-22,14,5,21,-6,28,19]],
  land:[[-22,13,-9,-10,0,2,11,-16,24,13],[-25,21,25,21],[-14,7,-5,14,6,8,18,14]],
  reeds:[[-24,22,-18,7,-25,-2],[-9,22,-4,6,-8,-5],[10,22,15,5,10,-7],[23,20,27,10],[-28,4,24,-24]],
  banner:[[-19,24,10,-27],[7,-21,28,-6,9,1,-4,-7],[-13,12,17,-1]],
  bamboo:[[-20,23,-3,5],[-3,21,8,6],[14,20,23,5],[-10,-3,4,-21],[6,-3,18,-21],[22,-3,30,-13]],
  rays:[[-21,24,19,-23],[-26,14,-5,-11],[-11,27,8,6],[2,24,25,1],[-26,-1,-7,-23]],
  split:[[-28,17,-17,5,-9,13,0,-5,10,2,20,-18,29,-24],[-25,-10,-19,-14],[13,17,19,13],[-3,-14,3,-21]],
  crown:[[-23,17,-24,-10,-11,1,0,-13,12,1,24,-10,22,17,-23,17],[-9,24,22,-22]],
  sheath:[[-18,22,-9,25,20,-18,13,-23,-18,22],[-1,2,12,10],[-19,-1,-10,-11]],
  blood:[[-26,19,26,-17],[-22,-8,-16,-16,-10,-8,-16,-2,-22,-8],[2,14,7,6,13,15,7,21,2,14],[21,16,26,19]],
  peaks:[[-28,18,-13,-17,-4,1], [5,0,15,-15,28,18],[-15,23,14,-25]],
  boot:[[-16,-21,1,-21,3,-4,15,5,27,9,23,16,-16,16,-16,-21],[-25,24,-14,20,-7,25,1,19,10,25]],
  lifeBlade:[[-24,23,18,-22],[6,-22,18,-22,18,-11],[-18,7,-5,17],[12,13,20,2,28,13,20,22,12,13]],
  fallenFlag:[[-27,18,25,7],[-8,13,-20,-21,-4,-17,1,-3,14,2,-8,5],[-6,23,1,18,11,23]],
  snake:[[17,-17,4,-22,-12,-13,-4,-3,12,3,7,14,-8,20,-17,14],[-10,1,-18,8,-16,17,0,22,12,16,12,8]],
  roots:[[0,23,0,-3,-14,-14,-23,-11],[0,-3,15,-14,23,-11],[0,-4,0,-23],[-14,-14,-16,-22],[15,-14,17,-22],[-9,11,-21,6],[9,11,21,6]],
  city:[[-26,22,-26,2,-18,2,-18,-8,-7,-8,-7,2,7,2,7,-8,18,-8,18,2,26,2,26,22,-26,22],[-25,-16,-6,-22,8,-16,26,-19]],
  book:[[-25,-16,-12,-21,0,-13,12,-21,25,-16,25,19,12,13,0,21,-12,13,-25,19,-25,-16],[0,-13,0,21],[-18,-6,-8,-3],[8,3,18,-1]],
  eight:[[-20,-17,-11,-9],[0,-23,0,-12],[20,-17,11,-9],[-25,0,-13,0],[25,0,13,0],[-20,17,-11,9],[0,23,0,12],[20,17,11,9]],
  forge:[[-22,5,22,5,15,22,-15,22,-22,5],[-12,3,15,-23],[-15,-23,12,3],[-27,5,-33,-1],[27,5,33,-1]],
  storm:[[-27,-8,-18,-15,-3,-16,8,-11,0,-3,-14,-2,-16,4,-9,9,1,8], [14,-21,5,-4,19,-4,11,17,29,-5,16,-5,14,-21]],
  three:[[-22,14,-22,-3,-11,-13,-1,-3,-1,14,-22,14],[-1,14,-1,-3,10,-13,21,-3,21,14,-1,14],[0,-26,0,-17]],
  shoe:[[-22,12,-11,-14,0,-17,7,-3,20,6,23,14,-22,14],[-21,20,22,20],[-10,3,2,-3]],
  crack:[[-23,-19,21,-19,23,8,0,25,-23,8,-23,-19],[-8,-18,9,-7,-9,3,6,11,-4,21]],
  orbit:[[-25,3,-18,-12,0,-20,20,-11,25,3,17,16,3,21],[-17,16,-25,3],[-8,-1,0,-8,8,-1,0,7,-8,-1]],
  sun:[[-26,11,-16,0,-7,9,7,-6,18,4,26,11],[-23,17,24,17],[-10,-6,-6,-16,2,-21,12,-17,16,-7],[0,-29,0,-25]]
};
const badgePaint={
  "铜":["#f1c58d","#946240","#3c2820"],
  "银":["#e4eee5","#90aba9","#263c41"],
  "金":["#fff0ac","#c49437","#503416"]
};
const badgeArt=new Map();
function badgePath(ctx,r,n,angle){
  ctx.beginPath();
  for(let i=0;i<n;i++)ctx.lineTo(Math.cos(angle+i*TAU/n)*r,Math.sin(angle+i*TAU/n)*r);
  ctx.closePath();
}
function makeBadge(id){
  const icon=document.createElement("img");
  icon.alt="";
  if(!badgeArt.has(id)){
    const badge=achievements[id],canvas=document.createElement("canvas");
    canvas.width=canvas.height=240;
    const c=canvas.getContext("2d");
    c.translate(120,120);c.scale(2.28,2.28);
    const [light,metal,dark]=badgePaint[badge.grade],gold=badge.grade==="金",silver=badge.grade==="银";
    const edges=gold?12:silver?8:6;
    const rim=c.createLinearGradient(-40,-45,30,50);
    rim.addColorStop(0,light);rim.addColorStop(.25,metal);rim.addColorStop(.48,light);rim.addColorStop(1,dark);
    c.shadowColor="#070e0e";c.shadowBlur=5;
    badgePath(c,47,edges,-Math.PI/2);c.fillStyle=rim;c.fill();
    c.shadowBlur=0;
    for(let i=0;i<12;i++){
      const a=i*TAU/12-Math.PI/2;
      c.beginPath();c.arc(Math.cos(a)*43,Math.sin(a)*43,1.15,0,TAU);
      c.fillStyle=i%2?dark:light;c.fill();
    }
    const ink={hidden:"#294447",charge:"#582d27",venom:"#25452b"}[badge.school]||dark;
    const face=c.createRadialGradient(-15,-15,2,0,0,46);
    face.addColorStop(0,ink);face.addColorStop(1,"#182723");
    badgePath(c,39,edges,-Math.PI/2);c.fillStyle=face;c.fill();
    c.strokeStyle=light;c.lineWidth=1.5;c.stroke();
    c.beginPath();c.arc(0,0,33,0,TAU);c.strokeStyle=metal;c.globalAlpha=.38;c.lineWidth=.6;c.stroke();c.globalAlpha=1;
    c.save();c.clip();
    let seed=307;
    for(let i=0;i<190;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const x=(seed%101)-50,y=((seed>>>16)%101)-50;
      c.globalAlpha=.045+(i%4)*.023;c.fillStyle=i%2?light:dark;c.fillRect(x,y,i%3+1,1);
    }
    c.restore();
    if(gold||silver){
      badgePath(c,43,edges,-Math.PI/2);c.strokeStyle=dark;c.lineWidth=1.05;c.stroke();
    }
    if(gold){
      for(let i=0;i<6;i++){
        c.save();c.rotate(i*TAU/6);c.strokeStyle=light;c.lineWidth=1.55;
        c.beginPath();c.moveTo(-6,-38);c.quadraticCurveTo(2,-47,8,-39);c.stroke();c.restore();
      }
    }
    c.lineJoin="round";c.lineCap="round";
    for(const line of badgeLines[badge.motif]){
      c.beginPath();c.moveTo(line[0]*.88,line[1]*.88);
      for(let i=2;i<line.length;i+=2)c.lineTo(line[i]*.88,line[i+1]*.88);
      c.strokeStyle=dark;c.lineWidth=5;c.stroke();
      c.strokeStyle=badge.school==="venom"?"#cbe69e":light;c.lineWidth=2.7;c.stroke();
    }
    badgeArt.set(id,canvas.toDataURL("image/png"));
  }
  icon.src=badgeArt.get(id);return icon;
}
let achievementSchool="hidden",selectedAchievement="sword4";
function achievementEntry(id,featured=false){
  const badge=achievements[id],unlocked=!!achievementRecord.unlocked[id];
  const entry=document.createElement("button");
  entry.type="button";entry.className="badgeEntry"+(unlocked?"":" locked");
  const selected=achievementRecord.featured.includes(id);
  if(unlocked)entry.setAttribute("aria-pressed",String(selected));
  entry.dataset.grade=badge.grade;
  entry.setAttribute("aria-label",badge.name+" · "+(unlocked?"已获得":"未获得")+" · 查看详情");
  entry.setAttribute("aria-current",String(id===selectedAchievement));
  const text=document.createElement("span"),name=document.createElement("strong"),detail=document.createElement("small");
  name.textContent=badge.name;
  const progress=achievementRecord.best[id]??0;
  detail.textContent=featured?badge.grade+"章 · "+(unlocked?selected?"已展示":"已获得":"未获得"):
    badge.detail+(unlocked?"":badge.goal>1?" · "+Math.floor(progress)+" / "+badge.goal:"");
  text.append(name,detail);entry.append(makeBadge(id),text);
  entry.addEventListener("click",()=>{
    selectedAchievement=id;
    if(game.mode!=="achievements"){
      achievementSchool=badge.school||achievementSchool;openAchievementBook();return;
    }
    for(const button of $("badgeBook").querySelectorAll(".badgeEntry"))button.setAttribute("aria-current",String(button.dataset.badge===id));
    showAchievementDetail();
  });
  entry.dataset.badge=id;
  return entry;
}
function showAchievementBook(){
  const book=$("badgeBook"),scroll=$("badgeCollection")?.scrollTop||0;
  book.replaceChildren();
  book.dataset.school=achievementSchool;
  const tabs=document.createElement("nav");tabs.className="ledgerTabs";tabs.setAttribute("role","tablist");tabs.setAttribute("aria-label","选择流派");
  const collection=document.createElement("div");collection.id="badgeCollection";collection.setAttribute("role","tabpanel");collection.setAttribute("aria-label",schools[achievementSchool].name+"徽章与江湖通录");
  for(const [id,style] of Object.entries(schools)){
    const tab=document.createElement("button");tab.type="button";tab.dataset.school=id;
    tab.setAttribute("role","tab");tab.setAttribute("aria-selected",String(id===achievementSchool));tab.tabIndex=id===achievementSchool?0:-1;
    const owned=Object.values(achievements).filter(b=>b.school===id&&achievementRecord.unlocked[b.id]).length;
    const title=document.createElement("strong"),sub=document.createElement("small");title.textContent=style.name;sub.textContent=owned+" / 3 枚";
    tab.append(createSchoolPortrait(id),title,sub);
    const select=()=>{achievementSchool=id;selectedAchievement=Object.values(achievements).find(b=>b.school===id).id;showAchievementBook();$("badgeCollection").scrollTop=0;$("badgeBook").querySelector('[role="tab"][data-school="'+id+'"]').focus({preventScroll:true});};
    tab.addEventListener("click",select);
    tab.addEventListener("keydown",e=>{
      if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(e.key))return;
      e.preventDefault();const ids=Object.keys(schools),index=ids.indexOf(id);
      const next=e.key==="Home"?0:e.key==="End"?2:(index+(["ArrowRight","ArrowDown"].includes(e.key)?1:2))%3;
      tabs.querySelector('[data-school="'+ids[next]+'"]').click();
    });tabs.append(tab);
  }
  const own=document.createElement("section"),ownTitle=document.createElement("h3"),ownGrid=document.createElement("div");
  ownTitle.textContent=schools[achievementSchool].name+" · 流派绝技";ownGrid.className="badgeGrid";
  for(const badge of Object.values(achievements).filter(b=>b.school===achievementSchool))ownGrid.append(achievementEntry(badge.id,true));
  own.append(ownTitle,ownGrid);collection.append(own);
  const divider=document.createElement("div");divider.className="ledgerDivider";divider.textContent="江湖通录 · 三派共享";collection.append(divider);
  for(const [title,rows] of achievementGroups){
    const shared=rows.filter(([id])=>!achievements[id].school);
    if(!shared.length)continue;
    const section=document.createElement("section"),label=document.createElement("h3"),grid=document.createElement("div");
    label.textContent=title;grid.className="badgeGrid";
    for(const [id] of shared.sort(([a],[b])=>Number(!!achievementRecord.unlocked[b])-Number(!!achievementRecord.unlocked[a])))grid.append(achievementEntry(id,true));
    section.append(label,grid);collection.append(section);
  }
  const detail=document.createElement("section");detail.id="badgeDetail";detail.setAttribute("aria-live","polite");detail.setAttribute("aria-label","徽章详情");
  book.append(tabs,collection,detail);collection.scrollTop=scroll;showAchievementDetail();
}
function showAchievementDetail(){
  const badge=achievements[selectedAchievement],unlocked=!!achievementRecord.unlocked[badge.id],selected=achievementRecord.featured.includes(badge.id);
  const detail=$("badgeDetail");detail.replaceChildren();detail.dataset.grade=badge.grade;
  const art=document.createElement("div");art.className="ledgerDetailArt"+(unlocked?"":" locked");art.append(makeBadge(badge.id));
  const grade=document.createElement("small");grade.className="ledgerGrade";grade.textContent=badge.grade+"章 · "+(badge.school?schools[badge.school].name:"江湖通录");
  const name=document.createElement("h3");name.textContent=badge.name;
  const text=document.createElement("p");text.textContent=badge.detail;
  const progress=Math.min(badge.goal,achievementRecord.best[badge.id]??0);
  const status=document.createElement("span");status.className="ledgerStatus";status.textContent=unlocked?"已获得":"尚未获得 · "+Math.floor(progress)+" / "+badge.goal;
  const meter=document.createElement("progress");meter.max=badge.goal;meter.value=unlocked?badge.goal:progress;meter.setAttribute("aria-label","徽章完成进度");
  const action=document.createElement("button");action.id="badgePin";action.type="button";action.disabled=!unlocked;
  action.textContent=unlocked?selected?"取消展示":"展示此徽章":"达成条件后解锁";
  action.setAttribute("aria-pressed",String(selected));
  action.addEventListener("click",()=>{
    const pins=achievementRecord.featured;
    if(pins.includes(badge.id))pins.splice(pins.indexOf(badge.id),1);
    else{if(pins.length>=3)pins.shift();pins.push(badge.id);}
    achievementDirty=true;saveAchievements();showAchievementBook();$("badgePin").focus({preventScroll:true});
  });
  const note=document.createElement("small");note.className="ledgerNote";note.textContent="首页展示 "+achievementRecord.featured.length+" / 3 枚 · 新增将替换最早一枚";
  detail.append(grade,art,name,status,text,meter,action,note);
}
function openAchievementBook(){
  screen("achievements","一 剑 一 印 · 江 湖 留 名","江湖录","已获得 "+Object.keys(achievementRecord.unlocked).length+" / 30 枚徽章",
    [{name:"返回首页",action:menu}],"点击徽章，查看获取条件与收集进度。");
  showAchievementBook();
}
function showFeaturedBadges(){
  const view=$("featuredBadges"),pins=achievementRecord.featured;
  view.hidden=!pins.length;
  view.replaceChildren();
  if(!pins.length)return;
  const title=document.createElement("span");
  title.textContent="江湖留名";
  const buttons=pins.map(id=>{const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","查看徽章："+achievements[id].name);b.append(makeBadge(id));b.addEventListener("click",()=>{selectedAchievement=id;achievementSchool=achievements[id].school||achievementSchool;openAchievementBook();});return b;});
  view.append(title,...buttons);
}
function showRunBadges(){
  const view=$("runBadges"),ids=game.achievementRun.newBadges;
  view.replaceChildren();
  if(!ids.length){view.hidden=true;return;}
  const heading=document.createElement("h3"),grid=document.createElement("div");
  heading.textContent="本局新徽章";grid.className="badgeGrid";
  for(const id of ids)grid.append(achievementEntry(id));
  view.append(heading,grid);view.hidden=false;
}
function tickAchievementToast(dt){
  const view=$("badgeToast");
  if(achievementDirty){
    achievementSaveAt+=dt;
    if(achievementSaveAt>=1.5){achievementSaveAt=0;saveAchievements();}
  }
  if(game.mode!=="play"&&game.mode!=="finisher"){view.hidden=true;return;}
  const run=game.achievementRun;
  if(run.toast&&(run.toast.left-=dt)<=0)run.toast=null;
  if(!run.toast&&run.queue.length){
    const id=run.queue.shift(),badge=achievements[id];
    run.toast={id,left:2.5};view.dataset.grade=badge.grade;
    $("badgeToastIcon").replaceChildren(makeBadge(id));
    $("badgeToastName").textContent=badge.name;
    $("badgeToastDetail").textContent=badge.detail;
  }
  view.hidden=!run.toast;
  if(run.toast){
    view.style.setProperty("--badge-fade",clamp(run.toast.left/.34,0,1));
    view.style.setProperty("--badge-arrival",clamp((2.5-run.toast.left)/.19,0,1));
  }
}
