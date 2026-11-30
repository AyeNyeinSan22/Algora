import { WalkableScene } from './walkableScene';
import { libraryRoom } from './rooms/libraryRoom';
import { closeLibraryPlayground, closeStudyPanel, createLibrarySearch, openLibrarySuggestion, openStudyPanel } from '../ui/bookshelf';
import { topicBySlug, topicProgress } from '../data/libraryData';
import { SHORT_TITLES, TOPIC_COLORS, type TopicSlug } from '../data/topicMeta';
import type { GameState } from './types';
import type { InteractZone } from '../types';
import { preloadPython } from '../runner/pyRunner';

type ShelfLabel = { zone: InteractZone; element: HTMLDivElement; progress: HTMLSpanElement };

export class LibraryScene extends WalkableScene {
  private readonly labels: ShelfLabel[];
  private readonly searchContainer: HTMLDivElement;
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
    this.searchContainer = document.createElement('div');
    this.searchContainer.className = 'pointer-events-auto absolute left-1/2 top-4 z-10 flex -translate-x-1/2 flex-col items-center gap-2';
    const searchToggle = document.createElement('button');
    searchToggle.type = 'button';
    searchToggle.className = 'rounded-full border border-[#dfe6ee] bg-white/95 px-4 py-1.5 text-xs font-semibold text-[#172b45] shadow-sm hover:bg-[#eaf2ff] sm:text-sm';
    searchToggle.textContent = 'Search library';
    searchToggle.setAttribute('aria-expanded', 'false');
    this.searchElement = createLibrarySearch(openLibrarySuggestion);
    this.searchElement.classList.add('hidden');
    searchToggle.addEventListener('click', () => {
      const opening = this.searchElement.classList.contains('hidden');
      this.searchElement.classList.toggle('hidden', !opening);
      searchToggle.setAttribute('aria-expanded', String(opening));
      if (opening) this.searchElement.querySelector<HTMLInputElement>('input')?.focus();
    });
    this.searchContainer.append(searchToggle, this.searchElement);
    labelLayer.append(this.searchContainer);
    this.labels = libraryRoom.zones.flatMap((zone) => {
      const slug = zone.debugLabel;
      if (!slug) return [];
      const topic = topicBySlug(slug);
      if (!topic) return [];

      const pill = document.createElement('div');
      pill.className = 'absolute flex -translate-x-1/2 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#dfe6ee] bg-white/95 px-2 py-1 text-[10px] font-semibold leading-none text-[#172b45] shadow-sm sm:text-[11px]';
      pill.setAttribute('aria-label', topic.title);
      pill.style.boxSizing = 'border-box';
      pill.style.height = '24px';

      const dot = document.createElement('span');
      dot.className = 'size-1.5 shrink-0 rounded-full';
      dot.style.backgroundColor = TOPIC_COLORS[slug as TopicSlug];
      const title = document.createElement('span');
      title.className = 'whitespace-nowrap';
      title.textContent = SHORT_TITLES[slug as TopicSlug] ?? topic.title;
      const progress = document.createElement('span');
      progress.className = 'shrink-0 text-[9px] text-[#61738b] sm:text-[10px]';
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
    this.searchContainer.remove();
    for (const label of this.labels) label.element.remove();
  }

  protected override drawUnderPlayer(ctx: CanvasRenderingContext2D): void {
    for (const zone of libraryRoom.zones) {
      if (zone.id !== 'door-classroom' && zone.id !== 'door-canteen') continue;
      const { x, y, w, h, label } = zone;
      ctx.save();
      ctx.fillStyle = '#435c72';
      ctx.beginPath();
      ctx.roundRect(x - 4, y - 5, w + 8, h + 7, 8);
      ctx.fill();
      ctx.fillStyle = '#b4cfdc';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.fillStyle = '#f7fafc';
      ctx.fillRect(x + 7, y + 6, w - 14, h - 6);
      ctx.fillStyle = '#826018';
      ctx.beginPath();
      ctx.arc(x + w - 14, y + h / 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 11px Inter, ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#172b45';
      ctx.fillText(label.toUpperCase(), x + w / 2, y - 9);
      ctx.restore();
    }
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
      label.element.style.left = `${canvasRect.left - layerRect.left + (zone.x + zone.w / 2) * scale}px`;
      label.element.style.top = `${canvasRect.top - layerRect.top + (zone.y + shelfHeight + 2) * scale}px`;
      label.element.style.minWidth = `${zone.w * scale}px`;
      const data = topicProgress(topicSlug);
      label.progress.textContent = `${data.read}/${data.total}`;
    }
  }
}
