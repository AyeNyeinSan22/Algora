import seed from '../../../backend/seeds/lessons_seed.json';
import { DoublyLinkedList } from '../ds/DoublyLinkedList';

export const LIBRARY_DATA = seed;
export type TopicRecord = (typeof seed.topics)[number];
export type LessonRecord = (typeof seed.lessons)[number];
export type LessonId = string;
export type TopicProgress = { read: number; total: number; percent: number };

const readKey = 'algora-library-read-v1';
const lastLessonKey = 'algora-library-last-lesson-v1';
type ProgressMap = Record<string, number[]>;
const orderedLessons = new Map<string, DoublyLinkedList<LessonRecord>>();

function readProgress(): ProgressMap {
  try {
    const stored = localStorage.getItem(readKey);
    return stored ? JSON.parse(stored) as ProgressMap : {};
  } catch {
    return {};
  }
}

export function idForLesson(lesson: LessonRecord): LessonId {
  return `${lesson.topic_slug}:${lesson.order_no}`;
}

export function lessonById(id: LessonId): LessonRecord | undefined {
  return LIBRARY_DATA.lessons.find((lesson) => idForLesson(lesson) === id);
}

export function topicBySlug(slug: string): TopicRecord | undefined {
  return LIBRARY_DATA.topics.find((topic) => topic.slug === slug);
}

export function lessonsForTopic(slug: string): DoublyLinkedList<LessonRecord> {
  let list = orderedLessons.get(slug);
  if (!list) {
    list = new DoublyLinkedList<LessonRecord>();
    LIBRARY_DATA.lessons
      .filter((lesson) => lesson.topic_slug === slug)
      .sort((a, b) => a.order_no - b.order_no)
      .forEach((lesson) => list?.append(lesson));
    orderedLessons.set(slug, list);
  }
  return list;
}

export function prevLesson(id: LessonId): LessonRecord | undefined {
  const lesson = lessonById(id);
  return lesson ? lessonsForTopic(lesson.topic_slug).previous(lesson) : undefined;
}

export function nextLesson(id: LessonId): LessonRecord | undefined {
  const lesson = lessonById(id);
  return lesson ? lessonsForTopic(lesson.topic_slug).next(lesson) : undefined;
}

export function breadcrumb(id: string): string[] {
  const lesson = lessonById(id);
  if (lesson) return ['Library', topicBySlug(lesson.topic_slug)?.title ?? lesson.topic_slug, lesson.title];
  const topic = topicBySlug(id);
  return topic ? ['Library', topic.title] : ['Library'];
}

export const progress = {
  markDone(topicSlug: string, id: LessonId): boolean {
    const lesson = lessonById(id);
    if (!lesson || lesson.topic_slug !== topicSlug) return false;
    const values = readProgress();
    const done = new Set(values[topicSlug] ?? []);
    if (done.has(lesson.order_no)) return false;
    done.add(lesson.order_no);
    values[topicSlug] = [...done].sort((a, b) => a - b);
    try {
      localStorage.setItem(readKey, JSON.stringify(values));
    } catch {
      return false;
    }
    window.dispatchEvent(new Event('library-progress-updated'));
    return true;
  },
  isDone(topicSlug: string, id: LessonId): boolean {
    const lesson = lessonById(id);
    return Boolean(lesson && lesson.topic_slug === topicSlug && (readProgress()[topicSlug] ?? []).includes(lesson.order_no));
  },
};

export function topicProgress(topicSlug: string): TopicProgress {
  const lessons = lessonsForTopic(topicSlug).toArray();
  const completed = new Set(readProgress()[topicSlug] ?? []);
  const read = lessons.filter((lesson) => completed.has(lesson.order_no)).length;
  const total = lessons.length;
  return { read, total, percent: total ? Math.round(read / total * 100) : 0 };
}

export function setLastOpenedLesson(id: LessonId): void {
  try {
    localStorage.setItem(lastLessonKey, id);
  } catch {
    return;
  }
}

export function getLastOpenedLesson(): LessonRecord | undefined {
  try {
    const id = localStorage.getItem(lastLessonKey);
    return id ? lessonById(id) : undefined;
  } catch {
    return undefined;
  }
}
