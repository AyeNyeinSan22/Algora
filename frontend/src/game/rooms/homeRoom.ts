import type { RoomConfig } from '../../types';
import { startQuiz } from '../ui';
export const homeRoom: RoomConfig = {
 background:'classroom.svg', bounds:{x:24,y:14,w:912,h:511}, spawn:{x:477,y:180},
 obstacles:[{x:346,y:285,w:119,h:90},{x:548,y:285,w:119,h:90},{x:346,y:398,w:119,h:90},{x:548,y:398,w:119,h:90}],
 zones:[
  {id:'bookshelf',label:'Bookshelf',x:84,y:167,w:172,h:180,onInteract:()=>window.dispatchEvent(new Event('go-library'))},
  {id:'blackboard',label:'Blackboard',x:293,y:37,w:393,h:120,onInteract:startQuiz},
  {id:'door',label:'Canteen',x:716,y:170,w:192,h:179,onInteract:()=>window.dispatchEvent(new Event('go-canteen'))}],
 art:[{file:'bookshelf.svg',rect:{x:84,y:167,w:172,h:180}},{file:'blackboard.svg',rect:{x:293,y:37,w:393,h:120}},{file:'canteen.svg',rect:{x:716,y:170,w:192,h:179}},{file:'plant-upper-left.svg',rect:{x:105,y:47,w:67,h:91}},{file:'plant-upper-right.svg',rect:{x:788,y:47,w:67,h:91}},{file:'desk-upper-left.svg',rect:{x:346,y:285,w:119,h:90}},{file:'desk-upper-right.svg',rect:{x:548,y:285,w:119,h:90}},{file:'desk-lower-left.svg',rect:{x:346,y:398,w:119,h:90}},{file:'desk-lower-right.svg',rect:{x:548,y:398,w:119,h:90}}]
};
