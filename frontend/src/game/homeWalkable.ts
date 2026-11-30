import { WalkableScene } from './walkableScene';
import { homeRoom } from './rooms/homeRoom';
import type { GameState } from './types';
export class HomeScene extends WalkableScene {
 constructor(state:GameState,badge:HTMLElement){super(homeRoom,state,badge);}
 override draw(ctx:CanvasRenderingContext2D):void {
  super.draw(ctx);
  const tags=[{x:18,y:339,w:190,n:'01  Bookshelf',c:'#238265'},{x:357,y:152,w:205,n:'02  Blackboard',c:'#b45b1d'},{x:745,y:339,w:185,n:'03  Canteen',c:'#826018'}];
  for(const tag of tags){ctx.save();ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(tag.x,tag.y,tag.w,42,9);ctx.fill();ctx.fillStyle=tag.c;ctx.font='600 16px Inter, ui-sans-serif, system-ui, sans-serif';ctx.textBaseline='middle';ctx.fillText(tag.n,tag.x+14,tag.y+21);ctx.restore();}
 }
}
