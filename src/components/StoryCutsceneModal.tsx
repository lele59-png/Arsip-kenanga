import React, { useEffect, useState } from 'react';
import { ChevronRight, SkipForward } from 'lucide-react';
import type { StorySceneId } from '../game/types';

interface StorySlide {
  badge: string;
  title: string;
  text: string;
  visual:
    | 'mansion_rain'
    | 'fire_clock'
    | 'chained_door'
    | 'iron_bell'
    | 'room_four'
    | 'erased_names'
    | 'uv_letter'
    | 'final_fire';
}

const STORY_SEQUENCES: Record<StorySceneId, StorySlide[]> = {
  intro: [
    {
      badge: 'PROLOG · 1987',
      title: 'Panti Asuhan Kenanga',
      text: 'Tiga puluh tahun sejak kebakaran misterius menelan gedung tua itu, hujan masih tak berhenti mengetuk jendelanya. Tak seorang pun berani masuk kembali selepas tengah malam.',
      visual: 'mansion_rain',
    },
    {
      badge: '03 SEPTEMBER 1987 · 03:15',
      title: 'Jam yang Berhenti',
      text: 'Api menyambar tangga utara tanpa sebab yang jelas. Jam bandul di serambi utama membeku tepat di pukul 03:15 — sementara tujuh nama penghuni lenyap dari catatan kota.',
      visual: 'fire_clock',
    },
    {
      badge: 'Malam Ini · Investigasi Dimulai',
      title: 'Pintu Tersegel',
      text: 'Kau melangkah masuk membawa senter UV dan detektor EMF. Di belakangmu, rantai besi pintu utama mengunci sendiri. Temukan tiga relik suci dan ungkap rahasia di Ruang Arsip Lantai 2 sebelum kewarasanmu habis.',
      visual: 'chained_door',
    },
  ],
  arsip_1: [
    {
      badge: 'ARSIP #01 · 14 MEI 1979',
      title: 'Kedatangan Lonceng Besi',
      text: 'Renovasi dapur membuka ruang batu tersembunyi di bawah tangga utara. Di dalamnya hanya ada lonceng besi berkarat tanpa lidah — dan sejak hari itu, suhu gedung selalu membeku setiap tengah malam.',
      visual: 'iron_bell',
    },
  ],
  arsip_2: [
    {
      badge: 'ARSIP #02 · 03 NOVEMBER 1982',
      title: 'Kamar Nomor Empat',
      text: 'Anak-anak dari Kamar #4 kembali berjalan dalam tidur dan mencakar gerbang bawah tanah hingga berdarah. Malam itu, Kepala Panti membalik gerendel agar pintu kamar hanya bisa digembok dari luar.',
      visual: 'room_four',
    },
  ],
  arsip_3: [
    {
      badge: 'ARSIP #03 · 12 JULI 1987',
      title: 'Tujuh Nama yang Dihapus',
      text: 'Sari, Bima, Laras, Dimas, Nisa, Edo, dan Rani. Tujuh nama dicoret tinta hitam dari daftar resmi agar tak ada yang berani mencari mereka di ruang bawah tanah.',
      visual: 'erased_names',
    },
  ],
  arsip_4: [
    {
      badge: 'ARSIP #04 · 29 AGUSTUS 1987',
      title: 'Surat Peringatan Tinta Ungu',
      text: 'Perawat Dewi menyembunyikan Liontin Perak di dalam Piano Antik dan Kemenyan Putih di brankas. Semua petunjuk penting ia tulis dengan tinta ultraviolet — karena cahaya biasa hanya menipu mata.',
      visual: 'uv_letter',
    },
  ],
  arsip_5: [
    {
      badge: 'ARSIP #05 · 03 SEPTEMBER 1987 · 03:12',
      title: 'Tiga Menit Sebelum Api',
      text: 'Kebakaran tahun 1987 bukanlah kecelakaan. Minyak tanah ditumpahkan di tangga utara agar apa pun yang bangkit dari ruang bawah tanah tetap terkubur di balik dinding terbakar.',
      visual: 'final_fire',
    },
  ],
};

