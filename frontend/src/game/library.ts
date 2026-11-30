import { WalkableScene } from './walkableScene';
import { libraryRoom } from './rooms/libraryRoom';
import { bindLibraryState, closeLibraryPlayground, closeStudyPanel, createLibrarySearch, openLibrarySuggestion, openStudyPanel } from '../ui/bookshelf';
import { topicBySlug, topicProgress } from '../data/libraryData';
import { SHORT_TITLES, TOPIC_COLORS, type TopicSlug } from '../data/topicMeta';
import type { GameState } from './types';
import type { InteractZone } from '../types';
import { preloadPython } from '../runner/pyRunner';

type ShelfLabel = { zone: InteractZone; element: HTMLDivElement; progress: HTMLSpanElement };

export class LibraryScene extends WalkableScene {
  private readonly labels: ShelfLabel[];
  private readonly searchElement: HTMLElement;
  private readonly refreshVisibleLabels = (): void => {
    if (!this.labelLayer.classList.contains('hidden')) this.renderLabels();
  };
  private readonly handleSceneChange = (): void => {
    if (this.state.scene !== 'library') closeLibraryPlayground();
  };

  constructor(
    state: GameState,
    badge: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly labelLayer: HTMLElement,
  ) {
    super(libraryRoom, state, badge, openStudyPanel, closeStudyPanel);
    preloadPython();
    window.addEventListener('game-scene-change', this.handleSceneChange);
    bindLibraryState(state);
    this.searchElement = createLibrarySearch(openLibrarySuggestion);
    this.searchElement.classList.add('absolute', 'left-4', 'top-14', 'z-10');
    labelLayer.append(this.searchElement);
    this.labels = libraryRoom.zones.flatMap((zone) => {
      const slug = zone.debugLabel;
      if (!slug) return [];
      const topic = topicBySlug(slug);
      if (!topic) return [];

      const pill = document.createElement('div');
      pill.className = 'absolute flex min-w-0 items-center gap-1 rounded-full border border-[#dfe6ee] bg-white/95 px-1.5 py-1 text-xs font-semibold text-[#172b45] shadow-sm lg:text-sm';
      pill.setAttribute('aria-label', topic.title);
      pill.style.boxSizing = 'border-box';
      pill.style.height = '26px';

      const dot = document.createElement('span');
      dot.className = 'size-1.5 shrink-0 rounded-full';
      dot.style.backgroundColor = TOPIC_COLORS[slug as TopicSlug];
      const title = document.createElement('span');
      title.className = 'min-w-0 flex-1 truncate text-xs lg:text-sm';
      title.textContent = SHORT_TITLES[slug as TopicSlug] ?? topic.title;
      const progress = document.createElement('span');
      progress.className = 'shrink-0 text-[9px] lg:text-[10px]';
      pill.append(dot, title, progress);
      labelLayer.append(pill);
      return [{ zone, element: pill, progress }];
    });
    window.addEventListener('resize', this.refreshVisibleLabels);
    window.addEventListener('library-progress-updated', this.refreshVisibleLabels);
  }

  setVisible(visible: boolean): void {
    const currentlyVisible = !this.labelLayer.classList.contains('hidden');
    if (currentlyVisible === visible) return;
    this.labelLayer.classList.toggle('hidden', !visible);
    if (visible) this.renderLabels();
  }

  dispose(): void {
    window.removeEventListener('game-scene-change', this.handleSceneChange);
    window.removeEventListener('resize', this.refreshVisibleLabels);
    window.removeEventListener('library-progress-updated', this.refreshVisibleLabels);
    this.setVisible(false);
    this.searchElement.remove();
    for (const label of this.labels) label.element.remove();
  }

  override update(dt: number): void {
    super.update(dt);
    this.setVisible(this.state.scene === 'library');
  }

  private renderLabels(): void {
    const canvasRect = this.canvas.getBoundingClientRect();
    const layerRect = this.labelLayer.getBoundingClientRect();
    const scale = Math.min(canvasRect.width / 960, canvasRect.height / 540);
    for (const label of this.labels) {
      const { zone } = label;
      const topicSlug = zone.debugLabel ?? '';
      const shelfHeight = zone.h - 30;
      label.element.style.left = `${canvasRect.left - layerRect.left + zone.x * scale}px`;
      label.element.style.top = `${canvasRect.top - layerRect.top + (zone.y + shelfHeight + 2) * scale}px`;
      label.element.style.width = `${zone.w * scale}px`;
      const data = topicProgress(topicSlug);
      label.progress.textContent = `${data.read}/${data.total}`;
    }
  }
}
