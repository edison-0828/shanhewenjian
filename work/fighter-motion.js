const fighterSheet=new Image();
fighterSheet.src="__FIGHTER_SHEET__";
const schoolHeroSheet=new Image();
schoolHeroSheet.src="__SCHOOL_HEROES__";
const spriteAnchors=[[.50,.57],[.49,.57],[.51,.57],[.43,.58],
  [.50,.56],[.50,.57],[.50,.56],[.50,.58]];
const enemySprites={sword:4,shield:5,bow:6,elite:7,boss:7};
const fighterSkins={
  hidden:{sheet:fighterSheet,row:0,ring:"#a4f3da"},
  charge:{sheet:schoolHeroSheet,row:0,ring:"#f7cc85"},
  venom:{sheet:schoolHeroSheet,row:1,ring:"#aaf073"}
};
function drawSpriteCell(sheet,tile,size,dx,dy,stretch=1){
  const cellWidth=sheet.naturalWidth/4,cellHeight=sheet.naturalHeight/2;
  const [anchorX,anchorY]=sheet===fighterSheet?spriteAnchors[tile]:[220/472,269/472];
  const height=size*stretch;
  ctx.drawImage(sheet,(tile%4)*cellWidth,Math.floor(tile/4)*cellHeight,cellWidth,cellHeight,
    dx-size*anchorX,dy-height*anchorY,size,height);
}
function createSchoolPortrait(id){
  const {sheet,row}=fighterSkins[id];
  const portrait=document.createElement("span");
  portrait.className="schoolPortrait";
  portrait.style.backgroundImage="url("+sheet.src+")";
  portrait.style.backgroundPosition="0 "+(row?"100%":"0");
  return portrait;
}
function renderPose(e,hero,dt){
  const pose=e.pose??={x:e.x,y:e.y,a:e.a,pace:0,phase:((e.x+e.y)*.01)%TAU};
  const striking=hero&&e.strikeUntil>game.time;
  const facing=striking?e.strikeAngle:!hero&&e.wind>0?e.lock:e.a;
  if(dt>0){
    const speed=Math.min(675,Math.hypot(e.x-pose.x,e.y-pose.y)/dt);
    const blend=1-Math.exp(-dt*15);
    pose.pace+=(speed-pose.pace)*blend;
    pose.a+=delta(facing,pose.a)*(1-Math.exp(-dt*(striking?31:19)));
    pose.phase=(pose.phase+pose.pace*dt*.065)%TAU;
    pose.x=e.x;pose.y=e.y;
  }
  return {pose,striking};
}
function paintFighter(e,hero,dt){
  if(!fighterSheet.complete||!fighterSheet.naturalWidth)return false;
  const skin=hero?fighterSkins[game.school]:null;
  const selected=skin?.sheet.complete&&skin.sheet.naturalWidth;
  const sheet=selected?skin.sheet:fighterSheet;
  const {pose,striking}=renderPose(e,hero,dt);
  const heavy=e.kind==="boss"||e.kind==="elite";
  const size=hero?46:e.kind==="boss"?78:e.kind==="elite"?58:e.kind==="shield"?49:e.kind==="bow"?44:41;
  const pace=clamp(pose.pace/(hero?250:145),0,1);
  const stride=reduceMotion?0:Math.sin(pose.phase);
  const bob=reduceMotion?0:Math.abs(stride)*pace*(hero?2.3:1.6);
  const wobble=reduceMotion?0:stride*pace*.065;
  const swing=striking?clamp((e.strikeUntil-game.time)/.21,0,1):0;
  const recoil=!hero&&!reduceMotion?Math.max(0,e.flash)*10:0;
  const lift=e.wind>0?Math.min(1.8,e.wind*3):0;
  const tile=hero?((selected?skin.row:0)*4+(striking?3:pace>.28?(stride>=0?1:2):0)):enemySprites[e.kind];
  ctx.save();
  ctx.translate(e.x,e.y);
  oval(1,6,size*.31,size*.16,"#11242163");
  oval(0,5,size*.21,size*.09,"#15272383");
  if(hero){
    ctx.strokeStyle=skin.ring;ctx.globalAlpha=.64;ctx.lineWidth=1.3;
    ctx.beginPath();ctx.ellipse(0,5,13,8,0,0,TAU);ctx.stroke();ctx.globalAlpha=1;
  }
  ctx.rotate(pose.a+Math.PI/2+wobble);
  if(hero&&e.dash>0&&!reduceMotion){
    for(let i=3;i>=1;i--){
      ctx.globalAlpha=.075*(4-i);drawSpriteCell(sheet,tile,size,0,9*i,1);
    }
  }
  const offsetY=lift+recoil-bob-(striking?Math.sin(swing*Math.PI)*5:0);
  const stretch=1+(striking?.055:pace*.03)*Math.abs(stride);
  ctx.globalAlpha=hero&&e.inv>0&&!reduceMotion?.82+.18*Math.sin(game.time*25)**2:1;
  drawSpriteCell(sheet,tile,size,wobble*12,offsetY,stretch);
  if((heavy&&e.flash>0)||(hero&&striking&&swing>.38)){
    ctx.globalCompositeOperation="screen";
    ctx.globalAlpha=heavy?Math.min(.55,e.flash*4):.26;
    drawSpriteCell(sheet,tile,size,wobble*12-1,offsetY-1,stretch);
  }
  ctx.restore();
  return true;
}
