import { CURATED_SPOTLE_MOVIES } from './spotleCuratedDaily.js';
import { CINEMOJI_MOVIES } from './cinemojiMovies.js';

const EXCLUDED_TOP_TEN_IDS = new Set([
  'tt40187050',
  'tt32333324',
  'tt39390497',
  'tt10032342',
  'tt39749979',
  'tt15245268'
]);

const movieMap = new Map();

for (const m of [...CURATED_SPOTLE_MOVIES, ...CINEMOJI_MOVIES]) {
  if (!m || !m.title || !m.year || !m.rating || !m.posterPath) continue;
  if (EXCLUDED_TOP_TEN_IDS.has(String(m.id))) continue;
  const key = `${String(m.title).trim().toLowerCase()}_${Number(m.year)}`;
  if (!movieMap.has(key)) {
    movieMap.set(key, {
      id: String(m.id || key),
      title: m.title,
      year: Number(m.year),
      rating: Number(Number(m.rating).toFixed(1)),
      director: m.director || 'Unknown',
      genres: Array.isArray(m.genres) ? m.genres.slice(0, 3) : [],
      cast: Array.isArray(m.cast) ? m.cast.slice(0, 3) : [],
      posterPath: m.posterPath
    });
  }
}

export const TOP_TEN_POOL = Array.from(movieMap.values());

const THEMES = [
  {
    id: 'all-time-icons',
    label: 'All-Time Cinema Icons',
    match: () => true
  },
  {
    id: 'scifi-mindbenders',
    label: 'Sci-Fi & Mindbenders',
    match: (m) => m.genres.some((g) => g === 'Science Fiction' || g === 'Mystery')
  },
  {
    id: 'action-blockbusters',
    label: 'Action & Adventure',
    match: (m) => m.genres.some((g) => g === 'Action' || g === 'Adventure')
  },
  {
    id: 'crime-thrillers',
    label: 'Crime & Thrillers',
    match: (m) => m.genres.some((g) => g === 'Crime' || g === 'Thriller')
  },
  {
    id: 'prestige-drama',
    label: 'Prestige Drama',
    match: (m) => m.genres.includes('Drama') && m.rating >= 7.4
  },
  {
    id: 'comedy-favorites',
    label: 'Comedy & Feel-Good',
    match: (m) => m.genres.some((g) => g === 'Comedy' || g === 'Animation' || g === 'Family')
  },
  {
    id: 'modern-era',
    label: '21st Century Hits',
    match: (m) => m.year >= 2000
  },
  {
    id: 'classic-cinema',
    label: '20th Century Legends',
    match: (m) => m.year < 2005
  }
];

function fnv1aHash(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createMulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(items, rng) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistinctTen(candidates, metricKey, rng) {
  const shuffled = seededShuffle(candidates, rng);
  const picked = [];
  const usedValues = new Set();

  for (const movie of shuffled) {
    const val = movie[metricKey];
    if (usedValues.has(val)) continue;
    usedValues.add(val);
    picked.push(movie);
    if (picked.length === 10) break;
  }

  return picked;
}

export function getTopTenPuzzleForDate(dateStr, mode = 'top10-rating') {
  const safeDate = dateStr || new Date().toISOString().slice(0, 10);
  const isRating = mode === 'top10-rating';
  const metricKey = isRating ? 'rating' : 'year';
  const seed = fnv1aHash(`${mode}:${safeDate}:v1`);
  const rng = createMulberry32(seed);

  const themeIdx = fnv1aHash(`theme:${mode}:${safeDate}`) % THEMES.length;
  let chosenTheme = THEMES[themeIdx];
  let candidates = TOP_TEN_POOL.filter(chosenTheme.match);

  let selected = pickDistinctTen(candidates, metricKey, rng);
  if (selected.length < 10) {
    chosenTheme = THEMES[0];
    selected = pickDistinctTen(TOP_TEN_POOL, metricKey, rng);
  }

  const correctOrder = [...selected]
    .sort((a, b) => {
      if (b[metricKey] !== a[metricKey]) return b[metricKey] - a[metricKey];
      return a.title.localeCompare(b.title);
    })
    .map((m, idx) => ({ ...m, correctRank: idx + 1 }));

  let initialOrder = seededShuffle(correctOrder, createMulberry32(seed ^ 0x9e3779b9));
  const isAlreadySorted = initialOrder.every((m, idx) => m.id === correctOrder[idx].id);
  if (isAlreadySorted && initialOrder.length >= 2) {
    [initialOrder[0], initialOrder[initialOrder.length - 1]] = [
      initialOrder[initialOrder.length - 1],
      initialOrder[0]
    ];
  }

  return {
    date: safeDate,
    mode,
    metricKey,
    theme: chosenTheme.label,
    initialOrder,
    correctOrder
  };
}
