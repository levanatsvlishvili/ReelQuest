import React, { useState } from 'react';
import {
  X,
  Film,
  Users,
  Target,
  Zap,
  Trophy,
  Flame,
  Search,
  Image,
  TrendingUp,
  Award,
  Crown,
  ChevronRight,
  Sparkles,
  Info,
  Clock,
  Smile,
  Star,
  Calendar,
  Grid3X3,
  Layers,
  UserX
} from 'lucide-react';

export function HowToPlayModal({ isOpen, onClose, initialTab = 'overview' }) {
  const [activeTab, setActiveTab] = useState(initialTab);

  if (!isOpen) return null;

  const tabs = [
    { id: 'overview', label: 'About & Games', icon: Info },
    { id: 'beat-otara', label: 'Beat Otara', icon: Zap },
    { id: 'frame-sleuth', label: 'Frame Sleuth', icon: Image },
    { id: 'timecode', label: 'Timecode', icon: Clock },
    { id: 'cinemoji', label: 'CineMoji', icon: Smile },
    { id: 'top10-rating', label: 'IMDb Top 10', icon: Star },
    { id: 'top10-year', label: 'Year Top 10', icon: Calendar },
    { id: 'cinegrid', label: 'CineGrid', icon: Grid3X3 },
    { id: 'connections', label: 'Connections', icon: Layers },
    { id: 'impostor', label: 'Who Is Imposter?', icon: UserX },
    { id: 'spotle', label: 'Spotle', icon: Search },
    { id: 'box-office', label: 'Box Office Clash', icon: TrendingUp },
    { id: 'progression', label: 'XP & Streaks', icon: Award }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md animate-fade-in">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gold/40 bg-gradient-to-b from-cinema-card via-cinema-surface to-cinema-black p-5 sm:p-7 shadow-2xl scrollbar-thin flex flex-col">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-2 text-cinema-muted transition hover:bg-cinema-border hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-cinema-border/70 pb-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold/20 text-gold border border-gold/40 shadow-gold-glow">
            <Film className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg sm:text-xl font-black text-white tracking-wide">
                Reel<span className="text-gold">Quest</span> Guide
              </h3>
              <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold border border-gold/30">
                Rulebook
              </span>
            </div>
            <p className="text-xs text-cinema-muted">
              Platform overview, game rules, and progression guide
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-cinema-border/50">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  isActive
                    ? 'bg-gold/20 text-gold border border-gold/40 shadow-gold-glow'
                    : 'text-cinema-muted hover:text-white hover:bg-cinema-surface border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="my-5 space-y-4 text-xs">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-gold/30 bg-gold/10 p-4 leading-relaxed text-slate-200">
                <div className="flex items-center gap-2 mb-1.5">
                  <Sparkles className="h-4 w-4 text-gold" />
                  <strong className="text-white font-bold text-sm">Welcome to ReelQuest</strong>
                </div>
                <p className="text-xs text-cinema-muted">
                  ReelQuest is the daily Hollywood cinema gaming platform where movie buffs, trivia lovers, and film enthusiasts test their knowledge across multiple daily game modes, build streaks, level up their Hollywood ranks, and climb the global leaderboards.
                </p>
              </div>

              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 pt-1">
                Daily Game Modes
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Game 1: Beat Otara */}
                <div
                  onClick={() => setActiveTab('beat-otara')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gold/20 text-gold border border-gold/30">
                        <Zap className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-gold transition">Beat Otara</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      Six Degrees
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Connect two Hollywood actors through shared movies and co-stars in the fewest hops. Match Otara the Cinema Oracle's par path.
                  </p>
                  <span className="text-[10px] font-bold text-gold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                {/* Game 2: Spotle */}
                <div
                  onClick={() => setActiveTab('spotle')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                        <Search className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-cyan-300 transition">Spotle</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      Mystery Film
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Deduce the mystery movie in up to 10 guesses. Every guess reveals clues: director, year, genres, top cast, and rating.
                  </p>
                  <span className="text-[10px] font-bold text-cyan-400 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                {/* Game 3: Frame Sleuth */}
                <div
                  onClick={() => setActiveTab('frame-sleuth')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        <Image className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-emerald-300 transition">Frame Sleuth</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      6 Stills
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Identify the movie from cinematic scene stills. Starts with a difficult shot; each wrong guess or skip reveals a clearer frame.
                  </p>
                  <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('timecode')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-gold border border-gold/30">
                        <Clock className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-gold transition">Timecode</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      HH:MM:SS
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Enter any exact timestamp within the film&apos;s runtime to read the screenplay dialogue spoken at that moment across 6 probes.
                  </p>
                  <span className="text-[10px] font-bold text-gold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('cinemoji')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-pink-500/20 text-pink-300 border border-pink-500/30">
                        <Smile className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-pink-300 transition">CineMoji</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      7 Story Emojis
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Decode the movie from a curated 7-emoji story sequence. Starts with 2 opening emojis and unlocks 1 more per attempt, plus full scene breakdowns after finishing.
                  </p>
                  <span className="text-[10px] font-bold text-pink-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                {/* Game 4: Box Office Clash */}
                <div
                  onClick={() => setActiveTab('box-office')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30">
                        <TrendingUp className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-purple-300 transition">Box Office Clash</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      Higher / Lower
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Compare two iconic movies and guess which earned more at the worldwide box office. Play the 5-round Daily Challenge or Endless Streak!
                  </p>
                  <span className="text-[10px] font-bold text-purple-400 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('top10-rating')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        <Star className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-amber-300 transition">Top 10: IMDb</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      3 Attempts
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Rank 10 curated films from highest (#1) to lowest (#10) IMDb rating. Exact slots lock in green.
                  </p>
                  <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('top10-year')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/30">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-sky-300 transition">Top 10: Release</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      3 Attempts
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Order 10 curated films from newest (#1) to oldest (#10) release year across 3 attempts.
                  </p>
                  <span className="text-[10px] font-bold text-sky-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('cinegrid')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        <Grid3X3 className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-indigo-300 transition">CineGrid</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      3×3 Matrix
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Fill all 9 cells in the 3×3 matrix with unique films that match both the row and column criteria.
                  </p>
                  <span className="text-[10px] font-bold text-indigo-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('connections')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        <Layers className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-purple-300 transition">Connections</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      4×4 Groups
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Group 16 cinema tiles into 4 hidden quartets from Yellow (Easy) to Purple (Tricky) within 4 mistakes.
                  </p>
                  <span className="text-[10px] font-bold text-purple-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>

                <div
                  onClick={() => setActiveTab('impostor')}
                  className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-2 cursor-pointer hover:border-gold/50 transition group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        <UserX className="h-4 w-4" />
                      </div>
                      <span className="font-bold text-white group-hover:text-rose-300 transition">Who Is Imposter?</span>
                    </div>
                    <span className="rounded bg-cinema-card px-2 py-0.5 text-[10px] text-cinema-muted font-mono">
                      10 Suspects
                    </span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Select every actor (leads &amp; cameos) who appeared in the center movie and leave imposters unselected.
                  </p>
                  <span className="text-[10px] font-bold text-rose-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>Read detailed rules</span>
                    <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-cinema-border/70 bg-cinema-surface/40 p-3 flex items-center justify-between text-[11px] text-cinema-muted">
                <span>⏰ All daily puzzles reset automatically every day at <strong>00:00 UTC</strong>.</span>
                <span className="text-gold font-bold">1 Challenge Per Game / Day</span>
              </div>
            </div>
          )}

          {activeTab === 'beat-otara' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-gold/30 bg-gold/10 p-4">
                <strong className="text-gold font-bold uppercase tracking-wider block mb-1">
                  🎯 Objective: Connect the Stars
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Navigate the Hollywood filmography graph to connect the <strong>Start Star</strong> to the <strong>Target Star</strong> using shared films and co-stars in the fewest possible hops.
                </p>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold/20 text-gold text-[11px]">1</span>
                    <span>Pick a Movie</span>
                  </div>
                  <p className="text-xs text-cinema-muted pl-7">
                    From the current actor, choose any credited film from their career filmography.
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold/20 text-gold text-[11px]">2</span>
                    <span>Pick a Co-Star</span>
                  </div>
                  <p className="text-xs text-cinema-muted pl-7">
                    Select any co-star who appeared in that same movie to continue the chain.
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold/20 text-gold text-[11px]">3</span>
                    <span>Reach the Destination Star</span>
                  </div>
                  <p className="text-xs text-cinema-muted pl-7">
                    When one of your co-stars matches the destination star, your path is complete!
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-300">
                    <Zap className="h-4 w-4 text-amber-400" />
                    <span>Otara's Par Benchmark</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Otara calculates the mathematical shortest path (typically 2 to 3 hops). Matching Otara's Par gives you the highest XP bonus and victory prestige!
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'spotle' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4">
                <strong className="text-cyan-400 font-bold uppercase tracking-wider block mb-1">
                  🔍 Objective: Deduce the Mystery Film
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Guess the hidden movie in <strong>10 attempts or fewer</strong>. Each guess gives you strategic attribute comparisons.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1">
                  <strong className="text-white block font-semibold">Comparison Clues:</strong>
                  <ul className="space-y-1 text-cinema-muted pl-4 list-disc text-[11px]">
                    <li><strong className="text-slate-200">Director:</strong> Green if direct match, dark if different director.</li>
                    <li><strong className="text-slate-200">Release Year:</strong> Green on exact match, orange within ±3 years, with arrows indicating Newer (↑) or Older (↓).</li>
                    <li><strong className="text-slate-200">Genres:</strong> Green for full match, orange for shared genres.</li>
                    <li><strong className="text-slate-200">Top Cast:</strong> Highlights actors appearing in both movies.</li>
                    <li><strong className="text-slate-200">Score:</strong> Compares film rating (Higher ↑ or Lower ↓).</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 text-xs text-slate-300">
                  <strong className="text-gold block mb-1">Direct Hint Buttons:</strong>
                  Unlock the <strong>Tagline</strong> button after 3 guesses and the <strong>Lead Cast</strong> button after 6 guesses (or immediately with PRO).
                </div>
              </div>
            </div>
          )}

          {activeTab === 'frame-sleuth' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <strong className="text-emerald-400 font-bold uppercase tracking-wider block mb-1">
                  🖼️ Objective: Smart Focal Pull-Back
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Identify today&apos;s movie across <strong>6 progressive camera steps</strong> ordered strictly from hardest detail crop to iconic wide shot.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1 text-xs">
                  <strong className="text-white block font-semibold">How It Works:</strong>
                  <ul className="space-y-1.5 text-cinema-muted pl-4 list-disc text-[11px]">
                    <li><strong className="text-slate-200">Frame 1 (3.8× Detail Lens):</strong> Tightly zoomed onto an environment detail or prop with zero actor face giveaways.</li>
                    <li><strong className="text-slate-200">Frames 2–5 (Camera Pull-Back):</strong> Each wrong guess or Pull Back widens the camera angle and unlocks progressive clues (Era, Genre, Tagline, Director).</li>
                    <li><strong className="text-slate-200">Frame 6 (1.0× Full Shot):</strong> Uncropped hero shot from the film.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'timecode' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                <strong className="text-gold font-bold uppercase tracking-wider block mb-1">
                  ⏱️ Objective: Deduce the Film by Timestamp
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Dial any exact <strong>HH:MM:SS</strong> timestamp to inspect the dialogue spoken at that moment in today&apos;s secret film across <strong>6 probes</strong>.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1 text-xs">
                  <strong className="text-white block font-semibold">How It Works:</strong>
                  <ul className="space-y-1.5 text-cinema-muted pl-4 list-disc text-[11px]">
                    <li><strong className="text-slate-200">Probe Any Scene:</strong> Type a timecode within the film&apos;s length or scrub the timeline bar. Silent moments automatically snap to the nearest active dialogue scene.</li>
                    <li><strong className="text-slate-200">Character Speakers:</strong> Every line displays the speaking character&apos;s name right from your first probe so you can follow the scene clearly.</li>
                    <li><strong className="text-slate-200">Progressive Clues:</strong> Probe 3 unlocks Era &amp; Genre, and Probe 5 unlocks the Director.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'box-office' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-purple-500/30 bg-purple-500/10 p-4">
                <strong className="text-purple-400 font-bold uppercase tracking-wider block mb-1">
                  💰 Objective: Higher or Lower Gross
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Two iconic films are placed side by side. Guess whether Movie B grossed <strong>HIGHER</strong> or <strong>LOWER</strong> than Movie A at the worldwide box office.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1.5 text-xs">
                  <strong className="text-white block font-semibold">Game Modes:</strong>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className="rounded-lg bg-cinema-black/60 p-2.5 border border-cinema-border/60">
                      <strong className="text-gold block text-xs">Daily Challenge</strong>
                      <span className="text-[11px] text-cinema-muted">
                        5 curated rounds every day. Strive for a perfect 5/5 score to max out daily XP!
                      </span>
                    </div>
                    <div className="rounded-lg bg-cinema-black/60 p-2.5 border border-cinema-border/60">
                      <strong className="text-purple-400 block text-xs">Endless Streak</strong>
                      <span className="text-[11px] text-cinema-muted">
                        Survive as many correct rounds as possible. One wrong answer ends your run!
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'cinemoji' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-pink-500/30 bg-pink-500/10 p-4">
                <strong className="text-pink-300 font-bold uppercase tracking-wider block mb-1">
                  😀 Objective: Decode the 7-Emoji Film Storyboard
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Identify the secret movie in up to <strong>6 attempts</strong> from 7 chronologically curated story emojis representing memorable scenes, turning points, and signature elements.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500/20 text-pink-300 text-[11px]">1</span>
                    <span>2 Opening Emojis Unlocked on Attempt 1</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted pl-7 leading-relaxed">
                    Every puzzle begins with Emojis <strong>#1</strong> and <strong>#2</strong> already revealed so you immediately see the film&apos;s opening hook.
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500/20 text-pink-300 text-[11px]">2</span>
                    <span>+1 Story Emoji &amp; Progressive Hints</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted pl-7 leading-relaxed">
                    Each wrong guess or <strong>Next Emoji</strong> skip unlocks the next story emoji up to all 7 emojis. Bonus clues unlock automatically: <strong>Era &amp; Genre</strong> (Attempt 3), <strong>Tagline</strong> (Attempt 4), <strong>Director</strong> (Attempt 5), and <strong>Lead Star</strong> (Attempt 6).
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500/20 text-pink-300 text-[11px]">3</span>
                    <span>Full Post-Game Scene Breakdown</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted pl-7 leading-relaxed">
                    Once the round concludes, every single emoji (#1 through #7) is revealed alongside its exact plot and scene meaning!
                  </p>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'top10-rating' || activeTab === 'top10-year') && (
            <div className="space-y-4">
              <div className={`rounded-2xl border p-4 ${
                activeTab === 'top10-rating'
                  ? 'border-amber-500/30 bg-amber-500/10'
                  : 'border-sky-500/30 bg-sky-500/10'
              }`}>
                <strong className={`font-bold uppercase tracking-wider block mb-1 ${
                  activeTab === 'top10-rating' ? 'text-amber-300' : 'text-sky-300'
                }`}>
                  {activeTab === 'top10-rating'
                    ? '⭐ Objective: Rank 10 Films by IMDb Rating'
                    : '📅 Objective: Order 10 Films by Release Year'}
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {activeTab === 'top10-rating'
                    ? 'Arrange all 10 curated films in descending order from highest IMDb rating (#1) to lowest (#10) within 3 attempts.'
                    : 'Arrange all 10 curated films in descending order from newest release year (#1) to oldest (#10) within 3 attempts.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold/20 text-gold text-[11px]">1</span>
                    <span>Reorder by Drag, Swap, or Arrows</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted pl-7 leading-relaxed">
                    Drag cards, tap two cards to swap them, or use the ↑/↓ buttons on each row.
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold/20 text-gold text-[11px]">2</span>
                    <span>Exact Ranks Lock Green</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted pl-7 leading-relaxed">
                    Submitting an attempt locks every film placed in its exact rank and reveals its true value, while misplaced films show whether they belong higher or lower.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'cinegrid' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4">
                <strong className="text-indigo-300 font-bold uppercase tracking-wider block mb-1">
                  🎬 Objective: Complete the 3×3 Film Matrix
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Fill all 9 cells in the grid with unique movies that satisfy both the row condition and column condition within 11 total guesses.
                </p>
              </div>
              <div className="space-y-2.5">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3.5 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300 text-[11px]">1</span>
                    <span>No Duplicate Films</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted pl-7 leading-relaxed">
                    Every movie can only be placed once per daily grid.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'connections' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-purple-500/30 bg-purple-500/10 p-4">
                <strong className="text-purple-300 font-bold uppercase tracking-wider block mb-1">
                  🧩 Objective: Group 16 Tiles into 4 Quartets
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Select 4 movies or actors that share a hidden connection and submit your quartet. Clear all 4 groups before making 4 mistakes.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3">
                  <p className="text-xs font-bold text-amber-300">🟨 Yellow — Easy</p>
                  <p className="mt-1 text-[11px] text-zinc-300">Clear themes like shared setting, franchise, or obvious plot hook.</p>
                </div>
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                  <p className="text-xs font-bold text-emerald-300">🟩 Green — Medium</p>
                  <p className="mt-1 text-[11px] text-zinc-300">Director filmographies, studio eras, or recurring collaborators.</p>
                </div>
                <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-3">
                  <p className="text-xs font-bold text-sky-300">🟦 Blue — Hard</p>
                  <p className="mt-1 text-[11px] text-zinc-300">Title wordplay, awards milestones, or subtle cinema links.</p>
                </div>
                <div className="rounded-xl border border-purple-500/25 bg-purple-500/10 p-3">
                  <p className="text-xs font-bold text-purple-300">🟪 Purple — Tricky</p>
                  <p className="mt-1 text-[11px] text-zinc-300">Clever misdirection and twist categories designed to bait overlaps.</p>
                </div>
              </div>
              <p className="text-[11px] text-cinema-muted leading-relaxed">
                Guessing 3 of 4 matching tiles triggers a <strong className="text-amber-300">One away!</strong> warning without repeating identical guesses.
              </p>
            </div>
          )}

          {activeTab === 'impostor' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
                <strong className="text-rose-300 font-bold uppercase tracking-wider block mb-1">
                  🕵️ Objective: Expose the Cast Imposters
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  10 actors surround the target movie. Select <strong className="text-white">every actor</strong> who actually appeared in the film (including leads and cameos) and leave the imposters unselected.
                </p>
              </div>
              <p className="text-[11px] text-cinema-muted leading-relaxed">
                Watch out: a board can have several imposters—or <strong className="text-white">zero imposters</strong>! Score 8/10 or higher to win; 10/10 earns a Flawless rating.
              </p>
            </div>
          )}

          {activeTab === 'progression' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-gold/30 bg-gold/10 p-4">
                <strong className="text-gold font-bold uppercase tracking-wider block mb-1">
                  🏆 Hollywood Progression System
                </strong>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Every match you play contributes to your permanent Cinephile profile, level titles, and activity heatmap.
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <Flame className="h-4 w-4 text-orange-400" />
                    <span>Daily Streaks & XP Bonanza</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Play consecutive days to build your Daily Streak. A 3+ day streak activates a <strong>1.5x XP Bonanza Multiplier</strong> on all match rewards.
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <Award className="h-4 w-4 text-purple-400" />
                    <span>Cinema Levels & Titles</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Progress through 50 Hollywood ranks from <em>Ticket Taker</em> (Lvl 1) $\to$ <em>Film Critic</em> (Lvl 10) $\to$ <em>Legendary Auteur</em> (Lvl 50).
                  </p>
                </div>

                <div className="rounded-xl border border-cinema-border bg-cinema-surface/60 p-3 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <Crown className="h-4 w-4 text-gold" />
                    <span>ReelQuest PRO VIP</span>
                  </div>
                  <p className="text-[11px] text-cinema-muted leading-relaxed">
                    Unlock infinite custom actor-to-actor challenges, access the entire 30,000+ TMDB filmography graph, and sport a golden crown badge on the global leaderboards.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-cinema-border/70">
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-gradient-to-r from-gold via-amber-400 to-gold-dark py-2.5 text-xs font-black text-cinema-black shadow-gold-glow transition hover:opacity-90 active:scale-95"
          >
            Start Playing ReelQuest
          </button>
        </div>
      </div>
    </div>
  );
}
