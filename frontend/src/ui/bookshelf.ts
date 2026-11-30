import { breadcrumb, getLastOpenedLesson, idForLesson, lessonById, lessonsForTopic, nextLesson, prevLesson, progress, setLastOpenedLesson, topicBySlug, topicProgress, type LessonId } from '../data/libraryData';
import { SHELF_ORDER } from '../data/topicMeta';
import { searchLibrary, type LibrarySuggestion } from '../data/searchLibrary';
import { Stack } from '../ds/Stack';
import { codeBox } from './codeBox';
import { playground } from './playground';
import { PLAYGROUND_STARTERS } from '../data/playgroundStarters';
import { getPlaygroundDraft, setPlaygroundDraft } from '../data/playgroundStore';
import { cancelPython } from '../runner/pyRunner';
import { closeModal, showModal } from '../game/ui';

export type NavState = { view: 'picker' | 'topic' | 'lesson'; topicSlug?: string; lessonId?: string; tab?: 'lessons' | 'toolbox' | 'playground' };

const navigation = new Stack<NavState>();
let returnFocus: HTMLElement | null = null;
let activeTopicSlug: string | null = null;
let lastRenderedTopicTab: NavState['tab'] | null = null;

function node<K extends keyof HTMLElementTagNameMap>(tag: K, classes = '', text?: string): HTMLElementTagNameMap[K] {
  const value = document.createElement(tag);
  if (classes) value.className = classes;
  if (text !== undefined) value.textContent = text;
  return value;
}

function button(text: string, classes: string, action: () => void, disabled = false): HTMLButtonElement {
  const value = node('button', classes, text);
  value.type = 'button';
  value.disabled = disabled;
  value.addEventListener('click', action);
  return value;
}

function codeBlock(code: string): HTMLElement {
  const pre = node('pre', 'max-w-full overflow-x-auto rounded-xl bg-[#101b2b] p-4 text-sm leading-6 text-[#eaf2ff]');
  const codeElement = node('code');
  codeElement.textContent = code;
  pre.append(codeElement);
  return pre;
}

function focusTarget(): HTMLElement | null {
  return returnFocus ?? document.querySelector<HTMLElement>('#game');
}

function onModalClose(): void {
  endPlaygroundSession();
  navigation.clear();
  lastRenderedTopicTab = null;
  focusTarget()?.focus({ preventScroll: true });
}

function activateTopic(slug: string): void {
  if (activeTopicSlug && activeTopicSlug !== slug) {
    cancelPython();
  }
  activeTopicSlug = slug;
}

function endPlaygroundSession(): void {
  activeTopicSlug = null;
  cancelPython();
}

export function closeLibraryPlayground(): void { endPlaygroundSession(); }

function renderNavigation(): void {
  const state = navigation.peek();
  if (!state) {
    closeModal();
    return;
  }
  const content = state.view === 'picker'
    ? pickerPage()
    : state.view === 'topic'
      ? topicPage(state.topicSlug ?? '', state.tab ?? 'lessons')
      : lessonPage(state.lessonId ?? '');
  if (!content) {
    back();
    return;
  }
  const title = state.view === 'topic'
    ? topicBySlug(state.topicSlug ?? '')?.title ?? 'Library'
    : state.view === 'lesson'
      ? lessonById(state.lessonId ?? '')?.title ?? 'Library'
      : 'Study library';
  showModal(title, content, { size: 'large', onClose: onModalClose });
  const previousTab = lastRenderedTopicTab;
  lastRenderedTopicTab = state.view === 'topic' ? state.tab ?? 'lessons' : null;
  if (state.view === 'topic' && state.tab === 'playground') {
    window.requestAnimationFrame(() => content.querySelector<HTMLTextAreaElement>('[data-playground-editor]')?.focus({ preventScroll: true }));
  } else if (state.view === 'topic' && previousTab === 'playground') {
    const tab = state.tab ?? 'lessons';
    window.requestAnimationFrame(() => content.querySelector<HTMLButtonElement>(`[data-topic-tab="${tab}"]`)?.focus({ preventScroll: true }));
  }
}

