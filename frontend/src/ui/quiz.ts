// Owner: Fhil
// The quiz students play: pick a topic (or a mix of all topics), answer the questions, submit, and see the
// results with explanations. The server grades the answers and adds the points, so the browser never knows
// the correct answers until after submitting. Every screen is shown in the shared modal (./modal).
import { ApiError, getMixedQuestions, getQuestions, getTopics, request, submitQuiz } from '../api';
import type { QuizQuestion, SubmitRequest, SubmitResponse, Topic } from '../types';
import { closeModal, showModal } from './modal';
import { playError, playSuccess } from '../game/sound';

export type QuizOptions = {
  /** Called with the student's new points total after a quiz, so the points HUD can refresh. */
  onPointsChange?: (totalPoints: number) => void;
};

type Source = { kind: 'topic'; topic: Topic } | { kind: 'mixed' };

const QUIZ_SIZE = 20;
const POINTS_PER_CORRECT = 10;
const LETTERS = 'ABCDEF';

// ---------- Small DOM helpers (text is always set with textContent, never innerHTML) ----------
const BTN = 'w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-left hover:bg-slate-50 disabled:opacity-50';
const BTN_SELECTED = 'w-full rounded-lg border-2 border-blue-600 bg-blue-50 px-4 py-2 text-left font-medium';
const BTN_PRIMARY = 'w-full rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50';
const BTN_QUIET = 'rounded-lg border border-slate-300 bg-white px-4 py-2 hover:bg-slate-50 disabled:opacity-50';

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function button(label: string, onClick: () => void | Promise<void>, className = BTN): HTMLButtonElement {
  const b = h('button', className, label);
  b.type = 'button';
  b.addEventListener('click', () => { void onClick(); });
  return b;
}

function messageOf(err: unknown): string {
  if (err instanceof ApiError && err.status === 401) return 'Please log in to play the quiz.';
  return err instanceof Error ? err.message : String(err);
}

/** 75000 ms -> "1:15" */
function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function trailDotClass(answered: boolean, isCurrent: boolean): string {
  const fill = answered ? 'bg-blue-600' : 'bg-slate-300 hover:bg-slate-400';
  return `size-3.5 rounded-full ${fill} ${isCurrent ? 'ring-2 ring-blue-300 ring-offset-1' : ''}`;
}

