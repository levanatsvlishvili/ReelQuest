import { SPOTLE_MOVIES } from './spotleMovies.js';

const ROW_CRITERIA = [
  { id: 'actor_hanks', label: 'Tom Hanks', group: 'person', test: (m) => m.cast?.includes('Tom Hanks') },
  { id: 'actor_dicaprio', label: 'Leonardo DiCaprio', group: 'person', test: (m) => m.cast?.includes('Leonardo DiCaprio') },
  { id: 'actor_pitt', label: 'Brad Pitt', group: 'person', test: (m) => m.cast?.includes('Brad Pitt') },
  { id: 'actor_deniro', label: 'Robert De Niro', group: 'person', test: (m) => m.cast?.includes('Robert De Niro') },
  { id: 'actor_bale', label: 'Christian Bale', group: 'person', test: (m) => m.cast?.includes('Christian Bale') },
  { id: 'actor_damon', label: 'Matt Damon', group: 'person', test: (m) => m.cast?.includes('Matt Damon') },
  { id: 'actor_jackson', label: 'Samuel L. Jackson', group: 'person', test: (m) => m.cast?.includes('Samuel L. Jackson') },
  { id: 'actor_cruise', label: 'Tom Cruise', group: 'person', test: (m) => m.cast?.includes('Tom Cruise') },
  { id: 'actor_johansson', label: 'Scarlett Johansson', group: 'person', test: (m) => m.cast?.includes('Scarlett Johansson') },
  { id: 'actor_freeman', label: 'Morgan Freeman', group: 'person', test: (m) => m.cast?.includes('Morgan Freeman') },
  { id: 'dir_spielberg', label: 'Dir. Spielberg', group: 'director', test: (m) => m.director === 'Steven Spielberg' },
  { id: 'dir_nolan', label: 'Dir. Christopher Nolan', group: 'director', test: (m) => m.director === 'Christopher Nolan' },
  { id: 'dir_scorsese', label: 'Dir. Scorsese', group: 'director', test: (m) => m.director === 'Martin Scorsese' },
  { id: 'dir_tarantino', label: 'Dir. Tarantino', group: 'director', test: (m) => m.director === 'Quentin Tarantino' },
  { id: 'dir_scott', label: 'Dir. Ridley Scott', group: 'director', test: (m) => m.director === 'Ridley Scott' },
  { id: 'dir_fincher', label: 'Dir. David Fincher', group: 'director', test: (m) => m.director === 'David Fincher' },
  { id: 'dec_1990s', label: '1990s', group: 'decade', test: (m) => m.year >= 1990 && m.year <= 1999 },
  { id: 'dec_2000s', label: '2000s', group: 'decade', test: (m) => m.year >= 2000 && m.year <= 2009 },
  { id: 'dec_2010s', label: '2010s', group: 'decade', test: (m) => m.year >= 2010 && m.year <= 2019 },
  { id: 'genre_scifi', label: 'Sci-Fi', group: 'genre', test: (m) => m.genres?.includes('Science Fiction') },
  { id: 'genre_crime', label: 'Crime', group: 'genre', test: (m) => m.genres?.includes('Crime') },
  { id: 'genre_animation', label: 'Animation', group: 'genre', test: (m) => m.genres?.includes('Animation') }
];

const COL_CRITERIA = [
  { id: 'col_action', label: 'Action', group: 'genre', test: (m) => m.genres?.includes('Action') },
  { id: 'col_drama', label: 'Drama', group: 'genre', test: (m) => m.genres?.includes('Drama') },
  { id: 'col_thriller', label: 'Thriller', group: 'genre', test: (m) => m.genres?.includes('Thriller') },
  { id: 'col_comedy', label: 'Comedy', group: 'genre', test: (m) => m.genres?.includes('Comedy') },
  { id: 'col_adventure', label: 'Adventure', group: 'genre', test: (m) => m.genres?.includes('Adventure') },
  { id: 'col_imdb8', label: 'IMDb 8.0+', group: 'rating', test: (m) => m.rating >= 8.0 },
  { id: 'col_imdb75', label: 'IMDb 7.5+', group: 'rating', test: (m) => m.rating >= 7.5 },
  { id: 'col_long', label: '2h 15m+ Runtime', group: 'runtime', test: (m) => m.runtime >= 135 },
  { id: 'col_short', label: 'Under 105m', group: 'runtime', test: (m) => m.runtime > 0 && m.runtime < 105 },
  { id: 'col_2000s', label: '2000s', group: 'decade', test: (m) => m.year >= 2000 && m.year <= 2009 },
  { id: 'col_2010s', label: '2010s', group: 'decade', test: (m) => m.year >= 2010 && m.year <= 2019 }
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

function pickThreeDistinct(pool, rng, forbiddenGroups = new Set()) {
  const arr = [...pool];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const picked = [];
  const usedIds = new Set();
  for (const item of arr) {
    if (forbiddenGroups.has(item.group) || usedIds.has(item.id)) continue;
    if (item.group === 'rating' && picked.some((p) => p.group === 'rating')) continue;
    if (item.group === 'runtime' && picked.some((p) => p.group === 'runtime')) continue;
    picked.push(item);
    usedIds.add(item.id);
    if (picked.length === 3) break;
  }
  return picked;
}

export function isMovieValidForCell(movie, rowCriterion, colCriterion) {
  if (!movie || !rowCriterion || !colCriterion) return false;
  return Boolean(rowCriterion.test(movie) && colCriterion.test(movie));
}

export function getCinegridPuzzleForDate(dateStr) {
  const safeDate = dateStr || new Date().toISOString().slice(0, 10);
  const baseSeed = fnv1aHash(`cinegrid:${safeDate}:v1`);

  for (let attempt = 0; attempt < 250; attempt++) {
    const rng = createMulberry32(baseSeed + attempt * 7919);
    const rows = pickThreeDistinct(ROW_CRITERIA, rng);
    if (rows.length < 3) continue;

    const rowGroups = new Set(rows.map((r) => r.group).filter((g) => g === 'decade' || g === 'genre'));
    const cols = pickThreeDistinct(COL_CRITERIA, rng, rowGroups);
    if (cols.length < 3) continue;

    let allCellsValid = true;
    const cells = [];

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const matches = SPOTLE_MOVIES.filter((m) => isMovieValidForCell(m, rows[r], cols[c]));
        if (matches.length < 2) {
          allCellsValid = false;
          break;
        }
        const sorted = [...matches].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        cells.push({
          row: r,
          col: c,
          matchCount: matches.length,
          sampleAnswers: sorted.slice(0, 3).map((m) => `${m.title} (${m.year})`)
        });
      }
      if (!allCellsValid) break;
    }

    if (allCellsValid) {
      return {
        date: safeDate,
        rows,
        cols,
        cells
      };
    }
  }

  const fallbackRows = [ROW_CRITERIA[16], ROW_CRITERIA[17], ROW_CRITERIA[18]];
  const fallbackCols = [COL_CRITERIA[0], COL_CRITERIA[1], COL_CRITERIA[5]];
  const fallbackCells = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const matches = SPOTLE_MOVIES.filter((m) => isMovieValidForCell(m, fallbackRows[r], fallbackCols[c]));
      fallbackCells.push({
        row: r,
        col: c,
        matchCount: matches.length,
        sampleAnswers: matches.slice(0, 3).map((m) => `${m.title} (${m.year})`)
      });
    }
  }

  return {
    date: safeDate,
    rows: fallbackRows,
    cols: fallbackCols,
    cells: fallbackCells
  };
}