function SceneArtwork({ visual }: { visual: StorySlide['visual'] }) {
  return (
    <div className="relative w-full h-44 sm:h-52 bg-[#08070d] border-2 border-[#473842] overflow-hidden flex items-center justify-center">
      {/* Subtle CRT scanline sheen */}
      <div className="scanlines absolute inset-0 z-20 pointer-events-none" />

      {visual === 'mansion_rain' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0a0d1a" />
              <stop offset="100%" stopColor="#1e1726" />
            </linearGradient>
          </defs>
          <rect width="360" height="180" fill="url(#skyGrad)" />
          {/* Moon */}
          <circle cx="290" cy="40" r="18" fill="#d9d1b8" opacity="0.82" />
          <circle cx="296" cy="37" r="15" fill="#0d1121" />
          {/* Distant silhouette mansion */}
          <polygon points="90,150 90,82 140,56 180,34 220,56 270,82 270,150" fill="#120e17" />
          <rect x="148" y="42" width="64" height="108" fill="#18121f" />
          <polygon points="142,46 180,22 218,46" fill="#0d0a12" />
          {/* Glowing amber windows */}
          <rect x="112" y="96" width="14" height="18" fill="#d99a4e" opacity="0.65" />
          <rect x="160" y="68" width="14" height="20" fill="#ffcf75" opacity="0.9" />
          <rect x="186" y="68" width="14" height="20" fill="#9c5a32" opacity="0.5" />
          <rect x="234" y="96" width="14" height="18" fill="#e0a452" opacity="0.55" />
          <rect x="168" y="122" width="24" height="28" fill="#2c191a" />
          {/* Rain streaks */}
          {[24, 62, 108, 142, 198, 248, 286, 326].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={-15}
              width="2"
              height="18"
              fill="#7ca1cc"
              className="animate-story-rain"
              style={{ animationDelay: `${i * 0.14}s` }}
            />
          ))}
          <rect y="150" width="360" height="30" fill="#09070c" />
        </svg>
      )}

      {visual === 'fire_clock' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#16090b" />
          {/* Flickering glow */}
          <ellipse cx="180" cy="140" rx="140" ry="65" fill="#7d2224" opacity="0.45" className="animate-story-flame" />
          {/* Giant pixel grandfather clock */}
          <rect x="142" y="22" width="76" height="148" fill="#3a2117" stroke="#180c08" strokeWidth="4" />
          <circle cx="180" cy="64" r="28" fill="#e6dbc0" stroke="#755032" strokeWidth="4" />
          <rect x="178" y="64" width="4" height="20" fill="#1e1512" transform="rotate(90 180 64)" />
          <rect x="178" y="64" width="3" height="24" fill="#9c2c34" transform="rotate(90 180 64)" />
          <line x1="180" y1="64" x2="196" y2="64" stroke="#1e1512" strokeWidth="4" />
          <line x1="180" y1="64" x2="180" y2="82" stroke="#8f242c" strokeWidth="3" />
          {/* Frozen label */}
          <text
            x="180"
            y="128"
            textAnchor="middle"
            fill="#ffd984"
            style={{ fontFamily: '"Silkscreen", monospace', fontSize: '18px' }}
          >
            03:15
          </text>
          {/* Flames rising */}
          {[96, 130, 212, 248, 280].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={145 - (i % 2) * 14}
              width="6"
              height="6"
              fill={i % 2 === 0 ? '#ffbc5e' : '#f05e3a'}
              className="animate-story-ember"
              style={{ animationDelay: `${i * 0.4}s` }}
            />
          ))}
        </svg>
      )}

      {visual === 'chained_door' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#0c0a12" />
          <rect x="122" y="18" width="116" height="148" fill="#301a14" stroke="#140b09" strokeWidth="4" />
          <rect x="134" y="30" width="42" height="60" fill="#1e100c" />
          <rect x="184" y="30" width="42" height="60" fill="#1e100c" />
          {/* Shadow figure inside peek window */}
          <circle cx="180" cy="52" r="10" fill="#0d1117" opacity="0.9" />
          <rect x="176" y="50" width="2" height="2" fill="#e6f7ff" />
          <rect x="182" y="50" width="2" height="2" fill="#e6f7ff" />
          {/* Crossed iron chains */}
          <line x1="120" y1="90" x2="240" y2="112" stroke="#858a99" strokeWidth="6" strokeDasharray="8 4" />
          <line x1="120" y1="112" x2="240" y2="90" stroke="#636878" strokeWidth="6" strokeDasharray="8 4" />
          <rect x="168" y="92" width="24" height="24" fill="#9e333e" stroke="#f5a2a8" strokeWidth="2" />
          <circle cx="180" cy="102" r="3" fill="#160a0c" />
        </svg>
      )}

      {visual === 'iron_bell' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#101218" />
          {/* Concentric echo rings */}
          <circle cx="180" cy="96" r="46" fill="none" stroke="#53687a" strokeWidth="2" opacity="0.45" />
          <circle cx="180" cy="96" r="74" fill="none" stroke="#3c4c5c" strokeWidth="1.5" opacity="0.28" />
          {/* Swinging iron bell */}
          <g className="animate-story-bell">
            <rect x="176" y="16" width="8" height="26" fill="#4f3e31" />
            <path d="M150,118 L158,64 Q180,38 202,64 L210,118 Z" fill="#4a505c" stroke="#181b21" strokeWidth="3" />
            <rect x="142" y="114" width="76" height="10" fill="#636a78" />
            <circle cx="180" cy="128" r="7" fill="#2c3038" />
          </g>
          <text
            x="180"
            y="162"
            textAnchor="middle"
            fill="#9fb6c9"
            style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '12px' }}
          >
            14 MEI 1979
          </text>
        </svg>
      )}

      {visual === 'room_four' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#110e17" />
          <rect x="132" y="20" width="96" height="148" fill="#2d1f1c" stroke="#140d0c" strokeWidth="4" />
          <text
            x="180"
            y="58"
            textAnchor="middle"
            fill="#ffd984"
            style={{ fontFamily: '"Silkscreen", monospace', fontSize: '24px' }}
          >
            #4
          </text>
          {/* Heavy exterior iron bolt */}
          <rect x="116" y="96" width="128" height="12" fill="#5e6573" />
          <rect x="122" y="90" width="16" height="24" fill="#3a3f4a" />
          <rect x="222" y="90" width="16" height="24" fill="#3a3f4a" />
          {/* Tiny shadow hands peeking beneath door */}
          <rect x="148" y="158" width="14" height="6" fill="#060408" />
          <rect x="196" y="158" width="14" height="6" fill="#060408" />
        </svg>
      )}

      {visual === 'erased_names' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#141016" />
          <rect x="92" y="18" width="176" height="146" fill="#e5d9be" stroke="#594333" strokeWidth="4" />
          {['SARI', 'BIMA', 'LARAS', 'DIMAS', 'NISA', 'EDO', 'RANI'].map((name, i) => (
            <g key={name}>
              <text
                x="122"
                y={42 + i * 18}
                fill="#2e231c"
                style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '12px', fontWeight: 700 }}
              >
                {i + 1}. {name}
              </text>
              <rect
                x="116"
                y={37 + i * 18}
                width="126"
                height="4"
                fill="#110d12"
                className="animate-story-ink"
                style={{ animationDelay: `${i * 0.16}s` }}
              />
            </g>
          ))}
        </svg>
      )}

      {visual === 'uv_letter' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#0c0814" />
          {/* Glowing UV hidden glyphs */}
          <text
            x="180"
            y="84"
            textAnchor="middle"
            fill="#cfa6ff"
            style={{ fontFamily: '"Silkscreen", monospace', fontSize: '20px' }}
          >
            12 · 07 · UV
          </text>
          <text
            x="180"
            y="114"
            textAnchor="middle"
            fill="#9b72e6"
            style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: '12px' }}
          >
            RE → FA → LA → MI
          </text>
          {/* Sweeping UV cone */}
          <polygon
            points="180,180 120,0 240,0"
            fill="#a870ff"
            opacity="0.28"
            className="animate-story-uv"
          />
        </svg>
      )}

      {visual === 'final_fire' && (
        <svg viewBox="0 0 360 180" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="180" fill="#1b080a" />
          {/* Raging corridor flames */}
          <polygon points="0,180 45,102 90,152 135,76 180,136 225,68 270,132 315,92 360,180" fill="#c93c28" className="animate-story-flame" />
          <polygon points="24,180 72,118 118,160 165,98 208,148 258,92 308,150 342,122 360,180" fill="#ff9e42" opacity="0.82" className="animate-story-flame" />
          {/* Silhouetted clock */}
          <text
            x="180"
            y="52"
            textAnchor="middle"
            fill="#ffe2a8"
            style={{ fontFamily: '"Silkscreen", monospace', fontSize: '22px' }}
          >
            03:12 → 03:15
          </text>
          {[60, 120, 175, 228, 295].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={130}
              width="5"
              height="5"
              fill="#fff0bd"
              className="animate-story-ember"
              style={{ animationDelay: `${i * 0.35}s` }}
            />
          ))}
        </svg>
      )}
    </div>
  );
}

