import { RingQueue } from '../ds/RingQueue';

export type RunResult = { output: string; error?: string; source: 'python' | 'saved' };
export type PythonStatus = 'idle' | 'loading' | 'ready' | 'running' | 'failed';

type PendingRun = {
  id: number;
  code: string;
  timeoutMs: number;
  maxOutputChars: number;
  resolve: (result: RunResult) => void;
};
type WorkerStatusMessage = { type: 'status'; status: 'loading' | 'ready' | 'failed'; error?: string };
type WorkerResultMessage = { id: number; output: string; error?: string };
type WorkerMessage = WorkerStatusMessage | WorkerResultMessage;

const pendingRuns = new RingQueue<PendingRun>(10);
const listeners = new Set<(status: PythonStatus) => void>();
let worker: Worker | null = null;
let activeRun: PendingRun | null = null;
let status: PythonStatus = 'idle';
let nextId = 1;
let runTimer = 0;

export type RunOptions = { timeoutMs?: number; maxOutputChars?: number };

function setStatus(next: PythonStatus): void {
  status = next;
  for (const listener of listeners) listener(status);
}

function createWorker(): Worker {
  const instance = new Worker(`${import.meta.env.BASE_URL}py-worker.js`);
  instance.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    if ('type' in message) {
      if (message.status === 'ready') setStatus('ready');
      if (message.status === 'loading') setStatus('loading');
      if (message.status === 'failed') failWorker(instance, message.error ?? 'Python could not load');
      if (message.status === 'ready') runNext();
      return;
    }
    if (!activeRun || message.id !== activeRun.id) return;
    window.clearTimeout(runTimer);
    const finished = activeRun;
    activeRun = null;
    finished.resolve({ output: message.output, ...(message.error ? { error: message.error } : {}), source: 'python' });
    setStatus('ready');
    runNext();
  });
  instance.addEventListener('error', () => failWorker(instance, 'Python worker failed'));
  return instance;
}

function failWorker(instance: Worker, reason: string): void {
  if (worker !== instance) return;
  worker.terminate();
  worker = null;
  window.clearTimeout(runTimer);
  if (activeRun) {
    activeRun.resolve({ output: '', error: reason, source: 'saved' });
    activeRun = null;
  }
  let pending = pendingRuns.dequeue();
  while (pending) {
    pending.resolve({ output: '', error: reason, source: 'saved' });
    pending = pendingRuns.dequeue();
  }
  setStatus('failed');
}

export function preloadPython(): void {
  if (worker || status === 'failed') return;
  setStatus('loading');
  worker = createWorker();
}

export function getPythonStatus(): PythonStatus { return status; }

export function subscribe(listener: (status: PythonStatus) => void): () => void {
  listeners.add(listener);
  listener(status);
  return () => listeners.delete(listener);
}

export function runPython(code: string, options: RunOptions = {}): Promise<RunResult> {
  if (status === 'failed') return Promise.resolve({ output: '', error: 'Python could not load', source: 'saved' });
  preloadPython();
  return new Promise((resolve, reject) => {
    const request: PendingRun = {
      id: nextId++,
      code,
      timeoutMs: options.timeoutMs ?? 5000,
      maxOutputChars: options.maxOutputChars ?? 20000,
      resolve,
    };
    if (!pendingRuns.enqueue(request)) {
      reject(new Error('Too many runs waiting, try again'));
      return;
    }
    runNext();
  });
}

export function cancelPython(): void {
  if (!worker || (!activeRun && pendingRuns.empty)) return;
  worker.terminate();
  worker = null;
  window.clearTimeout(runTimer);
  if (activeRun) {
    activeRun.resolve({ output: '', error: 'Stopped by you', source: 'python' });
    activeRun = null;
  }
  let pending = pendingRuns.dequeue();
  while (pending) {
    pending.resolve({ output: '', error: 'Stopped by you', source: 'python' });
    pending = pendingRuns.dequeue();
  }
  setStatus('loading');
  worker = createWorker();
}

function runNext(): void {
  if (activeRun || status !== 'ready' || !worker) return;
  const request = pendingRuns.dequeue();
  if (!request) return;
  activeRun = request;
  setStatus('running');
  runTimer = window.setTimeout(() => {
    if (!activeRun) return;
    const timedOut = activeRun;
    activeRun = null;
    worker?.terminate();
    worker = null;
    timedOut.resolve({
      output: '',
      error: 'Stopped: your code ran for more than 5 seconds (maybe an infinite loop)',
      source: 'python',
    });
    setStatus('loading');
    worker = createWorker();
  }, request.timeoutMs);
  worker.postMessage({ id: request.id, code: request.code, maxOutputChars: request.maxOutputChars });
}
