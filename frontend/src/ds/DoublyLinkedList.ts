type Node<T> = { value: T; previous: Node<T> | null; next: Node<T> | null };

export class DoublyLinkedList<T> {
  private head: Node<T> | null = null;
  private tail: Node<T> | null = null;
  private count = 0;

  append(value: T): void {
    const node: Node<T> = { value, previous: this.tail, next: null };
    if (this.tail) this.tail.next = node;
    else this.head = node;
    this.tail = node;
    this.count += 1;
  }

  toArray(): T[] {
    const values: T[] = [];
    for (let node = this.head; node; node = node.next) values.push(node.value);
    return values;
  }

  previous(value: T): T | undefined {
    return this.findNode(value)?.previous?.value;
  }

  next(value: T): T | undefined {
    return this.findNode(value)?.next?.value;
  }

  get length(): number { return this.count; }

  private findNode(value: T): Node<T> | undefined {
    for (let node = this.head; node; node = node.next) if (node.value === value) return node;
    return undefined;
  }
}
