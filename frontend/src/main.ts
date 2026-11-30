import './style.css';
import { ApiError, buyItem, getItems, getMe, getPoints, login as apiLogin, logout as apiLogout } from './api';
import { clearAllPlaygroundDrafts } from './data/playgroundStore';
import { initHome } from './game/home';
import type { CanteenShop, GameState } from './game/types';
import { bindUi, updateHud } from './game/ui';
import { getVolume, isMuted, playError, playSuccess, playUiClick, setVolume, toggleMuted } from './game/sound';
import type { Item } from './types';

const asset = (name: string): string => `${import.meta.env.BASE_URL}assets/${name}`;
const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('App root was not found.');

const state: GameState = { scene: 'home', points: 100, modalOpen: false, seated: false };
bindUi(app, state);
document.addEventListener('click', (event: MouseEvent) => { const btn=(event.target as Element).closest<HTMLButtonElement>('#fullscreen'); if(btn) void document.querySelector<HTMLElement>('#game')?.parentElement?.requestFullscreen(); });

const syncSoundUi = (): void => {
  const toggle = document.querySelector<HTMLButtonElement>('#sound-toggle');
  const slider = document.querySelector<HTMLInputElement>('#sound-volume');
  const muted = isMuted();
  if (toggle) {
    toggle.textContent = muted ? 'Muted' : 'Sound On';
    toggle.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    toggle.setAttribute('aria-pressed', String(muted));
  }
  if (slider) slider.value = String(muted ? 0 : getVolume());
};

