import React, { useState } from 'react';
import { Volume2, VolumeX, Play, Square, Radio } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface VoiceArchiveProps {
  hud: HudSnapshot;
  onPlayEvp: (trackId: string) => void;
  onStopAudio: () => void;
}

interface EvpTrack {
  id: string;
  title: string;
  date: string;
  location: string;
  unlocked: boolean;
  unlockCondition: string;
  transcript: string;
  audioTone: number[]; // frequency sequence for procedural EVP playback
}

export function VoiceArchive({ hud, onPlayEvp, onStopAudio }: VoiceArchiveProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);

  const hasDiary = (hud.items.relic_diary ?? 0) > 0 || hud.archiveUnlocked;
  const hasFinished = hud.screen === 'VICTORY' || hud.solvedPuzzles.includes('ritual');

  const tracks: EvpTrack[] = [
    {
      id: 'evp_1',
      title: 'EVP #01: "Tolong Nyalakan Lampu"',
      date: '14 Juli 1987 · Jam 02:40',
      location: 'Serambi Utama',
      unlocked: true,
      unlockCondition: 'Terbuka sejak awal penyelidikan',
      transcript: '"...gelap sekali... tolong nyalakan lampu di lorong atas..." (Suara anak kecil berbisik di antara statis elektromagnetik).',
      audioTone: [440, 523, 392, 330],
    },
    {
      id: 'evp_2',
      title: 'EVP #02: "Jam Telah Berhenti"',
      date: '03 September 1987 · Jam 03:15',
      location: 'Koridor Timur',
      unlocked: hud.solvedPuzzles.includes('clock'),
      unlockCondition: 'Memecahkan teka-teki Jam Bandul',
      transcript: '"...jangan putar jarum itu... api akan segera menyambar tangga..." (Gema suara kepala panti).',
      audioTone: [329, 392, 493, 587],
    },
    {
      id: 'evp_3',
      title: 'EVP #03: "Bisikan di Lemari Arsip"',
      date: '12 Oktober 1987 · Jam 01:10',
      location: 'Ruang Arsip Lantai 2',
      unlocked: hud.archiveUnlocked,
      unlockCondition: 'Membuka Lemari Arsip Besi (Sandi 1207)',
      transcript: '"...nama-nama kami dihapus dari buku registrasi... mereka mengunci kami di dalam..."',
      audioTone: [220, 277, 330, 440],
    },
    {
      id: 'evp_4',
      title: 'EVP #04: "Gema Altar Terakhir"',
      date: 'Malam Ritual Pembebasan',
      location: 'Ruang Bawah Tanah',
      unlocked: hasFinished || hasDiary,
      unlockCondition: 'Menemukan Buku Harian Asli di Bawah Tanah',
      transcript: '"...fajar telah tiba... terima kasih telah membawa relik suci itu kembali..."',
      audioTone: [523, 659, 783, 1046],
    },
  ];

  const handleTogglePlay = (track: EvpTrack) => {
    if (!track.unlocked) return;
    if (playingId === track.id) {
      onStopAudio();
      setPlayingId(null);
    } else {
      onPlayEvp(track.id);
      setPlayingId(track.id);
      // Auto-reset playing state after 3.2s
      setTimeout(() => {
        setPlayingId((cur) => (cur === track.id ? null : cur));
      }, 3200);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full">
      {/* Left Track List */}
      <div className="md:col-span-2 flex flex-col gap-2 overflow-y-auto pr-1">
        {tracks.map((tr) => {
          const active = playingId === tr.id;
          return (
            <button
              key={tr.id}
              type="button"
              disabled={!tr.unlocked}
              onClick={() => handleTogglePlay(tr)}
              className={`text-left p-2.5 border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                active
                  ? 'bg-[#2b211a] border-[#ffd984]'
                  : tr.unlocked
                    ? 'bg-[#15111a] border-[#382f42] hover:border-[#6b587a]'
                    : 'bg-[#110e14] border-[#292230] opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#a59ab0] font-mono-hud">
                <span>{tr.date}</span>
                {tr.unlocked ? (
                  <span className={active ? 'text-[#ffd984]' : 'text-[#87e0b6]'}>
                    {active ? 'MEMUTAR...' : 'TERSEDIA'}
                  </span>
                ) : (
                  <span className="text-[#8c565e]">TERKUNCI</span>
                )}
              </div>
              <div className="text-xs font-semibold text-[#f2e8da] mt-0.5">{tr.title}</div>
            </button>
          );
        })}
      </div>

      {/* Right EVP Waveform & Transcript Player */}
      <div className="md:col-span-3 bg-[#17131b] border border-[#3c3242] p-4 flex flex-col gap-4">
        {tracks.find((t) => t.id === (playingId ?? tracks[0].id))?.unlocked ? (
          (() => {
            const current = tracks.find((t) => t.id === (playingId ?? tracks[0].id)) ?? tracks[0];
            const isPlaying = playingId === current.id;
            return (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono-hud text-[10px] text-[#c79e72]">{current.location}</span>
                    <h3 className="font-pixel text-sm sm:text-base text-[#ffd984] mt-0.5">
                      {current.title}
                    </h3>
                    <p className="text-[11px] text-[#9e94a8]">{current.date}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePlay(current)}
                    className={`flex items-center gap-2 px-4 py-2.5 font-pixel text-xs border-2 cursor-pointer transition-transform active:scale-95 ${
                      isPlaying
                        ? 'bg-[#4d1f2b] border-[#ff7385] text-[#ffe6e9]'
                        : 'bg-[#b87b39] hover:bg-[#cf8e46] border-[#f5cb90] text-[#140d08]'
                    }`}
                  >
                    {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    <span>{isPlaying ? 'Hentikan' : 'Putar EVP'}</span>
                  </button>
                </div>

                {/* Simulated Audio Waveform Bar */}
                <div className="relative h-16 bg-[#0a080e] border border-[#3d3247] flex items-center justify-center overflow-hidden px-3">
                  <div className="absolute inset-0 scanlines opacity-40 pointer-events-none" />
                  <div className="flex items-center gap-1 w-full justify-between z-10">
                    {Array.from({ length: 32 }).map((_, idx) => {
                      const hVal = isPlaying
                        ? Math.max(6, Math.sin(Date.now() * 0.015 + idx * 0.6) * 26 + Math.random() * 22)
                        : 4;
                      return (
                        <span
                          key={idx}
                          style={{ height: `${hVal}px` }}
                          className={`w-1 transition-all duration-75 ${
                            isPlaying ? 'bg-[#87e0b6]' : 'bg-[#3b3047]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2 p-3.5 bg-[#120f17] border border-[#2e2638] flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#ffd984]">
                    <Radio className="w-3.5 h-3.5 text-[#87e0b6]" />
                    <span className="font-semibold">Transkrip Spektral EVP:</span>
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[#e0d6cb] italic">
                    {current.transcript}
                  </p>
                </div>
              </>
            );
          })()
        ) : (
          <div className="flex flex-col items-center justify-center text-center my-auto py-8 gap-2.5">
            <VolumeX className="w-10 h-10 text-[#594d66]" />
            <h3 className="font-pixel text-xs text-[#9e94a8]">REKAMAN EVP TERKUNCI</h3>
            <p className="text-xs text-[#736880] max-w-xs">
              Temukan bukti audio atau selesaikan teka-teki terkait untuk membuka rekaman ini di arsip suara.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
