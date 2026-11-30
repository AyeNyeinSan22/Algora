export class Stack<T> {
  private readonly items: T[] = [];

  push(item: T): void { this.items.push(item); }
  pop(): T | undefined { return this.items.pop(); }
  peek(): T | undefined { return this.items[this.items.length - 1]; }
  clear(): void { this.items.length = 0; }
  get size(): number { return this.items.length; }
  get empty(): boolean { return this.items.length === 0; }
}
