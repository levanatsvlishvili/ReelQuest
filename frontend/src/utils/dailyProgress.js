import { getStoredMatchHistory } from '../api/matchHistory';
import { getScopedGameKey } from './sessionStorageScope';

export const DAILY_GAMES = [
  {
    id: 'six-degrees',
    path: '/beat-otara',
    name: 'Beat Otara',
    shortName: 'Beat Otara',
    tagline: 'Link two mystery stars through shared movies in fewer hops than Otara.'
  },
  {
    id: 'frame-sleuth',
    path: '/frame-sleuth',
    name: 'Frame Sleuth',
    shortName: 'Frame Sleuth',
    tagline: 'Can you name the movie from one zoomed-in camera shot?'
  },
  {
    id: 'timecode',
    path: '/timecode',
    name: 'Timecode',
    shortName: 'Timecode',
    tagline: 'Jump to any minute of the screenplay and catch the dialogue!'
  },
  {
    id: 'cinemoji',
    path: '/cinemoji',
    name: 'CineMoji',
    shortName: 'CineMoji',
    tagline: 'Crack the movie plot from a trail of scene emojis.'
  },
  {
    id: 'spotle',
    path: '/spotle',
    name: 'Spotle',
    shortName: 'Spotle',
    tagline: 'Guess the mystery film using director, cast, and year clues.'
  },
  {
    id: 'box-office',
    path: '/box-office',
    name: 'Box Office Clash',
    shortName: 'Box Office',
    tagline: 'Which blockbuster earned more at the worldwide box office?'
  },
  {
    id: 'top10-rating',
    path: '/top-10-rating',
    name: 'Top 10: IMDb',
    shortName: 'IMDb Top 10',
    tagline: 'Put 10 iconic movies in order from highest rated to lowest.'
  },
  {
    id: 'top10-year',
    path: '/top-10-year',
    name: 'Top 10: Release',
    shortName: 'Year Top 10',
    tagline: 'Sort 10 classics from newest premiere to oldest.'
  },
  {
    id: 'cinegrid',
    path: '/cinegrid',
    name: 'CineGrid',
    shortName: 'CineGrid',
    tagline: 'Fill the 3×3 movie matrix where every row and column intersect.'
  },
  {
    id: 'connections',
    path: '/connections',
    name: 'Reel Connections',
    shortName: 'Connections',
    tagline: 'Group 16 movie cards into 4 hidden sets before running out of lives.'
  },
  {
    id: 'impostor',
    path: '/impostor',
    name: 'Who Is Imposter?',
    shortName: 'Imposter',
    tagline: 'Spot the real cast & cameos around the featured film and avoid imposters.'
  }
];

const PROGRESS_EVENT = 'reelquest:daily-progress';

export function notifyDailyProgressChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  }
}

