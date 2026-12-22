import React from 'react';
import { Award, Check, Lock, Trophy, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface AchievementsModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onPageFlip: () => void;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  check: (hud: HudSnapshot) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_game',
    title: 'Malam Pertama di Kenanga',
    desc: 'Memulai investigasi horor di Panti Asuhan Kenanga.',
    icon: '🕯️',
    check: (h) => h.elapsedSeconds > 2,
  },
  {
    id: 'clue_master',
    title: 'Investigator Teliti',
    desc: 'Menemukan seluruh petunjuk & bukti rahasia di seluruh ruangan.',
    icon: '🔍',
    check: (h) => h.cluesFound.length >= 12,
  },
  {
    id: 'archivist_unlocked',
    title: 'Arsiparis Panti',
    desc: 'Berhasil membuka Lemari Arsip Lantai 2 (Sandi 1207).',
    icon: '📚',
    check: (h) => h.archiveUnlocked,
  },
  {
    id: 'sanity_saver',
    title: 'Pikiran Tenang',
    desc: 'Menjaga kewarasan (Saniti) tetap di atas 50% selama penyelidikan.',
    icon: '🧠',
    check: (h) => (h.screen === 'VICTORY' || h.solvedPuzzles.includes('ritual')) && h.sanity >= 50,
  },
  {
    id: 'nightmare_hero',
    title: 'Penyintas Ekstrem',
    desc: 'Menyelesaikan game pada tingkat kesulitan Nightmare.',
    icon: '⚡',
    check: (h) => (h.screen === 'VICTORY' || h.solvedPuzzles.includes('ritual')) && h.difficulty === 'NIGHTMARE',
  },
  {
    id: 'ritual_complete',
    title: 'Pengusir Arwah Kenanga',
    desc: 'Berhasil menyegel Penjaga Kenanga di Altar Bawah Tanah (Victory).',
    icon: '🏆',
    check: (h) => h.screen === 'VICTORY' || h.solvedPuzzles.includes('ritual'),
  },
];

export function AchievementsModal({ hud, onClose, onPageFlip }: AchievementsModalProps) {
  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/82 animate-backdrop-in safe-p-screen"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onPageFlip();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-xl max-h-[88%] pixel-panel flex flex-col overflow-hidden text-[#ece6dc] animate-journal-in">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3a3140] bg-[#16121b]">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#ffd984]" />
            <div>
              <h2 className="font-pixel text-sm sm:text-base text-[#f0cfa0]">PENCAPAIAN PARANORMAL</h2>
              <p className="text-[11px] text-[#9e94a8]">
                Lacak prestasi investigasi & raih seluruh trofi Arsip Kenanga.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onPageFlip();
              onClose();
            }}
            className="w-8 h-8 flex items-center justify-center bg-[#231d29] hover:bg-[#342b3d] border border-[#5a4d66] cursor-pointer"
            aria-label="Tutup Pencapaian"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2.5">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = ach.check(hud);
            return (
              <div
                key={ach.id}
                className={`p-3 border flex items-center gap-3.5 transition-colors ${
                  unlocked
                    ? 'bg-[#212b23] border-[#78d9ab] text-[#e8fff3]'
                    : 'bg-[#15111a] border-[#382f42] text-[#7a6f85]'
                }`}
              >
                <div
                  className={`w-11 h-11 shrink-0 border flex items-center justify-center text-xl ${
                    unlocked
                      ? 'bg-[#193628] border-[#57c292] text-[#ffd984]'
                      : 'bg-[#100d14] border-[#2c2433] text-[#52495e]'
                  }`}
                >
                  {unlocked ? ach.icon : <Lock className="w-4 h-4 text-[#6e6278]" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${unlocked ? 'text-[#f2e8da]' : 'text-[#8d8299]'}`}>
                      {ach.title}
                    </span>
                    {unlocked ? (
                      <span className="flex items-center gap-1 font-pixel text-[9px] text-[#57c292] bg-[#122b1d] border border-[#3ba874] px-1.5 py-0.5 shrink-0">
                        <Check className="w-3 h-3" /> TERBUKA
                      </span>
                    ) : (
                      <span className="font-pixel text-[9px] text-[#736880] shrink-0">TERKUNCI</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#a59ab0] mt-0.5 leading-relaxed">{ach.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[#3a3140] bg-[#16121b] text-center">
          <p className="text-[11px] text-[#9e94a8]">
            Beberapa pencapaian tersembunyi memerlukan eksplorasi hingga tingkat kesulitan tertinggi.
          </p>
        </div>
      </div>
    </div>
  );
}
