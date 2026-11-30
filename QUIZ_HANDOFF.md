# Quiz: what's done and what Hazel needs to connect

Branch `quiz-finish`, built on Fhil's `fhil_quizdev`. Only quiz files were changed.

## What's in this branch

- **Quiz admin page** (`frontend/src/admin/quizAdmin.ts`, from Fhil): choose a topic, see how many questions it has ("12 of 20, add 8 more"), then add, change or delete questions.
- **Student quiz** (`frontend/src/ui/quiz.ts`, from Fhil, extended here): topic list with Start Quiz, one question at a time, submit, results with correct answers and explanations.
- **New in step 6:** a progress trail (one dot per question; click a dot to jump to it), an "answered" counter, a stopwatch, and the time taken and best streak on the results screen. If a student skips a question with the trail, Submit takes them back to it first.
- **New in step 10:** the leaderboard. Its screen is in `quiz.ts` and its route is `GET /api/quiz/leaderboard` in `backend/routes/quiz_routes.py`. It needs no database changes, because the score comes from the existing `quiz_awards` table.
  - **Ranking (please confirm, Hazel):** 10 points for each different question a student has answered correctly. Spending points in the canteen does not lower it, and replaying a quiz does not raise it. Equal scores share a rank, and whoever reached the score first is listed first.
  - **Name shown:** the username. Admin accounts are left out. It shows the top 10, plus "You are #N" if you're further down.
- **Fixes to Fhil's branch:** `seed.py` imported `question_bank` from the wrong folder, so seeding crashed. `api.ts` had an unused import, so `npm run build` failed.

## Hazel: four things to connect

The quiz can't be reached from the game until these exist.

### 1. Blackboard opens the quiz (step 4): `frontend/src/game/ui.ts`

Replace the placeholder `startQuiz` with:

```ts
import { startQuiz as openQuiz } from '../ui/quiz';

export function startQuiz(): void {
  openQuiz({ onPointsChange: updateHud }); // also keep state.points in sync if the game uses it
}
```

### 2. Quiz admin in the admin menu (step 2): `frontend/src/admin/adminMain.ts`

```ts
import { mountQuizAdmin } from './quizAdmin';
// when the admin picks "Quiz" in the menu:
mountQuizAdmin(containerElement);
```

### 3. Students must be logged in on the server

Every quiz route returns 401 without a session. Right now "Enter classroom" only switches screens. It needs to call `login(username, password)` from `api.ts` (`POST /api/login`). The server's login asks for a password, but the welcome screen says "No password needed". You two need to decide how that should work. The admin page needs a login as well.

### 4. `GET /api/topics`: `backend/routes/lessons_routes.py`

It still returns 501 "TODO". The quiz expects:

```json
{ "success": true, "data": [ { "id": 1, "title": "Arrays", "ownerId": null, "isPublic": true } ] }
```

It should list public topics, plus the student's own topics if you keep student-made quizzes.

## How this was tested (Nov 27, 2026)

- **Backend:** 26 checks against a temporary database, all passed. They covered:
  - login required on every quiz route
  - 20 questions served from a 30-question topic, and 5 from a 5-question topic
  - no `answerIndex` or explanation sent before submitting
  - grading done on the server
  - replays earning 0 points
  - leaderboard empty, ranked, with ties, and without admins
  - admin add, change, delete and validation, students blocked from admin routes, and counts growing to 20
- **Browser:** the quiz screens and the admin page were run in the dev server with a throwaway database, loading the modules directly. That's because items 1–4 above aren't connected yet, and a stand-in for `/api/topics` was used inside the test tab only. The empty leaderboard, a full 20-question quiz, jumping around with the trail, results, the leaderboard with a score, and adding and deleting a question in the admin page all worked, with no console errors.
- **Not tested:** the quiz inside the real game (it needs items 1–4), and the points display in the header updating after a quiz.
