import {
  Binary,
  Code2,
  Compass,
  Cpu,
  Flame,
  Layers,
  Lock,
  Rocket,
  Shield,
  Star,
  Trophy,
} from 'lucide-react';
import { ALL_LESSONS, BADGES, CURRICULUM_MODULES } from '../data/curriculum';
import { BadgeDef, LocalDatabase, StudentAccount } from '../types';
import { Mascot } from './Mascot';
import { BannerVectorArt } from './VectorShapes';

interface AchievementsViewProps {
  account: StudentAccount;
  db: LocalDatabase;
}

function BadgeIcon({ icon, unlocked }: { icon: BadgeDef['icon']; unlocked: boolean }) {
  const cls = `w-5 h-5 ${unlocked ? 'text-[#131A1D]' : 'text-[#5B8088]'}`;
  switch (icon) {
    case 'rocket':
      return <Rocket className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    case 'layers':
      return <Layers className={cls} />;
    case 'binary':
      return <Binary className={cls} />;
    case 'cpu':
      return <Cpu className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'code':
      return <Code2 className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'trophy':
      return <Trophy className={cls} />;
  }
}

export function AchievementsView({ account, db }: AchievementsViewProps) {
  const unlockedSet = new Set(account.unlockedBadges);
  const completedLessonsCount = Object.keys(account.lessonResults).length;
  const totalStars = Object.values(account.lessonResults).reduce((sum, r) => sum + r.stars, 0);
  const maxStars = ALL_LESSONS.length * 3;

  const roster = Object.values(db.accounts).sort((a, b) => b.xp - a.xp);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Vector-Adorned Monochrome Sea-Glass Summary Banner */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#1F343A] via-[#34545D] to-[#4E7680] border border-[#9AC0C6]/40 text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-2xl shadow-black/30">
        <BannerVectorArt variant="rings" className="absolute -right-8 -bottom-6 w-72 opacity-65" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5">
          <Mascot mood={unlockedSet.size >= 3 ? 'celebrate' : 'idle'} size="md" />
          <div>
            <p className="text-xs font-bold text-[#BDD9DC] mb-1 tabular-nums">
              Код {account.accessCode} · Открыто наград: {unlockedSet.size} из {BADGES.length}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Достижения и рейтинг — {account.name}
            </h1>
            <p className="text-sm text-[#DCEEEF] mt-1">
              За каждый урок, точный ответ и решённую задачу ЕГЭ вы получаете опыт и медали.
            </p>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-white/15 shrink-0 tabular-nums">
          <div className="bg-[#12191C]/60 border border-[#9AC0C6]/25 rounded-2xl px-4 py-3 text-center">
            <div className="font-display text-2xl font-bold text-[#EEF7F7]">{account.xp}</div>
            <div className="text-xs text-[#9AC0C6]">Опыт XP</div>
          </div>
          <div className="bg-[#12191C]/60 border border-[#9AC0C6]/25 rounded-2xl px-4 py-3 text-center">
            <div className="font-display text-2xl font-bold text-[#DCEEEF]">
              {totalStars}/{maxStars}
            </div>
            <div className="text-xs text-[#9AC0C6]">Звёзды</div>
          </div>
          <div className="bg-[#12191C]/60 border border-[#9AC0C6]/25 rounded-2xl px-4 py-3 text-center">
            <div className="font-display text-2xl font-bold text-white">
              {completedLessonsCount}/{ALL_LESSONS.length}
            </div>
            <div className="text-xs text-[#9AC0C6]">Уроки</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Badges Grid */}
        <section className="lg:col-span-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#EEF7F7] mb-4">Медали и награды</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {BADGES.map((badge) => {
                const unlocked = unlockedSet.has(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`rounded-2xl border p-4 flex items-start gap-4 transition-colors shadow-lg shadow-black/20 ${
                      unlocked
                        ? 'bg-gradient-to-br from-[#263A40] to-[#1C2A2F] border-[#BDD9DC]/45'
                        : 'bg-[#1B2529]/90 border-[#789FA7]/20 opacity-80'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        unlocked
                          ? 'bg-gradient-to-br from-[#DCEEEF] to-[#BDD9DC] shadow-md'
                          : 'bg-[#12191C] border border-[#789FA7]/20'
                      }`}
                    >
                      {unlocked ? (
                        <BadgeIcon icon={badge.icon} unlocked />
                      ) : (
                        <Lock className="w-4 h-4 text-[#5B8088]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white">{badge.title}</h3>
                      <p className="text-xs text-[#B7D3D6] mt-0.5 leading-relaxed">
                        {unlocked ? badge.description : badge.conditionText}
                      </p>
                      <div
                        className={`text-[11px] font-bold mt-1.5 ${
                          unlocked ? 'text-emerald-300' : 'text-[#5B8088]'
                        }`}
                      >
                        {unlocked ? 'Получена' : 'Не открыта'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Module Mastery Progress */}
          <div className="bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-6 space-y-4 shadow-xl shadow-black/25">
            <h2 className="font-display text-lg font-bold text-white">Прогресс по модулям</h2>
            <div className="space-y-4">
              {CURRICULUM_MODULES.map((mod) => {
                const done = mod.lessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
                const pct = Math.round((done / mod.lessons.length) * 100);
                return (
                  <div key={mod.id}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-[#EEF7F7]">
                        {mod.order}. {mod.title}
                      </span>
                      <span className="font-mono text-[#9AC0C6] tabular-nums">
                        {done} / {mod.lessons.length} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#12191C] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-transform duration-300 origin-left ${
                          mod.part === 'python'
                            ? 'bg-gradient-to-r from-[#5B8088] to-[#BDD9DC]'
                            : 'bg-gradient-to-r from-[#789FA7] to-[#EEF7F7]'
                        }`}
                        style={{ transform: `scaleX(${Math.max(pct > 0 ? 0.04 : 0, pct / 100)})` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Local Class Leaderboard */}
        <aside className="lg:col-span-4 relative overflow-hidden bg-gradient-to-b from-[#172327] to-[#12191C] border border-[#789FA7]/35 text-white rounded-3xl p-6 shadow-2xl shadow-black/30">
          <BannerVectorArt variant="diamonds" className="absolute -right-12 -bottom-10 w-44 opacity-25" />
          <div className="relative z-10 flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold">Рейтинг группы</h2>
            <span className="text-xs text-[#BDD9DC] font-mono font-bold tabular-nums">
              {roster.length} / 20
            </span>
          </div>

          <div className="relative z-10 divide-y divide-[#789FA7]/15">
            {roster.map((st, idx) => {
              const isMe = st.accessCode === account.accessCode;
              const lessonsDone = Object.keys(st.lessonResults).length;
              return (
                <div
                  key={st.accessCode}
                  className={`py-3 flex items-center justify-between gap-3 ${
                    isMe ? 'text-white' : 'text-[#C4DFE2]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 text-center font-mono text-xs font-bold tabular-nums shrink-0 ${
                        idx === 0
                          ? 'text-[#EEF7F7]'
                          : idx === 1
                          ? 'text-[#BDD9DC]'
                          : idx === 2
                          ? 'text-[#9AC0C6]'
                          : 'text-[#5B8088]'
                      }`}
                    >
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {st.name} {isMe ? '(вы)' : ''}
                      </div>
                      <div className="text-[11px] text-[#789FA7] font-mono tabular-nums">
                        {st.accessCode} · {lessonsDone}/{ALL_LESSONS.length} ур.
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold text-[#DCEEEF] tabular-nums shrink-0">
                    {st.xp} XP
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
