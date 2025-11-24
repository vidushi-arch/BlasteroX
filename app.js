// BlasteroX v6.1 - permanent fixes and Option B audio (epic)
// CONFIG
const CONFIG = {
  width:900, height:600, playerSpeed:6, bulletSpeed:12, fireRate:150,
  startingLives:3, bossEvery:5, maxParticles:160, maxBullets:120,
  enemyTypes: [
    {id:'small', hp:1, size:28, speed:1.6, score:50, color:'#ff6a88'},
    {id:'medium', hp:2, size:44, speed:1.1, score:120, color:'#ffd36a'},
    {id:'big', hp:4, size:70, speed:0.7, score:400, color:'#6ad3ff'}
  ],
  audio: { shoot:'assets/shoot.wav', explode:'assets/explode.wav', pickup:'assets/pickup.wav', bgm:'assets/bgm.wav' }
};

// small helpers
function rand(min,max){return Math.random()*(max-min)+min;}
function randInt(a,b){return Math.floor(rand(a,b+1));}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function dist(x1,y1,x2,y2){const dx=x1-x2,dy=y1-y2;return Math.sqrt(dx*dx+dy*dy);}

// REQUIRED collision helper (permanent)
function collides(x1,y1,w1,h1, x2,y2,w2,h2){
  try {
    return Math.abs(x1 - x2) * 2 < (w1 + w2) && Math.abs(y1 - y2) * 2 < (h1 + h2);
  } catch(e) {
    return false;
  }
}

// audio system - robust and tolerant
const AudioSys = {
  enabled:true, bgm:null,
  init(){
    // Do not throw if files missing or unsupported
    try {
      if(!CONFIG.audio || !CONFIG.audio.bgm) { this.bgm = null; return; }
      const can = document.createElement('audio');
      // check if browser can play wav
      if(can.canPlayType && can.canPlayType('audio/wav') === '') {
        // if empty string, still try to create; browser may still accept .wav
      }
      try {
        this.bgm = new Audio(CONFIG.audio.bgm);
        this.bgm.loop = true;
        this.bgm.volume = 0.5;
      } catch(e) {
        console.warn('AudioSys.init: cannot create bgm', e);
        this.bgm = null;
      }
    } catch(err){
      console.warn('AudioSys.init fatal', err);
      this.bgm = null;
    }
  },
  play(name){
    if(!this.enabled) return;
    if(!CONFIG.audio || !CONFIG.audio[name]) return;
    try {
      const a = new Audio(CONFIG.audio[name]);
      a.volume = 0.9;
      a.play().catch(()=>{/* ignore autoplay errors */});
    } catch(e){ /* ignore */ }
  },
  toggle(){
    this.enabled = !this.enabled;
    if(!this.enabled && this.bgm){ try{ this.bgm.pause(); }catch(e){} }
    else if(this.bgm && this.enabled){ try{ this.bgm.play().catch(()=>{}); }catch(e){} }
  }
};

// --- (Entity classes shortened for brevity; same as v6 but included) ---
class Pool{constructor(f,sz=100){this.f=f;this.pool=[];for(let i=0;i<sz;i++)this.pool.push(this.f());}acquire(){return this.pool.find(x=>!x.active)||(this.pool.push(this.f())&&this.pool[this.pool.length-1]);}release(o){if(o)o.active=false;}}

