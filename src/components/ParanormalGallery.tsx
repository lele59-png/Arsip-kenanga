import React, { useState } from 'react';
import { Ghost, ShieldAlert, Sparkles } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface ParanormalGalleryProps {
  hud: HudSnapshot;
}

interface GhostSketchEntry {
  id: string;
  name: string;
  subtitle: string;
  location: string;
  threatLevel: 'RENDAH' | 'MENENGAH' | 'TINGGI' | 'MUTLAK';
  color: string;
  unlocked: boolean;
  unlockCondition: string;
  description: string;
  tactics: string;
}

export function ParanormalGallery({ hud }: ParanormalGalleryProps) {
  const hasMetArchivist = hud.visitedRooms.includes('hall_f2') || hud.visitedRooms.includes('archive_f2');
  const hasFinishedGame = hud.screen === 'VICTORY' || hud.solvedPuzzles.includes('ritual');

  const entries: GhostSketchEntry[] = [
    {
      id: 'penjaga',
      name: 'Penjaga Kenanga',
      subtitle: 'Arwah Utama Panti Asuhan 1987',
      location: 'Koridor Utama & Ruang Tamu',
      threatLevel: 'TINGGI',
      color: '#ff6473',
      unlocked: true, // Always known from start of investigation
      unlockCondition: 'Terdeteksi sejak awal penyelidikan',
      description:
        'Sesosok wanita bergaun abu-abu compang-comping dengan tatapan kosong bernoda jelaga. Berkeliaran di lantai 1 mencari anak-anak asuh yang hilang dalam kebakaran.',
      tactics:
        'Gunakan Senter UV [F] atau Flash Pendeteksi [V] untuk menyetrum dan memundurkan langkahnya saat berpatroli di lorong sempit.',
    },
    {
      id: 'archivist',
      name: 'Pengarsip Tanpa Wajah',
      subtitle: 'Entitas Misterius Lantai 2',
      location: 'Lorong & Ruang Arsip Lantai 2',
      threatLevel: 'TINGGI',
      color: '#6bd4e8',
      unlocked: hasMetArchivist,
      unlockCondition: 'Menaiki tangga ke Lantai 2',
      description:
        'Arwah tinggi berjas arsip dengan wajah kosong tanpa fitur, dikelilingi halaman kertas hampa yang melayang di udara dingin.',
      tactics:
        'Memancarkan aura dingin yang menguras saniti dan memperlambat langkah. Cepat hindari atau gunakan Flash UV untuk melumpuhkannya sementara.',
    },
    {
      id: 'manifestation',
      name: 'Manifestasi Abu',
      subtitle: 'Gema Sisa Kebakaran 03:15',
      location: 'Ruang Bawah Tanah & Altar',
      threatLevel: 'MUTLAK',
      color: '#d990ff',
      unlocked: hasFinishedGame,
      unlockCondition: 'Menyelesaikan ritual pengusiran (Victory)',
      description:
        'Konsentrasi pekat arwah penasaran yang terikat pada jam bandul dan relik suci di ruang bawah tanah.',
      tactics:
        'Hanya dapat diredam menggunakan kombinasi lengkap Liontin Perak, Kemenyan Putih, dan Buku Harian Asli di Altar Bawah Tanah.',
    },
  ];

  const [selectedId, setSelectedId] = useState<string>(entries[0].id);
  const selected = entries.find((e) => e.id === selectedId) ?? entries[0];

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full">
      {/* Left List */}
      <div className="md:col-span-2 flex flex-col gap-2 overflow-y-auto pr-1">
        {entries.map((entry) => {
          const active = selectedId === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => setSelectedId(entry.id)}
              className={`text-left p-2.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2b1e28] border-[#c89a4a]'
                  : 'bg-[#15111a] border-[#382f42] hover:border-[#6b587a]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#a59ab0]">
                <span>{entry.location}</span>
                <span
                  className={
                    entry.unlocked
                      ? entry.threatLevel === 'MUTLAK'
                        ? 'text-[#e090ff]'
                        : 'text-[#ff7585]'
                      : 'text-[#6e6278]'
                  }
                >
                  {entry.unlocked ? `ANCAMAN: ${entry.threatLevel}` : 'TERKUNCI'}
                </span>
              </div>
              <div className="text-xs font-semibold text-[#f2e8da] mt-0.5">
                {entry.unlocked ? entry.name : '??? (Arwah Belum Ditemui)'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Right Detail Card / Pixel Sketch */}
      <div className="md:col-span-3 bg-[#17131b] border border-[#3c3242] p-4 flex flex-col gap-3.5">
        {selected.unlocked ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono-hud text-[10px] text-[#c79e72]">
                  {selected.subtitle}
                </span>
                <h3 className="font-pixel text-sm sm:text-base text-[#ffd984] mt-0.5">
                  {selected.name}
                </h3>
                <p className="text-[11px] text-[#9e94a8]">Lokasi: {selected.location}</p>
              </div>
              <div className="w-16 h-16 shrink-0 bg-[#0c0a10] border-2 border-[#4a3c54] flex items-center justify-center relative overflow-hidden">
                {/* Pixel Sketch SVG illustration */}
                <svg viewBox="0 0 32 32" className="w-10 h-10 pixel-canvas" aria-hidden="true">
                  {selected.id === 'penjaga' && (
                    <>
                      <rect x="12" y="6" width="8" height="8" fill="#d8cbd8" />
                      <rect x="13" y="8" width="2" height="2" fill="#3a1c22" />
                      <rect x="17" y="8" width="2" height="2" fill="#3a1c22" />
                      <path d="M9 14 L23 14 L26 28 L6 28 Z" fill="#6d6278" />
                      <path d="M12 14 L20 14 L18 26 L14 26 Z" fill="#42394d" />
                    </>
                  )}
                  {selected.id === 'archivist' && (
                    <>
                      <rect x="11" y="5" width="10" height="9" fill="#8cd8e8" />
                      <rect x="15" y="8" width="2" height="4" fill="#0d1b22" />
                      <path d="M8 14 L24 14 L27 30 L5 30 Z" fill="#1c4862" />
                      <rect x="10" y="16" width="12" height="2" fill="#b8f3ff" />
                    </>
                  )}
                  {selected.id === 'manifestation' && (
                    <>
                      <circle cx="16" cy="14" r="7" fill="#d990ff" opacity="0.85" />
                      <rect x="10" y="21" width="12" height="8" fill="#7a3494" />
                      <path d="M4 12 L10 16 L4 20 Z" fill="#d990ff" opacity="0.6" />
                      <path d="M28 12 L22 16 L28 20 Z" fill="#d990ff" opacity="0.6" />
                    </>
                  )}
                </svg>
                <div className="absolute inset-0 scanlines opacity-50 pointer-events-none" />
              </div>
            </div>

            <p className="text-xs sm:text-[13px] leading-relaxed text-[#e0d6cb]">
              {selected.description}
            </p>

            <div className="mt-auto pt-3 border-t border-[#382f3d] flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#ffd984]">
                <ShieldAlert className="w-3.5 h-3.5 text-[#ff6473]" />
                <span className="font-semibold">Taktik Investigasi & Peredaman:</span>
              </div>
              <p className="text-xs text-[#b8adb8] leading-relaxed">{selected.tactics}</p>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center my-auto py-8 gap-2.5">
            <Ghost className="w-10 h-10 text-[#594d66]" />
            <h3 className="font-pixel text-xs text-[#9e94a8]">SKETSA ARWAH TERKUNCI</h3>
            <p className="text-xs text-[#736880] max-w-xs">
              Syarat Membuka: <strong className="text-[#cfa775]">{selected.unlockCondition}</strong>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
