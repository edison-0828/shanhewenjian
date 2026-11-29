const weatherSheet=new Image();
weatherSheet.src="__WEATHER_SHEET__";
const pixelfxWind=new Image();
pixelfxWind.src="__PIXELFX_WIND__";
const pixelfxWindFrames=__PIXELFX_WIND_META__;
const weatherTiles={
  funnel:[.015,.081,.964,.91],
  dust:[.012,1.25,.971,.503],
  mist:[1.014,1.21,.962,.522]
};
function weatherArt(tile,x,y,width,height,alpha,angle=0){
  if(!weatherSheet.complete||!weatherSheet.naturalWidth||alpha<=0)return;
  const [u,v,w,h]=weatherTiles[tile],half=weatherSheet.naturalWidth/2;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;
  ctx.drawImage(weatherSheet,u*half,v*half,w*half,h*half,-width/2,-height/2,width,height);
  ctx.restore();
}
function weatherAge(zone){
  const age=zone.total-zone.life;
  return {
    age,
    alpha:clamp(.26+age*4.2,0,1)*clamp(zone.life/.39,0,1),
    scale:.79+.21*(1-Math.exp(-age*7.5))
  };
}
function moveFunnel(zone,dt){
  if((zone.steerAt-=dt)<=0){
    zone.steerAt=.19;
    let best=null,score=-Infinity;
    for(const e of game.units){
      if(e.hp<=0||!inBattle(e.x,e.y))continue;
      const d=distance(zone,e);
      if(d<zone.radius*.6||d>zone.radius*2.9)continue;
      const angle=bearing(zone,e),difference=Math.abs(delta(angle,zone.heading));
      if(difference>1.28)continue;
      const weight=1.5-d/(zone.radius*2.9)-difference*.48;
      if(weight>score){best=angle;score=weight;}
    }
    zone.goal=best??zone.heading;
  }
  zone.heading+=clamp(delta(zone.goal,zone.heading),-dt*1.52,dt*1.52);
  const step=(84+zone.rank*21)*dt;
  for(const turn of [0,.46,-.46,.95,-.95,1.55,-1.55,Math.PI]){
    const a=zone.heading+turn,dx=Math.cos(a)*step,dy=Math.sin(a)*step;
    const x=zone.x+dx,y=zone.y+dy;
    if(!inBattle(x,y)||!land(x,y)||!land(zone.x+dx*.5,zone.y+dy*.5))continue;
    zone.x=x;zone.y=y;zone.heading=a;
    if(turn){zone.goal=a;zone.steerAt=.26;}
    break;
  }
  const gap=Math.hypot(zone.x-zone.trailX,zone.y-zone.trailY);
  if(gap>23){
    addWindCrack(zone.trailX,zone.trailY,zone.x,zone.y,zone.rank);
    zone.trailX=zone.x;zone.trailY=zone.y;
  }
}
function addWindCrack(x,y,endX,endY,rank){
  const dx=endX-x,dy=endY-y,length=Math.hypot(dx,dy);
  const nx=-dy/length,ny=dx/length;
  const points=[{x,y}];
  const bias=fxRandom()<.5?1:-1;
  for(let i=1;i<4;i++){
    const t=(i+(fxRandom()-.5)*.66)/4,rough=(fxRandom()-.48)*11+bias*2.2;
    points.push(battlePoint(x+dx*t+nx*rough,y+dy*t+ny*rough));
  }
  points.push({x:endX,y:endY});
  const branches=[];
  for(const i of [1,3]){
    const p=points[i],direction=i===1?bias:-bias,reach=6+rank*2+fxRandom()*13;
    const tip=battlePoint(p.x+nx*reach*direction+dx*.29,p.y+ny*reach*direction+dy*.29);
    const joint=battlePoint(p.x+(tip.x-p.x)*.57+dx*.08,p.y+(tip.y-p.y)*.57+dy*.08);
    branches.push([p,joint,tip]);
  }
  game.cracks.push({x,y,rank,points,branches,life:5.4,total:5.4});
  if(game.cracks.length>120)game.cracks.shift();
}
function crackStroke(points,color,width,shift=0){
  ctx.strokeStyle=color;ctx.lineWidth=width;
  ctx.beginPath();ctx.moveTo(points[0].x+shift,points[0].y+shift);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x+shift,points[i].y+shift);
  ctx.stroke();
}
function drawWindCracks(){
  ctx.save();ctx.lineJoin="miter";ctx.lineCap="round";
  for(const crack of game.cracks){
    if(!visiblePoint(crack.x,crack.y,55))continue;
    const alpha=clamp(crack.life/1.75,0,1)*.85;
    ctx.globalAlpha=alpha*.43;
    crackStroke(crack.points,"#565141",7+crack.rank*.7);
    ctx.globalAlpha=alpha*.79;
    crackStroke(crack.points,"#d9c9a5",3.9,1.5);
    ctx.globalAlpha=alpha;
    crackStroke(crack.points,"#3f362e",2+crack.rank*.3);
    for(const branch of crack.branches){
      crackStroke(branch,"#b8a78a",1.45,.8);
      crackStroke(branch,"#43392f",1.05);
    }
  }
  ctx.restore();
}
function windGround(zone,age,alpha){
  const {x,y,radius}=zone;
  weatherArt("dust",x-6,y+12,radius*1.91,radius*.54,.49*alpha,Math.sin(age*4)*.18);
  weatherArt("dust",x+radius*.28,y+7,radius*.86,radius*.29,.32*alpha,Math.cos(age*3.5)*.28);
}
function drawFunnel(zone,age,alpha,scale){
  const {x,y,radius,rank}=zone,t=reduceMotion?0:age;
  const w=radius*(1.52+rank*.08)*scale;
  const fullHeight=(155+radius*.79+rank*16)*scale;
  const space=Math.max(108,y-game.camera.y-12);
  const height=Math.min(fullHeight,space),top=y-height+2;
  const slices=21;
  if(pixelfxWind.complete&&pixelfxWind.naturalWidth){
    drawPixelfxWind(x,y,w,height,t,alpha);
  }else if(weatherSheet.complete&&weatherSheet.naturalWidth){
    const [u,v,sw,sh]=weatherTiles.funnel,h=weatherSheet.naturalWidth/2;
    ctx.save();ctx.globalAlpha=alpha*.95;
    for(let i=0;i<slices;i++){
      const band=i/slices,lift=1-band;
      const shift=(Math.sin(t*8.7-band*8.8)*10+Math.sin(t*5.1+band*4.2)*6)*lift*scale;
      const breathing=1+Math.sin(t*10.8-band*8)*.035*lift;
      const sliceW=w*breathing;
      ctx.drawImage(weatherSheet,u*h,(v+sh*band)*h,sw*h,sh*h/slices+.2,
        x-sliceW/2+shift,top+height*band,sliceW,height/slices+.55);
    }
    ctx.restore();
  }
  const dust=lowFx?14:23;
  ctx.save();
  for(let i=0;i<dust;i++){
    const lift=(.447*i+t*(.63+(i%4)*.056))%1;
    const angle=i*2.39996-t*(12-lift*5);
    const r=radius*(.12+.39*lift)*(.66+(i%5)*.1);
    const px=x+Math.cos(angle)*r+Math.sin(t*6-lift*7)*lift*10;
    const py=y-lift*height*.89+Math.sin(angle)*r*.18;
    if(!inBattle(px,py))continue;
    const depth=(Math.sin(angle)+1)/2;
    ctx.globalAlpha=alpha*(.24+depth*.42);
    ctx.fillStyle=i%4===0?"#584d3b":i%4===1?"#c2b89e":"#b2a68d";
    ctx.beginPath();ctx.ellipse(px,py,1.3+(i%4)*.44,.78+(i%2)*.5,angle,0,TAU);ctx.fill();
  }
  ctx.restore();
  weatherArt("mist",x+Math.cos(t*7)*radius*.19,y-height*.27,radius*1.03,radius*.18,
    .34*alpha,Math.sin(t*6)*.27-.19);
}
function drawPixelfxWind(x,y,width,height,age,alpha){
  const {width:fw,height:fh,ox,oy,fps,count,columns}=pixelfxWindFrames;
  const clock=(age*fps)%count,index=Math.floor(clock),blend=clock-index;
  const sx=width/108,sy=height/142;
  ctx.save();ctx.imageSmoothingEnabled=true;
  // The atlas's pivot is at the base, so the wind follows the exact moving hit area.
  for(const [frame,opacity] of [[index,1-blend*.51],[(index+1)%count,blend*.66]]){
    if(opacity<=0)continue;
    ctx.globalAlpha=alpha*opacity;
    ctx.drawImage(pixelfxWind,(frame%columns)*fw,Math.floor(frame/columns)*fh,fw,fh,
      x-ox*sx,y-oy*sy,fw*sx,fh*sy);
  }
  ctx.restore();
}
function drawRain(zone,age,alpha){
  const {x,y,radius,rank}=zone;
  const slant=.26, fallPhase=.83;
  const count=lowFx?52+rank*11:86+rank*18;
  const streaks=[[],[]],splashes=[];
  for(let i=0;i<count;i++){
    const a=i*2.39996,distributed=(((i*47+19)%149)+.5)/149;
    const r=radius*Math.sqrt(distributed)*.98;
    const groundX=x+Math.cos(a)*r,groundY=y+Math.sin(a)*r*.88;
    if(!inBattle(groundX,groundY))continue;
    const phase=(i*.75487766+age*(2.3+(i%7)*.17))%1;
    if(phase>=fallPhase){
      splashes.push([groundX,groundY,(phase-fallPhase)/(1-fallPhase)]);
      continue;
    }
    const depth=(i*.41421356)%1;
    const height=74+depth*116+rank*12;
    const progress=phase/fallPhase,fall=(1-progress)*height;
    const length=Math.min(progress*height,13+depth*29+rank*2);
    if(length<1)continue;
    streaks[depth>.65?1:0].push([groundX-fall*slant,groundY-fall,length]);
  }
  ctx.save();ctx.lineCap="round";
  for(let i=0;i<2;i++){
    ctx.globalAlpha=alpha*(i?.88:.56);
    ctx.strokeStyle=i?"#e8f6ff":"#aecddd";
    ctx.lineWidth=i?1.65:1.05;
    ctx.beginPath();
    for(const [px,py,length] of streaks[i]){
      ctx.moveTo(px-length*slant,py-length);ctx.lineTo(px,py);
    }
    ctx.stroke();
  }
  ctx.strokeStyle="#d9edf6";ctx.lineWidth=1.1;
  for(const [px,py,spread] of splashes){
    const reach=1.5+spread*6, lift=Math.sin(spread*Math.PI)*5;
    ctx.globalAlpha=alpha*.83*(1-spread);
    ctx.beginPath();
    ctx.moveTo(px-reach,py-lift*.65);ctx.lineTo(px,py);ctx.lineTo(px+reach*.85,py-lift);
    ctx.moveTo(px,py);ctx.lineTo(px+.8,py-lift*1.18);
    ctx.stroke();
  }
  ctx.restore();
}
function drawZone(zone,foreground=false){
  if(zone.id!=="wind"&&zone.id!=="rain")return;
  const {age,alpha,scale}=weatherAge(zone);
  if(zone.id==="wind"){
    if(foreground){
      if(zone.fusion)drawRain(zone,age,alpha*.88);
      drawFunnel(zone,age,alpha,scale);
    }
    else windGround(zone,age,alpha);
  }else if(foreground)drawRain(zone,age,alpha);
}
let weatherNoise=null;
function soundWeather(kind){
  if(muted||audio?.state!=="running")return;
  if(!weatherNoise){
    const size=Math.floor(audio.sampleRate*1.45);
    weatherNoise=audio.createBuffer(1,size,audio.sampleRate);
    const stream=weatherNoise.getChannelData(0);
    let rolling=0;
    for(let i=0;i<size;i++){
      rolling=(rolling+(fxRandom()*2-1)*.035)/1.035;
      stream[i]=rolling*3.1+(fxRandom()*2-1)*.64;
    }
  }
  const rain=kind==="rain",now=audio.currentTime;
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain();
  source.buffer=weatherNoise;filter.type=rain?"highpass":"lowpass";
  filter.frequency.value=rain?860:288;filter.Q.value=rain?.55:.8;
  volume.gain.setValueAtTime(.001,now);volume.gain.linearRampToValueAtTime(rain?.115:.17,now+.17);
  volume.gain.exponentialRampToValueAtTime(.001,now+1.39);
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start(now);
}
