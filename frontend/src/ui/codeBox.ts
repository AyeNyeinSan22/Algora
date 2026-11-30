import { getPythonStatus, runPython, subscribe, type PythonStatus } from '../runner/pyRunner';

type CodeBoxOptions = { code: string; expectedOutput: string; setupCode?: string; outputLabel?: string };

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
  return 'Saved output mode';
}

export function codeBox({ code, expectedOutput, setupCode, outputLabel = 'Output' }: CodeBoxOptions): HTMLElement {
  const wrap = element('div', 'min-w-0 space-y-3 rounded-xl border border-[#dfe6ee] bg-white p-3');
  const toolbar = element('div', 'flex flex-wrap items-center gap-2');
  const run = element('button', 'rounded-lg bg-[#3375cb] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2865b2] disabled:cursor-wait disabled:opacity-60', 'Run');
  run.type = 'button';
  const reset = element('button', 'rounded-lg border border-[#dfe6ee] px-4 py-2 text-sm font-semibold text-[#61738b] hover:bg-[#f7fafc]', 'Reset');
  reset.type = 'button';
  const chip = element('span', 'rounded-full bg-[#eaf2ff] px-2.5 py-1 text-xs font-semibold text-[#3375cb]', statusText(getPythonStatus()));
  toolbar.append(run, reset, chip);

  const editor = element('textarea', 'block w-full resize-none overflow-x-auto rounded-xl bg-[#101b2b] p-4 font-mono text-xs leading-6 text-[#eaf2ff] outline-none focus:ring-2 focus:ring-[#3375cb] lg:text-sm');
  editor.value = code;
  editor.maxLength = 5000;
  editor.spellcheck = false;
  editor.setAttribute('aria-label', 'Editable Python code');
  // Auto-grow up to ~18 lines then scroll
  const LINE_H = 24; // px per line (leading-6 = 1.5rem = 24px)
  const PADDING = 32; // p-4 top+bottom
  const MAX_LINES = 18;
  function resizeEditor(): void {
    editor.style.height = '0';
    const natural = editor.scrollHeight;
    const max = MAX_LINES * LINE_H + PADDING;
    editor.style.height = `${Math.min(natural, max)}px`;
    editor.style.overflowY = natural > max ? 'auto' : 'hidden';
  }
  editor.addEventListener('input', resizeEditor);
  // Initial sizing after mount
  window.requestAnimationFrame(resizeEditor);

  // Output panel — always shows saved output; run result appears below after first run
  const panel = element('section', 'min-w-0 space-y-2 rounded-xl bg-[#f7fafc] p-3');

  // Saved output row — always visible
  const savedHeading = element('div', 'flex items-center justify-between gap-2');
  savedHeading.append(element('h5', 'text-xs font-bold uppercase tracking-wide text-[#172b45]', outputLabel === 'Output' ? 'Saved output' : outputLabel));
  const savedPre = element('pre', 'max-w-full overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#101b2b] p-3 font-mono text-xs leading-5 text-[#eaf2ff] lg:text-sm');
  savedPre.textContent = expectedOutput;
  panel.append(savedHeading, savedPre);

  // Run result row — hidden until first run
  const runRow = element('div', 'hidden space-y-1');
  const runHeading = element('div', 'flex items-center justify-between gap-2');
  runHeading.append(element('h5', 'text-xs font-bold uppercase tracking-wide text-[#172b45]', 'Your output'));
  const resultLabel = element('span', 'text-xs font-semibold text-[#61738b]');
  runHeading.append(resultLabel);
  const runPre = element('pre', 'max-w-full overflow-x-auto whitespace-pre-wrap rounded-lg bg-[#101b2b] p-3 font-mono text-xs leading-5 text-[#eaf2ff] lg:text-sm');
  runRow.append(runHeading, runPre);
  panel.append(runRow);

  // Notice (saved-output fallback warning)
  const notice = element('p', 'hidden text-xs font-semibold text-[#826018]');
  panel.append(notice);

  wrap.append(toolbar, editor, panel);

  let busy = false;
  let unsubscribe = (): void => {};
  unsubscribe = subscribe((status) => {
    if (!wrap.isConnected) { unsubscribe(); return; }
    chip.textContent = statusText(status);
  });

  reset.addEventListener('click', () => {
    editor.value = code;
    resizeEditor();
    runRow.classList.add('hidden');
    runPre.textContent = '';
    resultLabel.textContent = '';
    notice.textContent = '';
    notice.classList.add('hidden');
    // Restore saved pre in case it was replaced
    savedPre.textContent = expectedOutput;
  });

  run.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    run.disabled = true;
    run.textContent = 'Running…';
    notice.classList.add('hidden');
    try {
      const edited = editor.value !== code;
      const source = setupCode ? `${setupCode}\n${editor.value}` : editor.value;
      const result = await runPython(source);
      if (result.source === 'saved') {
        // Python unavailable — show notice below saved output
        notice.textContent = 'Python could not load, so this is the saved output.';
        notice.classList.remove('hidden');
        runRow.classList.add('hidden');
        return;
      }
      const out = `${result.output}${result.error ? `${result.output && !result.output.endsWith('\n') ? '\n' : ''}${result.error}` : ''}`;
      runPre.textContent = out;
      if (edited) {
        resultLabel.textContent = 'Your own code';
        resultLabel.className = 'text-xs font-semibold text-[#61738b]';
      } else if (result.output === expectedOutput) {
        resultLabel.textContent = 'Matches the saved output';
        resultLabel.className = 'text-xs font-semibold text-[#238265]';
      } else {
        resultLabel.textContent = 'Output differs from the saved output';
        resultLabel.className = 'text-xs font-semibold text-[#c0392b]';
      }
      runRow.classList.remove('hidden');
    } catch (error) {
      runPre.textContent = error instanceof Error ? error.message : String(error);
      resultLabel.textContent = 'Run unavailable';
      resultLabel.className = 'text-xs font-semibold text-[#c0392b]';
      runRow.classList.remove('hidden');
    } finally {
      busy = false;
      run.disabled = false;
      run.textContent = 'Run';
    }
  });

  return wrap;
}
