import React, { useRef, useState } from 'react';
import { ArrowRight, FileUp, User, CheckCircle2, AlertCircle } from 'lucide-react';
import { LocalDatabase, StudentAccount } from '../types';
import { ALL_LESSONS } from '../data/curriculum';
import { Mascot } from './Mascot';
import { BannerVectorArt, VectorBackdrop } from './VectorShapes';

const RIBBON_HERO = '/assets/aistudio/image_7fed3892.png';

interface AuthGateProps {
  db: LocalDatabase;
  onLogin: (name: string, existingCode?: string) => string | null;
  onImportJson: (raw: string) => { ok: boolean; message: string };
}

export function AuthGate({ db, onLogin, onImportJson }: AuthGateProps) {
  const existingAccounts: StudentAccount[] = Object.values(db.accounts);

  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const err = onLogin(name);
    if (err) setError(err);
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
    <div className="min-h-screen app-canvas relative flex flex-col">
      <VectorBackdrop />

      <header className="relative z-10 w-full bg-[#12191C]/98 text-[#EEF7F7] border-b border-[#789FA7]/25">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
            Питон<span className="text-[#9AC0C6]">ЕГЭ</span>
          </span>
          <div className="text-xs text-[#9AC0C6] whitespace-nowrap shrink-0">
            Курс Python для ЕГЭ по информатике
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Hero Showcase */}
          <section className="lg:col-span-7 relative overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#1B2A2F] via-[#2A4248] to-[#172226] text-[#EEF7F7] border border-[#789FA7]/35 rounded-3xl p-6 sm:p-8 glass-panel">
            <BannerVectorArt
              variant="ribbons"
              className="absolute -top-4 -right-6 w-72 sm:w-96 opacity-70"
            />

            <div className="relative z-10">
              <p className="text-xs font-semibold text-[#BDD9DC] mb-3">
                Python 3 · Теория, практика и задания ЕГЭ №2–№25
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight mb-4 text-white">
                Изучите Python по шагам и подготовьтесь к ЕГЭ по информатике
              </h1>
              <p className="text-[#C4DFE2] text-base leading-relaxed max-w-2xl mb-6">
                Короткие интерактивные уроки, разбор кода с Пайтиком, встроенный запуск Python и задания формата ЕГЭ с автопроверкой.
              </p>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#789FA7]/25 mb-6">
                <div>
                  <div className="font-display text-2xl font-bold text-[#EEF7F7] tabular-nums">12</div>
                  <div className="text-xs text-[#9AC0C6] mt-0.5">Уроков основ Python</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#DCEEEF] tabular-nums">9</div>
                  <div className="text-xs text-[#9AC0C6] mt-0.5">Тем ЕГЭ №2–№25</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#BDD9DC] tabular-nums">27</div>
                  <div className="text-xs text-[#9AC0C6] mt-0.5">Задач с проверкой</div>
                </div>
              </div>
            </div>

            <div className="relative z-10 rounded-2xl overflow-hidden bg-[#12191C] aspect-[16/9] w-full ring-1 ring-[#9AC0C6]/35 shadow-inner">
              <img
                src={RIBBON_HERO}
                alt="ПитонЕГЭ"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#12191C]/92 via-[#12191C]/25 to-transparent flex items-end p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div>
                    <div className="text-xs font-semibold text-[#BDD9DC]">
                      Маршрут обучения
                    </div>
                    <div className="font-display text-base sm:text-lg font-bold text-white">
                      От первых строк кода до задач ЕГЭ
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#DCEEEF] bg-[#12191C]/85 border border-[#789FA7]/35 px-3 py-1.5 rounded-xl">
                    Python 3
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Right: Clean Personal Start & Save Restore */}
          <section className="lg:col-span-5 relative overflow-hidden flex flex-col justify-between bg-[#1B2529] border border-[#789FA7]/35 rounded-3xl p-6 sm:p-8 glass-panel">
            <BannerVectorArt
              variant="hexagons"
              className="absolute -bottom-8 -right-8 w-56 opacity-35"
            />

            <div className="relative z-10">
              <Mascot
                mood="idle"
                size="sm"
                tone="mist"
                speech="Привет! Я Пайтик. Введи своё имя, чтобы начать обучение — прогресс сохраняется автоматически."
                className="mb-6"
              />

              {existingAccounts.length > 0 && (
                <div className="mb-6 pb-5 border-b border-[#789FA7]/20">
                  <div className="text-xs font-semibold text-[#9AC0C6] mb-2.5">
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
                          className="w-full text-left px-4 py-3 rounded-2xl border border-[#8BB0B6]/40 bg-[#23343A] hover:bg-[#2E454D] text-[#EEF7F7] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">{acc.name}</div>
                            <div className="text-xs text-[#9AC0C6] tabular-nums">
                              {done} из {ALL_LESSONS.length} уроков · {acc.xp} XP
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#DCEEEF] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="student-name" className="block text-sm font-bold text-white mb-1.5">
                    {existingAccounts.length > 0 ? 'Или создать новый профиль' : 'Ваше имя'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#9AC0C6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="student-name"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setError(null);
                      }}
                      placeholder="Например: Алексей"
                      maxLength={32}
                      className="w-full pl-10 pr-4 py-3 bg-[#12191C] border border-[#5B8088]/50 rounded-xl text-sm text-[#EEF7F7] placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6] transition-colors"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 text-sm text-rose-200 bg-rose-950/70 border border-rose-400/40 rounded-xl px-3.5 py-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white active:scale-[0.99] text-[#131A1D] font-bold text-sm rounded-xl px-5 py-3 shadow-lg shadow-black/25 transition-colors cursor-pointer"
                >
                  <span>Начать обучение</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* File Save Import */}
            <div className="relative z-10 mt-6 pt-5 border-t border-[#789FA7]/20 space-y-3">
              <div className="text-xs text-[#9AC0C6]">
                Уже занимались раньше? Загрузите файл сохранения, чтобы продолжить с того же места.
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
                className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#EEF7F7] bg-[#2B3E44] hover:bg-[#385058] border border-[#789FA7]/35 rounded-xl transition-colors cursor-pointer"
              >
                <FileUp className="w-4 h-4 text-[#BDD9DC]" />
                <span>Загрузить из файла</span>
              </button>

              {importNotice && (
                <div
                  className={`flex items-start gap-2 text-xs rounded-xl px-3 py-2 border ${
                    importNotice.ok
                      ? 'bg-emerald-950/70 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-950/70 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {importNotice.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-300" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-300" />
                  )}
                  <span>{importNotice.text}</span>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
