export const SHELF_ORDER = ['arrays', 'linked-lists', 'stack', 'queue', 'trees', 'searching-sorting'] as const;
export type TopicSlug = (typeof SHELF_ORDER)[number];

export const TOPIC_COLORS: Record<TopicSlug, string> = {
  arrays: '#3375cb',
  'linked-lists': '#28a17a',
  stack: '#d27536',
  queue: '#8d62c7',
  trees: '#4c9a49',
  'searching-sorting': '#d2516c',
};

export const SHORT_TITLES: Partial<Record<TopicSlug, string>> = {
  'searching-sorting': 'Search & Sort',
};
