import React, { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, FileUp, Play, Terminal, User } from 'lucide-react';
import { motion } from 'motion/react';
import { ALL_LESSONS } from '../data/curriculum';
import { runPython } from '../engine/pythonRunner';
import { LocalDatabase, StudentAccount } from '../types';
import { Mascot } from './Mascot';
import { EASE_OUT, FadeRise, SpotlightCard } from './MotionPrimitives';
import { PythonCodeView } from './PythonCodeView';

interface AuthGateProps {
  db: LocalDatabase;
  onLogin: (name: string, existingCode?: string) => string | null;
  onImportJson: (raw: string) => { ok: boolean; message: string };
}

const WELCOME_SNIPPET = `# Задание ЕГЭ №5: поиск минимального N
for n in range(1, 20):
    b = bin(n)[2:]
    r = int(b + str(b.count('1') % 2), 2)
    if r > 25:
        print(f"Ответ: N = {n}, R = {r}")
        break`;

export function AuthGate({ db, onLogin, onImportJson }: AuthGateProps) {
  const existingAccounts: StudentAccount[] = Object.values(db.accounts);

  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [demoOut, setDemoOut] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const err = onLogin(name);
    if (err) setError(err);
  };

  const handleRunDemo = () => {
    const res = runPython(WELCOME_SNIPPET);
    setDemoOut(res.error ? `Ошибка: ${res.error}` : res.stdout || '(пусто)');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      if (!res.ok) {
        setImportNotice({ ok: false, text: res.message });
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="min-h-screen app-canvas flex flex-col">
      {/* Borderless top masthead */}
      <header className="w-full text-[#EDF2F5]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <div className="inline-flex items-center gap-2.5 font-display-hero text-base sm:text-lg font-medium tracking-[-0.02em] whitespace-nowrap shrink-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-lg bg-[#141A21] border border-white/[0.12] flex items-center justify-center"
            >
              <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4">
                <rect x="2.5" y="3.5" width="15" height="11" rx="2.5" stroke="#67D5CF" strokeWidth="1.5" />
                <path d="M6.5 8L8.5 9.5L6.5 11" stroke="#EDF2F5" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="10.5" y1="11" x2="13.5" y2="11" stroke="#67D5CF" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="7" y1="17" x2="13" y2="17" stroke="#7A8694" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            <span>
              Питон<span className="text-[#67D5CF]">ЕГЭ</span>
            </span>
          </div>
          <div className="text-xs sm:text-sm text-[#97A3B0] whitespace-nowrap shrink-0">
            Офлайн-студия Python 3
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-10 flex flex-col justify-center gap-8">
        {/* Bold Architectural Opening Headline (Choreography Beat 1) */}
        <FadeRise offset={18} duration={0.5} className="max-w-4xl">
          <h1 className="font-display-hero text-3xl sm:text-4xl lg:text-[44px] font-medium tracking-[-0.03em] leading-[1.12] text-[#EDF2F5]">
            Освойте Python с нуля и отработайте задачи ЕГЭ по информатике
          </h1>
          <p className="text-[#97A3B0] text-base sm:text-lg leading-relaxed max-w-2xl mt-3.5">
            Интерактивные уроки с Пайтиком, построчный разбор ошибок, контрольные зачёты и открытый банк заданий ФИПИ в одном окне.
          </p>
        </FadeRise>

        {/* Asymmetric Workbench Split: Live Interactive Stage + Entry Panel (Choreography Beat 2 & 3) */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Live Paitik CRT + Runnable Python Preview */}
          <FadeRise delay={0.12} offset={16} duration={0.48} className="lg:col-span-7 flex">
            <SpotlightCard as="section" className="w-full rounded-2xl overflow-hidden flex flex-col justify-between">
              <div className="crt-stage p-5 sm:p-6 border-b border-white/[0.08]">
                <Mascot
                  mood={demoOut ? 'celebrate' : 'idle'}
                  size="md"
                  tone="dark"
                  roam
                  speech={
                    demoOut
                      ? 'Видишь, Python запускается прямо в браузере без установок. Готов начать первый урок?'
                      : 'Привет. Я Пайтик — помогу разобраться в Python, найти ошибки по строкам и решить банк ФИПИ.'
                  }
                  className="w-full"
                />
              </div>

              {/* Interactive live Python preview */}
              <div className="bg-[#090C10] flex-1 flex flex-col justify-between">
                <div className="px-4 py-2.5 bg-[#12171D] border-b border-white/[0.07] flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 font-mono text-xs text-[#97A3B0]">
                    <Terminal className="w-3.5 h-3.5 text-[#67D5CF]" strokeWidth={1.5} />
                    <span>ege_demo.py</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunDemo}
                    className="btn-tactile h-7 inline-flex items-center gap-1.5 px-3 rounded-md bg-[#EDF2F5] hover:bg-white text-[#0E1217] text-xs font-medium cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
                    <span>Запустить пример</span>
                  </button>
                </div>

                <PythonCodeView code={WELCOME_SNIPPET} showLineNumbers className="text-xs sm:text-[13px]" />

                {demoOut && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, ease: EASE_OUT }}
                    className="px-4 py-3 bg-[#0C1513] border-t border-[#4CC38A]/30 font-mono text-xs text-[#4CC38A] flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span>{demoOut}</span>
                  </motion.div>
                )}
              </div>
            </SpotlightCard>
          </FadeRise>

          {/* Right: Profile entry & local save restore */}
          <FadeRise delay={0.22} offset={16} duration={0.48} className="lg:col-span-5 flex">
            <SpotlightCard as="section" className="w-full rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
              <div className="relative z-10">
                <div className="mb-6">
                  <h2 className="text-lg font-medium text-[#EDF2F5]">Вход в курс</h2>
                  <p className="text-sm text-[#97A3B0] mt-1 leading-relaxed">
                    Прогресс хранится локально в браузере и переносится через файл.
                  </p>
                </div>

                {existingAccounts.length > 0 && (
                  <div className="mb-6 pb-5 border-b border-white/[0.08]">
                    <div className="text-xs text-[#97A3B0] mb-2.5">
                      Продолжить сохранённый профиль
                    </div>
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {existingAccounts.map((acc) => {
                        const done = Object.keys(acc.lessonResults).length;
                        return (
                          <button
                            key={acc.accessCode}
                            type="button"
                            onClick={() => onLogin(acc.name, acc.accessCode)}
                            className="spring-lift w-full text-left px-3.5 py-2.5 rounded-xl border border-white/[0.09] bg-[#1B232C] hover:bg-[#222C37] hover:border-[#67D5CF]/40 text-[#EDF2F5] flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{acc.name}</div>
                              <div className="text-xs text-[#97A3B0] font-mono tabular-nums">
                                {done} / {ALL_LESSONS.length} уроков · {acc.xp} XP
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#67D5CF] shrink-0" strokeWidth={1.5} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="student-name" className="block text-sm font-medium text-[#EDF2F5] mb-1.5">
                      {existingAccounts.length > 0 ? 'Новый профиль' : 'Ваше имя'}
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-[#7A8694] absolute left-3.5 top-1/2 -translate-y-1/2"
                        strokeWidth={1.5}
                      />
                      <input
                        id="student-name"
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setError(null);
                        }}
                        placeholder="Например, Алексей"
                        maxLength={32}
                        className="w-full h-11 pl-10 pr-4 bg-[#090C10] border border-white/[0.12] rounded-lg text-sm text-[#EDF2F5] placeholder-[#5B6572] focus:outline-none focus:border-[#67D5CF] focus:ring-2 focus:ring-[#67D5CF]/20 transition-colors"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="spring-nudge flex items-start gap-2 text-xs text-[#FADAD9] bg-[#261418] border border-[#F06469]/35 rounded-lg px-3.5 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F06469]" strokeWidth={1.5} />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn-tactile w-full h-11 flex items-center justify-center gap-2 bg-[#EDF2F5] hover:bg-white text-[#0E1217] font-medium text-sm rounded-lg px-5 cursor-pointer"
                  >
                    <span>Начать обучение</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </form>
              </div>

              {/* File Save Import */}
              <div className="relative z-10 mt-6 pt-5 border-t border-white/[0.08] space-y-3">
                <div className="text-xs text-[#97A3B0]">
                  Если занимались раньше, загрузите файл сохранения.
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-10 flex items-center justify-center gap-2 px-4 text-xs font-medium text-[#EDF2F5] bg-[#1B232C] hover:bg-[#232D39] border border-white/[0.09] rounded-lg cursor-pointer"
                >
                  <FileUp className="w-4 h-4 text-[#97A3B0]" strokeWidth={1.5} />
                  <span>Загрузить из файла</span>
                </button>

                {importNotice && (
                  <div
                    className={`flex items-start gap-2 text-xs rounded-lg px-3 py-2 border ${
                      importNotice.ok
                        ? 'bg-[#12241D] border-[#4CC38A]/35 text-[#D8F3E5]'
                        : 'bg-[#261418] border-[#F06469]/35 text-[#FADAD9]'
                    }`}
                  >
                    {importNotice.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4CC38A]" strokeWidth={1.5} />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F06469]" strokeWidth={1.5} />
                    )}
                    <span>{importNotice.text}</span>
                  </div>
                )}
              </div>
            </SpotlightCard>
          </FadeRise>
        </div>
      </main>
    </div>
  );
}
