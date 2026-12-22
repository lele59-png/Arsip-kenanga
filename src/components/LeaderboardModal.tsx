import { useState } from 'react';
import { Timer, Trash2, Trophy, X } from 'lucide-react';
import { clearLeaderboard, formatSpeedrun, loadLeaderboard } from '../game/leaderboard';
import type { SpeedrunRecord } from '../game/types';

interface LeaderboardModalProps {
  onClose: () => void;
}

const DIFF_LABEL: Record<SpeedrunRecord['difficulty'], string> = {
  GHOST: 'Ghost',
  EASY: 'Mudah',
  NORMAL: 'Normal',
  HARD: 'Sulit',
  NIGHTMARE: 'Nightmare',
};

export function LeaderboardModal({ onClose }: LeaderboardModalProps) {
  const [records, setRecords] = useState<SpeedrunRecord[]>(() => loadLeaderboard());

  const handleClear = () => {
    clearLeaderboard();
    setRecords([]);
  };

  return (
    <div
      className="absolute inset-0 z-[58] flex items-center justify-center p-3 sm:p-5 bg-black/84 animate-backdrop-in safe-p-screen"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90%] pixel-panel-warm flex flex-col overflow-hidden text-[#ece6dc]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#4a3a30] bg-[#1a1412]">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#ffd984]" />
            <div>
              <h2 className="font-pixel text-sm text-[#ffd984]">PAPAN PERINGKAT SPEEDRUN</h2>
              <p className="text-[11px] text-[#aba094]">
                Catatan lokal 10 waktu tercepat menyelesaikan Arsip Kenanga.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-[#261d1b] hover:bg-[#382b28] border border-[#614c42] cursor-pointer"
            aria-label="Tutup Papan Peringkat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {records.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-2 text-[#9e938a]">
              <Timer className="w-8 h-8 opacity-45" />
              <p className="font-pixel text-xs text-[#cbb8a0]">BELUM ADA REKOR</p>
              <p className="text-xs max-w-xs">
                Selesaikan ritual penyegelan di Bawah Tanah Utara untuk mencatat waktu speedrun pertamamu!
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {records.map((rec, idx) => (
                <div
                  key={rec.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 border ${
                    idx === 0
                      ? 'bg-[#2c2112] border-[#e3b354]'
                      : idx === 1
                        ? 'bg-[#1f1c24] border-[#9ba6b8]'
                        : idx === 2
                          ? 'bg-[#241816] border-[#b8734d]'
                          : 'bg-[#141013] border-[#382f30]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-pixel text-xs w-6 text-center ${
                        idx === 0 ? 'text-[#ffd984]' : 'text-[#afa39c]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-mono-hud text-sm font-bold text-[#fff4e0]">
                        {formatSpeedrun(rec.timeMs)}
                      </div>
                      <div className="text-[10px] text-[#aba098]">
                        {DIFF_LABEL[rec.difficulty]} · Pingsan {rec.faints}/5 · {rec.cluesFound} Bukti
                        {rec.polaroidScore > 0 ? ` · ${rec.polaroidScore} Skor` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-hud text-[10px] text-[#8d827a]">{rec.date}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[#4a3a30] bg-[#1a1412]">
          <button
            type="button"
            onClick={handleClear}
            disabled={records.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#e0939b] bg-[#241419] hover:bg-[#361c24] border border-[#6e343e] disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Hapus Catatan
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
