import type { RoomConfig } from '../../types';
import { canteenShops } from '../config';

/** Pressing E on a counter opens the real shop panel (main.ts), which reads the menu and the
 *  balance from the server. Prices never come from here. */
function openCounter(id: string): () => void {
  return () => {
    const shop = canteenShops.find((candidate) => candidate.id === id) ?? null;
    window.dispatchEvent(new CustomEvent('shop-selected', { detail: shop }));
  };
}

// Counter zones sit on the same interaction rectangles the collision boxes already used, so
// movement and collision are unchanged; the exit keeps its old rectangle too.
export const canteenRoom: RoomConfig = {
  background: 'canteen-room.svg',
  spawn: { x: 454, y: 418 },
  obstacles: [
    { x: 74, y: 61, w: 218, h: 207 },
    { x: 371, y: 61, w: 218, h: 207 },
    { x: 668, y: 61, w: 218, h: 207 },
    { x: 76, y: 390, w: 180, h: 70 },
    { x: 704, y: 390, w: 180, h: 70 },
  ],
  zones: [
    { id: 'juice', label: 'Juice bar', x: 101, y: 281, w: 163, h: 41, debugLabel: 'shop:juice', onInteract: openCounter('juice') },
    { id: 'sandwich', label: 'Sandwich stall', x: 398, y: 281, w: 163, h: 41, debugLabel: 'shop:sandwich', onInteract: openCounter('sandwich') },
    { id: 'cookies', label: 'Cookie cart', x: 695, y: 281, w: 163, h: 41, debugLabel: 'shop:cookies', onInteract: openCounter('cookies') },
    { id: 'canteen-exit', label: 'Classroom exit', x: 326, y: 473, w: 90, h: 52, debugLabel: 'exit', onInteract: () => window.dispatchEvent(new Event('go-home')) },
  ],
};
