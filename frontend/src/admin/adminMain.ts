import '../style.css';
import { mountQuizAdmin } from './quizAdmin';
import { renderLessonsAdmin } from './lessonsAdmin';

const root = document.querySelector<HTMLDivElement>('#admin-app');

if (root) {
  // Integration edit: adminMain previously rendered only the lessons stub. Each tab gets its
  // own panel element so one mount cannot wipe out the others (quizAdmin calls
  // replaceChildren, lessonsAdmin sets innerHTML).
  const tabs = [
    { label: 'Lessons', mount: renderLessonsAdmin },
    { label: 'Quiz questions', mount: mountQuizAdmin },
  ];

  const nav = document.createElement('nav');
  nav.className = 'flex gap-2 border-b border-slate-200 bg-white px-4 py-3';
  const panel = document.createElement('div');

  const buttons = tabs.map((tab, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = tab.label;
    button.className =
      'rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 data-[active=true]:bg-blue-600 data-[active=true]:text-white';
    button.addEventListener('click', () => select(index));
    nav.append(button);
    return button;
  });

  function select(index: number): void {
    buttons.forEach((button, i) => button.setAttribute('data-active', String(i === index)));
    panel.replaceChildren();
    tabs[index].mount(panel);
  }

  root.replaceChildren(nav, panel);
  select(0);
}
