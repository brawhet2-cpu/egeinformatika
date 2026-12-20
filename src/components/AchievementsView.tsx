import { motion } from 'motion/react';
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
import { FIPI_TASKS } from '../data/fipiTasks';
import { BadgeDef, StudentAccount } from '../types';
import { Mascot } from './Mascot';
import {
  AnimatedNumber,
  EASE_OUT,
  FadeRise,
  ScrollReveal,
  SpotlightCard,
  StaggerGroup,
  StaggerItem,
} from './MotionPrimitives';

interface AchievementsViewProps {
  account: StudentAccount;
}

function BadgeIcon({ icon, unlocked }: { icon: BadgeDef['icon']; unlocked: boolean }) {
  const cls = `w-4 h-4 ${unlocked ? 'text-[#67D5CF]' : 'text-[#525C68]'}`;
  switch (icon) {
    case 'rocket':
      return <Rocket className={cls} strokeWidth={1.5} />;
    case 'compass':
      return <Compass className={cls} strokeWidth={1.5} />;
    case 'layers':
      return <Layers className={cls} strokeWidth={1.5} />;
    case 'binary':
      return <Binary className={cls} strokeWidth={1.5} />;
    case 'cpu':
      return <Cpu className={cls} strokeWidth={1.5} />;
    case 'flame':
      return <Flame className={cls} strokeWidth={1.5} />;
    case 'star':
      return <Star className={cls} strokeWidth={1.5} />;
    case 'code':
      return <Code2 className={cls} strokeWidth={1.5} />;
    case 'shield':
      return <Shield className={cls} strokeWidth={1.5} />;
    case 'trophy':
      return <Trophy className={cls} strokeWidth={1.5} />;
  }
}