class Player{constructor(){this.reset();}reset(){this.x=CONFIG.width/2;this.y=CONFIG.height-70;this.w=56;this.h=36;this.speed=CONFIG.playerSpeed;this.lastFire=0;this.lives=CONFIG.startingLives;this.power={double:false,rapid:false,shield:false};this.flash=0;}update(dt,input){if(input.left)this.x-=this.speed;if(input.right)this.x+=this.speed;this.x=clamp(this.x,20,CONFIG.width-20);if(this.flash>0)this.flash=Math.max(0,this.flash-dt);}canFire(){return (Date.now()-this.lastFire)>=(this.power.rapid?CONFIG.fireRate*0.4:CONFIG.fireRate);}fire(pool){if(!this.canFire())return;this.lastFire=Date.now();const bullets=[];if(this.power.double){const b1=pool.acquire();if(!b1) return; b1.init(this.x-10,this.y-16); const b2=pool.acquire(); if(!b2) return; b2.init(this.x+10,this.y-16); bullets.push(b1,b2);} else {const b=pool.acquire(); if(!b) return; b.init(this.x,this.y-16); bullets.push(b);} return bullets;}draw(ctx){ctx.save();ctx.translate(this.x,this.y);ctx.fillStyle='#b8a9ff';roundRect(ctx,-28,-14,56,28,10,true,false);ctx.fillStyle='#011';roundRect(ctx,-12,-12,24,18,6,true,false); if(this.power.shield){ctx.strokeStyle='rgba(80,220,240,0.85)';ctx.lineWidth=3;circle(ctx,0,0,42,false,true);}ctx.restore();}}

class Bullet{constructor(){this.active=false;}init(x,y){this.x=x;this.y=y;this.vy=-CONFIG.bulletSpeed;this.w=6;this.h=12;this.active=true;}update(dt){this.y+=this.vy; if(this.y<-10)this.active=false;}draw(ctx){ctx.save();ctx.translate(this.x,this.y);ctx.fillStyle='#30f0ff';roundRect(ctx,-3,-6,6,12,3,true,false);ctx.restore();}}

class Enemy{constructor(){this.active=false;}init(type,x,y,pattern='down'){this.type=type;this.x=x;this.y=y;this.size=type.size;this.hp=type.hp;this.speed=type.speed;this.pattern=pattern;this.timer=0;this.dir=Math.random()>.5?1:-1;this.active=true;}update(dt){this.timer+=dt;if(this.pattern==='zig'){this.x += Math.sin(this.timer*0.01)*1.6 + this.dir*0.6;}this.y += this.speed;if(this.y>CONFIG.height+80)this.active=false;}draw(ctx){ctx.save();ctx.translate(this.x,this.y);const s=this.size;ctx.fillStyle=(this.type&&this.type.color)?this.type.color:'#333';roundRect(ctx,-s/2,-s/3,s,s/1.6,12,true,false);ctx.fillStyle='#011';circle(ctx,-s*0.18,-s*0.05,4,true,false);circle(ctx,s*0.18,-s*0.05,4,true,false);ctx.restore();}}

class Particle{constructor(){this.active=false;}init(x,y,vx,vy,life,size=3){this.x=x;this.y=y;this.vx=vx;this.vy=vy;this.life=life;this.size=size;this.age=0;this.active=true;}update(dt){this.x+=this.vx;this.y+=this.vy;this.age+=dt;if(this.age>this.life)this.active=false;}draw(ctx){const t=1-(this.age/this.life);ctx.save();ctx.globalAlpha=t;ctx.fillStyle='#ffb86b';circle(ctx,this.x,this.y,Math.max(1,this.size*t),true,false);ctx.restore();}}

