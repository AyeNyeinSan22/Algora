import { WalkableScene } from './walkableScene';
import { canteenRoom } from './rooms/canteenRoom';
import type { GameState } from './types';
export class CanteenScene extends WalkableScene {
 constructor(state:GameState,badge:HTMLElement){super(canteenRoom,state,badge);}
}
