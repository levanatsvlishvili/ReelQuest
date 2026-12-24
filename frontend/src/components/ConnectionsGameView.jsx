import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Clock,
  Trophy,
  Shuffle,
  X,
  Flag,
  Share2,
  Check,
  Sparkles,
  RotateCcw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { saveDetailedMatch, getStoredMatchHistory } from '../api/matchHistory';
import { recordScoreToLeaderboard } from '../api/leaderboardService';
import { getConnectionsPuzzleForDate } from '../data/connectionsPuzzles';
import { DailyDateNavigator } from './DailyDateNavigator';
import { ConnectionsArchiveModal } from './ConnectionsArchiveModal';
import { HowToPlayModal } from './HowToPlayModal';
import { NextDailyGameBar } from './NextDailyGameBar';
import { notifyDailyProgressChanged } from '../utils/dailyProgress';
import { getScopedGameKey } from '../utils/sessionStorageScope';
import { playClick, playNodeConnect, playVictory, playDefeat } from '../utils/soundEffects';

const MAX_MISTAKES = 4;

const GROUP_STYLES = {
  yellow: {
    banner: 'border-amber-400/50 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-600/20',
    tag: 'bg-amber-400 text-cinema-black',
    label: 'Easy',
    emoji: '🟨'
  },
  green: {
    banner: 'border-emerald-400/50 bg-gradient-to-r from-emerald-500/25 via-green-500/20 to-emerald-600/20',
    tag: 'bg-emerald-400 text-cinema-black',
    label: 'Medium',
    emoji: '🟩'
  },
  blue: {
    banner: 'border-sky-400/50 bg-gradient-to-r from-sky-500/25 via-blue-500/20 to-sky-600/20',
    tag: 'bg-sky-400 text-cinema-black',
    label: 'Hard',
    emoji: '🟦'
  },
  purple: {
    banner: 'border-purple-400/50 bg-gradient-to-r from-purple-500/25 via-fuchsia-500/20 to-purple-600/20',
    tag: 'bg-purple-400 text-cinema-black',
    label: 'Tricky',
    emoji: '🟪'
  }
};

