// Binary search tree model (values). DOM draws a simple level layout below.
export type TreeOp = { ok: boolean; steps: number; found?: boolean; path: number[] };

type TreeNode = { value: number; left: TreeNode | null; right: TreeNode | null };

export class BinarySearchTree {
  private root: TreeNode | null = null;
  private count = 0;

  get size(): number { return this.count; }

  insert(value: number): TreeOp {
    const path: number[] = [];
    if (!this.root) {
      this.root = { value, left: null, right: null };
      this.count = 1;
      return { ok: true, steps: 1, path };
    }
    let node = this.root;
    for (;;) {
      path.push(node.value);
      if (value === node.value) return { ok: false, steps: path.length, path };
      if (value < node.value) {
        if (!node.left) {
          node.left = { value, left: null, right: null };
          this.count += 1;
          return { ok: true, steps: path.length + 1, path };
        }
        node = node.left;
      } else {
        if (!node.right) {
          node.right = { value, left: null, right: null };
          this.count += 1;
          return { ok: true, steps: path.length + 1, path };
        }
        node = node.right;
      }
    }
  }

  contains(value: number): TreeOp {
    const path: number[] = [];
    let node = this.root;
    while (node) {
      path.push(node.value);
      if (value === node.value) return { ok: true, steps: path.length, found: true, path };
      node = value < node.value ? node.left : node.right;
    }
    return { ok: true, steps: path.length, found: false, path };
  }

  inorder(): number[] {
    const out: number[] = [];
    const walk = (n: TreeNode | null): void => {
      if (!n) return;
      walk(n.left);
      out.push(n.value);
      walk(n.right);
    };
    walk(this.root);
    return out;
  }

  /** Collect nodes as {value, depth, offset} for a simple layout. */
  layout(): Array<{ value: number; depth: number; offset: number }> {
    const rows: Array<Array<{ value: number; offset: number }>> = [];
    const walk = (n: TreeNode | null, depth: number, offset: number): void => {
      if (!n) return;
      if (!rows[depth]) rows[depth] = [];
      rows[depth].push({ value: n.value, offset });
      walk(n.left, depth + 1, offset * 2);
      walk(n.right, depth + 1, offset * 2 + 1);
    };
    walk(this.root, 0, 0);
    const flat: Array<{ value: number; depth: number; offset: number }> = [];
    for (const [depth, row] of rows.entries()) {
      for (const cell of row) flat.push({ value: cell.value, depth, offset: cell.offset });
    }
    return flat;
  }

  reset(seed: readonly number[]): void {
    this.root = null;
    this.count = 0;
    for (const v of seed) this.insert(v);
  }
}

import { animate, createVizShell, el, parseValue, vizButton, wait } from './vizKit';

const EXAMPLE = [50, 30, 70, 20, 40] as const;

