import extraSpotleMovies from './spotleCatalog5000.json';
import { CURATED_SPOTLE_MOVIES, getSpotleMovieForDate } from './spotleCuratedDaily';

export { CURATED_SPOTLE_MOVIES, getSpotleMovieForDate };
export const SPOTLE_MOVIES = [...CURATED_SPOTLE_MOVIES, ...extraSpotleMovies];

export function compareSpotleMovies(guessed, target) {
  if (!guessed || !target) return null;

  const isExactWin = guessed.id === target.id || guessed.title.toLowerCase().trim() === target.title.toLowerCase().trim();

  const yearDiff = target.year - guessed.year;
  const yearDirection = yearDiff > 0 ? 'HIGHER' : yearDiff < 0 ? 'LOWER' : 'EQUAL';
  const yearStatus = yearDiff === 0 ? 'EXACT' : Math.abs(yearDiff) <= 3 ? 'CLOSE' : 'MISS';

  const guessedDir = (guessed.director || '').trim().toLowerCase();
  const targetDir = (target.director || '').trim().toLowerCase();
  const directorStatus = guessedDir === targetDir ? 'EXACT' : 'MISS';

  const guessedGenres = (guessed.genres || []).map(g => g.toLowerCase().trim());
  const targetGenres = (target.genres || []).map(g => g.toLowerCase().trim());
  const matchingGenres = (guessed.genres || []).filter(g =>
    targetGenres.includes(g.toLowerCase().trim())
  );
  let genreStatus = 'MISS';
  if (matchingGenres.length > 0) {
    if (
      matchingGenres.length === targetGenres.length &&
      matchingGenres.length === guessedGenres.length
    ) {
      genreStatus = 'EXACT';
    } else {
      genreStatus = 'PARTIAL';
    }
  }

  const targetCastLower = (target.cast || []).map(c => c.toLowerCase().trim());
  const matchingCast = (guessed.cast || []).filter(actor =>
    targetCastLower.some(tc => tc.includes(actor.toLowerCase().trim()) || actor.toLowerCase().trim().includes(tc))
  );
  let castStatus = 'MISS';
  if (matchingCast.length >= 2 || (matchingCast.length >= 1 && (target.cast?.length || 0) <= 2)) {
    castStatus = 'EXACT';
  } else if (matchingCast.length >= 1) {
    castStatus = 'PARTIAL';
  }

  const ratingDiff = Number((target.rating - guessed.rating).toFixed(1));
  const ratingDirection = ratingDiff > 0 ? 'HIGHER' : ratingDiff < 0 ? 'LOWER' : 'EQUAL';
  const ratingStatus = Math.abs(ratingDiff) <= 0.2 ? 'EXACT' : Math.abs(ratingDiff) <= 0.8 ? 'CLOSE' : 'MISS';

  const runtimeDiff = target.runtime - guessed.runtime;
  const runtimeDirection = runtimeDiff > 0 ? 'HIGHER' : runtimeDiff < 0 ? 'LOWER' : 'EQUAL';
  const runtimeStatus = runtimeDiff === 0 ? 'EXACT' : Math.abs(runtimeDiff) <= 15 ? 'CLOSE' : 'MISS';

  return {
    isExactWin,
    guessedMovie: guessed,
    attributes: {
      year: {
        value: guessed.year,
        status: isExactWin ? 'EXACT' : yearStatus,
        direction: yearDirection,
        diff: yearDiff
      },
      director: {
        value: guessed.director,
        status: isExactWin ? 'EXACT' : directorStatus
      },
      genres: {
        value: guessed.genres || [],
        matching: matchingGenres,
        status: isExactWin ? 'EXACT' : genreStatus
      },
      cast: {
        value: (guessed.cast || []).slice(0, 3),
        matching: matchingCast,
        status: isExactWin ? 'EXACT' : castStatus
      },
      rating: {
        value: guessed.rating,
        status: isExactWin ? 'EXACT' : ratingStatus,
        direction: ratingDirection,
        diff: ratingDiff
      },
      runtime: {
        value: `${guessed.runtime}m`,
        status: isExactWin ? 'EXACT' : runtimeStatus,
        direction: runtimeDirection,
        diff: runtimeDiff
      }
    }
  };
}