app.innerHTML = `
  <header class="flex h-20 items-center justify-between border-b border-[#dfe6ee] bg-white px-5 sm:px-8">
    <div class="flex items-center gap-3"><div class="grid size-10 place-items-center rounded-xl bg-[#eaf2ff] text-xl font-bold text-[#3375cb]">[ ]</div><strong class="text-lg sm:text-2xl">Algora</strong></div>
    <span id="nav-step" class="hidden rounded-full bg-[#eaf2ff] px-4 py-2 text-sm font-semibold tracking-wide text-[#3375cb] sm:inline-flex">WELCOME</span>
    <div id="avatar-selector" class="hidden flex shrink-0 items-center gap-2">
      <span class="hidden text-[11px] font-semibold tracking-wide text-[#61738b] lg:inline">AVATAR</span>
      <button type="button" data-avatar="boy" aria-pressed="false" class="flex h-12 items-center gap-1 rounded-xl border border-[#dfe6ee] bg-white px-2 text-xs font-medium text-[#61738b]">
        <span class="relative h-10 w-8"><img class="absolute left-2 top-0 h-5 w-5" src="${asset('boy-head.svg')}" alt="" /><img class="absolute left-1 top-4 h-5 w-6" src="${asset('boy-sweater.svg')}" alt="" /><img class="absolute left-2 top-7 h-3 w-5" src="${asset('boy-legs.svg')}" alt="" /></span><span>Boy</span>
      </button>
      <button type="button" data-avatar="girl" aria-pressed="true" class="flex h-12 items-center gap-1 rounded-xl border border-[#3375cb] bg-[#eaf2ff] px-2 text-xs font-semibold text-[#3375cb]">
        <span class="relative h-10 w-8"><img class="absolute left-2 top-0 h-5 w-5" src="${asset('canteen-player-head.svg')}" alt="" /><img class="absolute left-1 top-4 h-5 w-6" src="${asset('canteen-player-sweater.svg')}" alt="" /><img class="absolute left-2 top-7 h-3 w-5" src="${asset('canteen-player-legs.svg')}" alt="" /></span><span>Girl</span>
      </button>
    </div>
    <p data-points class="hidden rounded-full bg-[#fff7d7] px-2 py-2 text-xs font-semibold text-[#826018] sm:px-4 sm:text-sm">Points: 100</p>
    <button id="logout" class="hidden rounded-xl border border-[#dfe6ee] bg-white px-4 py-2 text-sm font-semibold text-[#61738b] hover:bg-[#f7fafc]">Log out</button>
  </header>
  <main>
    <section id="welcome" class="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1.2fr_.8fr] lg:items-center lg:py-16">
      <div class="rounded-[28px] bg-[#eaf2ff] p-7 sm:p-10">
        <span class="rounded-lg bg-white px-3 py-2 text-xs font-bold tracking-wide text-[#3375cb]">LEARN BY PLAYING</span>
        <h1 class="mt-7 text-4xl font-bold leading-tight sm:text-5xl">Big ideas.<br />Small adventures.</h1>
        <p class="mt-5 max-w-xl text-lg leading-8 text-[#61738b]">Your next adventure starts with a walk around the classroom.</p>
        <div class="mt-8 flex flex-wrap gap-3 text-sm font-semibold">
          <span class="rounded-lg bg-white px-4 py-2 text-[#3375cb]">Explore</span><span class="rounded-lg bg-white px-4 py-2 text-[#b45b1d]">Practice</span><span class="rounded-lg bg-white px-4 py-2 text-[#826018]">Earn rewards</span>
        </div>
        <div class="relative mt-8 aspect-[5/3] w-full overflow-hidden rounded-xl" aria-label="Classroom preview">
          <img class="absolute inset-0 size-full" src="${asset('classroom.svg')}" alt="" />
          <img class="absolute left-[8.73%] top-[31.06%] h-[33.33%] w-[17.91%]" src="${asset('bookshelf.svg')}" alt="" />
          <img class="absolute left-[30.55%] top-[6.82%] h-[22.12%] w-[38.9%]" src="${asset('blackboard.svg')}" alt="" />
          <img class="absolute left-[74.55%] top-[31.36%] h-[32.88%] w-[20%]" src="${asset('canteen.svg')}" alt="" />
          <img class="absolute left-[31.82%] top-[52.73%] h-[16.66%] w-[12.36%]" src="${asset('desk-upper-left.svg')}" alt="" />
          <img class="absolute left-[57.09%] top-[52.73%] h-[16.66%] w-[12.36%]" src="${asset('desk-upper-right.svg')}" alt="" />
          <img class="absolute left-[31.82%] top-[73.48%] h-[16.67%] w-[12.36%]" src="${asset('desk-lower-left.svg')}" alt="" />
          <img class="absolute left-[57.09%] top-[73.48%] h-[16.67%] w-[12.36%]" src="${asset('desk-lower-right.svg')}" alt="" />
          <img class="absolute left-[12%] top-[8.94%] h-[16.14%] w-[5.82%]" src="${asset('plant-upper-left.svg')}" alt="" />
          <img class="absolute left-[83.09%] top-[8.79%] h-[16.29%] w-[6.09%]" src="${asset('plant-upper-right.svg')}" alt="" />
          <img class="absolute left-[47.75%] top-[51.28%] h-[17.81%] w-[6.32%]" src="${asset('player.svg')}" alt="" />
        </div>
      </div>
      <div class="rounded-[24px] border border-[#dfe6ee] bg-white p-7 shadow-sm sm:p-10">
        <h2 class="text-3xl font-bold">Welcome, explorer.</h2>
        <p class="mt-3 text-[#61738b]">Sign in, or type a new name to create your account.</p>
        <label class="mt-9 block text-sm font-semibold" for="username">Username</label>
        <input id="username" class="mt-3 w-full rounded-xl border border-[#3375cb] bg-[#f7fafc] px-4 py-4 text-lg outline-none focus:ring-2 focus:ring-[#3375cb]/30" value="alex" minlength="2" maxlength="20" pattern="[A-Za-z0-9_]+" autocomplete="username" required />
        <p class="mt-2 text-sm text-[#61738b]">2–20 characters · letters, numbers and underscores</p>
        <label class="mt-5 block text-sm font-semibold" for="password">Password</label>
        <input id="password" type="password" class="mt-3 w-full rounded-xl border border-[#3375cb] bg-[#f7fafc] px-4 py-4 text-lg outline-none focus:ring-2 focus:ring-[#3375cb]/30" minlength="6" autocomplete="current-password" required />
        <p class="mt-2 text-sm text-[#61738b]">At least 6 characters. First time using a name? It creates the account.</p>
        <p id="login-error" class="mt-4 hidden rounded-xl bg-[#fdecec] px-4 py-3 text-sm font-semibold text-[#b42318]" role="alert"></p>
        <button id="enter" class="mt-7 w-full rounded-xl bg-[#3375cb] px-5 py-4 font-semibold text-white hover:bg-[#2865b2] disabled:cursor-not-allowed disabled:opacity-60">Enter classroom →</button>
        <p class="mt-5 text-sm leading-6 text-[#61738b]">Use the same name and password to return to your saved points.</p>
      </div>
    </section>
    <section id="home" class="hidden px-4 pb-10 pt-7 sm:px-6 lg:px-10">
      <div class="mx-auto max-w-[1440px]">
        <p id="section-eyebrow" class="text-xs font-bold tracking-wide text-[#3375cb]">YOUR LEARNING SPACE</p>
        <div class="mt-2 flex items-center justify-between gap-3">
          <h1 id="scene-title" class="text-3xl font-bold sm:text-4xl">Welcome back, alex.</h1>
          <button id="back-to-classroom" class="hidden shrink-0 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#61738b]">← Classroom</button>
        </div>
        <p id="scene-subtitle" class="mt-2 text-lg text-[#61738b]">Algora Data Structures Classroom</p>
        <div class="mt-6 grid gap-5 min-[1404px]:grid-cols-[minmax(0,960px)_328px] min-[1404px]:justify-center">
          <div class="fixed inset-0 z-40 flex items-center justify-center bg-[#101b2b]">
            <canvas id="game" tabindex="0" class="block aspect-video rounded-[16px] border border-[#dfe6ee] bg-white shadow-sm" aria-label="Walkable Algora classroom"></canvas>
            <div id="library-labels" class="pointer-events-none absolute inset-0 hidden" aria-label="Library topic progress labels"></div>
            <p id="game-points" class="absolute left-5 top-5 rounded-full bg-[#fff7d7]/95 px-4 py-2 text-sm font-semibold text-[#826018] shadow">Points: 100</p>
            <div class="absolute right-5 top-5 flex items-center gap-2">
              <div class="flex items-center gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-sm font-semibold text-[#172b45] shadow">
                <button id="sound-toggle" type="button" class="rounded px-1.5 py-0.5 hover:bg-[#eaf2ff] focus:outline-none focus:ring-2 focus:ring-[#3375cb]" aria-label="Mute sound" aria-pressed="false">Sound On</button>
                <input id="sound-volume" type="range" min="0" max="100" value="50" class="w-16 cursor-pointer accent-[#3375cb]" aria-label="Sound volume" />
              </div>
              <button id="fullscreen" class="rounded-lg bg-white/90 px-3 py-2 text-sm font-semibold text-[#172b45] shadow">Fullscreen</button>
            </div>
            <div id="zone-badge" class="pointer-events-none absolute bottom-8 left-1/2 hidden max-w-[calc(100vw-2rem)] -translate-x-1/2 flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#dfe6ee] bg-white px-3 py-2 text-sm font-semibold text-[#172b45] shadow-lg"></div>
          </div>
          <aside id="home-panel" class="rounded-[22px] border border-[#dfe6ee] bg-white p-5 sm:p-6">
            <h2 class="text-xl font-bold">Make your next move</h2>
            <div class="mt-5 space-y-3">
              <article class="rounded-[14px] bg-[#eaf6ef] p-4"><div class="flex items-center gap-3"><b class="text-sm text-[#238265]">01</b><h3 class="text-lg font-semibold">Bookshelf</h3></div><p class="mt-2 text-sm text-[#61738b]">Read at your own pace.</p></article>
              <article class="rounded-[14px] bg-[#fff1e7] p-4"><div class="flex items-center gap-3"><b class="text-sm text-[#b45b1d]">02</b><h3 class="text-lg font-semibold">Blackboard</h3></div><p class="mt-2 text-sm text-[#61738b]">Test yourself. Earn points.</p></article>
              <article class="rounded-[14px] bg-[#fff7d7] p-4"><div class="flex items-center gap-3"><b class="text-sm text-[#826018]">03</b><h3 class="text-lg font-semibold">Canteen</h3></div><p class="mt-2 text-sm text-[#61738b]">Trade points for a treat.</p></article>
            </div>
            <p class="mt-5 text-sm text-[#61738b]">Correct answer = +10 points</p>
          </aside>
          <aside id="canteen-panel" class="hidden rounded-[22px] border border-[#dfe6ee] bg-white p-5 sm:p-6">
            <p id="shop-status" class="rounded-[10px] bg-[#fff7d7] px-3 py-2 text-[11px] font-bold tracking-wide text-[#826018]">A SMALL BREAK, WELL EARNED</p>
            <h2 id="shop-title" class="mt-4 text-2xl font-bold">Find your next treat.</h2>
            <p id="shop-instructions" class="mt-2 text-sm leading-6 text-[#61738b]">Prices come from the server. Buy only what you can afford.</p>
            <div id="shop-items" class="mt-5 space-y-3"></div>
            <p id="shop-message" class="mt-4 hidden rounded-xl bg-[#f7fafc] p-3 text-sm leading-6 text-[#61738b]" role="status"></p>
            <button id="back-classroom" class="mt-3 w-full rounded-xl px-4 py-2 text-sm font-semibold text-[#61738b] hover:bg-[#f7fafc]">Back to classroom</button>
          </aside>
        </div>
        <div class="mt-4 flex flex-wrap items-center gap-3 text-sm font-semibold">
          <span class="rounded-lg bg-white px-3 py-2">↑ ↓ ← → &nbsp; Move</span><span class="rounded-lg bg-[#eaf2ff] px-3 py-2 text-[#3375cb]">E &nbsp; Interact with a zone</span><span class="ml-auto text-xs font-normal text-[#61738b]">F1 toggles debug view</span>
        </div>
      </div>
    </section>
  </main>`;

