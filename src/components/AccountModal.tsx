import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  LogOut,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ALL_LESSONS } from '../data/curriculum';
import {
  MAX_STUDENTS,
  PRESET_ACCESS_CODES,
  encodePortableCode,
  normalizeCode,
} from '../data/storage';
import { LocalDatabase, StudentAccount } from '../types';

interface AccountModalProps {
  db: LocalDatabase;
  account: StudentAccount;
  onClose: () => void;
  onRename: (newName: string) => void;
  onSwitchAccount: (code: string, name?: string) => string | null;
  onDeleteAccount: (code: string) => void;
  onLogout: () => void;
  onExportCurrent: () => void;
  onExportClass: () => void;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onImportToken: (token: string) => { ok: boolean; message: string };
  onRetakePlacement: () => void;
}

export function AccountModal({
  db,
  account,
  onClose,
  onRename,
  onSwitchAccount,
  onDeleteAccount,
  onLogout,
  onExportCurrent,
  onExportClass,
  onImportJson,
  onImportToken,
  onRetakePlacement,
}: AccountModalProps) {
  const [tab, setTab] = useState<'profile' | 'saves' | 'group'>('profile');
  const [nameInput, setNameInput] = useState(account.name);
  const [nameSaved, setNameSaved] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [importTokenInput, setImportTokenInput] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [newCode, setNewCode] = useState(
    PRESET_ACCESS_CODES.find((c) => !db.accounts[c]) || ''
  );
  const [newName, setNewName] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const accountsList = Object.values(db.accounts).sort((a, b) =>
    a.accessCode.localeCompare(b.accessCode)
  );
  const portableToken = encodePortableCode(account);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    onRename(nameInput.trim());
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1800);
  };

  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(portableToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      setNotice({ ok: false, text: 'Не удалось скопировать автоматически — выделите код вручную.' });
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(raw);
      setNotice({ ok: res.ok, text: res.message });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleTokenImport = () => {
    if (!importTokenInput.trim()) return;
    const res = onImportToken(importTokenInput);
    setNotice({ ok: res.ok, text: res.message });
    if (res.ok) setImportTokenInput('');
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeCode(newCode);
    if (clean.length < 2) {
      setNotice({ ok: false, text: 'Укажите код доступа (например, PY-02).' });
      return;
    }
    const err = onSwitchAccount(clean, newName.trim() || `Ученик ${clean}`);
    if (err) {
      setNotice({ ok: false, text: err });
    } else {
      setNewName('');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1114]/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Управление профилем и сохранениями"
    >
      <div className="w-full max-w-2xl bg-[#1B2529] border border-[#8BB0B6]/40 text-[#EEF7F7] rounded-3xl overflow-hidden max-h-[90vh] flex flex-col shadow-2xl shadow-black/50">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#141D20] border-b border-[#789FA7]/25 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Профиль и локальные сохранения
            </h2>
            <p className="text-xs text-[#9AC0C6] font-mono tabular-nums">
              Код {account.accessCode} · {accountsList.length} из {MAX_STUDENTS} мест занято
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9AC0C6] hover:bg-[#233339] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 p-1 bg-[#12191C] border border-[#789FA7]/25 rounded-xl">
            {(
              [
                { id: 'profile', label: 'Мой профиль' },
                { id: 'saves', label: 'Файл сохранения' },
                { id: 'group', label: `Группа (${accountsList.length}/${MAX_STUDENTS})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setNotice(null);
                }}
                className={`flex-1 min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#DCEEEF] text-[#131A1D] shadow-sm'
                    : 'text-[#9AC0C6] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {notice && (
            <div
              className={`flex items-start gap-2 text-xs rounded-xl px-3.5 py-2.5 border ${
                notice.ok
                  ? 'bg-emerald-950/70 border-emerald-400/45 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-400/45 text-rose-200'
              }`}
            >
              {notice.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveName} className="space-y-2">
                <label className="block text-xs font-semibold text-[#9AC0C6]">
                  Имя ученика
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    maxLength={32}
                    className="flex-1 px-3.5 py-2.5 bg-[#12191C] border border-[#5B8088]/50 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    {nameSaved ? 'Сохранено' : 'Сохранить'}
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-[#789FA7]/20 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRetakePlacement();
                  }}
                  className="min-h-[42px] flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/35 text-[#EEF7F7] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-[#9AC0C6]" />
                  <span>Пройти входной тест заново</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#151F23] hover:bg-[#223035] border border-[#789FA7]/30 text-[#DCEEEF] text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 text-[#9AC0C6]" />
                  <span>Сменить код доступа</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'saves' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">1. Сохранение в локальный файл (.json)</h3>
                <p className="text-xs text-[#B7D3D6] leading-relaxed">
                  Скачайте файл сохранения на компьютер, флешку или телефон. Его можно открыть на любом другом устройстве и продолжить с того же урока.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onExportCurrent}
                    className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Скачать мой прогресс (.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportClass}
                    className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/30 text-[#EEF7F7] text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[#9AC0C6]" />
                    <span>Скачать всю группу (.json)</span>
                  </button>
                </div>

                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#141D20] hover:bg-[#1E2C31] border border-dashed border-[#789FA7]/45 text-[#DCEEEF] text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[#BDD9DC]" />
                    <span>Загрузить файл сохранения (.json)</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-[#789FA7]/20 space-y-2.5">
                <h3 className="text-sm font-bold text-white">2. Быстрый код переноса (телефон ↔ компьютер)</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={portableToken}
                    className="flex-1 px-3 py-2 bg-[#12191C] border border-[#5B8088]/40 rounded-xl font-mono text-[11px] text-[#9AC0C6]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/35 text-white text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedToken ? 'Скопировано' : 'Копировать'}</span>
                  </button>
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={importTokenInput}
                    onChange={(e) => setImportTokenInput(e.target.value)}
                    placeholder="Вставьте код PYEGE1:... для загрузки"
                    className="flex-1 px-3 py-2 bg-[#12191C] border border-[#5B8088]/50 rounded-xl font-mono text-xs text-white placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]"
                  />
                  <button
                    type="button"
                    onClick={handleTokenImport}
                    className="min-h-[38px] px-3.5 py-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    Применить
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'group' && (
            <div className="space-y-5">
              {/* Add new student up to 20 */}
              {accountsList.length < MAX_STUDENTS && (
                <form
                  onSubmit={handleAddStudent}
                  className="bg-[#141D20] border border-[#789FA7]/30 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#BDD9DC]">
                    <UserPlus className="w-4 h-4" />
                    <span>Добавить ученика (свободно {MAX_STUDENTS - accountsList.length} из {MAX_STUDENTS})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      placeholder="Код (PY-02)"
                      maxLength={16}
                      className="px-3 py-2 bg-[#12191C] border border-[#5B8088]/50 rounded-xl font-mono text-xs uppercase text-white placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]"
                    />
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Имя ученика"
                      maxLength={32}
                      className="px-3 py-2 bg-[#12191C] border border-[#5B8088]/50 rounded-xl text-xs text-white placeholder-[#5B8088] focus:outline-none focus:ring-2 focus:ring-[#9AC0C6]"
                    />
                    <button
                      type="submit"
                      className="min-h-[38px] px-3 py-2 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Создать и войти
                    </button>
                  </div>
                </form>
              )}

              {/* Roster table */}
              <div className="divide-y divide-[#789FA7]/15 border border-[#789FA7]/30 rounded-2xl overflow-hidden">
                {accountsList.map((st) => {
                  const isCurrent = st.accessCode === account.accessCode;
                  const done = Object.keys(st.lessonResults).length;
                  return (
                    <div
                      key={st.accessCode}
                      className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                        isCurrent ? 'bg-[#23343A]' : 'bg-[#151F23]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {st.name}{' '}
                          <span className="font-mono text-[#9AC0C6] font-normal">({st.accessCode})</span>
                        </div>
                        <div className="text-[#9AC0C6] tabular-nums mt-0.5">
                          Уровень {st.placementLevel} · {done}/{ALL_LESSONS.length} уроков · {st.xp} XP
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isCurrent ? (
                          <span className="text-[#DCEEEF] font-semibold">Активен</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onSwitchAccount(st.accessCode);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/30 text-[#EEF7F7] font-semibold rounded-lg cursor-pointer"
                            >
                              Войти
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAccount(st.accessCode)}
                              aria-label={`Удалить профиль ${st.name}`}
                              className="p-1.5 text-[#789FA7] hover:text-rose-300 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