export function AchievementsView({ account }: AchievementsViewProps) {
  const unlockedSet = new Set(account.unlockedBadges);
  const completedLessonsCount = Object.keys(account.lessonResults).length;
  const totalStars = Object.values(account.lessonResults).reduce((sum, r) => sum + r.stars, 0);
  const maxStars = ALL_LESSONS.length * 3;
  const fipiSolved = (account.solvedFipiIds || []).length;
  const passedExams = CURRICULUM_MODULES.filter((m) => account.examResults?.[m.id]?.passed).length;

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Summary Header with CRT Showcase Stage — starts directly with Unbounded H1 */}
      <FadeRise offset={12} duration={0.4}>
        <SpotlightCard
          as="section"
          className="crt-stage rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <Mascot mood={unlockedSet.size >= 3 ? 'celebrate' : 'idle'} size="md" />
            <div className="space-y-1.5">
              <h1 className="font-display-hero text-2xl sm:text-3xl text-[#EDF2F5]">
                Достижения — {account.name}
              </h1>
              <p className="text-sm text-[#97A3B0]">
                Медали, контрольные зачёты и статистика подготовки к ЕГЭ.
              </p>
              <div className="text-xs font-mono text-[#67D5CF] pt-0.5 tabular-nums">
                Открыто наград: {unlockedSet.size} из {BADGES.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-4 md:pt-0 border-t md:border-t-0 border-white/[0.08] shrink-0 tabular-nums">
            <div className="bg-[#0F151B]/90 border border-white/[0.08] rounded-xl px-3.5 py-3 text-center">
              <div className="font-mono text-lg font-medium text-[#67D5CF]">
                <AnimatedNumber value={account.xp} />
              </div>
              <div className="text-[11px] text-[#97A3B0] mt-0.5">Опыт XP</div>
            </div>
            <div className="bg-[#0F151B]/90 border border-white/[0.08] rounded-xl px-3.5 py-3 text-center">
              <div className="font-mono text-lg font-medium text-[#4CC38A]">
                <AnimatedNumber value={totalStars} />/{maxStars}
              </div>
              <div className="text-[11px] text-[#97A3B0] mt-0.5">Звёзды</div>
            </div>
            <div className="bg-[#0F151B]/90 border border-white/[0.08] rounded-xl px-3.5 py-3 text-center">
              <div className="font-mono text-lg font-medium text-[#EDF2F5]">
                <AnimatedNumber value={completedLessonsCount} />/{ALL_LESSONS.length}
              </div>
              <div className="text-[11px] text-[#97A3B0] mt-0.5">Уроки</div>
            </div>
            <div className="bg-[#0F151B]/90 border border-white/[0.08] rounded-xl px-3.5 py-3 text-center">
              <div className="font-mono text-lg font-medium text-[#F0BC68]">
                <AnimatedNumber value={fipiSolved} />/{FIPI_TASKS.length}
              </div>
              <div className="text-[11px] text-[#97A3B0] mt-0.5">ФИПИ</div>
            </div>
          </div>
        </SpotlightCard>
      </FadeRise>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Badges Grid with choreographed stagger */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-medium text-[#EDF2F5]">Медали и награды</h2>
            <span className="font-mono text-xs text-[#7A8694] tabular-nums">
              {unlockedSet.size} / {BADGES.length}
            </span>
          </div>
          <StaggerGroup inView stagger={0.045} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {BADGES.map((badge) => {
              const unlocked = unlockedSet.has(badge.id);
              return (
                <StaggerItem key={badge.id}>
                  <div
                    className={`rounded-xl border p-4 flex items-start gap-3.5 transition-colors h-full ${
                      unlocked
                        ? 'surface-card bg-[#152429] border-[#67D5CF]/40'
                        : 'bg-[#12171D] border-white/[0.07] opacity-75'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${
                        unlocked
                          ? 'bg-[#0F151B] border-[#67D5CF]/45'
                          : 'bg-[#0E1217] border-white/[0.08]'
                      }`}
                    >
                      {unlocked ? (
                        <BadgeIcon icon={badge.icon} unlocked />
                      ) : (
                        <Lock className="w-4 h-4 text-[#525C68]" strokeWidth={1.5} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-[#EDF2F5]">{badge.title}</h3>
                      <p className="text-xs text-[#97A3B0] mt-0.5 leading-relaxed">
                        {unlocked ? badge.description : badge.conditionText}
                      </p>
                      <div
                        className={`text-[11px] font-mono mt-1.5 ${
                          unlocked ? 'text-[#4CC38A]' : 'text-[#7A8694]'
                        }`}
                      >
                        {unlocked ? 'Получена' : 'Не открыта'}
                      </div>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </section>

        {/* Module Mastery Progress Sidebar */}
        <ScrollReveal className="lg:col-span-5">
          <aside className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-medium text-[#EDF2F5]">Прогресс по модулям</h2>
              <span className="font-mono text-xs text-[#97A3B0] tabular-nums">
                Зачёты {passedExams}/{CURRICULUM_MODULES.length}
              </span>
            </div>

            <div className="space-y-4">
              {CURRICULUM_MODULES.map((mod, idx) => {
                const done = mod.lessons.filter((l) => Boolean(account.lessonResults[l.id])).length;
                const pct = Math.round((done / mod.lessons.length) * 100);
                const examRes = account.examResults?.[mod.id];
                const barColor = mod.part === 'ege' ? '#F0BC68' : '#67D5CF';

                return (
                  <div key={mod.id}>
                    <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                      <span className="font-medium text-[#EDF2F5] truncate">
                        <span className="font-mono mr-1.5" style={{ color: barColor }}>
                          {String(mod.order).padStart(2, '0')}
                        </span>
                        {mod.title}
                      </span>
                      <span className="font-mono text-[#97A3B0] tabular-nums shrink-0">
                        {done}/{mod.lessons.length}
                        {examRes?.passed ? (
                          <span className="text-[#4CC38A] ml-1.5">
                            · Зачёт {examRes.bestPercent}%
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#090C10] rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full origin-left"
                        style={{
                          backgroundColor: pct === 100 ? '#4CC38A' : barColor,
                        }}
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: Math.max(pct > 0 ? 0.04 : 0, pct / 100) }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{ duration: 0.6, delay: idx * 0.05, ease: EASE_OUT }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </ScrollReveal>
      </div>
    </div>
  );
}