// The quiz dispatches this after the server has already saved the new balance.
window.addEventListener('points-changed', (event: Event) => {
  const points = (event as CustomEvent<{ points: number }>).detail.points;
  state.points = points;
  updateHud(state.points);
  renderShop(); // the canteen's Buy buttons depend on the balance
});

const loginError = document.querySelector<HTMLElement>('#login-error');
const enter = document.querySelector<HTMLButtonElement>('#enter');
const logoutButton = document.querySelector<HTMLButtonElement>('#logout');
let gameStarted = false;

syncSoundUi();
document.querySelector<HTMLButtonElement>('#sound-toggle')?.addEventListener('click', () => {
  const nowMuted = toggleMuted();
  syncSoundUi();
  if (!nowMuted) playUiClick();
});
document.querySelector<HTMLInputElement>('#sound-volume')?.addEventListener('input', (event: Event) => {
  const value = Number((event.target as HTMLInputElement).value);
  setVolume(value);
  syncSoundUi();
});

function showLoginError(message: string): void {
  if (!loginError) return;
  loginError.textContent = message;
  loginError.classList.remove('hidden');
}

function clearLoginError(): void {
  loginError?.classList.add('hidden');
  if (loginError) loginError.textContent = '';
}

/** Turn a failed login into a sentence a student can act on. */
function loginMessageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof TypeError) return 'Cannot reach the server. Is the backend running?';
  return err instanceof Error ? err.message : 'Sign in failed. Try again.';
}

