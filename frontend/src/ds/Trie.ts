type TrieNode<T> = { children: Map<string, TrieNode<T>>; values: T[] };

export class Trie<T> {
  private readonly root: TrieNode<T> = { children: new Map(), values: [] };

  insert(text: string, value: T): void {
    let node = this.root;
    for (const character of text.toLocaleLowerCase()) {
      let child = node.children.get(character);
      if (!child) {
        child = { children: new Map(), values: [] };
        node.children.set(character, child);
      }
      node = child;
      node.values.push(value);
    }
  }

  search(prefix: string, limit: number): T[] {
    let node = this.root;
    for (const character of prefix.toLocaleLowerCase()) {
      const child = node.children.get(character);
      if (!child) return [];
      node = child;
    }
    return node.values.slice(0, limit);
  }
}
