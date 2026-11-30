import type { GameState, SceneName } from './types';
import { homeRoom } from './rooms/homeRoom';
import { canteenRoom } from './rooms/canteenRoom';
import { libraryRoom } from './rooms/libraryRoom';
let gameState:GameState|null=null;
export function bindGame(state:GameState):void { gameState=state; }
export function goTo(scene:SceneName):{x:number;y:number} {
 if(!gameState) throw new Error('Game state is not bound.');
 gameState.scene=scene; gameState.seated=false;
 const spawn=scene==='home'?homeRoom.spawn:scene==='canteen'?canteenRoom.spawn:libraryRoom.spawn;
 window.dispatchEvent(new Event('game-scene-change'));
 return {...spawn};
}
