import type { GameState } from './types';
import type { Rect, RoomConfig, Scene, OnSit, OnStand, InteractZone, SeatZone } from '../types';
import { getMovement } from './input';
import { playFootstep, playSit, playStand } from './sound';
const W = 960, H = 540, SIZE = { w: 60, h: 95 };
const assetCache = new Map<string, HTMLImageElement>();
const imageFor = (file: string): HTMLImageElement => { let image = assetCache.get(file); if (!image) { image = new Image(); image.src = `${import.meta.env.BASE_URL}assets/${file}`; assetCache.set(file, image); } return image; };
const PLAYER_SPRITES: Record<Facing, string> = {
    down: 'player/player_front.png',
    up: 'player/player_back.png',
    right: 'player/player_side.png',
    left: 'player/player_side.png',
};
const readyImage = (file: string): HTMLImageElement | null => { const im = imageFor(file); return im.complete && im.naturalWidth > 0 ? im : null; };
export function toWorld(clientX: number, clientY: number, canvas: HTMLCanvasElement): { x: number; y: number } { const rect = canvas.getBoundingClientRect(); const scale = Math.min(rect.width / W, rect.height / H); return { x: (clientX - rect.left) / scale, y: (clientY - rect.top) / scale }; }
const hit = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export type Facing = 'left' | 'right' | 'up' | 'down';
export class WalkableScene implements Scene {
 player:{x:number;y:number}; active:InteractZone|null=null; seated:string|null=null; debug=false;
 facing:Facing='down';
 private walkTime=0;
 private moving=false;
 private badgeLabel='';
 private standingPosition:{x:number;y:number}|null=null;
 private sitTimer:number|null=null;
 constructor(readonly config:RoomConfig, readonly state:GameState, readonly badge:HTMLElement, readonly onSit:OnSit=()=>{}, readonly onStand:OnStand=()=>{}) { this.player={...config.spawn}; }
 update(dt:number):void {
  if(this.state.modalOpen||this.seated){this.moving=false;this.walkTime=0;return;}
  const m=getMovement();
  this.moving=m.x!==0||m.y!==0;
  if(this.moving){
   this.walkTime+=dt;
   this.facing=Math.abs(m.x)>=Math.abs(m.y)?(m.x<0?'left':'right'):(m.y<0?'up':'down');
   playFootstep();
  }else{this.walkTime=0;}
  const len=Math.hypot(m.x,m.y)||1, dx=m.x/len*180*dt,dy=m.y/len*180*dt;
  this.axis(dx,0);this.axis(0,dy);this.active=this.nearest();
 }
 private axis(dx:number,dy:number):void { const b={x:this.player.x+dx,y:this.player.y+dy,...SIZE}; const bounds=this.config.bounds??{x:0,y:0,w:W,h:H};if(b.x<bounds.x||b.y<bounds.y||b.x+b.w>bounds.x+(this.config.bounds?.w??W)||b.y+b.h>bounds.y+(this.config.bounds?.h??H)||this.config.obstacles.some(o=>hit(b,o)))return;this.player.x+=dx;this.player.y+=dy; }
 interact():void { if(this.state.modalOpen)return; if(this.seated){this.stand();return;} if(this.active?.debugLabel){this.active.onInteract();return;} const seat=this.nearestSeat();if(seat){this.standingPosition={...this.player};this.player={x:seat.seatX,y:seat.seatY};this.facing=seat.facing;this.moving=false;this.walkTime=0;this.seated=seat.id;this.state.seated=true;playSit();const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:350;this.sitTimer=window.setTimeout(()=>{this.sitTimer=null;if(this.seated===seat.id&&!this.state.modalOpen)this.onSit(seat.id);},delay);return;}this.active?.onInteract(); }
 escape():void { if(this.seated)this.stand(); }
 private stand():void { const id=this.seated;if(!id)return;if(this.sitTimer!==null){window.clearTimeout(this.sitTimer);this.sitTimer=null;}if(this.standingPosition)this.player=this.standingPosition;this.standingPosition=null;this.seated=null;this.state.seated=false;playStand();this.onStand(id); }
 draw(ctx:CanvasRenderingContext2D):void {
  const bg=imageFor(this.config.background);
  ctx.imageSmoothingEnabled=true;
  if(bg.complete&&bg.naturalWidth)ctx.drawImage(bg,0,0,W,H);
  const drawBehindDesk=this.seated&&this.facing==='down';
  if(drawBehindDesk)this.drawPlayer(ctx);
  for(const a of this.config.art??[]){const im=imageFor(a.file);ctx.imageSmoothingEnabled=!a.pixelArt;if(im.complete&&im.naturalWidth)ctx.drawImage(im,a.rect.x,a.rect.y,a.rect.w,a.rect.h);}
  this.drawUnderPlayer(ctx);
  if(this.active){ctx.save();ctx.strokeStyle='#3375cb';ctx.lineWidth=3;ctx.setLineDash([8,5]);ctx.strokeRect(this.active.x,this.active.y,this.active.w,this.active.h);ctx.restore();}
  if(!drawBehindDesk)this.drawPlayer(ctx);
  if(this.debug){
   ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#ef4444';
   for(const o of this.config.obstacles)ctx.strokeRect(o.x,o.y,o.w,o.h);
   ctx.strokeStyle='#2563eb';ctx.font='11px ui-monospace, monospace';
   for(const z of this.config.zones){
    ctx.strokeRect(z.x,z.y,z.w,z.h);
    if(z.debugLabel){const labelWidth=ctx.measureText(z.debugLabel).width+8;ctx.fillStyle='#fff';ctx.fillRect(z.x,z.y-14,labelWidth,13);ctx.fillStyle='#172b45';ctx.fillText(z.debugLabel,z.x+4,z.y-4);}
   }
   for(const seat of this.config.seats??[])ctx.strokeRect(seat.x,seat.y,seat.w,seat.h);
   ctx.strokeRect(this.player.x,this.player.y,SIZE.w,SIZE.h);ctx.restore();
  }
  const nearbyLabel=this.active?.label??(!this.seated&&this.nearestSeat()?'Sit & study':'');
  this.badge.classList.toggle('hidden',!nearbyLabel||this.state.modalOpen);
  if(nearbyLabel!==this.badgeLabel){
   this.badgeLabel=nearbyLabel;this.badge.replaceChildren();
   if(nearbyLabel){
    const key=document.createElement('span');key.className='rounded-md bg-[#fff7d7] px-2 py-1 font-bold text-[#826018]';key.textContent='Press E';
    const text=document.createElement('span');text.textContent=nearbyLabel;
    this.badge.append(key,text);
   }
  }
 }
 protected drawUnderPlayer(_ctx:CanvasRenderingContext2D):void {}
 private drawPlayer(ctx:CanvasRenderingContext2D):void {
  const stepPhase=this.moving?Math.floor(this.walkTime*9)%4:0;
  const downSprite=this.facing==='down'&&this.moving&&stepPhase%2===1?readyImage('player/player_walk.png'):null;
  const sprite=downSprite??readyImage(PLAYER_SPRITES[this.facing])??readyImage(PLAYER_SPRITES.down)??readyImage('player.svg');
  ctx.imageSmoothingEnabled=true;
  const bob=this.moving?Math.sin(this.walkTime*Math.PI*18)*2.5:0;
  const tilt=this.moving?Math.sin(this.walkTime*Math.PI*18)*0.04:0;
  const seatScale=this.seated?0.85:1;
  const seatOffsetY=this.seated?8:0;
  ctx.save();
  ctx.translate(this.player.x+SIZE.w/2,this.player.y+SIZE.h+bob+seatOffsetY);
  ctx.scale(seatScale,seatScale);
  ctx.rotate(tilt);
  if(this.facing==='left'||(downSprite&&stepPhase===3))ctx.scale(-1,1);
  if(sprite){
   const fit=Math.min(SIZE.w/sprite.naturalWidth,SIZE.h/sprite.naturalHeight);
   const drawW=sprite.naturalWidth*fit, drawH=sprite.naturalHeight*fit;
   ctx.drawImage(sprite,-drawW/2,-drawH,drawW,drawH);
  }else {ctx.fillStyle='#3375cb';ctx.fillRect(-SIZE.w/2,-SIZE.h,SIZE.w,SIZE.h);}
  ctx.restore();
 }
 private nearestSeat():SeatZone|null { let best:SeatZone|null=null,d=Infinity;const body={...this.player,...SIZE};for(const s of this.config.seats??[]){const gapX=Math.max(0,s.x-(body.x+body.w),body.x-(s.x+s.w)),gapY=Math.max(0,s.y-(body.y+body.h),body.y-(s.y+s.h)),n=Math.hypot(gapX,gapY);if((hit(body,s)||n<=36)&&n<d){best=s;d=n;}}return best; }
 private nearest():InteractZone|null { let best:InteractZone|null=null,d=Infinity;for(const z of this.config.zones){const body={...this.player,...SIZE};const gapX=Math.max(0,z.x-(body.x+body.w),body.x-(z.x+z.w)),gapY=Math.max(0,z.y-(body.y+body.h),body.y-(z.y+z.h)),n=Math.hypot(gapX,gapY);if((hit(body,z)||n<=28)&&n<d){best=z;d=n;}}return best; }
}
