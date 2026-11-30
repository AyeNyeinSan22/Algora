import { getPlaygroundDraft, setPlaygroundDraft } from '../data/playgroundStore';
import { PLAYGROUND_STARTERS } from '../data/playgroundStarters';
import { cancelPython, getPythonStatus, runPython, subscribe, type PythonStatus } from '../runner/pyRunner';

type PlaygroundOptions = { topicSlug: string; setupCode?: string };

function element<K extends keyof HTMLElementTagNameMap>(tag: K, classes = '', text?: string): HTMLElementTagNameMap[K] {
  const value = document.createElement(tag);
  if (classes) value.className = classes;
  if (text !== undefined) value.textContent = text;
  return value;
}

function statusText(status: PythonStatus): string {
  if (status === 'idle') return 'Python idle';
  if (status === 'loading') return 'Python loading';
  if (status === 'ready') return 'Python ready';
  if (status === 'running') return 'Running';
  return 'Python unavailable';
}

function replaceSelection(editor: HTMLTextAreaElement, text: string): void {
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  editor.setRangeText(text, start, end, 'end');
  editor.dispatchEvent(new Event('input', { bubbles: true }));
}

function studentError(error: string, setupCode: string | undefined): string {
  const lines = error.split('\n').map((line) => line.trim()).filter(Boolean);
  const frameLines = lines
    .filter((line) => /File ["'].*["'], line \d+/.test(line) && !/pyodide|\.wasm|\.asm\./i.test(line))
    .map((line) => Number(line.match(/line (\d+)/)?.[1] ?? 0));
  const setupLineCount = setupCode ? setupCode.split('\n').length : 0;
  const studentLine = frameLines.map((line) => line - setupLineCount).filter((line) => line > 0).at(-1);
  const message = [...lines].reverse().find((line) => !/^Traceback/.test(line) && !/^File ["']/.test(line) && !/pyodide|\.wasm|\.asm\./i.test(line));
  if (!message) return 'Python stopped with an error.';
  return studentLine ? `Line ${studentLine}: ${message}` : message;
}

export function playground({ topicSlug, setupCode }: PlaygroundOptions): HTMLElement {
  const starter = PLAYGROUND_STARTERS[topicSlug] ?? '# Write Python code\nprint("Hello, world!")';
  const wrap = element('section', 'space-y-4');
  wrap.append(element('p', 'rounded-xl border border-[#f2d99a] bg-[#fff7d7] p-3 text-sm font-medium text-[#624c15]', 'Your practice code is saved in this browser for this topic. It stays on this device and is not sent to the backend. Use Clear to remove the code.'));

  if (setupCode) {
    const details = element('details', 'rounded-xl border border-[#dfe6ee] p-4');
    details.append(element('summary', 'cursor-pointer font-semibold text-[#172b45]', 'Starter classes'));
    const pre = element('pre', 'mt-3 max-h-64 max-w-full overflow-auto rounded-xl bg-[#101b2b] p-4 font-mono text-xs leading-6 text-[#eaf2ff] lg:text-sm');
    pre.textContent = setupCode;
    details.append(pre);
    wrap.append(details);
  }

  const layout = element('div', 'grid min-w-0 gap-4 xl:grid-cols-2');
  const editorPanel = element('div', 'min-w-0 space-y-3');
  const editor = element('textarea', 'block min-h-[22rem] w-full resize-y rounded-xl bg-[#101b2b] p-4 font-mono text-sm leading-6 text-[#eaf2ff] outline-none focus:ring-2 focus:ring-[#3375cb] lg:text-base');
  editor.value = getPlaygroundDraft(topicSlug, starter);
  editor.maxLength = 10000;
  editor.spellcheck = false;
  editor.setAttribute('aria-label', 'Playground Python editor');
  editor.dataset.playgroundEditor = 'true';

  const counters = element('div', 'flex flex-wrap justify-between gap-2 text-xs font-medium text-[#61738b]');
  const lineCounter = element('span');
  const charCounter = element('span');
  counters.append(lineCounter, charCounter);
  const hint = element('p', 'text-xs text-[#61738b]', 'Press Esc, then Tab to leave the editor');
  const controls = element('div', 'flex flex-wrap items-center gap-2');
  const run = element('button', 'rounded-lg bg-[#3375cb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2865b2] disabled:cursor-wait disabled:opacity-60', 'Run');
  const stop = element('button', 'rounded-lg border border-[#dfe6ee] px-4 py-2 text-sm font-semibold text-[#9f3d45] hover:bg-[#fff1f0] disabled:opacity-50', 'Stop');
  const reset = element('button', 'rounded-lg border border-[#dfe6ee] px-4 py-2 text-sm font-semibold text-[#61738b] hover:bg-[#f7fafc]', 'Reset to starter');
  const clear = element('button', 'rounded-lg border border-[#dfe6ee] px-4 py-2 text-sm font-semibold text-[#61738b] hover:bg-[#f7fafc]', 'Clear');
  const copy = element('button', 'rounded-lg border border-[#dfe6ee] px-4 py-2 text-sm font-semibold text-[#61738b] hover:bg-[#f7fafc]', 'Copy code');
  const status = element('span', 'rounded-full bg-[#eaf2ff] px-2.5 py-1 text-xs font-semibold text-[#3375cb]', statusText(getPythonStatus()));
  const copied = element('span', 'min-h-5 text-xs font-semibold text-[#61738b]', '');
  for (const button of [run, stop, reset, clear, copy]) button.type = 'button';
  stop.disabled = true;
  controls.append(run, stop, reset, clear, copy, status);
  editorPanel.append(editor, counters, hint, controls, copied);

  const outputPanel = element('section', 'min-w-0 space-y-3');
  const outputHeading = element('div', 'flex flex-wrap items-center justify-between gap-2');
  outputHeading.append(element('h3', 'text-sm font-bold uppercase tracking-wide text-[#172b45]', 'Output'));
  const duration = element('span', 'text-xs font-semibold text-[#61738b]', '');
  outputHeading.append(duration);
  const output = element('pre', 'min-h-[22rem] max-h-[34rem] max-w-full overflow-auto whitespace-pre-wrap rounded-xl bg-[#101b2b] p-4 font-mono text-xs leading-5 text-[#eaf2ff] lg:text-sm');
  output.textContent = '';
  const errorBox = element('div', 'hidden rounded-xl border border-[#e3b7b4] bg-[#fff4f2] p-3 text-sm text-[#742f2c]');
  errorBox.setAttribute('role', 'alert');
  errorBox.append(element('h3', 'font-bold', '⚠ Error'));
  const errorText = element('pre', 'mt-2 whitespace-pre-wrap font-mono text-xs leading-5');
  errorBox.append(errorText);
  outputPanel.append(outputHeading, output, errorBox);
  layout.append(editorPanel, outputPanel);
  wrap.append(layout);

  const updateCounters = (): void => {
    const lineCount = editor.value.split('\n').length;
    lineCounter.textContent = `${lineCount} ${lineCount === 1 ? 'line' : 'lines'}`;
    charCounter.textContent = `${editor.value.length}/10000 characters`;
    setPlaygroundDraft(topicSlug, editor.value);
  };
  updateCounters();
  editor.addEventListener('input', updateCounters);

  let leaveWithTab = false;
  editor.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      leaveWithTab = true;
      event.stopPropagation();
      return;
    }
    if (event.key !== 'Tab') {
      leaveWithTab = false;
      return;
    }
    if (leaveWithTab) {
      leaveWithTab = false;
      return;
    }
    event.preventDefault();
    if (event.shiftKey) {
      const start = editor.selectionStart;
      const lineStart = editor.value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const line = editor.value.slice(lineStart, start);
      const count = Math.min(4, line.match(/^ {1,4}/)?.[0].length ?? 0);
      if (count) {
        editor.setRangeText('', lineStart, lineStart + count, 'preserve');
        editor.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    replaceSelection(editor, '    ');
  });
  editor.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const start = editor.selectionStart;
    const lineStart = editor.value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEndValue = editor.value.indexOf('\n', start);
    const lineEnd = lineEndValue < 0 ? editor.value.length : lineEndValue;
    const linePrefix = editor.value.slice(lineStart, start);
    const indent = linePrefix.match(/^\s*/)?.[0] ?? '';
    const currentLine = editor.value.slice(lineStart, lineEnd).trimEnd();
    replaceSelection(editor, `\n${indent}${currentLine.endsWith(':') ? '    ' : ''}`);
  });

  let running = false;
  let unsubscribe = (): void => {};
  unsubscribe = subscribe((nextStatus) => {
    if (!wrap.isConnected) {
      unsubscribe();
      return;
    }
    status.textContent = statusText(nextStatus);
    stop.disabled = !running;
  });

  const clearOutput = (): void => {
    output.textContent = '';
    errorText.textContent = '';
    errorBox.classList.add('hidden');
    duration.textContent = '';
  };
  const restoreStarter = (): void => {
    editor.value = starter;
    updateCounters();
    clearOutput();
  };

  editor.addEventListener('input', () => { copied.textContent = ''; });
  reset.addEventListener('click', restoreStarter);
  clear.addEventListener('click', () => {
    editor.value = '';
    updateCounters();
    clearOutput();
    editor.focus();
  });
  copy.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(editor.value);
      copied.textContent = 'Code copied to clipboard.';
    } catch {
      editor.focus();
      editor.select();
      copied.textContent = 'Clipboard unavailable. Code selected—press Ctrl/Cmd+C to copy.';
    }
  });
  run.addEventListener('click', () => { void execute(); });
  editor.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      void execute();
    }
  });
  stop.addEventListener('click', () => cancelPython());

  async function execute(): Promise<void> {
    if (running) return;
    running = true;
    run.disabled = true;
    run.textContent = 'Running…';
    stop.disabled = false;
    clearOutput();
    const started = performance.now();
    const code = setupCode ? `${setupCode}\n${editor.value}` : editor.value;
    try {
      const result = await runPython(code, { timeoutMs: 5000, maxOutputChars: 20000 });
      duration.textContent = `${Math.round(performance.now() - started)} ms`;
      if (result.source === 'saved') {
        errorText.textContent = 'Python could not load. The playground needs it to run your code.';
        errorBox.classList.remove('hidden');
        return;
      }
      output.textContent = result.output;
      if (result.error) {
        errorText.textContent = studentError(result.error, setupCode);
        errorBox.classList.remove('hidden');
      }
    } catch (error) {
      duration.textContent = `${Math.round(performance.now() - started)} ms`;
      errorText.textContent = error instanceof Error ? error.message : String(error);
      errorBox.classList.remove('hidden');
    } finally {
      running = false;
      run.disabled = false;
      run.textContent = 'Run';
      stop.disabled = true;
    }
  }

  return wrap;
}
