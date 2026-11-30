export type Role = 'student' | 'admin';
export type User = { id: number; username: string; role: Role; points: number; avatarColor: string };
export type Topic = { id: number; title: string; ownerId: number | null; isPublic: boolean };
export type Lesson = { id: number; topicId: number; title: string; content: string; orderNo: number };
export type Question = { id: number; topicId: number; text: string; options: string[]; explanation: string };
export type AdminQuestion = Question & { answerIndex: number };
export type Item = { id: number; name: string; cost: number };
export type SubmitRequest = { topicId: number; answers: number[] };
export type SubmitResponse = { pointsEarned: number; totalPoints: number; results: Array<{ correct: boolean; explanation: string }> };
export type BuyResponse = { success: boolean; message: string; totalPoints: number };
export type ApiEnvelope<T> = { success: boolean; data?: T; message?: string };

export interface Rect { x: number; y: number; w: number; h: number }
export interface InteractZone extends Rect { id: string; label: string; debugLabel?: string; onInteract: () => void }
export interface SeatZone extends Rect { id: string; seatX: number; seatY: number; facing: 'up' | 'down' | 'left' | 'right' }
export interface RoomConfig { background: string; spawn: { x: number; y: number }; obstacles: Rect[]; zones: InteractZone[]; seats?: SeatZone[]; bounds?: Rect; art?: Array<{ file: string; rect: Rect; pixelArt?: boolean }> }
export interface Scene { update(dt: number): void; draw(ctx: CanvasRenderingContext2D): void }
export type OnSit = (seatId: string) => void;
export type OnStand = (seatId: string) => void;
