# Algora

A 2D browser learning game with a Vite + TypeScript + Tailwind CSS v4 frontend and a Flask + SQLite backend. The existing walkable classroom remains the frontend home experience; the other screens are typed skeletons for parallel development.

## Live Website

[Visit Algora](https://algora.pythonanywhere.com/)

## Features

- **Account-free onboarding** — enter an explorer name and customize an avatar without creating an account.
- **A walkable classroom** — move around a playful 2D campus and enter the bookshelf, blackboard, quiz area, or canteen.
- **Structured learning library** — browse arrays, linked lists, stacks, queues, trees, and searching and sorting topics.
- **Interactive lessons** — read topic content, run code examples, save lesson progress, and open examples in the playground.
- **Data-structure visualizers** — animate arrays and other structures so each operation is easier to understand.
- **Practice quizzes** — choose a topic, review quiz rounds, answer questions, and join group quiz sessions with a code.
- **Canteen rewards** — spend earned points on snacks while learning about queues and fair FIFO turn-taking.

### Screenshots

| | |
|---|---|
| <img src="docs/screenshots/01-splash.png" alt="Welcome screen" width="600"><br>**Welcome screen** | <img src="docs/screenshots/02-profile.png" alt="Explorer name setup" width="600"><br>**Explorer name setup** |
| <img src="docs/screenshots/03-avatar.png" alt="Avatar selection" width="600"><br>**Avatar selection** | <img src="docs/screenshots/04-welcome.png" alt="Welcome and onboarding" width="600"><br>**Welcome and onboarding** |
| <img src="docs/screenshots/05-classroom.png" alt="Walkable classroom" width="600"><br>**Walkable classroom** | <img src="docs/screenshots/06-library.png" alt="Study library" width="600"><br>**Study library** |
| <img src="docs/screenshots/07-topics.png" alt="Topic selection" width="600"><br>**Topic selection** | <img src="docs/screenshots/08-lessons.png" alt="Interactive lesson" width="600"><br>**Interactive lesson** |
| <img src="docs/screenshots/09-visualizer.png" alt="Data-structure visualizer" width="600"><br>**Data-structure visualizer** | <img src="docs/screenshots/10-playground.png" alt="Code playground" width="600"><br>**Code playground** |
| <img src="docs/screenshots/11-quiz.png" alt="Quiz topic selection" width="600"><br>**Quiz topic selection** | <img src="docs/screenshots/12-quiz-question.png" alt="Quiz question" width="600"><br>**Quiz questions** |
| <img src="docs/screenshots/13-canteen.png" alt="Canteen rewards" width="600"><br>**Canteen rewards** | |

## Folder map

- `frontend/src/main.ts` — browser entry point
- `frontend/src/game/` — existing canvas game, configuration, input, and scene code
- `frontend/src/ui/` — modal, HUD, and lesson, quiz, and shop stubs
- `frontend/src/admin/` — admin page entry and title-only page stubs
- `frontend/public/assets/` — classroom and character SVG assets
- `backend/app.py` — Flask app factory and static page routes
- `backend/routes/` — API blueprints
- `backend/schema.sql`, `backend/db.py`, `backend/seed.py` — SQLite schema and setup
- `backend/seeds/` — JSON seed data, including `lessons_seed.json`
- `static/dist/` — frontend production build served by Flask

## Run the backend

From the repository root:

```sh
python3 -m venv backend/venv
source backend/venv/bin/activate
pip install -r backend/requirements.txt
python -m backend.seed
python -m flask --app backend.app run --debug
```


## Run the frontend

In another terminal from the repository root:

```sh
cd frontend
npm install
npm run dev
```

Vite proxies `/api` to `http://127.0.0.1:5000`. To build the frontend for Flask:

```sh
cd frontend
npm run build
```

The build is written to `static/dist`; Flask serves the home at `/` and admin page at `/admin`.

## Team

| Name | Role | GitHub |
|---|---|---|
| Aye Nyein San | Full Stack | [@AyeNyeinSan22](https://github.com/AyeNyeinSan22) |
| Fhil Vennedict C. Sacro | Frontend | [@stanchie](https://github.com/stanchie) |
| Lorenzo Yohan Leonor | Backend | [@yohanleonor15](https://github.com/yohanleonor15) |

## Parallel ownership

- **Dev A (Hazel):** bookshelf, canteen, auth, and shared UI/API structure.
- **Dev B (Fhil and Yohan):** quiz UI and quiz admin structure.
- Changes to `frontend/src/types.ts` and `backend/schema.sql` must be agreed before editing so both developers keep the contract aligned.