class Powerup{constructor(){this.active=false;}init(type,x,y){this.type=type;this.x=x;this.y=y;this.active=true;this.vy=1.2;}update(dt){this.y+=this.vy;if(this.y>CONFIG.height+20)this.active=false;}draw(ctx){ctx.save();ctx.translate(this.x,this.y);ctx.fillStyle=this.type==='life'?'#ffde7a':'#7cffc6';circle(ctx,0,0,14,true,false);ctx.fillStyle='#001';ctx.font='12px Inter, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(this.type==='life'?'+':(this.type==='shield'?'S':'D'),0,0);ctx.restore();}}

// util draw funcs
function roundRect(ctx,x,y,w,h,r,fill,stroke){if(!r)r=6;ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();if(fill)ctx.fill();if(stroke)ctx.stroke();}
function circle(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill)ctx.fill();if(stroke)ctx.stroke();}

// Parallax starfield
function drawParallax(ctx,w,h,seed){ctx.save();const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#04122b');grad.addColorStop(1,'#001028');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);for(let i=0;i<80;i++){const x=(i*37+Math.sin(seed+i*0.07)*40)%w;const y=(i*19+Math.cos(seed+i*0.04)*60)%h;ctx.fillStyle=(i%13==0)?'#ffd7ea':'#bfeeff';circle(ctx,x,y,(i%7==0)?1.6:0.8,true,false);}ctx.globalAlpha=0.06;ctx.fillStyle='#8a6cff';ctx.beginPath();ctx.ellipse(w*0.8,h*0.35,w*0.6,160,0,0,Math.PI*2);ctx.fill();ctx.restore();}

// Leaderboard simple local storage
const Leader = {
  key:'blasteroX_leader_v6',
  save(score,name='Player'){ const list=this.load(); list.push({score:score,name:name,date:Date.now()}); list.sort((a,b)=>b.score-a.score); localStorage.setItem(this.key, JSON.stringify(list.slice(0,50))); },
  load(){ try{const j=localStorage.getItem(this.key); return j?JSON.parse(j):[];}catch(e){return [];} },
  export(){ return JSON.stringify(this.load()); },
  import(jsonStr){ try{ const arr=JSON.parse(jsonStr); if(Array.isArray(arr)){ localStorage.setItem(this.key, JSON.stringify(arr.slice(0,50))); return true; } }catch(e){} return false; }
};

// Game class
class Game {
  constructor(){
    this.width=CONFIG.width; this.height=CONFIG.height;
    canvas.width=this.width; canvas.height=this.height;
    this.player=new Player(); this.bulletPool=new Pool(()=>new Bullet(), CONFIG.maxBullets);
    this.enemyPool=new Pool(()=>new Enemy(), 200); this.particlePool=new Pool(()=>new Particle(), CONFIG.maxParticles);
    this.powerPool=new Pool(()=>new Powerup(), 30);
    this.score=0; this.wave=0; this.lives=CONFIG.startingLives; this.running=false; this.paused=false; this.lastUpdate=performance.now();
    this.input={left:false,right:false,fire:false}; this.highScore=loadHigh(); this.achievements=new Set();
    this.setupInput(); this.setupUI(); this.shake=0;
  }
  setupInput(){
    window.addEventListener('keydown',(e)=>{ if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a') this.input.left=true; if(e.key==='ArrowRight'||e.key.toLowerCase()==='d') this.input.right=true; if(e.key===' '){ e.preventDefault(); this.input.fire=true; } if(e.key==='p') this.togglePause();});
    window.addEventListener('keyup',(e)=>{ if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a') this.input.left=false; if(e.key==='ArrowRight'||e.key.toLowerCase()==='d') this.input.right=false; if(e.key===' ') this.input.fire=false; });
    leftPad.addEventListener('touchstart',(e)=>{ e.preventDefault(); this.input.left=true; }); leftPad.addEventListener('touchend',(e)=>{ e.preventDefault(); this.input.left=false; });
    rightPad.addEventListener('touchstart',(e)=>{ e.preventDefault(); this.input.right=true; }); rightPad.addEventListener('touchend',(e)=>{ e.preventDefault(); this.input.right=false; });
    fireBtn.addEventListener('touchstart',(e)=>{ e.preventDefault(); this.input.fire=true; }); fireBtn.addEventListener('touchend',(e)=>{ e.preventDefault(); this.input.fire=false; });
    canvas.addEventListener('mousedown',(e)=>{ this.input.fire=true; if(menuOverlay && !menuOverlay.classList.contains('hidden')) startGame(); });
    canvas.addEventListener('mouseup',(e)=>{ this.input.fire=false; });
    canvas.addEventListener('touchstart',(e)=>{ const t=e.touches[0]; if(t.clientY > window.innerHeight*0.6){ this.input.fire=true; }});
    canvas.addEventListener('touchend',(e)=>{ this.input.fire=false; });
  }
  setupUI(){ pauseBtn.addEventListener('click',()=>this.togglePause()); muteBtn.addEventListener('click',()=>{ AudioSys.toggle(); muteBtn.textContent = AudioSys.enabled ? '🔊' : '🔇'; }); restartBtn.addEventListener('click',()=>{ startGame(); endOverlay.classList.add('hidden'); }); menuBtn.addEventListener('click',()=>{ endOverlay.classList.add('hidden'); menuOverlay.classList.remove('hidden'); }); }
  start(){ this.reset(); this.running=true; this.paused=false; this.lastUpdate=performance.now(); requestAnimationFrame((t)=>this.loop(t)); if(AudioSys.bgm && AudioSys.enabled){ try{ AudioSys.bgm.play().catch(()=>{}); }catch(e){} } }
  reset(){ this.player.reset(); this.score=0; this.wave=0; this.lives=CONFIG.startingLives; [...this.bulletPool.pool,...this.enemyPool.pool,...this.particlePool.pool,...this.powerPool.pool].forEach(o=>o.active=false); scoreEl.textContent=this.score; waveEl.textContent=this.wave; }
  stop(){ this.running=false; }
  togglePause(){ this.paused=!this.paused; pauseBtn.textContent=this.paused?'Resume':'Pause'; }
  loop(now){ if(!this.running) return; const dt = now - this.lastUpdate; this.lastUpdate = now; if(!this.paused) this.update(dt); this.draw(); requestAnimationFrame((t)=>this.loop(t)); }
  update(dt){
    this.player.update(dt,this.input);
    if(this.input.fire){ const bullets=this.player.fire(this.bulletPool); if(bullets){ bullets.forEach(b=>b.active=true); AudioSys.play('shoot'); } }
    this.bulletPool.pool.forEach(b=>{ if(b.active) b.update(dt); });
    if(!this.enemyPool.pool.some(e=>e.active)) this.startWave();
    this.enemyPool.pool.forEach(e=>{ if(e.active) e.update(dt); });
    this.powerPool.pool.forEach(p=>{ if(p.active) p.update(dt); });
    this.particlePool.pool.forEach(p=>{ if(p.active) p.update(dt); });
    // collisions
    this.bulletPool.pool.forEach(b=>{ if(!b.active) return; this.enemyPool.pool.forEach(enemy=>{ if(!enemy.active) return; if(collides(b.x,b.y,b.w,b.h, enemy.x,enemy.y,enemy.size,enemy.size)){ b.active=false; enemy.hp-=1; this.spawnSmallExplosion(b.x,b.y); if(enemy.hp<=0) this.onEnemyDestroyed(enemy); } }); });
    this.enemyPool.pool.forEach(enemy=>{ if(!enemy.active) return; if(collides(this.player.x,this.player.y,this.player.w,this.player.h, enemy.x,enemy.y,enemy.size,enemy.size)){ if(this.player.power.shield){ this.player.power.shield=false; } else { this.lives-=1; this.player.flash=400; this.spawnBigExplosion(this.player.x,this.player.y); this.shake=14; if(this.lives<=0) this.gameOver(); } enemy.active=false; } });
    this.powerPool.pool.forEach(p=>{ if(!p.active) return; if(dist(p.x,p.y,this.player.x,this.player.y) < 32){ this.applyPowerUp(p.type); p.active=false; } });
    if(this.score >= 1000 && !this.achievements.has('1k')){ this.achievements.add('1k'); this.saveAchievement && this.saveAchievement(); }
    scoreEl.textContent=this.score; waveEl.textContent=this.wave;
  }
  startWave(){
    this.wave +=1;
    if(this.wave % CONFIG.bossEvery === 0){
      const bossType = {id:'boss', hp: 20 + this.wave*6, size: 160, speed: 0.3, score: 2000, color:'#ff9b66'};
      const e = this.enemyPool.acquire(); if(e){ e.init(bossType, CONFIG.width/2, -200, 'zig'); }
      return;
    }
    const enemyCount = Math.min(6 + this.wave*2, 36);
    for(let i=0;i<enemyCount;i++){
      const isDebris = Math.random() < 0.06;
      if(isDebris){ const e=this.enemyPool.acquire(); if(!e) continue; const x=rand(40,CONFIG.width-40); e.init({id:'debris',hp:1,size:36,speed:rand(1,2),score:0,color:'#444'}, x, rand(-200,-20),'down'); }
      else { const typeIndex = Math.min(CONFIG.enemyTypes.length-1, Math.floor(Math.random()*Math.min(1+Math.floor(this.wave/3), CONFIG.enemyTypes.length))); const type=CONFIG.enemyTypes[typeIndex]; const x=rand(30,CONFIG.width-30); const pattern = Math.random()<0.35?'zig':'down'; const e=this.enemyPool.acquire(); if(!e) continue; e.init(type,x,rand(-300,-30),pattern); }
    }
  }
  onEnemyDestroyed(enemy){ this.score += (enemy.type && enemy.type.score) ? enemy.type.score : 0; this.spawnBigExplosion(enemy.x,enemy.y); AudioSys.play('explode'); if(Math.random() < 0.07){ const p=this.powerPool.acquire(); if(p){ const choices=['double','rapid','shield','life']; p.init(choices[randInt(0,choices.length-1)],enemy.x,enemy.y); } } if(enemy.type && enemy.type.id==='boss'){ this.score += 1000; Leader.save(this.score); } enemy.active=false; }
  applyPowerUp(type){ if(type==='life') this.lives+=1; else if(type==='double') this.player.power.double=true; else if(type==='rapid') this.player.power.rapid=true; else if(type==='shield') this.player.power.shield=true; this.spawnSmallExplosion(this.player.x,this.player.y-10); AudioSys.play('pickup'); }
  spawnSmallExplosion(x,y){ for(let i=0;i<8;i++){ const p=this.particlePool.acquire(); if(!p) break; p.init(x,y, rand(-2.4,2.4), rand(-3.2,-0.6), rand(300,700), randInt(2,5)); } }
  spawnBigExplosion(x,y){ for(let i=0;i<26;i++){ const p=this.particlePool.acquire(); if(!p) break; p.init(x,y, rand(-4.6,4.6), rand(-4.6,4.6), rand(600,1200), randInt(3,8)); } this.shake = 18; }
  gameOver(){ this.running=false; finalScoreEl.textContent=this.score; if(this.score>this.highScore){ this.highScore=this.score; saveHigh(this.highScore); } highScoreEl.textContent=this.highScore; endOverlay.classList.remove('hidden'); Leader.save(this.score); }
  draw(){
    if(this.shake>0) this.shake = Math.max(0,this.shake-0.9);
    ctx.save();
    const sx = (this.shake>0)?rand(-this.shake,this.shake):0;
    const sy = (this.shake>0)?rand(-this.shake,this.shake):0;
    ctx.translate(sx,sy);
    drawParallax(ctx,this.width,this.height,this.wave*0.2);
    this.enemyPool.pool.forEach(e=>{ if(e.active) e.draw(ctx); });
    this.bulletPool.pool.forEach(b=>{ if(b.active) b.draw(ctx); });
    this.powerPool.pool.forEach(p=>{ if(p.active) p.draw(ctx); });
    this.particlePool.pool.forEach(p=>{ if(p.active) p.draw(ctx); });
    this.player.draw(ctx);
    ctx.restore();
    ctx.save(); ctx.fillStyle='#ffde7a'; ctx.font='16px Inter, sans-serif'; ctx.textAlign='left'; ctx.textBaseline='top'; ctx.fillText('Lives: '+this.lives,8,8); ctx.restore();
  }
}

// storage helpers
function loadHigh(){ try{ const v=localStorage.getItem('blasteroX_high_v6'); return v?parseInt(v,10):0;}catch(e){return 0;} }
function saveHigh(x){ try{ localStorage.setItem('blasteroX_high_v6', x);}catch(e){} }

// DOM wiring
let canvas, ctx, scoreEl, waveEl, pauseBtn, muteBtn, playBtn, instrBtn, menuOverlay, instrOverlay, instrClose;
let leaderBtn, leaderOverlay, leaderDataEl, leaderClose, exportLeaderBtn, importLeaderBtn, importFileInput;
let endOverlay, finalScoreEl, highScoreEl, restartBtn, menuBtn;
let leftPad, rightPad, fireBtn;
let game = null;

window.addEventListener('DOMContentLoaded', ()=>{
  canvas=document.getElementById('gameCanvas'); ctx=canvas.getContext('2d',{alpha:false});
  scoreEl=document.getElementById('score'); waveEl=document.getElementById('waveNum');
  pauseBtn=document.getElementById('pauseBtn'); muteBtn=document.getElementById('muteBtn');
  playBtn=document.getElementById('playBtn'); instrBtn=document.getElementById('instrBtn'); menuOverlay=document.getElementById('menuOverlay');
  instrOverlay=document.getElementById('instrOverlay'); instrClose=document.getElementById('instrClose');
  leaderBtn=document.getElementById('leaderBtn'); leaderOverlay=document.getElementById('leaderOverlay'); leaderDataEl=document.getElementById('leaderData'); leaderClose=document.getElementById('leaderClose');
  exportLeaderBtn=document.getElementById('exportLeader'); importLeaderBtn=document.getElementById('importLeader'); importFileInput=document.getElementById('importFile');
  endOverlay=document.getElementById('endOverlay'); finalScoreEl=document.getElementById('finalScore'); highScoreEl=document.getElementById('highScore');
  restartBtn=document.getElementById('restartBtn'); menuBtn=document.getElementById('menuBtn');
  leftPad=document.getElementById('leftPad'); rightPad=document.getElementById('rightPad'); fireBtn=document.getElementById('fireBtn');

  // wire overlays and buttons
  if(instrBtn && instrOverlay && instrClose){ instrBtn.addEventListener('click', ()=>{ instrOverlay.classList.remove('hidden'); }); instrClose.addEventListener('click', ()=>{ instrOverlay.classList.add('hidden'); }); }
  if(leaderBtn && leaderOverlay){ leaderBtn.addEventListener('click', ()=>{ const arr=Leader.load(); leaderDataEl.textContent = JSON.stringify(arr, null, 2) || 'No scores'; leaderOverlay.classList.remove('hidden'); }); }
  if(leaderClose) leaderClose.addEventListener('click', ()=>{ leaderOverlay.classList.add('hidden'); });
  exportLeaderBtn && exportLeaderBtn.addEventListener('click', ()=>{ const blob=new Blob([Leader.export()],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='leaderboard.json'; a.click(); URL.revokeObjectURL(url); });
  importLeaderBtn && importLeaderBtn.addEventListener('click', ()=> importFileInput.click());
  importFileInput && importFileInput.addEventListener('change',(e)=>{ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ if(Leader.import(r.result)) alert('Imported leaderboard'); else alert('Import failed'); }; r.readAsText(f); });

  playBtn && playBtn.addEventListener('click', ()=>{ try{ startGame(); }catch(e){ console.error('startGame error', e); }});
  canvas && canvas.addEventListener('click', ()=>{ if(menuOverlay && !menuOverlay.classList.contains('hidden')) startGame(); });

  pauseBtn.textContent='Pause'; muteBtn.textContent='🔊';
  menuOverlay.classList.remove('hidden');
  // init audio system and pre-load bgm safely
  AudioSys.init();
  try{ if(AudioSys.bgm) AudioSys.bgm.load(); }catch(e){}
  console.log('BlasteroX v6.1 ready. Click Play to start.');
});

// global startGame
function startGame(){
  if(!canvas){ console.warn('DOM not ready'); return; }
  if(!game) game = new Game();
  menuOverlay.classList.add('hidden'); instrOverlay.classList.add('hidden'); leaderOverlay.classList.add('hidden'); endOverlay.classList.add('hidden');
  game.start();
}