export function StoryCutsceneModal({
  sceneId,
  onDone,
  onChime,
}: {
  sceneId: StorySceneId;
  onDone: () => void;
  onChime?: () => void;
}) {
  const slides = STORY_SEQUENCES[sceneId];
  const [step, setStep] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const current = slides[Math.min(step, slides.length - 1)];

  useEffect(() => {
    setStep(0);
    setTypedLen(0);
    onChime?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId]);

  useEffect(() => {
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= current.text.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 22);
    return () => window.clearInterval(id);
  }, [current.text, step]);

  const handleNext = () => {
    if (typedLen < current.text.length) {
      setTypedLen(current.text.length);
      return;
    }
    if (step + 1 < slides.length) {
      onChime?.();
      setStep(step + 1);
    } else {
      onDone();
    }
  };

  const isLast = step + 1 >= slides.length;

  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-[#050408]/94 animate-backdrop-in safe-p-screen">
      <div className="w-full max-w-xl max-h-[94%] overflow-y-auto pixel-panel-warm p-4 sm:p-5 flex flex-col gap-3 text-[#ece6dc] animate-story-fade">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-hud text-[10px] tracking-[0.18em] text-[#cfa775]">
            {current.badge}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="flex items-center gap-1 px-2.5 py-1 text-[11px] text-[#bdb0c4] hover:text-white bg-[#1e1824] border border-[#4a3e54] cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
            Lewati
          </button>
        </div>

        <SceneArtwork key={`${sceneId}-${step}`} visual={current.visual} />

        <div className="min-h-[82px]">
          <h3 className="font-pixel text-sm sm:text-base text-[#ffd984] mb-1.5">
            {current.title}
          </h3>
          <p className="text-xs sm:text-[13px] leading-relaxed text-[#e3dbd0]">
            {current.text.slice(0, typedLen)}
            {typedLen < current.text.length && (
              <span className="inline-block w-1.5 h-3 ml-0.5 bg-[#ffd984] align-middle animate-pulse" />
            )}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#3b3035]">
          <div className="flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 transition-all ${
                  idx === step ? 'w-6 bg-[#ffd984]' : idx < step ? 'w-2.5 bg-[#a67c3b]' : 'w-2.5 bg-[#332a36]'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
          >
            <span>{isLast && typedLen >= current.text.length ? (sceneId === 'intro' ? 'Masuk Gedung' : 'Tutup Adegan') : 'Lanjut'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