export function subscribeDailyProgress(callback) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener(PROGRESS_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(PROGRESS_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

function safeParse(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getDailyGamesStatus(userId = null, todayStr = new Date().toISOString().slice(0, 10)) {
  const status = {
    'six-degrees': { done: false, won: false, started: false, summary: null },
    'frame-sleuth': { done: false, won: false, started: false, summary: null },
    timecode: { done: false, won: false, started: false, summary: null },
    cinemoji: { done: false, won: false, started: false, summary: null },
    spotle: { done: false, won: false, started: false, summary: null },
    'box-office': { done: false, won: false, started: false, summary: null },
    'top10-rating': { done: false, won: false, started: false, summary: null },
    'top10-year': { done: false, won: false, started: false, summary: null },
    cinegrid: { done: false, won: false, started: false, summary: null },
    connections: { done: false, won: false, started: false, summary: null },
    impostor: { done: false, won: false, started: false, summary: null }
  };

  if (typeof window === 'undefined') return status;

  const otaraSession = safeParse(getScopedGameKey('reelquest_session', `daily-${todayStr}`, userId));
  if (otaraSession) {
    const started = otaraSession.gameStatus === 'PLAYING' || otaraSession.gameStatus === 'WON' || otaraSession.gameStatus === 'GAVE_UP';
    if (otaraSession.gameStatus === 'WON' || otaraSession.gameStatus === 'GAVE_UP') {
      const won = otaraSession.gameStatus === 'WON';
      status['six-degrees'] = {
        done: true,
        won,
        started: true,
        summary: won ? `Solved in ${otaraSession.moves || 2} hops` : 'Completed'
      };
    } else if (started) {
      status['six-degrees'] = {
        done: false,
        won: false,
        started: true,
        summary: 'In Progress'
      };
    }
  }

  const sleuthSession = safeParse(getScopedGameKey('reelquest_framesleuth', todayStr, userId));
  if (sleuthSession && (sleuthSession.status === 'WON' || sleuthSession.status === 'LOST')) {
    const won = sleuthSession.status === 'WON';
    const count = Array.isArray(sleuthSession.guesses) ? sleuthSession.guesses.length : 1;
    status['frame-sleuth'] = {
      done: true,
      won,
      started: true,
      summary: won ? `Frame ${count}/6` : 'Missed (6/6)'
    };
  }

  const timecodeSession = safeParse(getScopedGameKey('reelquest_timecode', todayStr, userId));
  if (timecodeSession && (timecodeSession.status === 'WON' || timecodeSession.status === 'LOST')) {
    const won = timecodeSession.status === 'WON';
    const count = Math.max(
      1,
      Array.isArray(timecodeSession.guesses) ? timecodeSession.guesses.length : 0,
      Array.isArray(timecodeSession.probes) ? timecodeSession.probes.length : 0
    );
    status.timecode = {
      done: true,
      won,
      started: true,
      summary: won ? `Probe ${count}/6` : 'Missed (6/6)'
    };
  }

  const cinemojiSession = safeParse(getScopedGameKey('reelquest_cinemoji', todayStr, userId));
  if (cinemojiSession && (cinemojiSession.status === 'WON' || cinemojiSession.status === 'LOST')) {
    const won = cinemojiSession.status === 'WON';
    const count = Array.isArray(cinemojiSession.guesses) ? cinemojiSession.guesses.length : 1;
    status.cinemoji = {
      done: true,
      won,
      started: true,
      summary: won ? `Attempt ${count}/6` : 'Missed (6/6)'
    };
  }

  const spotleSession = safeParse(getScopedGameKey('reelquest_spotle', todayStr, userId));
  if (spotleSession && (spotleSession.status === 'WON' || spotleSession.status === 'LOST')) {
    const won = spotleSession.status === 'WON';
    const count = Array.isArray(spotleSession.guesses) ? spotleSession.guesses.length : 1;
    status.spotle = {
      done: true,
      won,
      started: true,
      summary: won ? `Solved in ${count}/10` : 'Missed (10/10)'
    };
  }

  const boSession = safeParse(getScopedGameKey('reelquest_bo_daily', todayStr, userId));
  if (boSession && boSession.complete) {
    const score = typeof boSession.score === 'number'
      ? boSession.score
      : (Array.isArray(boSession.guesses) ? boSession.guesses.filter((g) => g.correct).length : 0);
    status['box-office'] = {
      done: true,
      won: score >= 3,
      started: true,
      summary: `Score ${score}/5`
    };
  }

  for (const topMode of ['top10-rating', 'top10-year']) {
    const prefix = topMode === 'top10-rating' ? 'reelquest_top10_rating' : 'reelquest_top10_year';
    const topSession = safeParse(getScopedGameKey(prefix, todayStr, userId));
    if (topSession && (topSession.status === 'WON' || topSession.status === 'LOST')) {
      const won = topSession.status === 'WON';
      const count = Array.isArray(topSession.attempts) ? topSession.attempts.length : 1;
      status[topMode] = {
        done: true,
        won,
        started: true,
        summary: won ? `Attempt ${count}/3` : `${topSession.exactCount || 0}/10 Exact`
      };
    }
  }

  const gridSession = safeParse(getScopedGameKey('reelquest_cinegrid', todayStr, userId));
  if (gridSession && (gridSession.status === 'WON' || gridSession.status === 'LOST')) {
    const won = gridSession.status === 'WON';
    const solved = Array.isArray(gridSession.cells) ? gridSession.cells.filter(Boolean).length : 0;
    status.cinegrid = {
      done: true,
      won,
      started: true,
      summary: won ? `9/9 (${gridSession.guessesUsed || 9}g)` : `${solved}/9`
    };
  }

  const connSession = safeParse(getScopedGameKey('reelquest_connections', todayStr, userId));
  if (connSession && (connSession.status === 'WON' || connSession.status === 'LOST')) {
    const won = connSession.status === 'WON';
    const solved = Array.isArray(connSession.solvedLevels) ? connSession.solvedLevels.length : 0;
    status.connections = {
      done: true,
      won,
      started: true,
      summary: won ? `${connSession.mistakes || 0} mistakes` : `${solved}/4 groups`
    };
  }

  const impSession = safeParse(getScopedGameKey('reelquest_impostor', todayStr, userId));
  if (impSession && (impSession.status === 'WON' || impSession.status === 'LOST')) {
    const won = impSession.status === 'WON';
    status.impostor = {
      done: true,
      won,
      started: true,
      summary: won ? 'Exposed' : 'Completed'
    };
  }

  if (userId && !String(userId).startsWith('guest')) {
    const history = getStoredMatchHistory(userId);
    for (const m of history) {
      if (!m || m.date !== todayStr) continue;
      const mode = m.gameMode || 'six-degrees';
      if (status[mode] && !status[mode].done) {
        status[mode] = {
          done: true,
          won: Boolean(m.won),
          started: true,
          summary: mode === 'frame-sleuth'
            ? (m.won ? `Frame ${m.framesUsed || m.hops || 1}/6` : 'Completed')
            : mode === 'timecode'
              ? (m.won ? `Probe ${m.hops || 1}/6` : 'Completed')
              : mode === 'cinemoji'
                ? (m.won ? `Attempt ${m.hops || 1}/6` : 'Completed')
                : mode === 'spotle'
                ? (m.won ? `Solved in ${m.hops || 1}/10` : 'Completed')
                : mode === 'box-office'
                  ? `Score ${m.boxOfficeScore ?? m.hops ?? 0}/5`
                  : (mode === 'top10-rating' || mode === 'top10-year')
                    ? (m.won ? `Attempt ${m.hops || 1}/3` : 'Completed')
                    : mode === 'cinegrid'
                      ? (m.won ? `9/9 (${m.hops || 9}g)` : 'Completed')
                      : mode === 'connections'
                        ? (m.won ? `${Math.max(0, (m.hops || 1) - 1)} mistakes` : 'Completed')
                        : mode === 'impostor'
                          ? (m.won ? `${Math.max(0, 11 - (m.hops || 1))}/10 Cast` : 'Completed')
                          : (m.won ? `Solved in ${m.hops || 2} hops` : 'Completed')
        };
      }
    }
  }

  return status;
}

export function getNextUnplayedDailyGame(currentMode, userId = null, todayStr = new Date().toISOString().slice(0, 10)) {
  const status = getDailyGamesStatus(userId, todayStr);
  const currentIdx = DAILY_GAMES.findIndex((g) => g.id === currentMode);
  const ordered = currentIdx >= 0
    ? [...DAILY_GAMES.slice(currentIdx + 1), ...DAILY_GAMES.slice(0, currentIdx)]
    : DAILY_GAMES;

  for (const game of ordered) {
    if (!status[game.id]?.done) {
      return game;
    }
  }

  const gridSession = safeParse(getScopedGameKey('reelquest_cinegrid', todayStr, userId));
  if (gridSession && (gridSession.status === 'WON' || gridSession.status === 'LOST')) {
    const won = gridSession.status === 'WON';
    const solved = Array.isArray(gridSession.cells) ? gridSession.cells.filter(Boolean).length : 0;
    status.cinegrid = {
      done: true,
      won,
      started: true,
      summary: won ? `9/9 (${gridSession.guessesUsed || 9}g)` : `${solved}/9`
    };
  }

  const connSession = safeParse(getScopedGameKey('reelquest_connections', todayStr, userId));
  if (connSession && (connSession.status === 'WON' || connSession.status === 'LOST')) {
    const won = connSession.status === 'WON';
    const solved = Array.isArray(connSession.solvedLevels) ? connSession.solvedLevels.length : 0;
    status.connections = {
      done: true,
      won,
      started: true,
      summary: won ? `${connSession.mistakes || 0} mistakes` : `${solved}/4 groups`
    };
  }

  const impSession = safeParse(getScopedGameKey('reelquest_impostor', todayStr, userId));
  if (impSession && (impSession.status === 'WON' || impSession.status === 'LOST')) {
    const won = impSession.status === 'WON';
    status.impostor = {
      done: true,
      won,
      started: true,
      summary: won ? 'Exposed' : 'Completed'
    };
  }
  return null;
}