function enterClassroom(name: string): void {
  document.querySelector<HTMLElement>('#scene-title')!.textContent = `Welcome back, ${name}.`;
  document.querySelector<HTMLElement>('#welcome')!.classList.add('hidden');
  document.querySelector<HTMLElement>('#home')!.classList.remove('hidden');
  document.querySelector<HTMLElement>('#nav-step')!.textContent = 'CLASSROOM';
  document.querySelector<HTMLElement>('[data-points]')?.classList.remove('hidden');
  logoutButton?.classList.remove('hidden');
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const badge = document.querySelector<HTMLElement>('#zone-badge');
  // The canvas scene is built once; a later logout only hides it and clears state.
  if (!gameStarted && canvas && badge) {
    gameStarted = true;
    initHome(canvas, state, badge);
  }
}

enter?.addEventListener('click', () => {
  const input = document.querySelector<HTMLInputElement>('#username');
  const password = document.querySelector<HTMLInputElement>('#password');
  if (!input?.reportValidity() || !password?.reportValidity()) return;
  clearLoginError();
  enter.disabled = true;
  const originalLabel = enter.textContent;
  enter.textContent = 'Signing in…';
  void (async () => {
    try {
      await apiLogin(input.value.trim(), password.value);
      const me = await getMe(); // the HUD shows the server's number, not a local guess
      state.points = me.points;
      updateHud(state.points);
      enterClassroom(me.username);
      password.value = '';
    } catch (err) {
      showLoginError(loginMessageOf(err));
    } finally {
      enter.disabled = false;
      enter.textContent = originalLabel;
    }
  })();
});

