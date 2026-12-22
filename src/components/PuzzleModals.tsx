import React, { useState } from 'react';
import { Flame, Droplets, Lightbulb, Mountain, Wind, X, Check } from 'lucide-react';
import type { PuzzleId } from '../game/types';

interface PuzzleModalProps {
  puzzleId: PuzzleId;
  cluesFound: string[];
  hintsRemaining: number;
  onRequestHint: (id: PuzzleId) => string | null;
  onSolve: (id: PuzzleId) => void;
  onClose: () => void;
  onPlayNote: (freq: number) => void;
  onUiClick: (pitch?: number) => void;
}

export function PuzzleModal({
  puzzleId,
  cluesFound,
  hintsRemaining,
  onRequestHint,
  onSolve,
  onClose,
  onPlayNote,
  onUiClick,
}: PuzzleModalProps) {
  const [hintText, setHintText] = useState<string | null>(null);

  const handleHint = () => {
    const text = onRequestHint(puzzleId);
    if (text) setHintText(text);
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-black/75 animate-backdrop-in safe-p-screen">
      <div className="relative w-full max-w-lg max-h-[92%] overflow-y-auto pixel-panel-warm p-5 text-[#ece6dc] animate-journal-in">
        <button
          type="button"
          onClick={handleHint}
          className="absolute top-3 left-3 flex items-center gap-1 h-8 px-2.5 bg-[#241f18] hover:bg-[#382f22] border border-[#b89254] text-[#ffe1a6] text-[11px] font-medium cursor-pointer"
          aria-label="Minta Petunjuk Teka-Teki"
        >
          <Lightbulb className="w-3.5 h-3.5" />
          <span>Hint {hintsRemaining < 0 ? '∞' : hintsRemaining}</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center bg-[#241c21] hover:bg-[#362830] border border-[#5e4c53] text-[#e6dbd0] cursor-pointer"
          aria-label="Tutup Teka-Teki"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pt-6">
          {hintText && (
            <div className="mb-3 px-3 py-2 bg-[#231d14] border border-[#c89a4a] text-[11px] text-[#ffe7b8] leading-snug">
              {hintText}
            </div>
          )}

          {puzzleId === 'clock' && (
            <ClockPuzzle
              hasHint={cluesFound.includes('jejak_uv_serambi')}
              onSolve={() => onSolve('clock')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'piano' && (
            <PianoPuzzle
              hasHint={cluesFound.includes('partitur_uv')}
              onSolve={() => onSolve('piano')}
              onPlayNote={onPlayNote}
            />
          )}
          {puzzleId === 'breaker' && (
            <BreakerPuzzle
              hasHint={cluesFound.includes('catatan_dinding_uv')}
              onSolve={() => onSolve('breaker')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'safe' && (
            <SafePuzzle
              cluesFound={cluesFound}
              onSolve={() => onSolve('safe')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'archive_lock' && (
            <ArchiveLockPuzzle
              cluesFound={cluesFound}
              onSolve={() => onSolve('archive_lock')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'ritual' && (
            <RitualPuzzle
              hasHint={cluesFound.includes('gambar_anak')}
              onSolve={() => onSolve('ritual')}
              onClickSound={onUiClick}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// === 1. GRANDFATHER CLOCK (Target: 03:15) ===
function ClockPuzzle({
  hasHint,
  onSolve,
  onClickSound,
}: {
  hasHint: boolean;
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [hour, setHour] = useState(12);
  const [minute, setMinute] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const hourDeg = ((hour % 12) + minute / 60) * 30;
  const minDeg = minute * 6;

  const check = () => {
    if (hour === 3 && minute === 15) {
      onSolve();
    } else {
      onClickSound(210);
      setFeedback('Jarum berderit lalu terhenti. Waktunya belum tepat.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center pr-6">
        <h2 className="font-pixel text-base text-[#f0cfa0]">JAM BANDUL ANTIK</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">
          Setel jarum jam tepat pada saat kebakaran terjadi tahun 1987.
        </p>
      </div>

      {/* Pixel Clock Face */}
      <div className="relative w-44 h-44 rounded-full bg-[#e6dbc4] border-[6px] border-[#593622] shadow-[inset_0_0_20px_rgba(0,0,0,0.45)] flex items-center justify-center">
        {[12, 3, 6, 9].map((num) => {
          const pos =
            num === 12
              ? 'top-2 left-1/2 -translate-x-1/2'
              : num === 6
                ? 'bottom-2 left-1/2 -translate-x-1/2'
                : num === 3
                  ? 'right-3 top-1/2 -translate-y-1/2'
                  : 'left-3 top-1/2 -translate-y-1/2';
          return (
            <span key={num} className={`absolute ${pos} font-pixel text-xs text-[#2b1c14]`}>
              {num}
            </span>
          );
        })}
        {/* Hour Hand */}
        <div
          style={{ transform: `translate(-50%, -100%) rotate(${hourDeg}deg)` }}
          className="absolute top-1/2 left-1/2 w-2 h-11 bg-[#1e1512] origin-bottom rounded-xs transition-transform duration-150"
        />
        {/* Minute Hand */}
        <div
          style={{ transform: `translate(-50%, -100%) rotate(${minDeg}deg)` }}
          className="absolute top-1/2 left-1/2 w-1.5 h-16 bg-[#7a282e] origin-bottom rounded-xs transition-transform duration-150"
        />
        <div className="w-3.5 h-3.5 rounded-full bg-[#c89a4a] border-2 border-[#1e1512] z-10" />
      </div>

      <div className="font-pixel text-2xl text-[#ffd984] tracking-widest tabular-nums">
        {String(hour).padStart(2, '0')} : {String(minute).padStart(2, '0')}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            onClickSound(580);
            setHour((h) => (h % 12) + 1);
            setFeedback(null);
          }}
          className="px-4 py-2 text-xs font-medium pixel-btn bg-[#2b2024] hover:bg-[#3d2e33] text-[#f2e8da] cursor-pointer"
        >
          Jam +1
        </button>
        <button
          type="button"
          onClick={() => {
            onClickSound(680);
            setMinute((m) => (m + 15) % 60);
            setFeedback(null);
          }}
          className="px-4 py-2 text-xs font-medium pixel-btn bg-[#2b2024] hover:bg-[#3d2e33] text-[#f2e8da] cursor-pointer"
        >
          Menit +15
        </button>
        <button
          type="button"
          onClick={check}
          className="px-5 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
        >
          Putar Kunci
        </button>
      </div>

      <p className="text-[11px] text-[#a994ba] text-center">
        {hasHint
          ? 'Petunjuk Jurnal: Buku Tamu (03:__) + Kapur UV Serambi (__:15).'
          : 'Petunjuk: Periksa Buku Tamu di meja & sorot lantai sekitar jam dengan Lampu UV [F].'}
      </p>
      {feedback && <p className="text-xs text-[#f0757e]">{feedback}</p>}
    </div>
  );
}

// === 2. ANTIQUE PIANO (Sequence: RE -> FA -> LA -> MI = D -> F -> A -> E) ===
const PIANO_KEYS = [
  { id: 'C', label: 'DO', freq: 261.63 },
  { id: 'D', label: 'RE', freq: 293.66 },
  { id: 'E', label: 'MI', freq: 329.63 },
  { id: 'F', label: 'FA', freq: 349.23 },
  { id: 'G', label: 'SOL', freq: 392.0 },
  { id: 'A', label: 'LA', freq: 440.0 },
  { id: 'B', label: 'SI', freq: 493.88 },
];

const TARGET_MELODY = ['D', 'F', 'A', 'E'];

function PianoPuzzle({
  hasHint,
  onSolve,
  onPlayNote,
}: {
  hasHint: boolean;
  onSolve: () => void;
  onPlayNote: (freq: number) => void;
}) {
  const [seq, setSeq] = useState<string[]>([]);
  const [status, setStatus] = useState<string>('Mainkan 4 nada berurutan untuk membuka kompartemen.');

  const pressKey = (key: (typeof PIANO_KEYS)[number]) => {
    onPlayNote(key.freq);
    const next = [...seq, key.id].slice(-4);
    setSeq(next);

    if (next.length === 4) {
      if (next.every((v, i) => v === TARGET_MELODY[i])) {
        setStatus('Nada harmonis bergema! Kompartemen terbuka...');
        setTimeout(() => onSolve(), 350);
      } else {
        setStatus('Sumbang! Urutan nada belum tepat, coba ulangi.');
        setTimeout(() => setSeq([]), 450);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center pr-6">
        <h2 className="font-pixel text-base text-[#f0cfa0]">PIANO ANTIK</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">{status}</p>
      </div>

      {/* Sequence progress slots */}
      <div className="flex items-center gap-2">
        {[0, 1, 2, 3].map((idx) => {
          const id = seq[idx];
          const label = PIANO_KEYS.find((k) => k.id === id)?.label ?? '—';
          return (
            <div
              key={idx}
              className="w-14 h-11 flex items-center justify-center bg-[#1c161f] border-2 border-[#6e5645] font-pixel text-xs text-[#ffd984]"
            >
              {label}
            </div>
          );
        })}
      </div>

      {/* Interactive Piano Keyboard */}
      <div className="flex items-stretch justify-center gap-1 w-full bg-[#120e14] p-2 border-2 border-[#4d3c34]">
        {PIANO_KEYS.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => pressKey(k)}
            className="flex-1 h-28 bg-[#ede5d3] hover:bg-[#fff6e3] active:bg-[#d6c7ab] active:translate-y-0.5 border-2 border-[#3b302a] text-[#1c1412] flex flex-col items-center justify-end pb-2 cursor-pointer transition-transform"
          >
            <span className="font-pixel text-[11px] font-bold">{k.label}</span>
            <span className="text-[10px] text-[#6e5b4e]">{k.id}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between w-full text-[11px] text-[#a994ba]">
        <span>
          {hasHint
            ? 'Jurnal UV: RE → FA → LA → MI'
            : 'Petunjuk: Periksa dinding Ruang Musik dengan Lampu UV [F] & rak Perpustakaan.'}
        </span>
        <button
          type="button"
          onClick={() => setSeq([])}
          className="px-2 py-1 text-[11px] bg-[#261f29] border border-[#5a4a5e] text-[#dfd5e6] cursor-pointer"
        >
          Ulangi
        </button>
      </div>
    </div>
  );
}

// === 3. BREAKER PANEL (Target: EXACTLY 9V -> A=2, B=3, C=4 ON, D=5 OFF) ===
const SWITCHES = [
  { id: 'A', volts: 2 },
  { id: 'B', volts: 3 },
  { id: 'C', volts: 4 },
  { id: 'D', volts: 5 },
];

function BreakerPuzzle({
  hasHint,
  onSolve,
  onClickSound,
}: {
  hasHint: boolean;
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [on, setOn] = useState<Record<string, boolean>>({ A: false, B: false, C: false, D: false });
  const [msg, setMsg] = useState('Sikring 9V terpasang. Susun tegangan tepat 9 Volt tanpa memicu D.');

  const total = SWITCHES.reduce((acc, s) => acc + (on[s.id] ? s.volts : 0), 0);

  const toggle = (id: string) => {
    onClickSound(on[id] ? 380 : 680);
    setOn((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const apply = () => {
    if (total === 9 && !on.D) {
      onSolve();
    } else if (on.D) {
      onClickSound(170);
      setMsg('PERINGATAN! Saklar D memicu korsleting berbahaya — matikan D!');
    } else {
      onClickSound(240);
      setMsg(`Tegangan saat ini ${total}V. Sistem bawah tanah butuh tepat 9V.`);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center pr-6">
        <h2 className="font-pixel text-base text-[#f0cfa0]">PANEL LISTRIK 9V</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">{msg}</p>
      </div>

      {/* Live voltage readout */}
      <div className="w-full py-3 bg-[#0e1214] border-2 border-[#3b4b4d] flex items-center justify-center gap-3">
        <span className="text-xs text-[#8ea6a8]">DAYA SAAT INI:</span>
        <span
          className={`font-pixel text-2xl tabular-nums ${
            total === 9 && !on.D
              ? 'text-[#6be0ad]'
              : on.D
                ? 'text-[#ff6b78]'
                : 'text-[#ffd984]'
          }`}
        >
          {total}V / 9V
        </span>
      </div>

      {/* 4 Switch levers */}
      <div className="grid grid-cols-4 gap-3 w-full">
        {SWITCHES.map((s) => {
          const active = on[s.id];
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => toggle(s.id)}
              className={`py-3 px-2 border-2 flex flex-col items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? s.id === 'D'
                    ? 'bg-[#4f1d24] border-[#ff707d]'
                    : 'bg-[#1d3d30] border-[#6be0ad]'
                  : 'bg-[#1c1a21] border-[#4f4859]'
              }`}
            >
              <span className="font-pixel text-sm text-[#f2e8da]">
                {s.id} ({s.volts}V)
              </span>
              <span
                className={`w-8 h-12 border-2 border-[#0e0c10] flex items-center justify-center font-pixel text-[9px] ${
                  active ? 'bg-[#e8e0cf] text-[#141010] -translate-y-0.5' : 'bg-[#363240] text-[#b5aebc]'
                }`}
              >
                {active ? 'ON' : 'OFF'}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={apply}
        className="px-6 py-2.5 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
      >
        Hubungkan Arus
      </button>

      <p className="text-[11px] text-[#a994ba] text-center">
        {hasHint
          ? 'Peringatan UV: Aktifkan A + B + C = 9V. Jangan aktifkan D!'
          : 'Petunjuk: Cek Skema di Kamar Asrama & dinding samping panel dengan Lampu UV [F].'}
      </p>
    </div>
  );
}

// === 4. ARCHIVE SAFE (Code: 4 7 2 9) ===
function SafePuzzle({
  cluesFound,
  onSolve,
  onClickSound,
}: {
  cluesFound: string[];
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [digits, setDigits] = useState([0, 0, 0, 0]);
  const [err, setErr] = useState<string | null>(null);

  const nudge = (idx: number, delta: number) => {
    onClickSound(540 + idx * 45);
    setErr(null);
    setDigits((prev) => prev.map((v, i) => (i === idx ? (v + delta + 10) % 10 : v)));
  };

  const unlock = () => {
    const code = digits.join('');
    if (code === '4729') {
      onSolve();
    } else {
      onClickSound(190);
      setErr('Klik logam berat menolak kode ini.');
    }
  };

  const hints = [
    { key: 'foto_asrama', txt: 'D1: Kamar Terkunci = 4' },
    { key: 'pesan_jam', txt: 'D2: Catatan Jam = 7' },
    { key: 'lukisan_uv', txt: 'D3: Lukisan UV = 2' },
    { key: 'catatan_dinding_uv', txt: 'D4: Panel UV = 9' },
  ];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center pr-6">
        <h2 className="font-pixel text-base text-[#f0cfa0]">BRANKAS KEPALA PANTI</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">Masukkan 4 digit sandi dari seluruh bukti panti.</p>
      </div>

      <div className="flex items-center gap-3">
        {digits.map((val, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => nudge(i, 1)}
              className="w-12 h-8 bg-[#2a232e] hover:bg-[#3d3342] border border-[#615366] font-pixel text-xs cursor-pointer"
            >
              ▲
            </button>
            <div className="w-12 h-14 bg-[#0d0c10] border-2 border-[#c89a4a] flex items-center justify-center font-pixel text-2xl text-[#ffd984] tabular-nums">
              {val}
            </div>
            <button
              type="button"
              onClick={() => nudge(i, -1)}
              className="w-12 h-8 bg-[#2a232e] hover:bg-[#3d3342] border border-[#615366] font-pixel text-xs cursor-pointer"
            >
              ▼
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={unlock}
        className="px-6 py-2.5 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
      >
        Buka Brankas
      </button>

      {err && <p className="text-xs text-[#ff7380]">{err}</p>}

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#afa3b8] w-full pt-2 border-t border-[#3b3035]">
        {hints.map((h) => (
          <div key={h.key} className="flex items-center gap-1.5">
            {cluesFound.includes(h.key) ? (
              <span className="text-[#c9a8ff]">{h.txt}</span>
            ) : (
              <span className="text-[#6e6478]">D{h.txt[1]}: Belum ditemukan</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// === 4B. ARCHIVE DIARY CABINET LOCK (Code: 1 2 0 7) ===
function ArchiveLockPuzzle({
  cluesFound,
  onSolve,
  onClickSound,
}: {
  cluesFound: string[];
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [digits, setDigits] = useState([0, 0, 0, 0]);
  const [err, setErr] = useState<string | null>(null);

  const nudge = (idx: number, delta: number) => {
    onClickSound(480 + idx * 55);
    setErr(null);
    setDigits((prev) => prev.map((v, i) => (i === idx ? (v + delta + 10) % 10 : v)));
  };

  const unlock = () => {
    if (digits.join('') === '1207') {
      onSolve();
    } else {
      onClickSound(175);
      setErr('Gembok besi berkarat tetap terkunci rapat. Periksa tanggal & jumlah anak di Lantai 2.');
    }
  };

  const hasUv = cluesFound.includes('jejak_uv_arsip_lt2');
  const hasLedger = cluesFound.includes('buku_registrasi_lt2');

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center pr-6">
        <h2 className="font-pixel text-base text-[#f0cfa0]">LEMARI ARSIP TERKUNCI</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">
          Buka gembok 4 digit untuk mengakses 5 bundel Catatan Harian Panti Asuhan Kenanga.
        </p>
      </div>

      <div className="flex items-center gap-3">
        {digits.map((val, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => nudge(i, 1)}
              className="w-12 h-8 bg-[#241d29] hover:bg-[#362c3d] border border-[#5e4e66] font-pixel text-xs cursor-pointer"
            >
              ▲
            </button>
            <div className="w-12 h-14 bg-[#0f0c12] border-2 border-[#a87c3b] flex items-center justify-center font-pixel text-2xl text-[#ffd984] tabular-nums">
              {val}
            </div>
            <button
              type="button"
              onClick={() => nudge(i, -1)}
              className="w-12 h-8 bg-[#241d29] hover:bg-[#362c3d] border border-[#5e4e66] font-pixel text-xs cursor-pointer"
            >
              ▼
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={unlock}
        className="px-6 py-2.5 text-xs font-bold pixel-btn bg-[#8c434d] hover:bg-[#a64f5b] border-[#ffadb5] text-[#fff2f4] cursor-pointer"
      >
        Buka Lemari Arsip
      </button>

      {err && <p className="text-xs text-[#ff7380] text-center">{err}</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] w-full pt-2 border-t border-[#3b3035]">
        <div className={hasUv ? 'text-[#c9a8ff]' : 'text-[#6e6478]'}>
          {hasUv ? 'Tinta UV Lantai: 12__ (Malam 12)' : 'Digit 1–2: Sorot lantai kiri dengan UV [F]'}
        </div>
        <div className={hasLedger ? 'text-[#ffd984]' : 'text-[#6e6478]'}>
          {hasLedger ? 'Buku Registrasi: __07 (7 anak)' : 'Digit 3–4: Periksa kertas di sisi kanan'}
        </div>
      </div>
    </div>
  );
}

// === 5. FINAL EXORCISM RITUAL ===
// Correct: NORTH=API, EAST=AIR, SOUTH=TANAH, WEST=ANGIN
const ELEMENTS = [
  { id: 'API', label: 'API', icon: Flame, color: 'text-[#ff8559]' },
  { id: 'AIR', label: 'AIR', icon: Droplets, color: 'text-[#66b8ff]' },
  { id: 'TANAH', label: 'TANAH', icon: Mountain, color: 'text-[#a9d17b]' },
  { id: 'ANGIN', label: 'ANGIN', icon: Wind, color: 'text-[#dfd8ff]' },
];

const TARGET_SIGILS = {
  north: 'API',
  east: 'AIR',
  south: 'TANAH',
  west: 'ANGIN',
};

function RitualPuzzle({
  hasHint,
  onSolve,
  onClickSound,
}: {
  hasHint: boolean;
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [slots, setSlots] = useState<Record<keyof typeof TARGET_SIGILS, number>>({
    north: 1,
    east: 2,
    south: 3,
    west: 0,
  });
  const [msg, setMsg] = useState('Ketiga relik diletakkan di altar. Sejajarkan 4 segel elemen.');

  const cycle = (dir: keyof typeof TARGET_SIGILS) => {
    onClickSound(560);
    setSlots((p) => ({ ...p, [dir]: (p[dir] + 1) % 4 }));
  };

  const cast = () => {
    const ok =
      ELEMENTS[slots.north].id === TARGET_SIGILS.north &&
      ELEMENTS[slots.east].id === TARGET_SIGILS.east &&
      ELEMENTS[slots.south].id === TARGET_SIGILS.south &&
      ELEMENTS[slots.west].id === TARGET_SIGILS.west;
    if (ok) {
      onSolve();
    } else {
      onClickSound(180);
      setMsg('Lingkaran kapur bergetar hebat! Urutan arah elemen belum selaras.');
    }
  };

  const renderSlot = (dir: keyof typeof TARGET_SIGILS, dirLabel: string) => {
    const el = ELEMENTS[slots[dir]];
    const Icon = el.icon;
    const isMatch = el.id === TARGET_SIGILS[dir];
    return (
      <button
        type="button"
        onClick={() => cycle(dir)}
        className={`w-24 h-20 flex flex-col items-center justify-center gap-1 border-2 cursor-pointer transition-colors ${
          isMatch ? 'bg-[#2b2029] border-[#c89a4a]' : 'bg-[#1a151d] border-[#594960]'
        }`}
      >
        <span className="text-[10px] text-[#9e91a6]">{dirLabel}</span>
        <Icon className={`w-5 h-5 ${el.color}`} />
        <span className={`font-pixel text-[10px] ${el.color}`}>{el.label}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center pr-6">
        <h2 className="font-pixel text-base text-[#f0cfa0]">RITUAL PENGUSIRAN</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">{msg}</p>
      </div>

      {/* Compass Chalk Layout */}
      <div className="grid grid-cols-3 gap-2 items-center justify-items-center py-2">
        <div />
        {renderSlot('north', 'UTARA (Atas)')}
        <div />
        {renderSlot('west', 'BARAT (Kiri)')}
        <div className="w-16 h-16 rounded-full border-2 border-[#a83b4a] bg-[#241219] flex items-center justify-center">
          <Check className="w-6 h-6 text-[#d9a05b]/70" />
        </div>
        {renderSlot('east', 'TIMUR (Kanan)')}
        <div />
        {renderSlot('south', 'SELATAN (Bawah)')}
        <div />
      </div>

      <button
        type="button"
        onClick={cast}
        className="px-6 py-2.5 text-xs font-bold pixel-btn bg-[#a63747] hover:bg-[#c24255] border-[#ff9ea8] text-[#fff4f5] cursor-pointer"
      >
        Segel Penjaga Kenanga
      </button>

      <p className="text-[11px] text-[#a994ba] text-center">
        {hasHint
          ? 'Gambar Anak: Atas=API · Kanan=AIR · Bawah=TANAH · Kiri=ANGIN.'
          : 'Petunjuk: Gambar Krayon Anak di Kamar Asrama menjelaskan urutan arah ritual.'}
      </p>
    </div>
  );
}