export function treesVisualizer(): HTMLElement {
  const model = new BinarySearchTree();
  model.reset(EXAMPLE);
  let moves = 0;
  let busy = false;

  const shell = createVizShell('Binary search tree visualizer');
  const { stage, meta, controls, valueInput, log, setBusy, registerBtn, wrap } = shell;
  shell.indexInput.parentElement?.remove();

  const treeBox = el('div', 'relative mx-auto min-h-40 w-full max-w-lg');
  treeBox.setAttribute('role', 'tree');
  treeBox.setAttribute('aria-label', 'Binary search tree');
  stage.append(treeBox);

  const inorderLine = el('p', 'text-sm font-mono text-[#61738b]');
  stage.append(inorderLine);

  function build(): Map<number, HTMLElement> {
    treeBox.replaceChildren();
    const map = new Map<number, HTMLElement>();
    const nodes = model.layout();
    if (nodes.length === 0) {
      treeBox.append(el('p', 'text-sm text-[#61738b]', 'empty tree'));
      return map;
    }
    const maxOffset = Math.max(...nodes.map((n) => n.offset));
    const span = Math.max(1, maxOffset);
    const rowH = 56;
    const boxH = Math.max(...nodes.map((n) => n.depth)) * rowH + 48;
    treeBox.style.minHeight = `${boxH}px`;
    for (const item of nodes) {
      const x = span === 0 ? 50 : (item.offset / span) * 88 + 6;
      const y = item.depth * rowH + 8;
      const node = el('div', 'absolute flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#3375cb] bg-[#eaf2ff] font-mono text-sm font-bold text-[#172b45] transition duration-300 motion-reduce:transition-none', String(item.value));
      node.style.left = `${x}%`;
      node.style.top = `${y}px`;
      node.setAttribute('role', 'treeitem');
      node.setAttribute('aria-label', `Node ${item.value} at depth ${item.depth}`);
      treeBox.append(node);
      map.set(item.value, node);
    }
    // Simple connectors (lines between parent/child via borders on a canvas-like layer)
    for (const item of nodes) {
      // draw short vertical guides under each node for depth clarity
      if (item.depth > 0) {
        const guide = el('div', 'absolute w-px bg-[#c5d0dc]', '');
        guide.style.left = `calc(${span === 0 ? 50 : (item.offset / span) * 88 + 6}% + 20px)`;
        guide.style.top = `${item.depth * rowH - 16}px`;
        guide.style.height = '16px';
        treeBox.append(guide);
      }
    }
    return map;
  }

  let nodeEls = build();

  function refresh(): void {
    nodeEls = build();
    const sorted = model.inorder();
    meta.textContent = `size ${model.size} · moves ${moves} · height ${heightOf()}`;
    inorderLine.textContent = `inorder: [${sorted.join(', ')}]`;
  }

  function heightOf(): number {
    const nodes = model.layout();
    if (nodes.length === 0) return 0;
    return Math.max(...nodes.map((n) => n.depth)) + 1;
  }

  async function runInsert(): Promise<void> {
    if (busy) return;
    const raw = parseValue(valueInput.value);
    if (!raw) { log('Insert needs a numeric value (max 3 characters).'); return; }
    const value = Number(raw);
    if (!Number.isFinite(value)) { log('Insert needs a number.'); return; }
    setBusy(true); busy = true;
    // Walk existing path first for clarity
    const probe = model.contains(value);
    for (const v of probe.path) {
      const node = nodeEls.get(v);
      if (node) {
        node.classList.add('bg-[#fff3bf]', 'border-[#e6a700]', 'shadow-md');
        await wait(160);
        node.classList.remove('bg-[#fff3bf]', 'border-[#e6a700]', 'shadow-md');
        node.classList.add('bg-[#eaf2ff]', 'border-[#3375cb]');
      }
    }
    const result = model.insert(value);
    refresh();
    const created = nodeEls.get(value);
    if (created) {
      await animate(created, [
        { opacity: '0', transform: 'scale(0.4)' },
        { opacity: '1', transform: 'scale(1.12)' },
        { opacity: '1', transform: 'scale(1)' },
      ], 420);
      created.classList.add('bg-[#d3f4e2]', 'border-[#238265]');
      await wait(220);
      created.classList.remove('bg-[#d3f4e2]', 'border-[#238265]');
      created.classList.add('bg-[#eaf2ff]', 'border-[#3375cb]');
    }
    if (result.ok) {
      moves += result.steps;
      log(`Insert ${value}: compared ${result.path.length} nodes, cost ${result.steps} steps (O(log n) balanced)`);
    } else {
      log(`Insert ${value}: already in tree, no change`);
    }
    setBusy(false); busy = false;
  }

  async function runSearch(): Promise<void> {
    if (busy) return;
    const raw = parseValue(valueInput.value);
    if (!raw) { log('Search needs a numeric value (max 3 characters).'); return; }
    const value = Number(raw);
    if (!Number.isFinite(value)) { log('Search needs a number.'); return; }
    setBusy(true); busy = true;
    const result = model.contains(value);
    for (const v of result.path) {
      const node = nodeEls.get(v);
      if (node) {
        node.classList.add('bg-[#fff3bf]', 'border-[#e6a700]', 'shadow-md');
        await wait(200);
        if (v === value && result.found) {
          node.classList.remove('bg-[#fff3bf]', 'border-[#e6a700]');
          node.classList.add('bg-[#d3f4e2]', 'border-[#238265]');
          await wait(280);
          node.classList.remove('bg-[#d3f4e2]', 'border-[#238265]');
          node.classList.add('bg-[#eaf2ff]', 'border-[#3375cb]');
        } else {
          node.classList.remove('bg-[#fff3bf]', 'border-[#e6a700]', 'shadow-md');
        }
      }
    }
    moves += result.steps;
    if (result.found) log(`Search ${value}: found after ${result.steps} comparisons (O(log n) balanced)`);
    else log(`Search ${value}: not found after ${result.steps} comparisons (O(log n) balanced)`);
    setBusy(false); busy = false;
  }

  async function runInorder(): Promise<void> {
    if (busy) return;
    setBusy(true); busy = true;
    const sorted = model.inorder();
    for (const v of sorted) {
      const node = nodeEls.get(v);
      if (node) {
        node.classList.add('bg-[#d3f4e2]', 'border-[#238265]', 'shadow-md');
        await wait(220);
        node.classList.remove('bg-[#d3f4e2]', 'border-[#238265]', 'shadow-md');
        node.classList.add('bg-[#eaf2ff]', 'border-[#3375cb]');
      }
    }
    moves += model.size;
    log(`Inorder: visited ${sorted.length} nodes → [${sorted.join(', ')}] (O(n))`);
    setBusy(false); busy = false;
  }

  async function runReset(): Promise<void> {
    if (busy) return;
    setBusy(true); busy = true;
    model.reset(EXAMPLE);
    moves = 0;
    log(`Reset: tree from [${EXAMPLE.join(', ')}]`);
    refresh();
    setBusy(false); busy = false;
  }

  for (const [label, fn] of [
    ['Insert', runInsert],
    ['Search', runSearch],
    ['Inorder', runInorder],
    ['Reset', runReset],
  ] as const) {
    const btn = vizButton(label, fn);
    registerBtn(btn);
    controls.append(btn);
  }

  log(`Example tree from [${EXAMPLE.join(', ')}]. Insert walks left/right; Search compares along the path.`);
  refresh();
  return wrap;
}
