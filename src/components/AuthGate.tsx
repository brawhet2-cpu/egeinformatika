import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, FileUp, KeyRound, User, Users, CheckCircle2, AlertCircle } from 'lucide-react';
import { LocalDatabase, StudentAccount } from '../types';
import { MAX_STUDENTS, PRESET_ACCESS_CODES, normalizeCode } from '../data/storage';
import { Mascot } from './Mascot';
import { BannerVectorArt, VectorBackdrop } from './VectorShapes';

const RIBBON_HERO = '/assets/aistudio/image_7fed3892.png';

interface AuthGateProps {
  db: LocalDatabase;
  onLogin: (accessCode: string, name: string) => string | null;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onImportCode: (token: string) => { ok: boolean; message: string };
}

export function AuthGate({ db, onLogin, onImportJson, onImportCode }: AuthGateProps) {
  const existingAccounts: StudentAccount[] = Object.values(db.accounts);
  const nextFreeCode =
    PRESET_ACCESS_CODES.find((c) => !db.accounts[c]) || PRESET_ACCESS_CODES[0];

  const [code, setCode] = useState(existingAccounts[0]?.accessCode || nextFreeCode);
  const [name, setName] = useState(existingAccounts[0]?.name || '');
  const [error, setError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [portableToken, setPortableToken] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normalized = normalizeCode(code);
  const existingMatch = normalized ? db.accounts[normalized] : undefined;
  const slotsLeft = MAX_STUDENTS - existingAccounts.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = normalizeCode(code);
    if (clean.length < 2) {
      setError('Введите код доступа (минимум 2 символа, например PY-01).');
      return;
    }
    const err = onLogin(clean, name);
    if (err) setError(err);
  };

  const handleSelectExisting = (acc: StudentAccount) => {
    setCode(acc.accessCode);
    setName(acc.name);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      setImportNotice({ ok: res.ok, text: res.message });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleTokenApply = () => {
    if (!portableToken.trim()) return;
    const res = onImportCode(portableToken);
    setImportNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setPortableToken('');
      setShowTokenInput(false);
    }
  };

  return (
    <div className="min-h-screen app-canvas relative flex flex-col">
      <VectorBackdrop />

      <header className="relative z-10 w-full bg-[#12191C]/90 backdrop-blur-md text-[#EEF7F7] border-b border-[#789FA7]/25">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
            Питон<span className="text-[#9AC0C6]">ЕГЭ</span>
          </span>
          <div className="text-xs text-[#9AC0C6] whitespace-nowrap shrink-0 tabular-nums">
            Локальный курс · До {MAX_STUDENTS} учеников · Без почты
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Sculptural Sea-Glass & Petrol Hero */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 relative overflow-hidden flex flex-col justify-between bg-gradient-to-br from-[#1B2A2F] via-[#2A4248] to-[#172226] text-[#EEF7F7] border border-[#789FA7]/35 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-black/35"
          >
            <BannerVectorArt
              variant="ribbons"
              className="absolute -top-4 -right-6 w-72 sm:w-96 opacity-70"
            />

            <div className="relative z-10">
              <p className="text-xs font-semibold text-[#BDD9DC] mb-3">
                Сначала понятная теория Python · Затем задания ЕГЭ №2–№25
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight mb-4 text-white">
                Изучите Python по шагам и уверенно сдайте ЕГЭ по информатике
              </h1>
              <p className="text-[#C4DFE2] text-base leading-relaxed max-w-2xl mb-6">
                Анимированный маскот Пайтик объясняет теорию в живом диалоге, а каждый урок сочетает разные форматы практики, запуск Python в браузере и локальное сохранение в файл.
              </p>

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#789FA7]/25 mb-6">
                <div>
                  <div className="font-display text-2xl font-bold text-[#EEF7F7] tabular-nums">12</div>
                  <div className="text-xs text-[#9AC0C6] mt-0.5">Уроков базы Python</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#DCEEEF] tabular-nums">9</div>
                  <div className="text-xs text-[#9AC0C6] mt-0.5">Уроков ЕГЭ №2–№25</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#BDD9DC] tabular-nums">27</div>
                  <div className="text-xs text-[#9AC0C6] mt-0.5">Задач с автотестами</div>
                </div>
              </div>
            </div>

            <div className="relative z-10 rounded-2xl overflow-hidden bg-[#12191C] aspect-[16/9] w-full ring-1 ring-[#9AC0C6]/35 shadow-inner">
              <img
                src={RIBBON_HERO}
                alt="Скульптурные волны палитры ПитонЕГЭ"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#12191C]/92 via-[#12191C]/25 to-transparent flex items-end p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div>
                    <div className="text-xs font-semibold text-[#BDD9DC]">
                      Пошаговый маршрут обучения
                    </div>
                    <div className="font-display text-base sm:text-lg font-bold text-white">
                      От диалогов с Пайтиком к задачам ЕГЭ №2–№25
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#DCEEEF] bg-[#12191C]/80 border border-[#789FA7]/35 px-3 py-1.5 rounded-xl">
                    Python 3 · Офлайн
                  </span>
                </div>
              </div>
            </div>
          </motion.section>

          {/* Right: Access Code Panel */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 relative overflow-hidden flex flex-col justify-between bg-[#1B2529]/95 border border-[#789FA7]/35 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-black/35"
          >
            <BannerVectorArt
              variant="hexagons"
              className="absolute -bottom-8 -right-8 w-56 opacity-35"
            />

            <div className="relative z-10">
              <Mascot
                mood="idle"
                size="sm"
                tone="mist"
                speech="Привет! Я Пайтик. Введи свой код доступа (например, PY-01) — почта и пароль не нужны."
                className="mb-6"
              />

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="access-code" className="block text-sm font-bold text-white mb-1.5">
                    Код доступа ученика
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#9AC0C6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="access-code"
                      type="text"
                      value={code}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCode(val);
                        const match = db.accounts[normalizeCode(val)];
                        if (match) setName(match.name);
                        setError(null);
                      }}
                      placeholder="Например: PY-01"
                      maxLength={16}
                      className="w-full pl-10 pr-4 py-3 bg-[#12191C] border border-[#5B8088]/50 rounded-xl font-mono text-sm font-bold uppercase tracking-wider text-[#EEF7F7] placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6] transition-colors"
                    />
                  </div>
                  <p className="text-xs text-[#9AC0C6] mt-1.5">
                    {existingMatch
                      ? `Найден профиль: ${existingMatch.name} · ${existingMatch.xp} XP`
                      : `Новый код · Свободно мест в группе: ${slotsLeft} из ${MAX_STUDENTS}`}
                  </p>
                </div>

                {!existingMatch && (
                  <div>
                    <label htmlFor="student-name" className="block text-sm font-bold text-white mb-1.5">
                      Имя ученика
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#9AC0C6] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="student-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Например: Алексей"
                        maxLength={32}
                        className="w-full pl-10 pr-4 py-3 bg-[#12191C] border border-[#5B8088]/50 rounded-xl text-sm text-[#EEF7F7] placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6] transition-colors"
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 text-sm text-rose-200 bg-rose-950/70 border border-rose-400/40 rounded-xl px-3.5 py-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 bg-[#DCEEEF] hover:bg-white active:scale-[0.99] text-[#131A1D] font-bold text-sm rounded-xl px-5 py-3 shadow-lg shadow-black/25 transition-all cursor-pointer"
                >
                  <span>{existingMatch ? 'Продолжить обучение' : 'Войти по коду'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {existingAccounts.length > 0 && (
                <div className="mt-6 pt-5 border-t border-[#789FA7]/20">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#9AC0C6] mb-2.5">
                    <Users className="w-3.5 h-3.5 text-[#BDD9DC]" />
                    <span>Сохранённые ученики на этом устройстве</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                    {existingAccounts.map((acc) => (
                      <button
                        key={acc.accessCode}
                        type="button"
                        onClick={() => handleSelectExisting(acc)}
                        className={`text-left px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                          normalizeCode(code) === acc.accessCode
                            ? 'border-[#DCEEEF] bg-[#2D454C] text-white'
                            : 'border-[#789FA7]/25 hover:border-[#9AC0C6]/60 text-[#DCEEEF] bg-[#151E22]'
                        }`}
                      >
                        <div className="font-semibold truncate">{acc.name}</div>
                        <div className="font-mono text-[11px] text-[#9AC0C6] tabular-nums">
                          {acc.accessCode} · {acc.xp} XP
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Portable Local Save Import */}
            <div className="relative z-10 mt-6 pt-5 border-t border-[#789FA7]/20 space-y-3">
              <div className="text-xs text-[#9AC0C6]">
                Есть локальный файл сохранения? Загрузите его, чтобы продолжить с того же места.
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                  className="min-h-[40px] flex-1 flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#EEF7F7] bg-[#2B3E44] hover:bg-[#385058] border border-[#789FA7]/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5 text-[#BDD9DC]" />
                  <span>Открыть файл (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTokenInput((v) => !v)}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#C4DFE2] bg-[#223035] hover:bg-[#2F434A] border border-[#789FA7]/25 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  Код переноса
                </button>
              </div>

              {showTokenInput && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={portableToken}
                    onChange={(e) => setPortableToken(e.target.value)}
                    placeholder="Вставьте PYEGE1:..."
                    className="flex-1 px-3 py-2 text-xs font-mono bg-[#12191C] text-[#EEF7F7] placeholder-[#5B8088] border border-[#5B8088]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]"
                  />
                  <button
                    type="button"
                    onClick={handleTokenApply}
                    className="px-3.5 py-2 text-xs font-bold bg-[#DCEEEF] hover:bg-white text-[#131A1D] rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    Загрузить
                  </button>
                </div>
              )}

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
          </motion.section>
        </div>
      </main>
    </div>
  );
}
