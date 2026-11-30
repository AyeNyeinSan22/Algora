import { Trie } from '../ds/Trie';
import { idForLesson, LIBRARY_DATA, type LessonId } from './libraryData';

export type LibrarySuggestion = {
  kind: 'topic' | 'lesson';
  topicSlug: string;
  lessonId?: LessonId;
  title: string;
  detail: string;
};

const trie = new Trie<LibrarySuggestion>();
for (const topic of LIBRARY_DATA.topics) {
  trie.insert(topic.title, { kind: 'topic', topicSlug: topic.slug, title: topic.title, detail: 'Topic' });
}
for (const lesson of LIBRARY_DATA.lessons) {
  const topic = LIBRARY_DATA.topics.find((candidate) => candidate.slug === lesson.topic_slug);
  trie.insert(lesson.title, {
    kind: 'lesson', topicSlug: lesson.topic_slug, lessonId: idForLesson(lesson),
    title: lesson.title, detail: topic?.title ?? lesson.topic_slug,
  });
}

export function searchLibrary(query: string): LibrarySuggestion[] {
  const normalized = query.trim();
  if (!normalized) return [];
  const unique = new Map<string, LibrarySuggestion>();
  for (const result of trie.search(normalized, 8)) {
    unique.set(result.lessonId ?? result.topicSlug, result);
    if (unique.size === 8) break;
  }
  return [...unique.values()];
}