logoutButton?.addEventListener('click', () => {
  void (async () => {
    try {
      await apiLogout();
    } catch {
      // Even if the server call fails, drop the local session so the screen is safe to show.
    }
    // Clear in-memory state: points back to the default, shop selection gone, drafts forgotten.
    state.points = 100;
    state.scene = 'home';
    state.modalOpen = false;
    state.seated = false;
    selectedShop = null;
    shopItems = [];
    wasInCanteen = false;
    clearAllPlaygroundDrafts();
    updateHud(state.points);
    document.querySelector<HTMLElement>('[data-points]')?.classList.add('hidden');
    renderShop();
    shopMessage('');
    window.dispatchEvent(new CustomEvent('shop-selected', { detail: null }));
    document.querySelector<HTMLElement>('#home')!.classList.add('hidden');
    document.querySelector<HTMLElement>('#welcome')!.classList.remove('hidden');
    document.querySelector<HTMLElement>('#nav-step')!.textContent = 'WELCOME';
    logoutButton.classList.add('hidden');
    clearLoginError();
    document.querySelector<HTMLInputElement>('#password')?.focus();
  })();
});

let wasInCanteen = false;

const syncScene = (): void => {
  const canteen = state.scene === 'canteen'; const library = state.scene === 'library';
  if (canteen && !wasInCanteen) {
    // Entering the canteen: pull the balance and the menu from the server before drawing.
    wasInCanteen = true;
    shopMessage('');
    void refreshPoints();
    void loadShop();
  } else if (!canteen) {
    wasInCanteen = false;
  }
  document.querySelector<HTMLElement>('#nav-step')!.textContent = canteen ? 'CANTEEN' : library ? 'LIBRARY' : 'CLASSROOM';
  document.querySelector<HTMLElement>('#nav-step')!.classList.toggle('bg-[#fff7d7]', canteen);
  document.querySelector<HTMLElement>('#nav-step')!.classList.toggle('text-[#826018]', canteen);
  document.querySelector<HTMLElement>('#nav-step')!.classList.toggle('bg-[#eaf2ff]', !canteen);
  document.querySelector<HTMLElement>('#nav-step')!.classList.toggle('text-[#3375cb]', !canteen);
  document.querySelector<HTMLElement>('#section-eyebrow')!.textContent = canteen ? 'THE CAMPUS CANTEEN' : 'YOUR LEARNING SPACE';
  document.querySelector<HTMLElement>('#scene-title')!.textContent = canteen ? 'A little market. A well-earned break.' : library ? 'Find a topic and take a seat.' : 'Welcome back, alex.';
  document.querySelector<HTMLElement>('#scene-subtitle')!.textContent = canteen ? 'Walk to a shop, press E and exchange your quiz points for a treat.' : library ? 'Explore the shelves and study at a table.' : 'Algora Data Structures Classroom';
  document.querySelector<HTMLElement>('#home-panel')!.classList.toggle('hidden', canteen);
  document.querySelector<HTMLElement>('#canteen-panel')!.classList.toggle('hidden', !canteen);
  document.querySelector<HTMLElement>('#back-to-classroom')!.classList.toggle('hidden', !canteen);
  document.querySelector<HTMLElement>('#avatar-selector')!.classList.toggle('hidden', !canteen);
};
window.addEventListener('game-scene-change', syncScene);
document.querySelector<HTMLButtonElement>('#back-classroom')?.addEventListener('click', () => {
  state.scene = 'home';
  syncScene();
});
document.querySelector<HTMLButtonElement>('#back-to-classroom')?.addEventListener('click', () => {
  state.scene = 'home';
  syncScene();
});

document.querySelectorAll<HTMLButtonElement>('[data-avatar]').forEach((button) => {
  button.addEventListener('click', () => {
    const avatar = button.dataset.avatar;
    if (avatar !== 'boy' && avatar !== 'girl') return;
    document.querySelectorAll<HTMLButtonElement>('[data-avatar]').forEach((choice) => {
      const isSelected = choice.dataset.avatar === avatar;
      choice.setAttribute('aria-pressed', String(isSelected));
      choice.classList.toggle('border-[#3375cb]', isSelected);
      choice.classList.toggle('bg-[#eaf2ff]', isSelected);
      choice.classList.toggle('text-[#3375cb]', isSelected);
      choice.classList.toggle('font-semibold', isSelected);
      choice.classList.toggle('border-[#dfe6ee]', !isSelected);
      choice.classList.toggle('bg-white', !isSelected);
      choice.classList.toggle('text-[#61738b]', !isSelected);
      choice.classList.toggle('font-medium', !isSelected);
    });
    window.dispatchEvent(new CustomEvent('avatar-change', { detail: avatar }));
  });
});