function push(state: NavState): void {
  if (state.topicSlug) activateTopic(state.topicSlug);
  navigation.push(state);
  renderNavigation();
}

function back(): void {
  navigation.pop();
  if (navigation.empty) {
    closeModal();
    return;
  }
  const nextTopic = navigation.peek()?.topicSlug;
  if (nextTopic && nextTopic !== activeTopicSlug) activateTopic(nextTopic);
  else if (!nextTopic && activeTopicSlug) endPlaygroundSession();
  renderNavigation();
}

export function handleLibraryEscape(): boolean {
  if (navigation.empty) return false;
  back();
  return true;
}

export function openTopicBySlug(slug: string): void {
  if (!topicBySlug(slug)) return;
  returnFocus = document.querySelector<HTMLElement>('#game');
  activateTopic(slug);
  navigation.clear();
  navigation.push({ view: 'topic', topicSlug: slug, tab: 'lessons' });
  renderNavigation();
}

function openLesson(id: LessonId): void {
  const lesson = lessonById(id);
  if (!lesson) return;
  setLastOpenedLesson(id);
  push({ view: 'lesson', topicSlug: lesson.topic_slug, lessonId: id });
}

function selectSuggestion(suggestion: LibrarySuggestion): void {
  if (suggestion.kind === 'topic') {
    push({ view: 'topic', topicSlug: suggestion.topicSlug, tab: 'lessons' });
    return;
  }
  const current = navigation.peek();
  if (current?.topicSlug !== suggestion.topicSlug) {
    push({ view: 'topic', topicSlug: suggestion.topicSlug, tab: 'lessons' });
  }
  if (suggestion.lessonId) openLesson(suggestion.lessonId);
}

export function openLibrarySuggestion(suggestion: LibrarySuggestion): void {
  if (navigation.empty && suggestion.kind === 'lesson') {
    push({ view: 'topic', topicSlug: suggestion.topicSlug, tab: 'lessons' });
  }
  selectSuggestion(suggestion);
}

export function createLibrarySearch(onSelect: (suggestion: LibrarySuggestion) => void): HTMLElement {
  const search = node('div', 'pointer-events-auto w-64 max-w-[min(70vw,24rem)] rounded-xl border border-[#dfe6ee] bg-white/95 p-2 shadow-lg');
  const label = node('label', 'mb-1 block px-2 text-xs font-semibold text-[#61738b]', 'Search library');
  const input = node('input', 'w-full rounded-lg border border-[#dfe6ee] bg-white px-3 py-2 text-sm text-[#172b45] outline-none focus:border-[#3375cb] focus:ring-2 focus:ring-[#3375cb]/20');
  input.type = 'search';
  input.placeholder = 'Topics or lessons';
  input.setAttribute('aria-label', 'Search library topics and lessons');
  const results = node('div', 'mt-1 max-h-64 space-y-1 overflow-y-auto');
  input.addEventListener('input', () => {
    results.replaceChildren();
    for (const result of searchLibrary(input.value)) {
      const resultButton = button('', 'block w-full rounded-lg px-3 py-2 text-left hover:bg-[#eaf2ff]', () => onSelect(result));
      resultButton.append(node('span', 'block truncate text-sm font-semibold text-[#172b45]', result.title));
      resultButton.append(node('span', 'block truncate text-xs text-[#61738b]', result.detail));
      results.append(resultButton);
    }
  });
  search.append(label, input, results);
  return search;
}

function crumbs(items: string[]): HTMLElement {
  const row = node('nav', 'flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#61738b]');
  row.setAttribute('aria-label', 'Breadcrumb');
  items.forEach((item, index) => {
    if (index) row.append(node('span', 'text-[#9aa8b8]', '›'));
    row.append(node('span', '', item));
  });
  return row;
}