/** Longest run of correct answers in a row, e.g. [✓, ✓, ✗, ✓] -> 2. Single pass, O(n). */
function bestStreak(correct: boolean[]): number {
  let best = 0;
  let run = 0;
  for (const c of correct) {
    run = c ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

// ---------- Leaderboard API (kept here, like quizAdmin.ts does, so the shared api.ts and types.ts stay unchanged) ----------
type LeaderboardEntry = { rank: number; userId: number; username: string; score: number };
type Leaderboard = { top: LeaderboardEntry[]; me: LeaderboardEntry | null };
const getLeaderboard = (): Promise<Leaderboard> => request<Leaderboard>('GET', '/api/quiz/leaderboard');

// ---------- The quiz ----------
export function startQuiz(options: QuizOptions = {}): void {
  // The modal has no "closed" callback, so every screen is a fresh element and "still open" means
  // "that element is still in the page". Screens that finish loading check this before drawing, so a
  // student who pressed Close while waiting does not get the quiz popping back up.
  let current: HTMLElement | null = null;

  /** Show a screen in the shared modal. Returns the screen's element, to check later with .isConnected. */
  function render(title: string, ...nodes: Node[]): HTMLElement {
    const screen = h('div', 'max-h-[60vh] space-y-4 overflow-y-auto pr-1', ...nodes);
    current = screen;
    showModal(title, screen);
    return screen;
  }

  // While the quiz is open, keep key presses away from the game so the character doesn't walk around behind it.
  const guardKeys = (event: KeyboardEvent): void => {
    if (!current?.isConnected) { // the quiz was closed: stop guarding and let this key through
      window.removeEventListener('keydown', guardKeys, true);
      return;
    }
    if (event.key === 'Escape') closeModal();
    event.stopPropagation();
  };

  const showError = (err: unknown, retry: () => void, retryLabel = 'Try again') =>
    render(
      'Blackboard',
      h('p', 'text-red-600', messageOf(err)),
      button(retryLabel, retry, BTN_PRIMARY),
      button('Back to topics', () => { void showTopics(); }),
    );

  // ----- Screen 1: topic list and Start Quiz -----
  async function showTopics(): Promise<void> {
    const loading = render('Blackboard', h('p', 'text-slate-500', 'Loading topics…'));
    try {
      const topics = await getTopics();
      if (!loading.isConnected) return;
      let selected: Source | null = null;
      const list = h('div', 'space-y-2');
      const start = button('Start Quiz', () => { if (selected) void begin(selected); }, BTN_PRIMARY);
      start.disabled = true;

      const choices: Array<{ label: string; source: Source }> = [
        { label: 'Mix of all topics', source: { kind: 'mixed' } },
        ...topics.map((t) => ({
          label: t.ownerId === null ? t.title : `${t.title} (my quiz)`,
          source: { kind: 'topic', topic: t } as Source,
        })),
      ];
      const buttons = choices.map((choice) => {
        const b = button(choice.label, () => {
          selected = choice.source;
          buttons.forEach((other) => { other.className = other === b ? BTN_SELECTED : BTN; });
          start.disabled = false;
        });
        list.append(b);
        return b;
      });

      render(
        'Blackboard',
        h('p', 'text-sm text-slate-600',
          `Choose a topic, then press Start Quiz. A quiz has up to ${QUIZ_SIZE} questions. ` +
          `Each correct answer earns ${POINTS_PER_CORRECT} points, once per question. ` +
          'You will see the right answers and explanations after you submit.'),
        list,
        start,
        button('Leaderboard', () => { void showLeaderboard(); }, BTN_QUIET),
      );
    } catch (err) {
      if (loading.isConnected) showError(err, () => { void showTopics(); });
    }
  }

  // ----- Load the questions -----
  async function begin(source: Source): Promise<void> {
    const loading = render('Blackboard', h('p', 'text-slate-500', 'Getting your questions…'));
    try {
      const questions = source.kind === 'mixed' ? await getMixedQuestions() : await getQuestions(source.topic.id);
      if (!loading.isConnected) return;
      if (questions.length === 0) {
        render(
          'Blackboard',
          h('p', '', 'There are no questions in this topic yet. Try another topic.'),
          button('Back to topics', () => { void showTopics(); }, BTN_PRIMARY),
        );
        return;
      }
      const answers: Array<number | null> = questions.map(() => null);
      startClock();
      showQuestion(source, questions, answers, 0);
    } catch (err) {
      if (loading.isConnected) showError(err, () => { void begin(source); });
    }
  }

  // ----- Stopwatch: shows how long the current quiz has taken -----
  let startedAt = 0;
  let finishedMs = 0;
  let clock: HTMLElement | null = null; // the stopwatch label on the question screen that is showing now
  let ticker: number | undefined;

  function startClock(): void {
    startedAt = Date.now();
    finishedMs = 0;
    window.clearInterval(ticker);
    ticker = window.setInterval(() => {
      if (!current?.isConnected) { window.clearInterval(ticker); return; } // quiz was closed
      if (clock) clock.textContent = `⏱ ${formatTime(Date.now() - startedAt)}`;
    }, 1000);
  }

  function stopClock(): void {
    window.clearInterval(ticker);
    finishedMs = Date.now() - startedAt;
  }

  // ----- Screen 2: one question at a time -----
  function showQuestion(source: Source, questions: QuizQuestion[], answers: Array<number | null>, index: number): void {
    const q = questions[index];
    const last = index === questions.length - 1;
    const answeredCount = () => answers.filter((a) => a !== null).length;
    const next = button(last ? 'Submit answers' : 'Next', () => {
      if (!last) { showQuestion(source, questions, answers, index + 1); return; }
      const missing = answers.findIndex((a) => a === null);
      if (missing !== -1) { showQuestion(source, questions, answers, missing); return; } // skipped one via the trail
      void submit(source, questions, answers);
    }, BTN_PRIMARY);
    next.disabled = answers[index] === null;

    // Progress trail: one dot per question. Filled = answered, ringed = this question. Click a dot to jump to it.
    const dots = questions.map((_, i) => {
      const dot = h('button', trailDotClass(answers[i] !== null, i === index));
      dot.type = 'button';
      dot.title = `Question ${i + 1}`;
      dot.setAttribute('aria-label', `Go to question ${i + 1}`);
      dot.addEventListener('click', () => showQuestion(source, questions, answers, i));
      return dot;
    });
    const answeredLabel = h('span', '', `${answeredCount()} of ${questions.length} answered`);

    const optionButtons = q.options.map((text, i) =>
      button(`${LETTERS[i]}. ${text}`, () => {
        answers[index] = i;
        optionButtons.forEach((other, j) => { other.className = j === i ? BTN_SELECTED : BTN; });
        dots[index].className = trailDotClass(true, true);
        answeredLabel.textContent = `${answeredCount()} of ${questions.length} answered`;
        next.disabled = false;
      }, answers[index] === i ? BTN_SELECTED : BTN));

    const short = questions.length < QUIZ_SIZE
      ? [h('p', 'text-sm text-amber-700', `This quiz has ${questions.length} questions because there are not ${QUIZ_SIZE} yet.`)]
      : [];
    clock = h('span', 'font-mono', `⏱ ${formatTime(Date.now() - startedAt)}`);

    render(
      'Blackboard',
      h('div', 'flex flex-wrap gap-1.5', ...dots),
      h('div', 'flex items-center justify-between text-sm text-slate-600',
        h('span', '', `Question ${index + 1} of ${questions.length}`), answeredLabel, clock),
      ...(index === 0 ? short : []),
      h('p', 'text-lg font-semibold', q.text),
      h('div', 'space-y-2', ...optionButtons),
      h('div', 'flex gap-2',
        ...(index > 0 ? [button('Back', () => showQuestion(source, questions, answers, index - 1), BTN_QUIET)] : []),
        next),
    );
  }

  // ----- Submit: the server checks the answers and adds the points -----
  async function submit(source: Source, questions: QuizQuestion[], answers: Array<number | null>): Promise<void> {
    if (finishedMs === 0) stopClock(); // a retry after an error keeps the first finish time
    const loading = render('Blackboard', h('p', 'text-slate-500', 'Checking your answers…'));
    const body: SubmitRequest = {
      ...(source.kind === 'mixed' ? { mixed: true } : { topicId: source.topic.id }),
      answers: questions.map((q, i) => ({ questionId: q.id, answerIndex: answers[i] ?? 0 })),
    };
    try {
      const result = await submitQuiz(body);
      // The points are already saved, so refresh the HUD even if the student closed the modal meanwhile.
      options.onPointsChange?.(result.totalPoints);
      window.dispatchEvent(new CustomEvent('points-changed', { detail: { points: result.totalPoints } }));
      if (result.correctCount > 0) playSuccess();
      else playError();
      if (loading.isConnected) showResults(questions, answers, result);
    } catch (err) {
      playError();
      // Safe to retry: the server never pays a question twice.
      if (loading.isConnected) showError(err, () => { void submit(source, questions, answers); }, 'Try submitting again');
    }
  }

  // ----- Screen 3: results with explanations -----
  function showResults(questions: QuizQuestion[], answers: Array<number | null>, result: SubmitResponse): void {
    const byId = new Map(result.results.map((r) => [r.questionId, r]));
    const review = questions.map((q, i) => {
      const r = byId.get(q.id);
      const mine = answers[i] ?? 0;
      const correct = r?.correct === true;
      const card = h('div', `rounded-lg border p-3 text-sm ${correct ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}`,
        h('p', 'font-semibold', `${correct ? '✓' : '✗'} ${i + 1}. ${q.text}`),
        h('p', '', `Your answer: ${q.options[mine]}`),
      );
      if (r && !correct) card.append(h('p', 'font-medium', `Correct answer: ${q.options[r.correctIndex]}`));
      if (r) card.append(h('p', 'mt-1 italic text-slate-600', r.explanation));
      return card;
    });

    const pointsLine = result.pointsEnabled
      ? `+${result.pointsEarned} points. Your total is ${result.totalPoints}.`
      : 'Practice quiz: your own quizzes do not earn points.';
    const repeatNote = result.pointsEnabled && result.correctCount * POINTS_PER_CORRECT > result.pointsEarned
      ? [h('p', 'text-sm text-slate-600', 'You only earn points the first time you answer each question correctly.')]
      : [];

    const streak = bestStreak(questions.map((q) => byId.get(q.id)?.correct === true));
    const stat = (label: string, value: string) =>
      h('div', 'rounded-lg bg-slate-100 px-3 py-2 text-center',
        h('p', 'text-xs text-slate-500', label), h('p', 'text-lg font-semibold', value));

    render(
      'Results',
      h('p', 'text-3xl font-bold text-blue-700', `${result.correctCount} of ${result.totalQuestions} correct`),
      h('div', 'grid grid-cols-2 gap-2',
        stat('Time', formatTime(finishedMs)),
        stat('Best streak', `${streak} in a row`)),
      h('p', 'font-medium', pointsLine),
      ...repeatNote,
      h('div', 'space-y-2', ...review),
      h('div', 'flex gap-2',
        button('Try another topic', () => { void showTopics(); }, BTN_QUIET),
        button('Leaderboard', () => { void showLeaderboard(); }, BTN_QUIET)),
    );
  }

  // ----- Screen 4: leaderboard of quiz points -----
  async function showLeaderboard(): Promise<void> {
    const loading = render('Leaderboard', h('p', 'text-slate-500', 'Loading the leaderboard…'));
    try {
      const board = await getLeaderboard();
      if (!loading.isConnected) return;
      const back = button('Back to topics', () => { void showTopics(); }, BTN_PRIMARY);
      const intro = h('p', 'text-sm text-slate-600',
        `Ranked by quiz points: ${POINTS_PER_CORRECT} for each different question answered correctly. ` +
        'Ties go to whoever reached the score first.');
      if (board.top.length === 0) {
        render('Leaderboard', intro, h('p', 'font-medium', 'No scores yet. Finish a quiz to be the first on the board!'), back);
        return;
      }
      const rows = board.top.map((e) => {
        const mine = board.me?.userId === e.userId;
        return h('li', `flex items-center gap-3 rounded-lg px-3 py-2 ${mine ? 'bg-blue-50 font-semibold' : 'bg-slate-50'}`,
          h('span', 'w-10 text-slate-500', `#${e.rank}`),
          h('span', 'flex-1 truncate', mine ? `${e.username} (you)` : e.username),
          h('span', 'font-mono', `${e.score} pts`));
      });
      const meLine = board.me && !board.top.some((e) => e.userId === board.me?.userId)
        ? [h('p', 'text-sm font-medium', `You are #${board.me.rank} with ${board.me.score} points.`)]
        : board.me ? [] : [h('p', 'text-sm text-slate-600', 'You are not on the board yet. Answer a question correctly to join.')];
      render('Leaderboard', intro, h('ol', 'space-y-1', ...rows), ...meLine, back);
    } catch (err) {
      if (loading.isConnected) showError(err, () => { void showLeaderboard(); });
    }
  }

  void showTopics();
  window.addEventListener('keydown', guardKeys, true);
}
