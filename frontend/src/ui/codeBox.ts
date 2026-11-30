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

  const editor = element('textarea', 'block min-h-36 w-full resize-y overflow-x-auto rounded-xl bg-[#101b2b] p-4 font-mono text-xs leading-6 text-[#eaf2ff] outline-none focus:ring-2 focus:ring-[#3375cb] lg:text-sm');
  editor.value = code;
  editor.maxLength = 5000;
  editor.spellcheck = false;
  editor.setAttribute('aria-label', 'Editable Python code');

  const panel = element('section', 'min-w-0 rounded-xl bg-[#f7fafc] p-3');
  const heading = element('div', 'mb-2 flex flex-wrap items-center justify-between gap-2');
  heading.append(element('h5', 'text-xs font-bold uppercase tracking-wide text-[#172b45]', outputLabel));
  const resultLabel = element('span', 'text-xs font-semibold text-[#61738b]', 'Not run yet');
  heading.append(resultLabel);
  const output = element('pre', 'max-h-64 max-w-full overflow-auto whitespace-pre-wrap rounded-lg bg-[#101b2b] p-3 font-mono text-xs leading-5 text-[#eaf2ff] lg:text-sm');
  output.textContent = '';
  const notice = element('p', 'hidden mt-2 text-xs font-semibold text-[#826018]');
  panel.append(heading, output, notice);
  wrap.append(toolbar, editor, panel);

  let busy = false;
  let unsubscribe = (): void => {};
  unsubscribe = subscribe((status) => {
    if (!wrap.isConnected) {
      unsubscribe();
      return;
    }
    chip.textContent = statusText(status);
  });

  reset.addEventListener('click', () => {
    editor.value = code;
    resultLabel.textContent = 'Not run yet';
    output.textContent = '';
    notice.textContent = '';
    notice.classList.add('hidden');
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
        output.textContent = expectedOutput;
        notice.textContent = 'Python could not load, so this is the saved output.';
        notice.classList.remove('hidden');
        resultLabel.textContent = 'Saved output';
        return;
      }
      output.textContent = `${result.output}${result.error ? `${result.output && !result.output.endsWith('\n') ? '\n' : ''}${result.error}` : ''}`;
      if (edited) resultLabel.textContent = 'Your own code';
      else resultLabel.textContent = result.output === expectedOutput ? 'Matches the saved output' : 'Output differs from the saved output';
    } catch (error) {
      resultLabel.textContent = 'Run unavailable';
      output.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      busy = false;
      run.disabled = false;
      run.textContent = 'Run';
    }
  });

  return wrap;
}
