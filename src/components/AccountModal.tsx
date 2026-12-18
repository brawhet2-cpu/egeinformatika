import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileUp,
  LogOut,
  RotateCcw,
  X,
} from 'lucide-react';
import { ALL_LESSONS } from '../data/curriculum';
import { StudentAccount } from '../types';

interface AccountModalProps {
  account: StudentAccount;
  onClose: () => void;
  onRename: (newName: string) => void;
  onLogout: () => void;
  onExportCurrent: () => void;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onRetakePlacement: () => void;
}

export function AccountModal({
  account,
  onClose,
  onRename,
  onLogout,
  onExportCurrent,
  onImportJson,
  onRetakePlacement,
}: AccountModalProps) {
  const [tab, setTab] = useState<'profile' | 'saves'>('profile');
  const [nameInput, setNameInput] = useState(account.name);
  const [nameSaved, setNameSaved] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const lessonsDone = Object.keys(account.lessonResults).length;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    onRename(nameInput.trim());
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1800);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(raw);
      if (!res.ok) {
        setNotice({ ok: false, text: res.message });
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1114]/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Профиль и сохранение"
    >
      <div className="spring-pop w-full max-w-lg bg-[#1B2529] border border-[#8BB0B6]/40 text-[#EEF7F7] rounded-3xl overflow-hidden max-h-[90vh] flex flex-col shadow-2xl shadow-black/50">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#141D20] border-b border-[#789FA7]/25 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Профиль и сохранение
            </h2>
            <p className="text-xs text-[#9AC0C6] tabular-nums">
              Пройдено {lessonsDone} из {ALL_LESSONS.length} уроков · {account.xp} XP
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

        {/* 2 Clean Tabs */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 p-1 bg-[#12191C] border border-[#789FA7]/25 rounded-xl">
            {(
              [
                { id: 'profile', label: 'Профиль' },
                { id: 'saves', label: 'Сохранение' },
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
                  Имя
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
                  <span>Пройти тест уровня заново</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#151F23] hover:bg-[#223035] border border-[#789FA7]/30 text-[#DCEEEF] text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 text-[#9AC0C6]" />
                  <span>Сменить профиль</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'saves' && (
            <div className="space-y-4">
              <div className="bg-[#141D20] border border-[#789FA7]/25 rounded-2xl p-4 text-xs text-[#C4DFE2] leading-relaxed">
                Ваш прогресс сохраняется в браузере автоматически после каждого урока и остаётся на месте после обновления страницы.
              </div>

              <div className="space-y-2.5">
                <p className="text-xs text-[#9AC0C6] leading-relaxed">
                  Чтобы перенести прогресс на другое устройство или сделать резервную копию, сохраните его в файл.
                </p>

                <button
                  type="button"
                  onClick={onExportCurrent}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#DCEEEF] hover:bg-white text-[#131A1D] text-xs font-bold rounded-xl cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Сохранить в файл</span>
                </button>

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
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#233339] hover:bg-[#30454C] border border-[#789FA7]/35 text-[#EEF7F7] text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[#BDD9DC]" />
                    <span>Загрузить из файла</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
