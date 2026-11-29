function drawChargeUltimate(fx){
  const t=fx.age,fade=clamp((fx.duration-t)/.52,0,1);
  const progress=reduceMotion?.55:clamp((t-.015)/.55,0,1);
  const x=fx.x-game.camera.x,y=fx.y-game.camera.y;
  const side=Math.abs(Math.sin(fx.angle))*viewWidth+Math.abs(Math.cos(fx.angle))*viewHeight;
  ctx.save();
  ctx.fillStyle="#51301b";ctx.globalAlpha=fade*.32*clamp(t*11,0,1);
  ctx.fillRect(0,0,viewWidth,viewHeight);
  ctx.translate(x,y);ctx.rotate(fx.angle);
  const front=-440+progress*1610;
  const crackOpacity=.8*fade*clamp((t-.10)*6,0,1);
  for(let i=0;i<13;i++){
    const lane=(i-6)*side*.072+Math.sin(i*19.4)*19,end=front-42-(i%4)*37;
    if(end< -115)continue;
    ctx.beginPath();ctx.moveTo(-165,lane*.42);
    const segments=13;
    for(let j=1;j<=segments;j++){
      const p=j/segments;
      ctx.lineTo(-165+(end+165)*p,lane*(.42+p*.65)+Math.sin(i*8.6+j*24.63)*(9+p*13));
    }
    ctx.globalAlpha=crackOpacity;ctx.strokeStyle="#3b281e";ctx.lineWidth=i%3===0?9:4;ctx.stroke();
    ctx.globalAlpha=crackOpacity*.76;ctx.strokeStyle="#f1ab55";ctx.lineWidth=i%3===0?2.1:1.2;ctx.stroke();
    if(i%3===0){
      ctx.beginPath();ctx.moveTo(end*.58,lane*.82);
      ctx.lineTo(end*.66,lane*.92+33);ctx.lineTo(end*.81,lane*.9+51);
      ctx.globalAlpha=crackOpacity*.65;ctx.strokeStyle="#663e27";ctx.lineWidth=3;ctx.stroke();
    }
  }
  const march=clamp((t+.02)*7,0,1)*fade;
  ctx.globalAlpha=march;
  const wave=ctx.createLinearGradient(front-380,0,front+130,0);
  wave.addColorStop(0,"#a9672b00");wave.addColorStop(.56,"#da883966");
  wave.addColorStop(.82,"#f6bf5cab");wave.addColorStop(1,"#fff0b423");
  ctx.fillStyle=wave;
  ctx.beginPath();ctx.moveTo(front-373,-side*.69);
  for(let i=0;i<=32;i++){
    const p=i/32;
    ctx.lineTo(front+117-(p-.5)**2*520+Math.sin(i*3.37)*44,(p-.5)*side*1.42);
  }
  ctx.lineTo(front-373,side*.71);ctx.closePath();ctx.fill();
  for(let i=0;i<(lowFx?4:7);i++){
    const lane=(i-3)*side*.167;
    drawTexture("gold",front-70-(i%3)*63,lane,420,137+i%3*35,i%2?.18:-.18,march*.34);
  }
  for(let i=0;i<(lowFx?9:13);i++){
    const count=lowFx?9:13,u=i/(count-1),lane=(u-.5)*side*1.2;
    const lead=front-Math.abs(u-.5)*209-(i%3)*39;
    const scale=.76+((i*5)%7)*.085;
    ctx.globalAlpha=march*.24;drawMarchStandard(lead-105,lane-3,scale);
    ctx.globalAlpha=march*.87;drawMarchStandard(lead,lane,scale);
  }
  if(!reduceMotion){
    for(let i=0;i<(lowFx?36:74);i++){
      const p=((i*73)%149)/149,lane=(p-.5)*side*1.35;
      const drift=(i*31%100)/100;
      const dx=front-49-drift*390,dy=lane+(i%2?1:-1)*Math.sin(progress*Math.PI)*66*drift;
      const size=5+(i%7)*2.3,stretch=1.2+drift*1.45;
      ctx.globalAlpha=march*(.44+drift*.5);
      ctx.fillStyle=i%3===0?"#583522":i%3===1?"#fbd38a":"#ad602d";
      ctx.beginPath();ctx.moveTo(dx-size*stretch,dy+size*.48);ctx.lineTo(dx+size*.8,dy);
      ctx.lineTo(dx+size*.22,dy-size*.77);ctx.closePath();ctx.fill();
    }
  }
  ctx.restore();
}
function drawMarchStandard(x,y,scale){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  const trail=ctx.createLinearGradient(-205,0,65,0);
  trail.addColorStop(0,"#c3833700");trail.addColorStop(.76,"#f7bc61d7");trail.addColorStop(1,"#fff5cb");
  ctx.fillStyle=trail;
  ctx.beginPath();ctx.moveTo(-208,0);ctx.quadraticCurveTo(-23,-12,46,-5);ctx.lineTo(122,0);
  ctx.lineTo(44,8);ctx.quadraticCurveTo(-22,13,-208,0);ctx.fill();
  ctx.fillStyle="#3b251ac2";
  ctx.beginPath();ctx.moveTo(-53,-6);ctx.quadraticCurveTo(-23,-27,9,-21);
  ctx.lineTo(30,-7);ctx.lineTo(2,12);ctx.quadraticCurveTo(-26,24,-70,18);ctx.lineTo(-43,7);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#ffdf9b";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-67,2);ctx.lineTo(67,1);ctx.stroke();
  ctx.fillStyle="#fff5ce";
  ctx.beginPath();ctx.moveTo(49,-7);ctx.lineTo(100,0);ctx.lineTo(49,7);ctx.lineTo(58,0);ctx.closePath();ctx.fill();
  ctx.restore();
}
function venomEndpoints(fx,x,y){
  const targets=fx.targets.map(e=>({x:e.x-game.camera.x,y:e.y-game.camera.y,r:e.r}));
  const count=lowFx?8:12;
  for(let i=0;i<count;i++){
    const angle=i*TAU/count+.12*Math.sin(i*3.7);
    const radius=(.73+i%3*.115)*Math.hypot(viewWidth,viewHeight)*.48;
    targets.push({x:x+Math.cos(angle)*radius,y:y+Math.sin(angle)*radius*.74,r:24+i%4*6,stage:true});
  }
  return targets;
}
function drawVenomUltimate(fx){
  const t=fx.age,fade=clamp((fx.duration-t)/.57,0,1);
  const rise=clamp(t/.19,0,1),spread=reduceMotion?.83:1-(1-clamp(t/.56,0,1))**2;
  const x=fx.x-game.camera.x,y=fx.y-game.camera.y;
  ctx.save();
  ctx.globalAlpha=rise*fade*.49;ctx.fillStyle="#102f24";ctx.fillRect(0,0,viewWidth,viewHeight);
  const stain=ctx.createRadialGradient(x,y,8,x,y,80+spread*970);
  stain.addColorStop(0,"#bfea61a0");stain.addColorStop(.38,"#65b74992");
  stain.addColorStop(.74,"#173c29a8");stain.addColorStop(1,"#183c2400");
  ctx.globalAlpha=fade*rise;ctx.fillStyle=stain;ctx.fillRect(0,0,viewWidth,viewHeight);
  const ends=venomEndpoints(fx,x,y);
  for(let i=0;i<ends.length;i++){
    const point=ends[i],dx=point.x-x,dy=point.y-y;
    const amount=clamp(spread*(point.stage?1:1.32)-(i%4)*.035,0,1);
    if(amount<=0||Math.hypot(dx,dy)<3)continue;
    const branch=54+42*Math.sin(i*9.89);
    const xx=x+dx*amount,yy=y+dy*amount;
    drawVenomVein(x,y,xx,yy,branch,point.stage?32:17,fade*rise);
    if(amount>.52){
      const plume=fade*clamp((amount-.52)*3,0,1);
      drawVenomPlume(xx,yy,(point.stage?1.4:1)*(29+spread*28+point.r),plume,i,t);
    }
  }
  drawVenomPlume(x,y,145+spread*58,fade*rise,3,t);
  ctx.restore();
}
function drawVenomVein(x,y,xx,yy,bend,width,opacity){
  const dx=xx-x,dy=yy-y,length=Math.hypot(dx,dy);
  const nx=-dy/length,ny=dx/length;
  const ax=x+dx*.27+nx*bend,ay=y+dy*.27+ny*bend;
  const bx=x+dx*.65-nx*bend*.66,by=y+dy*.65-ny*bend*.66;
  const ink=ctx.createLinearGradient(x,y,xx,yy);
  ink.addColorStop(0,"#132c24");ink.addColorStop(.43,"#1e4934");ink.addColorStop(.83,"#386c35");
  ink.addColorStop(1,"#9be65f");
  ctx.globalAlpha=opacity*.81;ctx.fillStyle=ink;ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.bezierCurveTo(ax+nx*width,ay+ny*width,bx+nx*width*.61,by+ny*width*.61,xx,yy);
  ctx.bezierCurveTo(bx-nx*width*.26,by-ny*width*.26,ax-nx*width*.5,ay-ny*width*.5,x,y);
  ctx.fill();
  ctx.lineCap="round";ctx.lineWidth=1.65;ctx.strokeStyle="#b8ef72";ctx.globalAlpha=opacity*.73;
  ctx.setLineDash([length*.12,length*.065,length*.056,length*.12]);
  ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(ax,ay,bx,by,xx,yy);ctx.stroke();
  ctx.setLineDash([]);
}
function drawVenomPlume(x,y,size,opacity,seed,time){
  const drift=reduceMotion?0:time;
  const skin=ctx.createRadialGradient(x,y,3,x,y,size);
  skin.addColorStop(0,"#c9ff6d9c");skin.addColorStop(.35,"#76d44977");
  skin.addColorStop(.66,"#3f8e46ad");skin.addColorStop(1,"#36673800");
  ctx.globalAlpha=opacity*.85;ctx.fillStyle=skin;
  ctx.beginPath();ctx.ellipse(x,y,size,size*.83,0,0,TAU);ctx.fill();
  drawTexture("spirit",x,y,size*1.9,size*1.33,seed*2.39996+drift*.62,opacity*.48);
  for(let i=0;i<5;i++){
    const angle=i*2.39996+seed*.73+drift*.88;
    const offset=size*(.11+(i%3)*.12);
    const dx=x+Math.cos(angle)*offset,dy=y+Math.sin(angle)*offset*.73;
    const r=size*(.074+i*.024);
    ctx.globalAlpha=opacity*.52;
    oval(dx,dy,r,r*.76,i%2?"#70c450":"#1e5a3a");
    ctx.globalAlpha=opacity*.74;
    oval(dx-r*.22,dy-r*.24,r*.43,r*.26,"#c4f67a");
    if(!reduceMotion){
      const lift=(i+1)*drift*28;
      ctx.globalAlpha=opacity*.81;
      oval(dx+Math.sin(angle)*17,dy-lift,2.3+i*.43,2+i*.33,"#cfff8a");
    }
  }
}
