const gradeColors=["#e8e2d4","#79bd85","#78b2ec","#c591ee","#ffb575","#ff817a"];
function artInterval(id){
  const interval=arts[id].interval*(game.perks.has("tempo")?.82:1);
  const speed=battleArt(id)&&!arts[id].dash?attackSpeed():1;
  return (.32+(interval-.32)/(1+stat("artRate")))*(openingMomentum()?.8:1)/speed;
}
function pauseEntries(){
  const h=game.hero,style=school(),form=style.forms[h.swordForm-1];
  const battle=[
    {id:"basic",image:form.image,name:"基础剑法 · "+style.formName+" · "+form.name,rarity:form.rarity,
      badge:h.swordForm+"重",kind:"基础剑法",detail:form.detail,note:"剑法进阶独立于战斗武学槽。"},
    {id:"talent",image:style.image,name:style.talent,rarity:3,badge:"天赋",kind:style.name,
      detail:style.description,stage:schoolBonuses(style),note:schoolTalentText()}
  ];
  const signature=schoolUltimate();
  if(signature){
    const remaining=ultimateRemaining();
    battle.push({id:"ultimate",image:signature.image||"swords",name:signature.name,rarity:5,badge:"必杀",kind:style.name+"主动",
      detail:signature.description+" 秒杀画面内的小怪和精英，对首领扣除 "+Math.round(ultimateBossFraction*100)+"% 最大气血。",
      stage:(touchViewport.matches?"点战场右下的必杀按钮。":"按 Q 或点击战场右下的必杀按钮。")+"冷却 "+signature.cooldown+" 秒。",
      note:(remaining>0?"剩余 "+Math.ceil(remaining)+" 秒。":"已就绪。")+" 职业必杀独立于 8 个战斗武学槽。"});
  }
  const gains=[],shelf=[];
  const entry=(id,rank,archived=false)=>{
    const art=arts[id];
    const detail=art.details?.[0]??art.detail;
    const stage=rank>1?(art.details?.[rank-1]??ordinaryDetail(art,rank)):"";
    const wait=archived?game.reserve[id].wait:h.artTimers[id];
    return {id,image:id,name:art.name,rarity:artRarity[id],badge:rank+"重",
      kind:archived?"备选战斗":battleArt(id)?"战斗":"增益",detail,stage,
      note:"施放冷却 "+artInterval(id).toFixed(1)+" 秒"+(wait>0?" · 剩余 "+wait.toFixed(1)+" 秒":" · 已就绪")};
  };
  for(const [id,rank] of Object.entries(h.arts))(battleArt(id)?battle:gains).push(entry(id,rank));
  for(const [id,{rank}] of Object.entries(game.reserve))shelf.push(entry(id,rank,true));
  for(const [id,rank] of Object.entries(game.buffRanks)){
    const [name,rarity,,detail]=buffs[id];
    gains.push({id,image:id,name,rarity,badge:rank+"层",kind:"增益",detail,
      note:"当前已叠加 "+rank+" 层。"+(commonBuffStatus(id)?" "+commonBuffStatus(id):"")});
  }
  for(const id of Object.keys(game.schoolBuffs)){
    const [name,rarity,detail]=schoolBuffs[game.school][id];
    gains.push({id,image:id,name,rarity,badge:"被动",kind:style.name,detail});
  }
  const perkDetails={
    tempest:["风雨合势","风眼里的敌人受到唤雨伤害时，多受 65% 伤害。"],
    stormsteel:["剑阵引雷","引雷击中飞剑阵里的敌人时，伤害 +55%。"],
    tempo:["快意","被动武学的冷却缩短 18%。"]
  };
  for(const id of game.perks){
    const [name,detail]=perkDetails[id];
    gains.push({id,image:id,name,detail,rarity:3,badge:"联动",kind:"增益"});
  }
  return {battle,gains,shelf,recipes:recipeStatus()};
}
function showPauseBook(){
  const entries=pauseEntries(),controls=[];
  const sections=[
    [entries.battle,"战斗武学",battleArtCount()+" / 8"],
    [entries.gains,"增益武学",entries.gains.length+" 种"],
    [entries.shelf,"换下的武学",entries.shelf.length+" 种"],
    [entries.recipes,"合成配方",""]
  ];
  const detail=$("bookDetail");
  const select=(entry,icon)=>{
    for(const button of controls)button.setAttribute("aria-pressed",String(button===icon));
    detail.style.setProperty("--icon-grade",gradeColors[entry.rarity]);
    const owner=exclusiveSchool(entry.id);
    detail.dataset.school=owner||"";
    detail.style.setProperty("--school-edge",owner?schools[owner].color:gradeColors[entry.rarity]);
    $("bookLargeIcon").replaceChildren(createArtImage(entry.image));
    $("bookGrade").textContent=rarityNames[entry.rarity]+" · "+(owner?schools[owner].name+"专属 · ":"")+entry.kind+" · "+entry.badge;
    $("bookName").textContent=entry.name;
    $("bookDescription").textContent=entry.detail;
    const stage=$("bookStage");
    stage.hidden=!entry.stage&&!entry.materials;
    if(entry.materials)renderRecipeMaterials(stage,entry.materials);
    else stage.textContent=entry.stage||"";
    $("bookNote").textContent=entry.note||"";
    $("bookNote").hidden=!entry.note;
  };
  const groups=$("bookGroups");
  groups.replaceChildren();
  for(const [group,name,count] of sections){
    if(group===entries.shelf&&!group.length)continue;
    const section=document.createElement("section");
    const title=document.createElement("h3");
    title.textContent=name+"  "+count;
    const grid=document.createElement("div");grid.className="bookGrid";
    if(!group.length){
      const empty=document.createElement("p");empty.textContent="本局还未领悟增益。";grid.append(empty);
    }
    for(const item of group){
      const button=document.createElement("button");button.type="button";button.className="skillIcon";
      button.style.setProperty("--icon-grade",gradeColors[item.rarity]);
      const owner=exclusiveSchool(item.id);
      if(owner){button.dataset.school=owner;button.style.setProperty("--school-edge",schools[owner].color);}
      button.dataset.art=item.id;
      button.setAttribute("aria-label",item.name+"，"+item.badge);
      button.title=item.name;
      const image=document.createElement("span");image.className="skillIconArt";
      image.append(createArtImage(item.image));
      const level=document.createElement("small");level.textContent=item.badge;
      button.append(image,level);grid.append(button);controls.push(button);
      button.addEventListener("click",()=>select(item,button));
    }
    section.append(title,grid);groups.append(section);
  }
  select(entries.battle[0],controls[0]);
  groups.scrollTop=0;$("bookDetail").scrollTop=0;
}