function progressHeader(topicSlug: string): HTMLElement {
  const topic = topicBySlug(topicSlug);
  if (!topic) return node('div');
  const data = topicProgress(topicSlug);
  const wrap = node('div', 'space-y-1');
  wrap.append(node('p', 'text-xs leading-5 text-[#61738b]', topic.description));
  const meterRow = node('div', 'flex items-center gap-3');
  const meter = node('div', 'h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#eaf2ff]');
  const fill = node('div', 'h-full rounded-full bg-[#3375cb] transition-[width]');
  fill.style.width = `${data.percent}%`;
  meter.append(fill);
  meter.setAttribute('role', 'progressbar');
  meter.setAttribute('aria-valuenow', String(data.percent));
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', '100');
  meterRow.append(meter, node('span', 'shrink-0 text-xs font-semibold text-[#172b45]', `${data.read}/${data.total}`));
  wrap.append(meterRow);
  return wrap;
}

function pickerPage(): HTMLElement {
  const content = node('div', 'min-h-0 flex-1 overflow-y-auto space-y-4 pr-1');
  content.append(crumbs(['Library']));
  const search = createLibrarySearch(selectSuggestion);
  search.classList.remove('pointer-events-auto', 'w-64', 'max-w-[min(70vw,24rem)]', 'border', 'bg-white/95', 'p-2', 'shadow-lg');
  search.classList.add('w-full', 'max-w-none', 'border-0', 'bg-transparent', 'p-0', 'shadow-none');
  content.append(search);
  const grid = node('div', 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3');
  for (const slug of SHELF_ORDER) {
    const topic = topicBySlug(slug);
    if (!topic) continue;
    const data = topicProgress(slug);
    grid.append(button(`${topic.title} · ${data.read}/${data.total}`, 'rounded-xl border border-[#dfe6ee] bg-[#f7fafc] p-4 text-left text-base font-semibold text-[#172b45] hover:border-[#3375cb] hover:bg-[#eaf2ff] lg:text-lg', () => push({ view: 'topic', topicSlug: slug, tab: 'lessons' })));
  }
  content.append(grid);
  return content;
}

function topicTab(slug: string, tab: 'lessons' | 'toolbox' | 'playground', selected: 'lessons' | 'toolbox' | 'playground'): HTMLButtonElement {
  const isSelected = selected === tab;
  const value = button(
    tab === 'playground' ? 'Playground' : tab === 'toolbox' ? 'Toolbox' : 'Lessons',
    `border-b-2 px-4 py-2 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3375cb] ${isSelected ? 'border-[#3375cb] text-[#3375cb]' : 'border-transparent text-[#61738b] hover:text-[#172b45]'}`,
    () => push({ view: 'topic', topicSlug: slug, tab }),
  );
  value.dataset.topicTab = tab;
  value.setAttribute('role', 'tab');
  value.setAttribute('aria-selected', String(isSelected));
  value.tabIndex = isSelected ? 0 : -1;
  return value;
}

function bindTablistArrows(tablist: HTMLElement): void {
  tablist.addEventListener('keydown', (event: KeyboardEvent) => {
    const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const current = document.activeElement as HTMLButtonElement | null;
    const index = current ? tabs.indexOf(current) : -1;
    if (index === -1) return;
    let next = -1;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next === -1) return;
    event.preventDefault();
    const targetTab = tabs[next];
    const targetName = targetTab.dataset.topicTab;
    targetTab.click();
    if (targetName) {
      window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-topic-tab="${targetName}"]`)?.focus({ preventScroll: true }));
    }
  });
}

function openInPlayground(slug: string, code: string): HTMLElement {
  const wrap = node('div', 'mt-3');
  const open = button('Open in Playground', 'rounded-lg border border-[#3375cb] px-3 py-2 text-sm font-semibold text-[#3375cb] hover:bg-[#eaf2ff]', () => {
    const starter = PLAYGROUND_STARTERS[slug] ?? '';
    const current = getPlaygroundDraft(slug, starter);
    if (current !== starter) {
      confirmation.classList.remove('hidden');
      return;
    }
    setPlaygroundDraft(slug, code);
    push({ view: 'topic', topicSlug: slug, tab: 'playground' });
  });
  const confirmation = node('div', 'hidden mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[#fff7d7] p-2 text-xs font-semibold text-[#624c15]');
  confirmation.append(node('span', '', 'Replace your current code?'));
  confirmation.append(button('Replace', 'rounded-md bg-[#3375cb] px-2 py-1 text-white', () => {
    setPlaygroundDraft(slug, code);
    push({ view: 'topic', topicSlug: slug, tab: 'playground' });
  }));
  confirmation.append(button('Cancel', 'rounded-md border border-[#d7c98e] px-2 py-1', () => confirmation.classList.add('hidden')));
  wrap.append(open, confirmation);
  return wrap;
}

function topicPage(slug: string, tab: 'lessons' | 'toolbox' | 'playground'): HTMLElement | undefined {
  const topic = topicBySlug(slug);
  if (!topic) return undefined;
  const content = node('div', 'flex min-h-0 flex-1 flex-col');
  const header = node('div', 'shrink-0 space-y-1.5 pb-0');
  header.append(crumbs(breadcrumb(slug)), progressHeader(slug));
  const tabBar = node('div', 'mt-2 flex gap-0 border-b border-[#dfe6ee]');
  tabBar.setAttribute('role', 'tablist');
  tabBar.append(topicTab(slug, 'lessons', tab), topicTab(slug, 'toolbox', tab), topicTab(slug, 'playground', tab));
  bindTablistArrows(tabBar);
  header.append(tabBar);

  const body = node('div', 'min-h-0 flex-1 overflow-y-auto pt-3 pr-1');
  if (tab === 'playground') {
    body.append(playground({ topicSlug: slug, ...(topic.methods_setup_code ? { setupCode: topic.methods_setup_code } : {}) }));
  } else if (tab === 'lessons') {
    const list = node('div', 'space-y-2');
    for (const lesson of lessonsForTopic(slug).toArray()) {
      const id = idForLesson(lesson);
      // Card: flex-row on lg (title+difficulty left, Open right), stacked on small
      const card = node('article', 'flex flex-col gap-1.5 rounded-xl border border-[#dfe6ee] bg-[#f7fafc] p-3');
      const topRow = node('div', 'flex flex-wrap items-start gap-2');
      const info = node('div', 'min-w-0 flex-1');
      const titleRow = node('div', 'flex flex-wrap items-center gap-2');
      titleRow.append(node('h3', 'text-sm font-semibold text-[#172b45]', lesson.title));
      titleRow.append(node('span', 'rounded-full bg-[#fff7d7] px-2 py-0.5 text-xs font-semibold text-[#826018]', lesson.difficulty));
      if (progress.isDone(slug, id)) titleRow.append(node('span', 'rounded-full bg-[#eaf6ef] px-2 py-0.5 text-xs font-semibold text-[#238265]', '✓ Done'));
      info.append(titleRow, node('p', 'mt-0.5 text-xs leading-5 text-[#61738b]', lesson.summary));
      topRow.append(info);
      // Open button: on lg sit beside (shrink-0), on small goes below
      const openBtn = button('Open lesson', 'shrink-0 rounded-lg bg-[#3375cb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2865b2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3375cb] hidden lg:block', () => openLesson(id));
      const openBtnSm = button('Open lesson', 'w-full rounded-lg bg-[#3375cb] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2865b2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3375cb] lg:hidden', () => openLesson(id));
      topRow.append(openBtn);
      card.append(topRow, openBtnSm);
      list.append(card);
    }
    body.append(list);
  } else {
    if (topic.methods_setup_code) {
      const details = node('details', 'rounded-xl border border-[#dfe6ee] p-3');
      details.append(node('summary', 'cursor-pointer text-sm font-semibold text-[#172b45]', 'Starter code'));
      details.append(codeBlock(topic.methods_setup_code));
      body.append(details);
    }
    const cards = node('div', 'grid gap-3 xl:grid-cols-2');
    for (const method of topic.useful_methods) {
      const card = node('article', 'min-w-0 rounded-xl border border-[#dfe6ee] bg-[#f7fafc] p-4');
      card.append(node('h3', 'text-lg font-semibold text-[#172b45]', method.name));
      card.append(node('p', 'mt-1 font-mono text-xs text-[#3375cb] lg:text-sm', method.signature));
      card.append(node('p', 'mt-3 text-sm leading-6 text-[#61738b]', method.what_it_does));
      card.append(node('h4', 'mt-3 text-xs font-bold uppercase tracking-wide text-[#172b45]', 'Example'));
      card.append(codeBox({
        code: method.example_code,
        expectedOutput: method.expected_output,
        ...(topic.methods_setup_code ? { setupCode: topic.methods_setup_code } : {}),
      }));
      card.append(openInPlayground(slug, method.example_code));
      card.append(node('p', 'mt-2 text-sm leading-6 text-[#61738b]', method.why_this_output));
      card.append(node('p', 'mt-2 text-xs font-semibold text-[#3375cb]', `Cost: ${method.cost}`));
      card.append(node('p', 'mt-1 text-sm leading-6 text-[#61738b]', method.tip));
      cards.append(card);
    }
    body.append(cards);
  }
  content.append(header, body);
  return content;
}

function lessonPage(id: LessonId): HTMLElement | undefined {
  const lesson = lessonById(id);
  if (!lesson) return undefined;
  const content = node('div', 'min-h-0 flex-1 overflow-y-auto space-y-6 pr-1');
  content.append(crumbs(breadcrumb(id)), node('p', 'text-sm leading-6 text-[#61738b] lg:text-base', lesson.summary));

  const what = section('What is it');
  what.append(node('p', 'text-sm leading-6 text-[#61738b] lg:text-base', lesson.what_is_it));
  what.append(node('blockquote', 'mt-3 rounded-xl border-l-4 border-[#3375cb] bg-[#eaf2ff] p-4 text-sm leading-6 text-[#172b45] lg:text-base', `Analogy: ${lesson.analogy}`));
  content.append(what);

  const why = section('Why we use it');
  why.append(node('p', 'text-sm leading-6 text-[#61738b] lg:text-base', lesson.why_use_it));
  content.append(why);

  const where = section('Where it is used');
  const whereList = node('ul', 'list-disc space-y-1 pl-6 text-sm leading-6 text-[#61738b] lg:text-base');
  for (const item of lesson.where_used) whereList.append(node('li', '', item));
  where.append(whereList);
  content.append(where);

  const whenGrid = node('div', 'grid gap-4 md:grid-cols-2');
  for (const [title, icon, values] of [['When to use it', '✓', lesson.when_to_use], ['When not to use it', '!', lesson.when_not_to_use]] as const) {
    const panel = section(`${icon} ${title}`);
    const list = node('ul', 'list-disc space-y-1 pl-6 text-sm leading-6 text-[#61738b] lg:text-base');
    for (const item of values) list.append(node('li', '', item));
    panel.append(list);
    whenGrid.append(panel);
  }
  content.append(whenGrid);

  const examples = section('Examples');
  for (const example of lesson.examples) {
    const card = node('article', 'space-y-3 rounded-xl border border-[#dfe6ee] p-4');
    card.append(node('h4', 'text-base font-semibold text-[#172b45] lg:text-lg', example.title));
    card.append(node('p', 'text-sm leading-6 text-[#61738b]', example.what_to_notice));
    card.append(codeBox({ code: example.code, expectedOutput: example.expected_output, outputLabel: 'Saved output' }));
    card.append(openInPlayground(lesson.topic_slug, example.code));
    card.append(node('h5', 'text-xs font-bold uppercase tracking-wide text-[#172b45]', 'Why this output'));
    for (const item of example.output_explanation) {
      const explanation = node('div', 'rounded-lg bg-[#f7fafc] p-3');
      explanation.append(node('code', 'block overflow-x-auto font-mono text-xs text-[#172b45]', item.shows));
      explanation.append(node('p', 'mt-1 text-sm leading-6 text-[#61738b]', item.why));
      card.append(explanation);
    }
    examples.append(card);
  }
  content.append(examples);

  const complexity = section('Complexity');
  const table = node('table', 'w-full border-collapse text-left text-sm');
  const header = node('tr', 'border-b border-[#dfe6ee]');
  header.append(node('th', 'px-3 py-2 font-semibold text-[#172b45]', 'Operation'), node('th', 'px-3 py-2 font-semibold text-[#172b45]', 'Cost'));
  const thead = node('thead'); thead.append(header); table.append(thead);
  const tbody = node('tbody');
  for (const item of lesson.complexity) {
    const row = node('tr', 'border-b border-[#dfe6ee]');
    row.append(node('td', 'px-3 py-2 text-[#61738b]', item.operation), node('td', 'px-3 py-2 font-mono text-[#3375cb]', item.time));
    tbody.append(row);
  }
  table.append(tbody); complexity.append(table); content.append(complexity);

  const takeaways = section('Key takeaways');
  const takeawayList = node('ul', 'list-disc space-y-1 pl-6 text-sm leading-6 text-[#61738b] lg:text-base');
  for (const item of lesson.key_takeaways) takeawayList.append(node('li', '', item));
  takeaways.append(takeawayList); content.append(takeaways);

  const references = section('References');
  const refList = node('ul', 'space-y-2 text-sm leading-6');
  for (const reference of lesson.references) {
    const li = node('li');
    if (reference.url) {
      const link = node('a', 'font-semibold text-[#3375cb] underline', reference.title);
      link.href = reference.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      li.append(link);
    } else li.append(node('span', 'font-semibold text-[#172b45]', reference.title));
    li.append(document.createTextNode(` · ${reference.author} · ${reference.location}`));
    refList.append(li);
  }
  references.append(refList); content.append(references);

  const controls = node('div', 'flex flex-wrap items-center gap-2 border-t border-[#dfe6ee] pt-4');
  const previous = prevLesson(id);
  const next = nextLesson(id);
  controls.append(button('Previous', 'rounded-lg border border-[#dfe6ee] px-3 py-2 text-sm font-semibold text-[#3375cb] disabled:cursor-not-allowed disabled:opacity-40', () => { if (previous) openLesson(idForLesson(previous)); }, !previous));
  controls.append(button('Next', 'rounded-lg border border-[#dfe6ee] px-3 py-2 text-sm font-semibold text-[#3375cb] disabled:cursor-not-allowed disabled:opacity-40', () => { if (next) openLesson(idForLesson(next)); }, !next));
  controls.append(button('Back', 'rounded-lg border border-[#dfe6ee] px-3 py-2 text-sm font-semibold text-[#61738b]', back));
  controls.append(button('Close', 'rounded-lg border border-[#dfe6ee] px-3 py-2 text-sm font-semibold text-[#61738b]', () => closeModal()));
  const mark = button(progress.isDone(lesson.topic_slug, id) ? '✓ Marked as read' : 'Mark as read', 'rounded-lg bg-[#3375cb] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50', () => {}, progress.isDone(lesson.topic_slug, id));
  mark.addEventListener('click', () => {
    // Points option (a): reading a lesson only records the Done checkmark in localStorage.
    // The HUD reads its value from the server, so nothing is added to gameState here.
    if (!progress.markDone(lesson.topic_slug, id)) return;
    mark.textContent = '✓ Marked as read';
    mark.disabled = true;
  });
  controls.append(mark);
  content.append(controls);
  return content;
}

function section(title: string): HTMLElement {
  const value = node('section', 'space-y-2');
  value.append(node('h3', 'text-lg font-bold text-[#172b45] lg:text-xl', title));
  return value;
}

export function openStudyPanel(_seatId: string): void {
  returnFocus = document.querySelector<HTMLElement>('#game');
  navigation.clear();
  const lastLesson = getLastOpenedLesson();
  const initial = lastLesson
    ? { view: 'lesson' as const, topicSlug: lastLesson.topic_slug, lessonId: idForLesson(lastLesson) }
    : { view: 'picker' as const };
  if (initial.topicSlug) activateTopic(initial.topicSlug);
  navigation.push(initial);
  renderNavigation();
}

export function openTopicExplorer(): void {
  returnFocus = document.querySelector<HTMLElement>('#game');
  navigation.clear();
  navigation.push({ view: 'picker' });
  renderNavigation();
}

export function closeStudyPanel(): void { closeModal(); }
