import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Compass,
  Droplets,
  Flame,
  FlaskConical,
  KeyRound,
  Lightbulb,
  Mountain,
  Phone,
  Radio,
  ShieldAlert,
  Wind,
  X,
} from 'lucide-react';
import type { GameMode, PuzzleId } from '../game/types';

interface PuzzleModalProps {
  puzzleId: PuzzleId;
  gameMode?: GameMode;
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
  gameMode = 'HYBRID',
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
          {puzzleId === 'nurse_quiz' && (
            <NurseQuizPuzzle
              gameMode={gameMode}
              onSolve={() => onSolve('nurse_quiz')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'cryptogram' && (
            <CryptogramPuzzle
              onSolve={() => onSolve('cryptogram')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'realtime_clock' && (
            <RealtimeClockPuzzle
              onSolve={() => onSolve('realtime_clock')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'calendar_lock' && (
            <CalendarLockPuzzle
              onSolve={() => onSolve('calendar_lock')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'rotary_phone' && (
            <RotaryPhonePuzzle
              onSolve={() => onSolve('rotary_phone')}
              onPlayNote={onPlayNote}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'radio_tuner' && (
            <RadioTunerPuzzle
              onSolve={() => onSolve('radio_tuner')}
              onPlayNote={onPlayNote}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'medicine_mix' && (
            <MedicineMixPuzzle
              onSolve={() => onSolve('medicine_mix')}
              onClickSound={onUiClick}
            />
          )}
          {puzzleId === 'compass_sundial' && (
            <CompassSundialPuzzle
              onSolve={() => onSolve('compass_sundial')}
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

// === SHARED REAL-TIME / REAL-DATE HELPERS ===
const DAY_NAMES_ID = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

function getTimeOfDayLabel(hour: number): string {
  if (hour >= 4 && hour < 6) return 'Subuh';
  if (hour >= 6 && hour < 12) return 'Pagi';
  if (hour >= 12 && hour < 15) return 'Tengah Hari';
  if (hour >= 15 && hour < 19) return 'Petang';
  if (hour >= 19 && hour < 23) return 'Malam';
  return 'Tengah Malam';
}

// === 6. NURSE QUIZ (Real-Life First Aid + History + Live Day) ===
function NurseQuizPuzzle({
  gameMode = 'HYBRID',
  onSolve,
  onClickSound,
}: {
  gameMode?: GameMode;
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const now = new Date();
  const realMonth = MONTH_NAMES_ID[now.getMonth()];
  const wrongMonths = MONTH_NAMES_ID.filter((m) => m !== realMonth).slice(0, 3);
  const monthOpts = [realMonth, ...wrongMonths].sort();

  const questions =
    gameMode === 'GAME'
      ? [
          {
            q: 'Pada pukul berapakah kebakaran Panti Asuhan Kenanga tahun 1987 menghentikan jam bandul Serambi?',
            options: ['03:15', '12:00', '06:30', '21:45'],
            answer: '03:15',
          },
          {
            q: 'Di bilik manakah tersimpan Sikring Listrik 9V di dalam peti piano tua?',
            options: ['Ruang Musik Tua', 'Kamar Asrama Anak', 'Serambi Utama', 'Lorong Timur'],
            answer: 'Ruang Musik Tua',
          },
          {
            q: 'Berapakah jumlah anak yang tertulis pada nota jam bandul sebagai digit kedua brankas?',
            options: ['7', '4', '2', '9'],
            answer: '7',
          },
          {
            q: 'Tiga relik apakah yang diperlukan untuk membuka Altar Pengusiran di bawah tanah utara?',
            options: [
              'Liontin Perak, Kemenyan Putih & Buku Harian Asli',
              'Kunci Besi, Lilin Merah & Cermin Antik',
              'Pita Kaset, Foto Sepia & Lampu Minyak',
              'Topeng Kayu, Kompas & Jam Saku',
            ],
            answer: 'Liontin Perak, Kemenyan Putih & Buku Harian Asli',
          },
        ]
      : [
          {
            q: 'Dalam situasi kebakaran sebenar, perkara PALING selamat dilakukan ketika asap memenuhi bilik ialah...',
            options: [
              'Merangkak rendah dekat lantai & tutup hidung dengan kain basah',
              'Berlari berdiri sambil membuka semua pintu',
              'Menyorok di dalam almari besi',
              'Naik ke tingkat paling atas dengan lif',
            ],
            answer: 'Merangkak rendah dekat lantai & tutup hidung dengan kain basah',
          },
          {
            q: 'Jika telefon kehilangan isyarat Wi-Fi/data, nombor kecemasan antarabangsa GSM yang tetap boleh dihubungi ialah...',
            options: ['112', '404', '777', '000'],
            answer: '112',
          },
          {
            q: 'Dalam Panti Asuhan Kenanga, pukul berapakah api mula membakar pada tahun 1987?',
            options: ['03:15', '12:00', '06:30', '21:45'],
            answer: '03:15',
          },
          {
            q: 'Saksi masa nyata: BULAN apakah sekarang di dunia sebenar anda?',
            options: monthOpts,
            answer: realMonth,
          },
        ];

  const [step, setStep] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  const cur = questions[step];
  const pick = (opt: string) => {
    if (opt === cur.answer) {
      onClickSound(720);
      setMsg(null);
      if (step + 1 >= questions.length) {
        onSolve();
      } else {
        setStep(step + 1);
      }
    } else {
      onClickSound(190);
      setMsg(
        gameMode === 'GAME'
          ? 'Jawapan belum tepat! Semak semula catatan & bukti Panti Kenanga.'
          : 'Jawapan belum tepat! Fikirkan logik dunia sebenar.',
      );
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#87e0b6] font-pixel text-[10px]">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>SOALAN {step + 1} / {questions.length}</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">KUIS PERAWAT DEWI</h2>
        <p className="text-xs text-[#e0d6cb] mt-1.5 leading-snug">{cur.q}</p>
      </div>

      <div className="grid grid-cols-1 gap-1.5 w-full">
        {cur.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => pick(opt)}
            className="text-left px-3 py-2 text-xs pixel-btn bg-[#1c1722] hover:bg-[#2b2236] border-[#594b66] text-[#f2e8da] cursor-pointer"
          >
            {opt}
          </button>
        ))}
      </div>
      {msg && <p className="text-xs text-[#ff7380]">{msg}</p>}
    </div>
  );
}

// === 7. ANCIENT CRYPTOGRAM (Caesar Shift Cipher) ===
function CryptogramPuzzle({
  onSolve,
  onClickSound,
}: {
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  // Plain word: "KENANGA", shifted by +3 => "NHQDQJD"
  const [shift, setShift] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const cipher = 'NHQDQJD';
  const decode = (str: string, s: number) =>
    str
      .split('')
      .map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 - s + 26) % 26) + 65))
      .join('');
  const decoded = decode(cipher, shift);

  const check = () => {
    if (decoded === 'KENANGA') {
      onSolve();
    } else {
      onClickSound(200);
      setMsg('Simbol batu tidak sepadan. Putar anjakan Caesar sehingga menjadi nama panti.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#c9a8ff] font-pixel text-[10px]">
          <KeyRound className="w-3.5 h-3.5" />
          <span>SANDI CAESAR KLASIK</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">DINDING KRIPTOGRAM</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">
          Sama seperti teknik kriptografi sejarah sebenar, anjak setiap huruf ke belakang untuk membaca kata rahsia.
        </p>
      </div>

      <div className="w-full py-2 px-3 bg-[#100d14] border border-[#4a3e54] text-center">
        <div className="text-[10px] text-[#8e8299]">TEKS BERSANDI</div>
        <div className="font-pixel text-base tracking-[0.28em] text-[#a99eb3]">{cipher}</div>
      </div>

      <div className="w-full py-3 px-3 bg-[#15121d] border-2 border-[#c89a4a] text-center">
        <div className="text-[10px] text-[#d9a05b]">HASIL NYAHSANDI (ANJAK -{shift})</div>
        <div className="font-pixel text-xl tracking-[0.28em] text-[#ffd984] mt-1">{decoded}</div>
      </div>

      <div className="flex items-center gap-2 w-full">
        <button
          type="button"
          onClick={() => {
            onClickSound(500);
            setShift((s) => (s - 1 + 26) % 26);
            setMsg(null);
          }}
          className="px-3 py-2 text-xs pixel-btn bg-[#241c2b] hover:bg-[#34283e] cursor-pointer"
        >
          -1
        </button>
        <input
          type="range"
          min={0}
          max={25}
          value={shift}
          onChange={(e) => {
            setShift(Number(e.target.value));
            setMsg(null);
          }}
          className="pixel-range flex-1"
          aria-label="Anjakan Caesar"
        />
        <button
          type="button"
          onClick={() => {
            onClickSound(600);
            setShift((s) => (s + 1) % 26);
            setMsg(null);
          }}
          className="px-3 py-2 text-xs pixel-btn bg-[#241c2b] hover:bg-[#34283e] cursor-pointer"
        >
          +1
        </button>
      </div>

      <button
        type="button"
        onClick={check}
        className="px-6 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
      >
        Sahkan Kata Rahsia
      </button>
      {msg && <p className="text-xs text-[#ff7380] text-center">{msg}</p>}
    </div>
  );
}

// === 8. REAL-TIME LIVING CLOCK (Matches player's EXACT device clock right now!) ===
function RealtimeClockPuzzle({
  onSolve,
  onClickSound,
}: {
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [now, setNow] = useState(() => new Date());
  const [hour, setHour] = useState(() => (new Date().getHours() + 5) % 24);
  const [minute, setMinute] = useState(() => (new Date().getMinutes() + 27) % 60);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const period = getTimeOfDayLabel(now.getHours());
  const check = () => {
    const current = new Date();
    const curTotal = current.getHours() * 60 + current.getMinutes();
    const setTotal = hour * 60 + minute;
    const rawDiff = Math.abs(curTotal - setTotal);
    const diff = Math.min(rawDiff, 1440 - rawDiff);
    if (diff <= 2) {
      onSolve();
    } else {
      onClickSound(195);
      setMsg(
        `Masa belum sepadan dengan jam sebenar peranti anda sekarang (${period}). Semak bar status telefon/jam tangan!`,
      );
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#9ee0f0] font-pixel text-[10px]">
          <Clock className="w-3.5 h-3.5" />
          <span>PENAMBAT MASA NYATA · {period.toUpperCase()}</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">JAM HIDUP MASA NYATA</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">
          Gelung 1987 hanya pecah jika anda menyelaraskan jam ini tepat dengan <strong>MASA SEBENAR (24 jam)</strong> pada telefon/peranti anda sekarang!
        </p>
      </div>

      <div className="w-full py-2 px-3 bg-[#0e151a] border border-[#3d6375] flex items-center justify-between text-[11px] text-[#9ecce0]">
        <span>Suasana Langit: <strong>{period}</strong></span>
        <span className="font-mono-hud">Detik: :{String(now.getSeconds()).padStart(2, '0')}</span>
      </div>

      <div className="flex items-center gap-4 py-2">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onClickSound(560);
              setHour((h) => (h + 1) % 24);
              setMsg(null);
            }}
            className="w-16 h-8 bg-[#241d2b] border border-[#5f4f6e] font-pixel text-xs cursor-pointer"
          >
            ▲
          </button>
          <div className="w-16 h-14 bg-[#0d0c12] border-2 border-[#72c4e0] flex items-center justify-center font-pixel text-2xl text-[#b8f0ff] tabular-nums">
            {String(hour).padStart(2, '0')}
          </div>
          <button
            type="button"
            onClick={() => {
              onClickSound(460);
              setHour((h) => (h + 23) % 24);
              setMsg(null);
            }}
            className="w-16 h-8 bg-[#241d2b] border border-[#5f4f6e] font-pixel text-xs cursor-pointer"
          >
            ▼
          </button>
          <span className="text-[10px] text-[#9e94a8]">JAM (00–23)</span>
        </div>

        <span className="font-pixel text-3xl text-[#ffd984] pb-5">:</span>

        <div className="flex flex-col items-center gap-1">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => {
                onClickSound(640);
                setMinute((m) => (m + 1) % 60);
                setMsg(null);
              }}
              className="w-10 h-8 bg-[#241d2b] border border-[#5f4f6e] font-pixel text-[10px] cursor-pointer"
            >
              +1
            </button>
            <button
              type="button"
              onClick={() => {
                onClickSound(680);
                setMinute((m) => (m + 10) % 60);
                setMsg(null);
              }}
              className="w-10 h-8 bg-[#241d2b] border border-[#5f4f6e] font-pixel text-[10px] cursor-pointer"
            >
              +10
            </button>
          </div>
          <div className="w-20 h-14 bg-[#0d0c12] border-2 border-[#72c4e0] flex items-center justify-center font-pixel text-2xl text-[#b8f0ff] tabular-nums">
            {String(minute).padStart(2, '0')}
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => {
                onClickSound(520);
                setMinute((m) => (m + 59) % 60);
                setMsg(null);
              }}
              className="w-10 h-8 bg-[#241d2b] border border-[#5f4f6e] font-pixel text-[10px] cursor-pointer"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => {
                onClickSound(480);
                setMinute((m) => (m + 50) % 60);
                setMsg(null);
              }}
              className="w-10 h-8 bg-[#241d2b] border border-[#5f4f6e] font-pixel text-[10px] cursor-pointer"
            >
              -10
            </button>
          </div>
          <span className="text-[10px] text-[#9e94a8]">MINIT (00–59)</span>
        </div>
      </div>

      <button
        type="button"
        onClick={check}
        className="px-6 py-2 text-xs font-bold pixel-btn bg-[#2d697a] hover:bg-[#3a8399] border-[#8ce0fa] text-white cursor-pointer"
      >
        Kunci Masa Dunia Sebenar
      </button>
      {msg && <p className="text-xs text-[#ff7380] text-center">{msg}</p>}
    </div>
  );
}

// === 9. REAL-DATE PERPETUAL CALENDAR (Matches TODAY's exact day/date/month/year!) ===
function CalendarLockPuzzle({
  onSolve,
  onClickSound,
}: {
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [dayIdx, setDayIdx] = useState(0);
  const [dateVal, setDateVal] = useState(1);
  const [monthVal, setMonthVal] = useState(1);
  const [yearVal, setYearVal] = useState(87);
  const [msg, setMsg] = useState<string | null>(null);

  const check = () => {
    const today = new Date();
    const okDay = dayIdx === today.getDay();
    const okDate = dateVal === today.getDate();
    const okMonth = monthVal === today.getMonth() + 1;
    const okYear = yearVal === today.getFullYear() % 100;
    if (okDay && okDate && okMonth && okYear) {
      onSolve();
    } else {
      onClickSound(185);
      const wrong: string[] = [];
      if (!okDay) wrong.push('Hari');
      if (!okDate) wrong.push('Tarikh');
      if (!okMonth) wrong.push('Bulan');
      if (!okYear) wrong.push('Tahun');
      setMsg(`Kalendar masih tersangkut! Bahagian belum tepat: ${wrong.join(', ')}.`);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#ffd984] font-pixel text-[10px]">
          <Calendar className="w-3.5 h-3.5" />
          <span>PENAMBAT TARIKH SEBENAR</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">KALENDAR MEJA ABADI</h2>
        <p className="text-xs text-[#b8ab9e] mt-1">
          Alihkan kalendar dari tahun 1987 kepada <strong>HARI, TARIKH, BULAN & TAHUN HARI INI</strong> di dunia sebenar!
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
        <div className="bg-[#141017] border border-[#5a4a42] p-2 flex flex-col items-center gap-1">
          <span className="text-[10px] text-[#a397a8]">HARI</span>
          <button
            type="button"
            onClick={() => { onClickSound(520); setDayIdx((d) => (d + 1) % 7); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▲
          </button>
          <span className="font-pixel text-[11px] text-[#ffd984] py-1">{DAY_NAMES_ID[dayIdx]}</span>
          <button
            type="button"
            onClick={() => { onClickSound(440); setDayIdx((d) => (d + 6) % 7); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▼
          </button>
        </div>

        <div className="bg-[#141017] border border-[#5a4a42] p-2 flex flex-col items-center gap-1">
          <span className="text-[10px] text-[#a397a8]">TARIKH</span>
          <button
            type="button"
            onClick={() => { onClickSound(560); setDateVal((d) => (d % 31) + 1); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▲
          </button>
          <span className="font-pixel text-lg text-[#ffd984] tabular-nums">{String(dateVal).padStart(2, '0')}</span>
          <button
            type="button"
            onClick={() => { onClickSound(460); setDateVal((d) => ((d - 2 + 31) % 31) + 1); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▼
          </button>
        </div>

        <div className="bg-[#141017] border border-[#5a4a42] p-2 flex flex-col items-center gap-1">
          <span className="text-[10px] text-[#a397a8]">BULAN</span>
          <button
            type="button"
            onClick={() => { onClickSound(600); setMonthVal((m) => (m % 12) + 1); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▲
          </button>
          <span className="font-pixel text-[11px] text-[#ffd984] py-1">{MONTH_NAMES_ID[monthVal - 1].slice(0, 3).toUpperCase()} ({monthVal})</span>
          <button
            type="button"
            onClick={() => { onClickSound(480); setMonthVal((m) => ((m - 2 + 12) % 12) + 1); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▼
          </button>
        </div>

        <div className="bg-[#141017] border border-[#5a4a42] p-2 flex flex-col items-center gap-1">
          <span className="text-[10px] text-[#a397a8]">TAHUN</span>
          <button
            type="button"
            onClick={() => { onClickSound(640); setYearVal((y) => (y + 1) % 100); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▲
          </button>
          <span className="font-pixel text-base text-[#ffd984] tabular-nums">{yearVal >= 50 ? `19${String(yearVal).padStart(2, '0')}` : `20${String(yearVal).padStart(2, '0')}`}</span>
          <button
            type="button"
            onClick={() => { onClickSound(500); setYearVal((y) => (y + 99) % 100); setMsg(null); }}
            className="w-full py-1 bg-[#28202c] border border-[#55475c] text-[10px] cursor-pointer"
          >
            ▼
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={check}
        className="px-6 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
      >
        Kunci Tarikh Hari Ini
      </button>
      {msg && <p className="text-xs text-[#ff7380] text-center">{msg}</p>}
    </div>
  );
}

// === 10. VINTAGE ROTARY / KEYPAD PHONE (Real Emergency + 1987 + Live DDMM) ===
function RotaryPhonePuzzle({
  onSolve,
  onPlayNote,
  onClickSound,
}: {
  onSolve: () => void;
  onPlayNote: (freq: number) => void;
  onClickSound: (p?: number) => void;
}) {
  const today = new Date();
  const ddmm = `${String(today.getDate()).padStart(2, '0')}${String(today.getMonth() + 1).padStart(2, '0')}`;
  const stages = [
    {
      label: 'Panggilan 1/3 · Kecemasan Bomba Dunia Sebenar',
      hint: 'Dail nombor kecemasan bomba / kecemasan (994 / 999 / 112 / 113).',
      accept: ['994', '999', '112', '113'],
    },
    {
      label: 'Panggilan 2/3 · Sambungan Arkib 1987',
      hint: 'Dail masa kebakaran dalam format 4 digit (HHMM).',
      accept: ['0315'],
    },
    {
      label: 'Panggilan 3/3 · Pengesahan Tarikh Hari Ini',
      hint: 'Dail kod tarikh HARI INI di dunia sebenar format DDMM (contoh: 05 bulan 09 = 0509).',
      accept: [ddmm],
    },
  ];

  const [stage, setStage] = useState(0);
  const [buf, setBuf] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const pressDigit = (d: string) => {
    const idx = Number(d);
    const freq = Number.isFinite(idx) ? 420 + idx * 45 : 700;
    onPlayNote(freq);
    setMsg(null);
    if (buf.length < 6) setBuf((b) => b + d);
  };

  const dial = () => {
    const cur = stages[stage];
    if (cur.accept.includes(buf)) {
      onClickSound(840);
      setBuf('');
      if (stage + 1 >= stages.length) {
        onSolve();
      } else {
        setStage(stage + 1);
        setMsg('Talian bersambung! Teruskan panggilan seterusnya...');
      }
    } else {
      onClickSound(180);
      setBuf('');
      setMsg('Nada sibuk! Nombor yang didail tidak sepadan.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#87e0b6] font-pixel text-[10px]">
          <Phone className="w-3.5 h-3.5" />
          <span>{stages[stage].label}</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">TELEFON DAIL ANTIK</h2>
        <p className="text-[11px] text-[#b8ab9e] mt-0.5">{stages[stage].hint}</p>
      </div>

      <div className="w-full max-w-[220px] py-2 px-3 bg-[#0c110f] border-2 border-[#597065] text-center font-pixel text-xl tracking-[0.28em] text-[#b8ffe0] min-h-[42px]">
        {buf || '----'}
      </div>

      <div className="grid grid-cols-3 gap-1.5 w-full max-w-[220px]">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => pressDigit(k)}
            className="h-10 font-pixel text-sm pixel-btn bg-[#232028] hover:bg-[#332e3b] text-[#f2e8da] cursor-pointer"
          >
            {k}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => { onClickSound(320); setBuf(''); setMsg(null); }}
          className="px-4 py-2 text-xs pixel-btn bg-[#2b2024] text-[#e6dbd0] cursor-pointer"
        >
          Padam
        </button>
        <button
          type="button"
          onClick={dial}
          className="px-5 py-2 text-xs font-bold pixel-btn bg-[#2e6b52] hover:bg-[#3b8768] border-[#82e6bd] text-white cursor-pointer"
        >
          Dail
        </button>
      </div>
      {msg && <p className="text-[11px] text-[#ffd984] text-center">{msg}</p>}
    </div>
  );
}

// === 11. REAL-LIFE ANALOG FM/AM RADIO TUNER ===
function RadioTunerPuzzle({
  onSolve,
  onPlayNote,
  onClickSound,
}: {
  onSolve: () => void;
  onPlayNote: (freq: number) => void;
  onClickSound: (p?: number) => void;
}) {
  const realHour = new Date().getHours();
  const liveFm = Number((88 + realHour + 0.1).toFixed(1));
  const stations = [
    {
      band: 'AM' as const,
      target: 870,
      tol: 15,
      title: 'Siaran 1/3 · AM (Tahun Tragedi 1987)',
      hint: 'Cari gelombang AM 870 kHz (dua angka akhir tahun kebakaran diikuti 0).',
    },
    {
      band: 'FM' as const,
      target: 103.5,
      tol: 0.4,
      title: 'Siaran 2/3 · FM (Masa 03:15)',
      hint: 'Cari gelombang FM 103.5 MHz.',
    },
    {
      band: 'FM' as const,
      target: liveFm,
      tol: 0.4,
      title: 'Siaran 3/3 · FM Gelombang Jam Sebenar',
      hint: 'Formula: FM (88 + Jam Semasa 24j).1 MHz! Contoh: pukul 14:xx → 102.1 MHz.',
    },
  ];

  const [step, setStep] = useState(0);
  const [band, setBand] = useState<'AM' | 'FM'>('AM');
  const [amFreq, setAmFreq] = useState(620);
  const [fmFreq, setFmFreq] = useState(92.0);
  const [msg, setMsg] = useState<string | null>(null);

  const cur = stations[step];
  const val = band === 'AM' ? amFreq : fmFreq;
  const dist = cur.band === band ? Math.abs(val - cur.target) : 999;
  const maxDist = cur.band === 'AM' ? 220 : 12;
  const signalPct = Math.max(0, Math.min(100, Math.round((1 - dist / maxDist) * 100)));
  const locked = cur.band === band && dist <= cur.tol;

  const lockStation = () => {
    if (locked) {
      onPlayNote(660 + step * 110);
      setMsg(null);
      if (step + 1 >= stations.length) {
        onSolve();
      } else {
        setStep(step + 1);
        setBand(stations[step + 1].band);
        setMsg('Siaran jelas berjaya dirakam! Teruskan ke gelombang seterusnya.');
      }
    } else {
      onClickSound(170);
      setMsg('Terlalu banyak gangguan statik! Laraskan jalur AM/FM & kekuatan isyarat hingga 98–100%.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#ffd984] font-pixel text-[10px]">
          <Radio className="w-3.5 h-3.5" />
          <span>{cur.title}</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">RADIO ANALOG FM/AM</h2>
        <p className="text-[11px] text-[#b8ab9e] mt-0.5">{cur.hint}</p>
      </div>

      <div className="flex gap-2">
        {(['AM', 'FM'] as const).map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => { onClickSound(540); setBand(b); }}
            className={`px-4 py-1.5 font-pixel text-xs border cursor-pointer ${
              band === b ? 'bg-[#3b2e1f] border-[#e3b354] text-[#ffe9bd]' : 'bg-[#1a1620] border-[#453a4d] text-[#a398ad]'
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      <div className="w-full p-3 bg-[#101211] border-2 border-[#4f5950] flex flex-col gap-2">
        <div className="flex items-center justify-between font-pixel text-lg">
          <span className={locked ? 'text-[#87e0b6]' : 'text-[#ffd984]'}>
            {band} {band === 'AM' ? `${amFreq} kHz` : `${fmFreq.toFixed(1)} MHz`}
          </span>
          <span className="text-xs font-mono-hud text-[#9ed9bf]">
            ISYARAT {signalPct}%
          </span>
        </div>
        <div className="w-full h-2.5 bg-[#1b211e] border border-[#3c4a43] overflow-hidden">
          <div
            className={`h-full transition-all duration-100 ${locked ? 'bg-[#64e0a8]' : 'bg-[#d9a04e]'}`}
            style={{ width: `${signalPct}%` }}
          />
        </div>
        {band === 'AM' ? (
          <input
            type="range"
            min={530}
            max={1600}
            step={5}
            value={amFreq}
            onChange={(e) => setAmFreq(Number(e.target.value))}
            className="pixel-range w-full"
            aria-label="Frekuensi AM"
          />
        ) : (
          <input
            type="range"
            min={88.0}
            max={112.0}
            step={0.1}
            value={fmFreq}
            onChange={(e) => setFmFreq(Number(e.target.value))}
            className="pixel-range w-full"
            aria-label="Frekuensi FM"
          />
        )}
      </div>

      <button
        type="button"
        onClick={lockStation}
        className="px-6 py-2 text-xs font-bold pixel-btn bg-[#b87b39] hover:bg-[#cf8e46] border-[#f2c485] text-[#140d08] cursor-pointer"
      >
        Rakam Siaran
      </button>
      {msg && <p className="text-[11px] text-[#ffd984] text-center">{msg}</p>}
    </div>
  );
}

// === 12. REAL-LIFE PHARMACY & CHEMICAL SAFETY MIX ===
function MedicineMixPuzzle({
  onSolve,
  onClickSound,
}: {
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [volume, setVolume] = useState(50);
  const [temp, setTemp] = useState(25);
  const [msg, setMsg] = useState<string | null>(null);

  const items = [
    { id: 'madu', label: 'Madu Asli', safe: true },
    { id: 'garam', label: 'Garam Halus', safe: true },
    { id: 'kayu_putih', label: 'Minyak Kayu Putih', safe: true },
    { id: 'peluntur', label: 'Peluntur (Clorox)', safe: false },
    { id: 'cuka', label: 'Asid/Cuka Pekat', safe: false },
    { id: 'minyak_tanah', label: 'Minyak Tanah', safe: false },
  ];

  const toggle = (id: string) => {
    onClickSound(580);
    setMsg(null);
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const mix = () => {
    if (selected.includes('peluntur') && selected.includes('cuka')) {
      onClickSound(140);
      setMsg('BAHAYA! Di dunia sebenar, mencampur Peluntur + Cuka/Asid menghasilkan gas KLORIN beracun!');
      return;
    }
    if (selected.includes('peluntur') || selected.includes('minyak_tanah') || selected.includes('cuka')) {
      onClickSound(175);
      setMsg('Bahan toksik dikesan! Hanya guna bahan herba & isi rumah yang selamat.');
      return;
    }
    const rightSet =
      selected.length === 3 &&
      selected.includes('madu') &&
      selected.includes('garam') &&
      selected.includes('kayu_putih');
    if (!rightSet) {
      onClickSound(220);
      setMsg('Pilih 3 bahan penenang semula jadi: Madu, Garam Halus, dan Minyak Kayu Putih.');
      return;
    }
    if (volume !== 100 || temp !== 40) {
      onClickSound(240);
      setMsg('Sukatan belum tepat! Bancuh air suam tepat 100 ml pada suhu 40°C (suam selamat untuk badan).');
      return;
    }
    onSolve();
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#87e0b6] font-pixel text-[10px]">
          <FlaskConical className="w-3.5 h-3.5" />
          <span>SAINS & KESELAMATAN HARIAN</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">KOTAK UBAT & DOS FARMASI</h2>
        <p className="text-[11px] text-[#b8ab9e] mt-0.5">
          Bancuh penenang herba selamat (100 ml, air suam 40°C). Jangan sesekali campur bahan kimia berbahaya!
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 w-full">
        {items.map((it) => {
          const active = selected.includes(it.id);
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => toggle(it.id)}
              className={`px-2 py-2 text-[11px] border cursor-pointer ${
                active
                  ? it.safe
                    ? 'bg-[#1d3d30] border-[#6be0ad] text-[#dcfff0]'
                    : 'bg-[#4f1d24] border-[#ff6b78] text-[#ffdbe0]'
                  : 'bg-[#1a1620] border-[#453a4d] text-[#cfc5d6]'
              }`}
            >
              {it.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 w-full">
        <label className="p-2 bg-[#14111a] border border-[#3a3142] flex flex-col gap-1">
          <div className="flex justify-between text-[11px]">
            <span>Isipadu Air</span>
            <span className="font-mono-hud text-[#ffd984]">{volume} ml</span>
          </div>
          <input
            type="range"
            min={50}
            max={200}
            step={10}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="pixel-range w-full"
          />
        </label>
        <label className="p-2 bg-[#14111a] border border-[#3a3142] flex flex-col gap-1">
          <div className="flex justify-between text-[11px]">
            <span>Suhu Air</span>
            <span className="font-mono-hud text-[#ffd984]">{temp}°C</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={temp}
            onChange={(e) => setTemp(Number(e.target.value))}
            className="pixel-range w-full"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={mix}
        className="px-6 py-2 text-xs font-bold pixel-btn bg-[#2e6b52] hover:bg-[#3b8768] border-[#82e6bd] text-white cursor-pointer"
      >
        Bancuh Dos Selamat
      </button>
      {msg && <p className="text-[11px] text-[#ff7380] text-center">{msg}</p>}
    </div>
  );
}

// === 13. REAL-TIME SOLAR / MOON COMPASS (Depends on REAL sky position right now!) ===
function CompassSundialPuzzle({
  onSolve,
  onClickSound,
}: {
  onSolve: () => void;
  onClickSound: (p?: number) => void;
}) {
  const hour = new Date().getHours();
  const isMorning = hour >= 6 && hour < 12;
  const isNoon = hour >= 12 && hour < 14;
  const isAfternoon = hour >= 14 && hour < 19;
  const targetLabel = isMorning
    ? 'TIMUR (Matahari Terbit)'
    : isNoon
      ? 'UTARA / SELATAN (Tengah Hari)'
      : isAfternoon
        ? 'BARAT (Matahari Terbenam)'
        : 'UTARA (Bintang Utara / Malam)';

  const [dir, setDir] = useState<'U' | 'T' | 'S' | 'B'>('S');
  const [msg, setMsg] = useState<string | null>(null);
  const degMap = { U: 0, T: 90, S: 180, B: 270 };

  const check = () => {
    const ok = isMorning
      ? dir === 'T'
      : isNoon
        ? dir === 'U' || dir === 'S'
        : isAfternoon
          ? dir === 'B'
          : dir === 'U';
    if (ok) {
      onSolve();
    } else {
      onClickSound(190);
      setMsg(`Jarum tidak selari dengan langit sebenar sekarang (${getTimeOfDayLabel(hour)} · ${String(hour).padStart(2, '0')}:xx).`);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-center pr-6">
        <div className="inline-flex items-center gap-1.5 text-[#9ee0f0] font-pixel text-[10px]">
          <Compass className="w-3.5 h-3.5" />
          <span>ASTRONOMI & MATAHARI SEBENAR</span>
        </div>
        <h2 className="font-pixel text-base text-[#f0cfa0] mt-0.5">KOMPAS & ARAH LANGIT</h2>
        <p className="text-[11px] text-[#b8ab9e] mt-0.5">
          Sekarang waktu <strong>{getTimeOfDayLabel(hour)}</strong> di peranti anda. Halakan jarum kompas ke arah sebenar matahari terbit/terbenam atau Bintang Utara!
        </p>
      </div>

      <div className="relative w-32 h-32 rounded-full bg-[#191410] border-4 border-[#c89a4a] flex items-center justify-center">
        <span className="absolute top-1.5 font-pixel text-[10px] text-[#ffd984]">U</span>
        <span className="absolute right-2 font-pixel text-[10px] text-[#cfc5b8]">T</span>
        <span className="absolute bottom-1.5 font-pixel text-[10px] text-[#cfc5b8]">S</span>
        <span className="absolute left-2 font-pixel text-[10px] text-[#cfc5b8]">B</span>
        <div
          style={{ transform: `rotate(${degMap[dir]}deg)` }}
          className="relative w-2 h-20 transition-transform duration-200 flex flex-col items-center"
        >
          <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-b-[40px] border-l-transparent border-r-transparent border-b-[#ff4d5c]" />
          <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[40px] border-l-transparent border-r-transparent border-t-[#e6dfd5]" />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 w-full max-w-[300px]">
        {(
          [
            { id: 'U', label: 'Utara' },
            { id: 'T', label: 'Timur' },
            { id: 'S', label: 'Selatan' },
            { id: 'B', label: 'Barat' },
          ] as const
        ).map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => { onClickSound(580); setDir(d.id); setMsg(null); }}
            className={`py-2 text-xs font-medium border cursor-pointer ${
              dir === d.id ? 'bg-[#1d3d30] border-[#6be0ad] text-[#dcfff0]' : 'bg-[#1a1620] border-[#453a4d] text-[#cfc5d6]'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      <p className="text-[10px] text-[#9eb5c4] text-center">
        Petunjuk langit: {targetLabel.split('(')[0].trim()}? Cuba fikirkan kedudukan bumi pada jam {String(hour).padStart(2, '0')}:xx!
      </p>

      <button
        type="button"
        onClick={check}
        className="px-6 py-2 text-xs font-bold pixel-btn bg-[#2d697a] hover:bg-[#3a8399] border-[#8ce0fa] text-white cursor-pointer"
      >
        Sahkan Arah Kompas
      </button>
      {msg && <p className="text-[11px] text-[#ff7380] text-center">{msg}</p>}
    </div>
  );
}
