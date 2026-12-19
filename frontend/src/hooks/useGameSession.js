import { useState, useEffect, useCallback } from 'react';
import {
  fetchDailyChallenge,
  fetchActorMovies,
  fetchMovieCast,
  fetchOptimalPath,
  submitGameScore
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getStoredMatchHistory } from '../api/matchHistory';
import { getScopedGameKey, isAuthenticatedUserId } from '../utils/sessionStorageScope';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import { playClick, playNodeConnect, playVictory, playDefeat } from '../utils/soundEffects';

export function useGameSession(isActive = true) {
  const { user, recordGame } = useAuth();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [activeDate, setActiveDate] = useState(todayStr);
  const [isCustom, setIsCustom] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentActor, setCurrentActor] = useState(null);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [chain, setChain] = useState([]);
  const [moves, setMoves] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [optimalPath, setOptimalPath] = useState([]);
  const [showVictory, setShowVictory] = useState(false);
  const [availableMovies, setAvailableMovies] = useState([]);
  const [availableCast, setAvailableCast] = useState([]);
  const [moviesLoading, setMoviesLoading] = useState(false);
  const [castLoading, setCastLoading] = useState(false);
  const [undosCount, setUndosCount] = useState(0);
  const [usedHint, setUsedHint] = useState(false);

  const saveSession = useCallback((cId, stateObj) => {
    if (!cId) return;
    try {
      const storageKey = getScopedGameKey('reelquest_session', cId, user?.id);
      localStorage.setItem(storageKey, JSON.stringify(stateObj));
      notifyDailyProgressChanged();
    } catch (e) {
      console.warn('Failed to save session to localStorage:', e);
    }
  }, [user?.id]);

  const loadSession = useCallback((cId) => {
    if (!cId) return null;
    try {
      const storageKey = getScopedGameKey('reelquest_session', cId, user?.id);
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn('Failed to parse saved session:', e);
    }
    return null;
  }, [user?.id]);

  const loadDateChallenge = useCallback(async (targetDateStr) => {
    setLoading(true);
    setSelectedMovie(null);
    setShowVictory(false);
    setIsCustom(false);
    setActiveDate(targetDateStr);

    try {
      const daily = await fetchDailyChallenge(targetDateStr);
      setChallenge(daily);

      const saved = loadSession(daily.challengeId);
      if (saved && saved.chain && saved.chain.length > 0) {
        setChain(saved.chain);
        setCurrentActor(saved.currentActor || saved.chain[saved.chain.length - 1].actor);
        setMoves(saved.moves || 0);
        setTimerSeconds(saved.timerSeconds || 0);
        const loadedStatus = saved.gameStatus && saved.gameStatus !== 'READY' ? saved.gameStatus : 'PLAYING';
        setGameStatus(loadedStatus);
        setShowVictory(false);
        if (loadedStatus === 'WON' || loadedStatus === 'GAVE_UP') {
          fetchOptimalPath(daily.startActor.id, daily.targetActor.id)
            .then((shortest) => setOptimalPath(shortest || []));
        } else {
          setOptimalPath([]);
        }
      } else {
        let remoteMatch = null;
        if (isAuthenticatedUserId(user?.id)) {
          const history = getStoredMatchHistory(user.id);
          remoteMatch = history.find(
            (m) => (m.gameMode === 'six-degrees' || !m.gameMode) && m.date === targetDateStr
          );
        }

        if (remoteMatch) {
          const restoredStatus = remoteMatch.won ? 'WON' : 'GAVE_UP';
          setCurrentActor(remoteMatch.won ? daily.targetActor : daily.startActor);
          setChain(
            remoteMatch.won
              ? [{ actor: daily.startActor, movie: null }, { actor: daily.targetActor, movie: null }]
              : [{ actor: daily.startActor, movie: null }]
          );
          setMoves(remoteMatch.hops || daily.optimalHops || 2);
          setTimerSeconds(remoteMatch.durationSeconds || 0);
          setGameStatus(restoredStatus);
          setShowVictory(false);
          fetchOptimalPath(daily.startActor.id, daily.targetActor.id)
            .then((shortest) => setOptimalPath(shortest || []));
        } else {
          setCurrentActor(daily.startActor);
          setChain([{ actor: daily.startActor, movie: null }]);
          setMoves(0);
          setTimerSeconds(0);
          setGameStatus('PLAYING');
          setOptimalPath([]);
          setShowVictory(false);
        }
      }
    } catch (err) {
      console.error('Failed to load challenge for date:', targetDateStr, err);
    } finally {
      setLoading(false);
    }
  }, [loadSession, user?.id]);

  useEffect(() => {
    if (!isCustom) {
      loadDateChallenge(activeDate);
    }
  }, [user?.id]);

  const loadCustomChallenge = useCallback((customData) => {
    setLoading(true);
    setIsCustom(true);
    setSelectedMovie(null);
    setShowVictory(false);
    setOptimalPath([]);

    const challengeObj = {
      challengeId: customData.challengeId || `custom-${customData.startActor.id}-${customData.targetActor.id}`,
      date: 'Custom',
      startActor: customData.startActor,
      targetActor: customData.targetActor,
      optimalHops: customData.optimalHops || 2
    };

    setChallenge(challengeObj);
    setCurrentActor(customData.startActor);
    setChain([{ actor: customData.startActor, movie: null }]);
    setMoves(0);
    setTimerSeconds(0);
    setGameStatus('PLAYING');
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isActive || gameStatus !== 'PLAYING' || loading) return;

    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, gameStatus, loading]);

  useEffect(() => {
    if (!currentActor) {
      setAvailableMovies([]);
      return;
    }
    let cancelled = false;
    setMoviesLoading(true);
    fetchActorMovies(currentActor.id)
      .then((movies) => {
        if (!cancelled) {
          setAvailableMovies(movies || []);
          setMoviesLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setMoviesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentActor]);

  useEffect(() => {
    if (!selectedMovie || !currentActor) {
      setAvailableCast([]);
      return;
    }
    let cancelled = false;
    setCastLoading(true);
    fetchMovieCast(selectedMovie.id, currentActor.id)
      .then((cast) => {
        if (!cancelled) {
          setAvailableCast(cast || []);
          setCastLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCastLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMovie, currentActor]);

  const selectMovie = useCallback((movie) => {
    playClick();
    setSelectedMovie(movie);
  }, []);

  const clearSelectedMovie = useCallback(() => {
    setSelectedMovie(null);
  }, []);

  const selectActor = useCallback((actor) => {
    if (!selectedMovie || !currentActor || !challenge) return;

    const newChain = [
      ...chain,
      { actor, movie: selectedMovie, character: actor.character }
    ];
    const newMoves = moves + 1;
    setChain(newChain);
    setCurrentActor(actor);
    setSelectedMovie(null);
    setMoves(newMoves);

    const isWin = actor.id === challenge.targetActor.id;
    const newStatus = isWin ? 'WON' : 'PLAYING';

    if (isWin) {
      playVictory();
    } else {
      playNodeConnect();
    }

    saveSession(challenge.challengeId, {
      chain: newChain,
      currentActor: actor,
      moves: newMoves,
      timerSeconds,
      gameStatus: newStatus
    });

    if (isWin) {
      setGameStatus('WON');
      setShowVictory(true);

      fetchOptimalPath(challenge.startActor.id, challenge.targetActor.id)
        .then((shortest) => setOptimalPath(shortest || []));

      const submittedPath = [];
      for (let i = 1; i < newChain.length; i++) {
        submittedPath.push({
          fromActorId: newChain[i - 1].actor.id,
          movieId: newChain[i].movie.id,
          toActorId: newChain[i].actor.id
        });
      }

      if (!isCustom) {
        const isToday = challenge.date === todayStr;
        const subMode = isCustom ? 'custom' : (isToday ? 'daily' : 'archive');
        const optimalHops = challenge.optimalHops || 2;
        const matchedOtara = newMoves <= optimalHops;

        if (user && !user.id?.startsWith('guest')) {
          submitGameScore({
            challengeId: challenge.challengeId,
            date: challenge.date,
            userId: user.id,
            username: user.username || 'You',
            hops: newMoves,
            durationSeconds: timerSeconds,
            startActorId: challenge.startActor.id,
            startActorName: challenge.startActor.name,
            targetActorId: challenge.targetActor.id,
            targetActorName: challenge.targetActor.name,
            subMode,
            optimalHops,
            matchedOtara,
            undos: undosCount,
            usedHint,
            path: submittedPath,
            isPro: user.isPro || false
          });
        }

        recordGame({
          date: challenge.date,
          won: true,
          hops: newMoves,
          optimalHops,
          matchedOtara,
          durationSeconds: timerSeconds,
          gameMode: 'six-degrees',
          subMode,
          startActor: challenge.startActor,
          targetActor: challenge.targetActor,
          undos: undosCount,
          usedHint,
          chain: newChain
        });
      }
    }
  }, [selectedMovie, currentActor, challenge, chain, moves, timerSeconds, user, recordGame, isCustom, saveSession, undosCount, usedHint, todayStr]);

  const canUndo = (chain.length > 1 || selectedMovie !== null) && gameStatus !== 'GAVE_UP';

  const undoLastMove = useCallback(() => {
    if (!challenge) return;

    playClick();
    if (selectedMovie) {
      setSelectedMovie(null);
      setUndosCount((c) => c + 1);
      return;
    }

    if (chain.length > 1) {
      const newChain = chain.slice(0, -1);
      const prevNode = newChain[newChain.length - 1];
      const newMoves = Math.max(0, moves - 1);

      setChain(newChain);
      setCurrentActor(prevNode.actor);
      setSelectedMovie(null);
      setMoves(newMoves);
      setGameStatus('PLAYING');
      setShowVictory(false);
      setUndosCount((c) => c + 1);

      saveSession(challenge.challengeId, {
        chain: newChain,
        currentActor: prevNode.actor,
        moves: newMoves,
        timerSeconds,
        gameStatus: 'PLAYING'
      });
    }
  }, [chain, challenge, moves, timerSeconds, saveSession, selectedMovie]);

  const undoToStep = useCallback((targetIndex) => {
    if (targetIndex < 0 || targetIndex >= chain.length - 1 || !challenge) return;
    playClick();

    const newChain = chain.slice(0, targetIndex + 1);
    const targetNode = newChain[targetIndex];
    const newMoves = targetIndex;

    setChain(newChain);
    setCurrentActor(targetNode.actor);
    setSelectedMovie(null);
    setMoves(newMoves);
    setGameStatus('PLAYING');
    setShowVictory(false);
    setUndosCount((c) => c + 1);

    saveSession(challenge.challengeId, {
      chain: newChain,
      currentActor: targetNode.actor,
      moves: newMoves,
      timerSeconds,
      gameStatus: 'PLAYING'
    });
  }, [chain, challenge, timerSeconds, saveSession]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === 'Backspace' || (e.ctrlKey && e.key === 'z')) && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if ((chain.length > 1 || selectedMovie) && gameStatus !== 'GAVE_UP') {
          e.preventDefault();
          undoLastMove();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [chain.length, selectedMovie, gameStatus, undoLastMove]);

  const startGame = useCallback(() => {
    if (!challenge) return;
    setGameStatus('PLAYING');
    saveSession(challenge.challengeId, {
      chain,
      currentActor,
      moves,
      timerSeconds,
      gameStatus: 'PLAYING'
    });
  }, [challenge, chain, currentActor, moves, timerSeconds, saveSession]);

  const restartGame = useCallback(() => {
    if (!challenge) return;
    setCurrentActor(challenge.startActor);
    setSelectedMovie(null);
    setChain([{ actor: challenge.startActor, movie: null }]);
    setMoves(0);
    setTimerSeconds(0);
    setGameStatus('PLAYING');
    setShowVictory(false);

    saveSession(challenge.challengeId, {
      chain: [{ actor: challenge.startActor, movie: null }],
      currentActor: challenge.startActor,
      moves: 0,
      timerSeconds: 0,
      gameStatus: 'PLAYING'
    });
  }, [challenge, saveSession]);

  const giveUp = useCallback(() => {
    if (!challenge) return;
    playDefeat();
    setGameStatus('GAVE_UP');
    fetchOptimalPath(challenge.startActor.id, challenge.targetActor.id)
      .then((shortest) => setOptimalPath(shortest || []));
    setShowVictory(true);

    saveSession(challenge.challengeId, {
      chain,
      currentActor,
      moves,
      timerSeconds,
      gameStatus: 'GAVE_UP'
    });

    if (!isCustom) {
      const isToday = challenge.date === todayStr;
      const subMode = isToday ? 'daily' : 'archive';
      const optimalHops = challenge.optimalHops || 2;
      recordGame({
        date: challenge.date,
        won: false,
        hops: moves,
        optimalHops,
        matchedOtara: false,
        durationSeconds: timerSeconds,
        gameMode: 'six-degrees',
        subMode,
        startActor: challenge.startActor,
        targetActor: challenge.targetActor,
        undos: undosCount,
        usedHint,
        chain
      });
    }
  }, [challenge, moves, timerSeconds, recordGame, isCustom, saveSession, chain, currentActor, undosCount, usedHint, todayStr]);

  function shiftDateStr(dateStr, days) {
    const [year, month, day] = dateStr.split('-').map(Number);
    const d = new Date(Date.UTC(year, month - 1, day + days));
    return d.toISOString().slice(0, 10);
  }

  const goToPrevDay = useCallback(() => {
    const prevDateStr = shiftDateStr(activeDate, -1);
    loadDateChallenge(prevDateStr);
  }, [activeDate, loadDateChallenge]);

  const goToNextDay = useCallback(() => {
    if (activeDate >= todayStr) return;
    const nextDateStr = shiftDateStr(activeDate, 1);
    if (nextDateStr <= todayStr) {
      loadDateChallenge(nextDateStr);
    }
  }, [activeDate, todayStr, loadDateChallenge]);

  return {
    challenge,
    activeDate,
    isToday: activeDate === todayStr && !isCustom,
    isCustom,
    loading,
    currentActor,
    selectedMovie,
    chain,
    moves,
    timerSeconds,
    gameStatus,
    optimalPath,
    availableMovies,
    availableCast,
    moviesLoading,
    castLoading,
    showVictory,
    setShowVictory,
    selectMovie,
    clearSelectedMovie,
    selectActor,
    canUndo,
    undoLastMove,
    undoToStep,
    restartGame,
    giveUp,
    loadDateChallenge,
    loadCustomChallenge,
    goToPrevDay,
    goToNextDay,
    startGame,
    markHintUsed: () => setUsedHint(true),
    openVictoryModal: () => setShowVictory(true)
  };
}
