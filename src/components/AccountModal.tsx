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
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Профиль и сохранение"
    >
      <div className="spring-pop w-full max-w-lg bg-[#17191C] border border-white/[0.10] text-[#ECEEF0] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#141619] border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-medium text-[#ECEEF0]">
              Профиль и сохранение
            </h2>
            <p className="text-xs text-[#9BA1A8] font-mono tabular-nums mt-0.5">
              Пройдено {lessonsDone} из {ALL_LESSONS.length} · {account.xp} XP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9BA1A8] hover:bg-[#202328] hover:text-[#ECEEF0] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* 2 Tabs */}
        <div className="px-6 pt-4">
          <div className="flex items-center gap-1 p-1 bg-[#111214] border border-white/[0.08] rounded-xl">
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
                className={`flex-1 h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#ECEEF0] text-[#111214]'
                    : 'text-[#9BA1A8] hover:text-[#ECEEF0]'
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
              className={`flex items-start gap-2 text-xs rounded-lg px-3.5 py-2.5 border ${
                notice.ok
                  ? 'bg-[#13221C] border-[#4CC38A]/35 text-[#D8F3E5]'
                  : 'bg-[#241417] border-[#E5484D]/35 text-[#FADAD9]'
              }`}
            >
              {notice.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4CC38A]" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E5484D]" strokeWidth={1.5} />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveName} className="space-y-2">
                <label className="block text-xs text-[#9BA1A8]">Имя</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    maxLength={32}
                    className="flex-1 h-10 px-3.5 bg-[#0D0E10] border border-white/[0.12] rounded-lg text-sm text-[#ECEEF0] focus:outline-none focus:border-[#79C2C4]"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 bg-[#ECEEF0] hover:bg-white text-[#111214] text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {nameSaved ? 'Сохранено' : 'Сохранить'}
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRetakePlacement();
                  }}
                  className="h-10 flex-1 flex items-center justify-center gap-2 px-4 bg-[#202328] hover:bg-[#2A2E35] border border-white/[0.08] text-[#ECEEF0] text-xs font-medium rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-[#9BA1A8]" strokeWidth={1.5} />
                  <span>Пройти тест уровня заново</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="h-10 flex items-center justify-center gap-2 px-4 bg-[#141619] hover:bg-[#202328] border border-white/[0.08] text-[#9BA1A8] hover:text-[#ECEEF0] text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.5} />
                  <span>Сменить профиль</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'saves' && (
            <div className="space-y-4">
              <div className="bg-[#121417] border border-white/[0.08] rounded-xl p-4 text-xs text-[#9BA1A8] leading-relaxed">
                Прогресс сохраняется в браузере автоматически после каждого урока и остаётся на месте после обновления страницы.
              </div>

              <div className="space-y-2.5">
                <p className="text-xs text-[#9BA1A8] leading-relaxed">
                  Чтобы перенести прогресс на другое устройство или сделать копию, сохраните его в файл.
                </p>

                <button
                  type="button"
                  onClick={onExportCurrent}
                  className="w-full h-10 flex items-center justify-center gap-2 px-4 bg-[#ECEEF0] hover:bg-white text-[#111214] text-xs font-medium rounded-lg cursor-pointer"
                >
                  <Download className="w-4 h-4" strokeWidth={1.5} />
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
                    className="w-full h-10 flex items-center justify-center gap-2 px-4 bg-[#202328] hover:bg-[#2A2E35] border border-white/[0.08] text-[#ECEEF0] text-xs font-medium rounded-lg cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[#9BA1A8]" strokeWidth={1.5} />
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
