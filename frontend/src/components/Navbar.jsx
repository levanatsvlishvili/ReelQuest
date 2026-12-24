import React, { useState, useEffect, useRef } from 'react';
import {
  Trophy,
  Crown,
  LogIn,
  LogOut,
  Volume2,
  VolumeX,
  User,
  CreditCard,
  ChevronDown,
  LayoutGrid,
  Snowflake
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isSoundMuted, toggleSound, subscribeSoundMuted } from '../utils/soundEffects';
import { getAvatarById, calculateCinemaLevel } from '../utils/cinemaLevels';
import { getDetailedMatchHistory } from '../api/matchHistory';
import {
  DAILY_GAMES,
  getDailyGamesStatus,
  subscribeDailyProgress
} from '../utils/dailyProgress';

function isModifiedClick(e) {
  return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

export function Navbar({
  currentView = 'hub',
  activeMode = 'six-degrees',
  onNavigateHome,
  onSelectGame,
  onOpenLeaderboard,
  isLeaderboardActive = false,
  onOpenPro,
  onOpenAuth,
  onOpenProfile,
  onOpenBilling,
  isProfileActive = false,
  snowEnabled = true,
  onToggleSnow
}) {
  const { user, stats, isAuthenticated, logout } = useAuth();
  const [muted, setMuted] = useState(isSoundMuted());
  const [menuOpen, setMenuOpen] = useState(false);
  const [gamesMenuOpen, setGamesMenuOpen] = useState(false);
  const [dailyStatus, setDailyStatus] = useState(() => getDailyGamesStatus(user?.id));
  const menuRef = useRef(null);
  const gamesMenuRef = useRef(null);

  useEffect(() => {
    return subscribeSoundMuted((newMuted) => setMuted(newMuted));
  }, []);

  useEffect(() => {
    setDailyStatus(getDailyGamesStatus(user?.id));
    return subscribeDailyProgress(() => {
      setDailyStatus(getDailyGamesStatus(user?.id));
    });
  }, [user?.id]);

  useEffect(() => {
    if (!menuOpen && !gamesMenuOpen) return;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (gamesMenuRef.current && !gamesMenuRef.current.contains(e.target)) {
        setGamesMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setGamesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen, gamesMenuOpen]);

  const handleToggleSound = () => {
    const next = toggleSound();
    setMuted(next);
  };

  const handleLogoClick = () => {
    setMenuOpen(false);
    onNavigateHome?.();
  };

  const userAvatar = getAvatarById(user?.avatarId);
  const matchHistory = user ? getDetailedMatchHistory(user.id) : [];
  const levelInfo = user ? calculateCinemaLevel(stats, matchHistory) : null;

  const isGameItemActive = (gameId) => {
    if (currentView !== 'game') return false;
    if (gameId === 'six-degrees' && activeMode === 'custom-path') return true;
    return activeMode === gameId;
  };

  const holidayBulbs = [
    'bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.85)]',
    'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]',
    'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]',
    'bg-sky-300 shadow-[0_0_8px_rgba(125,211,252,0.85)]'
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-sky-300/15 bg-cinema-black/95 backdrop-blur-md">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-white/15" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 top-[2px] flex items-center justify-between px-4 sm:px-8 opacity-95" aria-hidden="true">
        {Array.from({ length: 22 }).map((_, idx) => (
          <span key={idx} className="relative flex flex-col items-center">
            <span className="h-[2px] w-[3px] rounded-t-sm bg-slate-400/70" />
            <span
              className={`holiday-bulb h-2 w-2 rounded-full ${holidayBulbs[idx % holidayBulbs.length]}`}
              style={{ animationDelay: `${(idx % 6) * 0.35}s` }}
            />
          </span>
        ))}
      </div>
      <div className="mx-auto flex h-14 sm:h-[62px] pt-1.5 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <a
          href="/"
          onClick={(e) => {
            if (isModifiedClick(e)) return;
            e.preventDefault();
            handleLogoClick();
          }}
          className="flex items-center gap-2.5 cursor-pointer select-none text-left focus:outline-none group shrink-0"
          title="Today's Cinema Reel"
        >
          <svg
            viewBox="0 0 76 74"
            className="h-11 w-11 shrink-0 -my-1 transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_2px_6px_rgba(245,158,11,0.22)]"
            aria-label="ReelQuest Logo"
          >
            <defs>
              <linearGradient id="navReelGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="40%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <linearGradient id="navSpindleGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="60%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id="navSantaRed" x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#F87171" />
                <stop offset="45%" stopColor="#DC2626" />
                <stop offset="100%" stopColor="#7F1D1D" />
              </linearGradient>
              <linearGradient id="navSantaFur" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
              <mask id="navReelMask">
                <rect width="76" height="74" fill="white" />
                <circle cx="35" cy="45" r="3.6" fill="black" />
                <circle cx="35" cy="30.5" r="4.3" fill="black" />
                <circle cx="48.8" cy="40.5" r="4.3" fill="black" />
                <circle cx="43.5" cy="56.7" r="4.3" fill="black" />
                <circle cx="26.5" cy="56.7" r="4.3" fill="black" />
                <circle cx="21.2" cy="40.5" r="4.3" fill="black" />
              </mask>
            </defs>

            <circle cx="35" cy="45" r="24.5" fill="url(#navReelGold)" mask="url(#navReelMask)" />
            <circle cx="35" cy="45" r="25.8" fill="none" stroke="url(#navReelGold)" strokeWidth="2.2" />
            <circle cx="35" cy="45" r="22.8" fill="none" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.6" strokeDasharray="2.2 2.2" />
            <circle cx="35" cy="45" r="6.6" fill="none" stroke="url(#navSpindleGold)" strokeWidth="1.8" />

            <path
              d="M17 26.5 Q34 15.5 52 24.5"
              stroke="rgba(0,0,0,0.45)"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M18.5 23 C20 10.5, 32 3, 47 7 C54 9, 59 15.5, 58.5 22 C55 20.5, 52.5 21, 50.5 22.5 L49 23 Z"
              fill="url(#navSantaRed)"
            />
            <path
              d="M23.5 18.5 C26.5 11, 34 7.5, 43 9"
              stroke="#FCA5A5"
              strokeOpacity="0.45"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M15.5 24.5 Q34.5 15.5 52.5 22.5 Q54.5 26 51 27.5 Q34.5 21 17.5 28.5 Q14 27.5 15.5 24.5 Z"
              fill="url(#navSantaFur)"
            />
            <circle cx="60" cy="23.5" r="4.8" fill="url(#navSantaFur)" />
          </svg>
          <span className="font-marquee text-2xl tracking-wider text-white leading-none pt-0.5">
            Reel<span className="text-gold">Quest</span>
          </span>
        </a>

        <nav className="hidden lg:flex items-center gap-1.5" aria-label="Daily Games">
          <a
            href="/"
            onClick={(e) => {
              if (isModifiedClick(e)) return;
              e.preventDefault();
              setGamesMenuOpen(false);
              handleLogoClick();
            }}
            className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-marquee text-sm tracking-wider transition whitespace-nowrap ${
              currentView === 'hub'
                ? 'bg-white/[0.06] text-white'
                : 'text-cinema-muted hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Today</span>
            {currentView === 'hub' && (
              <span className="absolute -bottom-[14px] left-2.5 right-2.5 h-[2px] rounded-full bg-gold" />
            )}
          </a>

          <div className="relative" ref={gamesMenuRef}>
            <button
              type="button"
              onClick={() => setGamesMenuOpen((prev) => !prev)}
              className={`relative flex items-center gap-2 rounded-lg px-3 py-1.5 font-marquee text-sm tracking-wider transition whitespace-nowrap ${
                currentView === 'game' || gamesMenuOpen
                  ? 'bg-white/[0.08] text-white border border-gold/30'
                  : 'text-cinema-muted hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span>
                {currentView === 'game'
                  ? (DAILY_GAMES.find((g) => isGameItemActive(g.id))?.shortName || 'Daily Games')
                  : `Daily Games (${DAILY_GAMES.filter((g) => dailyStatus[g.id]?.done).length}/${DAILY_GAMES.length})`}
              </span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${gamesMenuOpen ? 'rotate-180 text-gold' : ''}`} />
              {currentView === 'game' && (
                <span className="absolute -bottom-[14px] left-2.5 right-2.5 h-[2px] rounded-full bg-gold" />
              )}
            </button>

            {gamesMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-[420px] rounded-2xl border border-white/15 bg-[#12151f] p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.92)] z-50 grid grid-cols-2 gap-1.5">
                {DAILY_GAMES.map((game) => {
                  const active = isGameItemActive(game.id);
                  const done = Boolean(dailyStatus[game.id]?.done);
                  return (
                    <a
                      key={game.id}
                      href={game.path}
                      onClick={(e) => {
                        if (isModifiedClick(e)) return;
                        e.preventDefault();
                        setGamesMenuOpen(false);
                        onSelectGame?.(game.id);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'bg-gold/15 text-gold border border-gold/35'
                          : 'text-slate-200 hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            done ? 'bg-emerald-400' : 'border border-slate-500'
                          }`}
                        />
                        <span className="font-marquee text-sm tracking-wider truncate">{game.shortName}</span>
                      </div>
                      {(game.id === 'cinegrid' || game.id === 'connections' || game.id === 'impostor') && (
                        <span className="rounded bg-gold/20 px-1.5 py-0.5 text-[9px] font-extrabold text-gold uppercase">
                          New
                        </span>
                      )}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleSnow && (
            <button
              type="button"
              onClick={onToggleSnow}
              className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border transition ${
                snowEnabled
                  ? 'border-sky-300/35 bg-sky-400/10 text-sky-200 hover:bg-sky-400/20'
                  : 'border-white/[0.08] text-slate-400 hover:text-white'
              }`}
              title={snowEnabled ? 'Turn Holiday Snow Off' : 'Turn Holiday Snow On'}
            >
              <Snowflake className={`h-3.5 w-3.5 ${snowEnabled ? 'animate-pulse' : ''}`} />
            </button>
          )}
          <a
            href="/leaderboard"
            onClick={(e) => {
              if (isModifiedClick(e)) return;
              e.preventDefault();
              onOpenLeaderboard?.();
            }}
            className={`flex h-8 sm:h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 font-marquee text-[13px] sm:text-sm tracking-wider transition border ${
              isLeaderboardActive
                ? 'border-gold/50 bg-gold/10 text-gold'
                : 'border-white/[0.08] bg-transparent text-slate-300 hover:border-white/20 hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-gold" />
            <span className="hidden sm:inline">Leaderboard</span>
          </a>

          {!user?.isPro && (
            <button
              type="button"
              onClick={onOpenPro}
              className="flex h-8 sm:h-9 items-center gap-1.5 rounded-lg bg-gold px-2.5 sm:px-3 text-xs font-extrabold text-cinema-black hover:bg-amber-300 transition active:scale-95"
              title="Upgrade to ReelQuest PRO"
            >
              <Crown className="h-3.5 w-3.5 fill-cinema-black text-cinema-black" />
              <span className="hidden sm:inline">PRO</span>
            </button>
          )}

          {isAuthenticated ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className={`flex h-8 sm:h-9 items-center gap-2 rounded-full border pl-1.5 pr-2.5 text-xs font-semibold transition ${
                  isProfileActive || menuOpen
                    ? 'border-gold/60 bg-gold/10 text-white'
                    : 'border-white/[0.1] bg-cinema-surface text-slate-200 hover:border-white/25'
                }`}
                title="Account & Profile Menu"
                aria-expanded={menuOpen}
              >
                {user?.customAvatarUrl ? (
                  <img
                    src={user.customAvatarUrl}
                    alt={user.username}
                    className="h-6 w-6 rounded-full object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cinema-card text-xs">
                    {userAvatar.emoji}
                  </div>
                )}
                <span className="max-w-[75px] sm:max-w-[100px] truncate font-bold text-white leading-none">
                  {user.username}
                </span>
                {user?.isPro && (
                  <Crown className="h-3 w-3 fill-gold text-gold shrink-0" />
                )}
                <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180 text-gold' : ''}`} />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/15 bg-[#161922] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.92)] z-50 animate-fade-in">
                  <div className="px-3 py-2 border-b border-white/[0.07] mb-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white truncate">{user.username}</span>
                      <span className="text-[11px] font-bold text-gold">Lv.{levelInfo?.level || 1}</span>
                    </div>
                    <span className="text-[11px] text-cinema-muted block truncate mt-0.5">
                      {user.email || 'ReelQuest Cinephile'}
                    </span>
                  </div>

                  <a
                    href="/profile"
                    onClick={(e) => {
                      if (isModifiedClick(e)) return;
                      e.preventDefault();
                      setMenuOpen(false);
                      onOpenProfile?.();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.06] hover:text-white transition"
                  >
                    <User className="h-4 w-4 text-gold shrink-0" />
                    <span>My Profile &amp; Stats</span>
                  </a>

                  <a
                    href="/billing"
                    onClick={(e) => {
                      if (isModifiedClick(e)) return;
                      e.preventDefault();
                      setMenuOpen(false);
                      if (onOpenBilling) onOpenBilling();
                      else onOpenProfile?.();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.06] hover:text-white transition"
                  >
                    <CreditCard className="h-4 w-4 text-gold shrink-0" />
                    <span>{user?.isPro ? 'PRO Active & Billing' : 'Upgrade to PRO'}</span>
                  </a>

                  <button
                    type="button"
                    onClick={handleToggleSound}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.06] hover:text-white transition"
                  >
                    <span className="flex items-center gap-2.5">
                      {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-gold" />}
                      <span>Sound Effects</span>
                    </span>
                    <span className="text-[11px] text-cinema-muted">{muted ? 'Off' : 'On'}</span>
                  </button>

                  <div className="my-1 border-t border-white/[0.07]" />

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleSound}
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/[0.08] text-slate-400 hover:text-white transition"
                title={muted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-gold" />}
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-cinema-surface px-3 text-xs font-semibold text-slate-100 transition hover:border-white/30 hover:text-white"
              >
                <LogIn className="h-3.5 w-3.5 text-cinema-muted" />
                <span>Sign In</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="lg:hidden border-t border-white/[0.05] overflow-x-auto scrollbar-none">
        <div className="mx-auto flex items-center gap-1 px-4 py-1.5 min-w-max">
          <a
            href="/"
            onClick={(e) => {
              if (isModifiedClick(e)) return;
              e.preventDefault();
              handleLogoClick();
            }}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              currentView === 'hub'
                ? 'bg-white/[0.08] text-white'
                : 'text-cinema-muted hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Today</span>
          </a>
          {DAILY_GAMES.map((game) => {
            const active = isGameItemActive(game.id);
            const done = Boolean(dailyStatus[game.id]?.done);
            return (
              <a
                key={game.id}
                href={game.path}
                onClick={(e) => {
                  if (isModifiedClick(e)) return;
                  e.preventDefault();
                  onSelectGame?.(game.id);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white/[0.08] text-white'
                    : 'text-cinema-muted hover:text-white'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    done ? 'bg-emerald-400' : 'border border-slate-500'
                  }`}
                />
                <span>{game.shortName}</span>
              </a>
            );
          })}
        </div>
      </div>
    </header>
  );
}