let selectedShop: CanteenShop | null = null;
let shopItems: Item[] = [];
let buying = false;

function shopMessage(text: string, isError = false): void {
  const element = document.querySelector<HTMLElement>('#shop-message');
  if (!element) return;
  element.textContent = text;
  element.classList.toggle('hidden', !text);
  element.classList.toggle('bg-[#fdecec]', isError);
  element.classList.toggle('text-[#b42318]', isError);
  element.classList.toggle('font-semibold', isError);
  element.classList.toggle('bg-[#f7fafc]', !isError);
  element.classList.toggle('text-[#61738b]', !isError);
}

/** Rebuild the menu from the server's items and prices. Buy is disabled when unaffordable. */
function renderShop(): void {
  const list = document.querySelector<HTMLElement>('#shop-items');
  if (!list) return;
  list.replaceChildren();
  for (const item of shopItems) {
    const affordable = state.points >= item.cost;
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-3 rounded-[14px] bg-[#f7fafc] p-3';

    const info = document.createElement('div');
    const name = document.createElement('h3');
    name.className = 'font-semibold';
    name.textContent = item.name;
    const cost = document.createElement('p');
    cost.className = 'text-xs text-[#61738b]';
    cost.textContent = `${item.cost} points`;
    info.append(name, cost);

    const buy = document.createElement('button');
    buy.type = 'button';
    buy.textContent = affordable ? 'Buy' : 'Not enough points';
    buy.disabled = !affordable || buying;
    buy.className =
      'shrink-0 rounded-lg bg-[#826018] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50';
    buy.addEventListener('click', () => { void buyItemById(item); });

    row.append(info, buy);
    list.append(row);
  }
}

async function refreshPoints(): Promise<void> {
  try {
    const { points } = await getPoints();
    state.points = points;
    updateHud(state.points);
    renderShop();
  } catch {
    // Keep the last known value; the server will correct it on the next successful call.
  }
}

async function loadShop(): Promise<void> {
  try {
    shopItems = await getItems();
    renderShop();
  } catch (err) {
    shopMessage(err instanceof ApiError ? err.message : 'Could not load the menu. Is the server running?', true);
  }
}

async function buyItemById(item: Item): Promise<void> {
  if (buying) return;
  buying = true;
  renderShop();
  try {
    const result = await buyItem(item.id);
    state.points = result.totalPoints; // the server's new balance is the only source of truth
    updateHud(state.points);
    playSuccess();
    shopMessage(result.message);
  } catch (err) {
    playError();
    shopMessage(err instanceof ApiError ? err.message : 'Purchase failed. Try again.', true);
    await refreshPoints();
  } finally {
    buying = false;
    renderShop();
  }
}

/** Pressing E at a counter: bring the server-driven shop panel up and put focus in it. */
function openShopPanel(): void {
  shopMessage('');
  void refreshPoints();
  void loadShop();
  document.querySelector<HTMLElement>('#canteen-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  window.setTimeout(() => {
    const buy = [...document.querySelectorAll<HTMLButtonElement>('#shop-items button')].find((button) => !button.disabled);
    buy?.focus();
  }, 250);
}

window.addEventListener('shop-selected', (event: Event) => {
  // Only an E press carries a shop; the price is never read from here, only the name.
  selectedShop = (event as CustomEvent<CanteenShop | null>).detail;
  document.querySelector<HTMLElement>('#shop-status')!.textContent = selectedShop ? 'COUNTER NEARBY' : 'A SMALL BREAK, WELL EARNED';
  document.querySelector<HTMLElement>('#shop-title')!.textContent = selectedShop ? selectedShop.name : 'Find your next treat.';
  document.querySelector<HTMLElement>('#shop-instructions')!.textContent = selectedShop
    ? `${selectedShop.item} · pay at the shelf below.`
    : 'Prices come from the server. Buy only what you can afford.';
  if (selectedShop) openShopPanel();
});
