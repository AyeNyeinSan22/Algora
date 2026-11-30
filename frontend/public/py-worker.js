const PYODIDE_VERSION = '0.26.4';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

let pyodide = null;
let outputText = '';
let outputLimit = 20000;
let outputWasCut = false;

function capture(line) {
  if (outputWasCut) return;
  const next = `${line}\n`;
  if (outputText.length + next.length <= outputLimit) {
    outputText += next;
    return;
  }
  outputText += next.slice(0, Math.max(0, outputLimit - outputText.length));
  outputText += `${outputText.endsWith('\n') ? '' : '\n'}Output cut: too long`;
  outputWasCut = true;
}

async function initialize() {
  try {
    self.postMessage({ type: 'status', status: 'loading' });
    importScripts(`${PYODIDE_BASE}pyodide.js`);
    pyodide = await loadPyodide({ indexURL: PYODIDE_BASE });
    pyodide.setStdout({ batched: capture });
    pyodide.setStderr({ batched: capture });
    self.postMessage({ type: 'status', status: 'ready' });
  } catch (error) {
    self.postMessage({ type: 'status', status: 'failed', error: String(error) });
  }
}

self.onmessage = async (event) => {
  const request = event.data;
  if (!request || typeof request.id !== 'number' || typeof request.code !== 'string') return;
  if (!pyodide) {
    self.postMessage({ id: request.id, output: '', error: 'Python is not ready' });
    return;
  }

  outputText = '';
  outputWasCut = false;
  outputLimit = Number.isFinite(request.maxOutputChars) ? Math.max(0, request.maxOutputChars) : 20000;
  let errorText;
  const globals = pyodide.globals.get('dict')();
  try {
    pyodide.runPython('def input(*args):\n    raise RuntimeError("input() is not available here. Put your test data directly in the code.")', { globals });
    pyodide.runPython(request.code, { globals });
  } catch (error) {
    errorText = error instanceof Error ? error.message : String(error);
  } finally {
    globals.destroy();
  }

  self.postMessage(errorText === undefined
    ? { id: request.id, output: outputText }
    : { id: request.id, output: outputText, error: errorText });
};

void initialize();