export function ConnectionsGameView({ onSelectGame }) {
  const { user, stats, recordMatchStats } = useAuth();
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [activeDate, setActiveDate] = useState(todayStr);
  const puzzle = useMemo(() => getConnectionsPuzzleForDate(activeDate), [activeDate]);

  const [remainingTiles, setRemainingTiles] = useState(() => puzzle.shuffledTiles);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [solvedLevels, setSolvedLevels] = useState([]);
  const [guessHistory, setGuessHistory] = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [gameStatus, setGameStatus] = useState('PLAYING');
  const [gaveUp, setGaveUp] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [notice, setNotice] = useState(null);
  const [shaking, setShaking] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const isToday = activeDate === todayStr;

  useEffect(() => {
    setSelectedLabels([]);
    setNotice(null);
    setShaking(false);
    setCopiedShare(false);

    try {
      const savedRaw = localStorage.getItem(getScopedGameKey('reelquest_connections', activeDate, user?.id));
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        const solvedSet = new Set(Array.isArray(parsed.solvedLevels) ? parsed.solvedLevels : []);
        const restoredSolved = Array.isArray(parsed.solvedLevels) ? parsed.solvedLevels : [];
        const restoredStatus = parsed.status || 'PLAYING';
        const restoredTiles = restoredStatus === 'PLAYING'
          ? puzzle.shuffledTiles.filter((t) => !solvedSet.has(t.groupLevel))
          : [];

        setSolvedLevels(restoredSolved);
        setRemainingTiles(restoredTiles);
        setGuessHistory(Array.isArray(parsed.guessHistory) ? parsed.guessHistory : []);
        setMistakes(typeof parsed.mistakes === 'number' ? parsed.mistakes : 0);
        setGameStatus(restoredStatus);
        setGaveUp(Boolean(parsed.gaveUp));
        setTimerSeconds(typeof parsed.timerSeconds === 'number' ? parsed.timerSeconds : 0);
        setShowResultModal(restoredStatus === 'WON' || restoredStatus === 'LOST');
        return;
      }

      if (user?.id && !String(user.id).startsWith('guest')) {
        const remoteMatch = getStoredMatchHistory(user.id).find(
          (m) => m.gameMode === 'connections' && m.date === activeDate
        );
        if (remoteMatch) {
          const allLevels = puzzle.groups.map((g) => g.level);
          setSolvedLevels(allLevels);
          setRemainingTiles([]);
          setGuessHistory([]);
          setMistakes(Math.max(0, (remoteMatch.hops || 1) - 1));
          setGameStatus(remoteMatch.won ? 'WON' : 'LOST');
          setGaveUp(Boolean(remoteMatch.forfeited));
          setTimerSeconds(remoteMatch.durationSeconds || 0);
          setShowResultModal(true);
          return;
        }
      }
    } catch {}

    setRemainingTiles(puzzle.shuffledTiles);
    setSolvedLevels([]);
    setGuessHistory([]);
    setMistakes(0);
    setGameStatus('PLAYING');
    setGaveUp(false);
    setTimerSeconds(0);
    setShowResultModal(false);
  }, [activeDate, puzzle, user?.id]);

  useEffect(() => {
    if (gameStatus !== 'PLAYING') return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameStatus]);

  const persistSession = (nextSolved, nextHistory, nextMistakes, nextStatus, nextGaveUp = false) => {
    try {
      localStorage.setItem(
        getScopedGameKey('reelquest_connections', activeDate, user?.id),
        JSON.stringify({
          date: activeDate,
          solvedLevels: nextSolved,
          guessHistory: nextHistory,
          mistakes: nextMistakes,
          status: nextStatus,
          gaveUp: nextGaveUp,
          timerSeconds: Math.max(1, timerSeconds),
          updatedAt: new Date().toISOString()
        })
      );
      notifyDailyProgressChanged();
    } catch {}
  };

  const finalizeOutcome = (won, finalSolved, finalHistory, finalMistakes, forfeited = false) => {
    const finalDuration = Math.max(1, timerSeconds);
    const moveMetric = finalMistakes + 1;
    const computedScore = won ? Math.max(400, 1000 - finalMistakes * 150) : 0;

    saveDetailedMatch(user?.id, {
      id: `connections_${activeDate}_${user?.id || 'guest'}`,
      gameMode: 'connections',
      subMode: isToday ? 'daily' : 'archive',
      date: activeDate,
      won,
      forfeited,
      hops: moveMetric,
      optimalHops: 1,
      durationSeconds: finalDuration,
      score: computedScore,
      targetMovie: {
        id: puzzle.id,
        title: `${puzzle.groups[0].title} (+3)`,
        year: null,
        director: null,
        posterPath: null
      }
    });

    if (user?.id) {
      recordMatchStats({
        won,
        hops: moveMetric,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        gameMode: 'connections'
      });
    }

    if (user?.id) {
      recordScoreToLeaderboard('connections', {
        userId: user.id,
        username: user.username || 'Guest Cinephile',
        isPro: Boolean(user.isPro),
        avatarId: user.avatarId,
        customAvatarUrl: user.customAvatarUrl,
        countryCode: user.countryCode,
        won,
        forfeited,
        hops: moveMetric,
        moves: moveMetric,
        durationSeconds: finalDuration,
        score: computedScore,
        date: activeDate,
        subMode: isToday ? 'daily' : 'archive',
        streak: stats?.streak || 1,
        targetMovie: {
          id: puzzle.id,
          title: `${puzzle.groups[0].title} (+3)`,
          year: null,
          director: null,
          posterPath: null
        }
      });
    }

    persistSession(finalSolved, finalHistory, finalMistakes, won ? 'WON' : 'LOST', forfeited);
  };

  const toggleTile = (label) => {
    if (gameStatus !== 'PLAYING') return;
    playClick();
    setNotice(null);
    setSelectedLabels((prev) => {
      if (prev.includes(label)) return prev.filter((item) => item !== label);
      if (prev.length >= 4) return prev;
      return [...prev, label];
    });
  };

  const handleShuffle = () => {
    if (gameStatus !== 'PLAYING') return;
    playClick();
    setRemainingTiles((prev) => {
      const arr = [...prev];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    });
  };

  const handleSubmit = () => {
    if (gameStatus !== 'PLAYING' || selectedLabels.length !== 4) return;

    const sortedKey = [...selectedLabels].sort().join('|');
    if (guessHistory.some((h) => h.key === sortedKey)) {
      setNotice('Already guessed this exact 4-card combo.');
      return;
    }

    const pickedTiles = selectedLabels.map((lbl) =>
      remainingTiles.find((t) => t.label === lbl)
    ).filter(Boolean);

    const levels = pickedTiles.map((t) => t.groupLevel);
    const counts = {};
    for (const lvl of levels) counts[lvl] = (counts[lvl] || 0) + 1;

    const maxMatch = Math.max(...Object.values(counts));
    const nextHistory = [...guessHistory, { key: sortedKey, levels }];

    if (maxMatch === 4) {
      const matchedLevel = levels[0];
      const nextSolved = [...solvedLevels, matchedLevel];
      const nextRemaining = remainingTiles.filter((t) => t.groupLevel !== matchedLevel);

      setSolvedLevels(nextSolved);
      setRemainingTiles(nextRemaining);
      setGuessHistory(nextHistory);
      setSelectedLabels([]);
      setNotice(null);

      if (nextSolved.length === 4) {
        playVictory();
        setGameStatus('WON');
        setShowResultModal(true);
        finalizeOutcome(true, nextSolved, nextHistory, mistakes, false);
        return;
      }

      playNodeConnect();
      persistSession(nextSolved, nextHistory, mistakes, 'PLAYING', false);
      return;
    }

    const nextMistakes = mistakes + 1;
    setGuessHistory(nextHistory);
    setMistakes(nextMistakes);
    setShaking(true);
    setTimeout(() => setShaking(false), 420);

    if (nextMistakes >= MAX_MISTAKES) {
      playDefeat();
      const allLevels = [
        ...solvedLevels,
        ...puzzle.groups.map((g) => g.level).filter((l) => !solvedLevels.includes(l))
      ];
      setSolvedLevels(allLevels);
      setRemainingTiles([]);
      setSelectedLabels([]);
      setNotice(null);
      setGameStatus('LOST');
      setShowResultModal(true);
      finalizeOutcome(false, allLevels, nextHistory, nextMistakes, false);
      return;
    }

    playClick();
    setNotice(maxMatch === 3 ? 'One away! 3 of 4 belong together.' : 'Not a match — try another angle.');
    persistSession(solvedLevels, nextHistory, nextMistakes, 'PLAYING', false);
  };

  const handleGiveUp = () => {
    if (gameStatus !== 'PLAYING') return;
    playDefeat();
    const allLevels = [
      ...solvedLevels,
      ...puzzle.groups.map((g) => g.level).filter((l) => !solvedLevels.includes(l))
    ];
    setGaveUp(true);
    setSolvedLevels(allLevels);
    setRemainingTiles([]);
    setSelectedLabels([]);
    setNotice(null);
    setGameStatus('LOST');
    setShowResultModal(true);
    finalizeOutcome(false, allLevels, guessHistory, mistakes, true);
  };

  const handleShare = () => {
    const rows = guessHistory
      .map((h) => h.levels.map((l) => GROUP_STYLES[l]?.emoji || '⬜').join(''))
      .join('\n');
    const summary = gameStatus === 'WON' ? `${mistakes}/${MAX_MISTAKES} mistakes` : `X/${MAX_MISTAKES}`;
    const text = `ReelQuest Connections (${activeDate}) • ${summary}\n${rows}\nhttps://reelquest.io/connections`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const solvedGroups = useMemo(() => {
    return solvedLevels
      .map((lvl) => puzzle.groups.find((g) => g.level === lvl))
      .filter(Boolean);
  }, [solvedLevels, puzzle.groups]);

  const formattedTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:${String(timerSeconds % 60).padStart(2, '0')}`;
  const mistakesLeft = Math.max(0, MAX_MISTAKES - mistakes);

  return (
    <div className="mx-auto max-w-4xl space-y-3 pb-4 animate-fade-in">
      <DailyDateNavigator
        currentDate={activeDate}
        onSelectDate={(newDate) => {
          playClick();
          setActiveDate(newDate);
        }}
        onOpenArchive={() => {
          playClick();
          setShowArchiveModal(true);
        }}
        onOpenHowToPlay={() => {
          playClick();
          setShowHowToPlay(true);
        }}
        rightExtra={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-mono text-cinema-muted">
              <Clock className="h-3.5 w-3.5 text-gold" />
              <span>{formattedTimer}</span>
            </span>
            {gameStatus !== 'PLAYING' && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowResultModal(true);
                }}
                className="flex h-7 items-center gap-1 rounded-lg bg-gold px-2.5 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Result</span>
              </button>
            )}
          </div>
        }
      />

      <div className="relative overflow-hidden rounded-3xl border border-purple-400/25 bg-gradient-to-b from-[#151526] via-[#0f111c] to-[#0a0c13] p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-3.5">
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-48 w-[420px] rounded-full bg-purple-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3 py-1 font-marquee text-base tracking-wider text-purple-200 uppercase">
              <Layers className="h-4 w-4 text-purple-300" />
              <span>Reel Connections</span>
            </span>
            <span className="text-xs font-bold text-slate-300">
              {solvedGroups.length}/4 Groups
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-cinema-muted">Mistakes Left:</span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: MAX_MISTAKES }).map((_, idx) => {
                const alive = idx < mistakesLeft;
                return (
                  <span
                    key={idx}
                    className={`h-3 w-3 rounded-full transition-all ${
                      alive
                        ? 'bg-gold shadow-[0_0_8px_rgba(212,175,55,0.65)]'
                        : 'bg-rose-500/30 border border-rose-500/50 scale-90'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {notice && (
          <div className="relative z-10 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-extrabold text-amber-200 text-center animate-fade-in">
            {notice}
          </div>
        )}

        <div className="relative z-10 space-y-2">
          {solvedGroups.map((group) => {
            const st = GROUP_STYLES[group.level] || GROUP_STYLES.yellow;
            return (
              <div
                key={group.level}
                className={`rounded-2xl border p-3.5 text-center animate-tile-pop ${st.banner}`}
              >
                <div className="flex items-center justify-center gap-2 mb-1">
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${st.tag}`}>
                    {st.label}
                  </span>
                  <h3 className="font-cinema text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                    {group.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-100">
                  {group.items.join('  •  ')}
                </p>
              </div>
            );
          })}

          {remainingTiles.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
              {remainingTiles.map((tile) => {
                const isSelected = selectedLabels.includes(tile.label);
                return (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={() => toggleTile(tile.label)}
                    className={`min-h-[68px] sm:min-h-[76px] rounded-2xl border px-2.5 py-2 flex items-center justify-center text-center transition-all duration-150 select-none ${
                      isSelected
                        ? `border-gold bg-gold/20 text-white -translate-y-0.5 shadow-gold-glow ${shaking ? 'animate-pulse border-rose-400 bg-rose-500/20' : ''}`
                        : 'border-white/[0.11] bg-[#181c2b] text-slate-100 hover:border-purple-400/50 hover:bg-[#1f2438] hover:-translate-y-0.5'
                    }`}
                  >
                    <span className="text-xs sm:text-[13px] font-extrabold leading-snug tracking-tight">
                      {tile.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {gameStatus === 'PLAYING' ? (
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/45 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-white/30 hover:text-white transition"
              >
                <Shuffle className="h-3.5 w-3.5 text-purple-300" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setSelectedLabels([]);
                }}
                disabled={selectedLabels.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/45 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-white/30 disabled:opacity-35 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Deselect</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGiveUp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs font-bold text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 transition"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Give Up</span>
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={selectedLabels.length !== 4}
                className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-black transition ${
                  selectedLabels.length === 4
                    ? 'bg-gradient-to-r from-gold to-amber-400 text-cinema-black shadow-gold-glow hover:opacity-95 active:scale-95'
                    : 'border border-white/10 bg-white/[0.06] text-slate-400 cursor-not-allowed'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Submit ({selectedLabels.length}/4)</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="relative z-10 pt-1">
            <NextDailyGameBar currentMode="connections" onSelectGame={onSelectGame} />
          </div>
        )}
      </div>

      {showResultModal && gameStatus !== 'PLAYING' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none animate-fade-in">
          <div className="pointer-events-auto relative w-full max-w-2xl rounded-2xl border-2 border-gold/50 bg-gradient-to-b from-cinema-card via-cinema-surface to-cinema-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.92)] space-y-4">
            <button
              type="button"
              onClick={() => setShowResultModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-cinema-muted hover:bg-cinema-border hover:text-white transition"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center space-y-2">
              <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border ${
                gameStatus === 'WON'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-400'
              }`}>
                <Trophy className="h-6 w-6" />
              </div>
              <h3 className="font-cinema text-xl font-black tracking-wide text-white">
                {gameStatus === 'WON' ? 'All 4 Connections Found!' : gaveUp ? 'Connections Revealed' : 'Out of Mistakes'}
              </h3>
              <p className="text-xs text-cinema-muted">
                Reel Connections • {activeDate}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Groups</span>
                <span className="text-base font-black text-white">{gameStatus === 'WON' ? '4/4' : `${solvedGroups.length}/4`}</span>
              </div>
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Mistakes</span>
                <span className="text-base font-black text-gold">{mistakes}/{MAX_MISTAKES}</span>
              </div>
              <div className="rounded-xl border border-white/10 bg-cinema-black/50 p-2.5">
                <span className="text-[10px] font-bold uppercase text-cinema-muted block">Time</span>
                <span className="text-base font-black text-white font-mono">{formattedTimer}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gold py-2.5 text-xs font-black text-cinema-black shadow-gold-glow hover:bg-amber-300 transition"
              >
                {copiedShare ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                <span>{copiedShare ? 'Copied!' : 'Share Grid'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="rounded-xl border border-white/15 bg-cinema-surface px-4 py-2.5 text-xs font-bold text-white hover:border-gold/50 transition"
              >
                View Board
              </button>
            </div>

            <NextDailyGameBar currentMode="connections" onSelectGame={onSelectGame} />
          </div>
        </div>
      )}

      <ConnectionsArchiveModal
        isOpen={showArchiveModal}
        onClose={() => setShowArchiveModal(false)}
        onSelectDate={(newDate) => setActiveDate(newDate)}
        currentDate={activeDate}
      />

      <HowToPlayModal
        isOpen={showHowToPlay}
        onClose={() => setShowHowToPlay(false)}
        initialTab="connections"
      />
    </div>
  );
}
