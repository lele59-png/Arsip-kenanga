import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Film,
  Ghost,
  Link2,
  Lock,
  Map as MapIcon,
  Package,
  Search,
  Skull,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { HudSnapshot, StorySceneId } from '../game/types';
import { ARCHIVE_DIARIES, CLUES, EVIDENCE_LINKS, ITEMS, ROOMS } from '../game/worldData';
import { ParanormalGallery } from './ParanormalGallery';
import { VoiceArchive } from './VoiceArchive';

interface JournalModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onTryLink: (a: string, b: string) => { ok: boolean; title?: string; insight?: string };
  onConsumeItem: (id: 'pill' | 'battery') => void;
  onPageFlip: () => void;
  onStamp: () => void;
  onPenScratch?: () => void;
  onPaperSinge?: () => void;
  onReadArchive?: (entryId: string) => void;
  onPlayStory?: (sceneId: StorySceneId) => void;
  onPlayEvp?: (trackId: string) => void;
  onStopAudio?: () => void;
}

type TabId = 'clues' | 'deduction' | 'archive' | 'bestiary' | 'gallery' | 'voice' | 'items' | 'map';

interface BestiaryEntry {
  id: string;
  name: string;
  subtitle: string;
  originStory: string;
  manifestation: string;
  weakness: string;
  threatLevel: 'RENDAH' | 'MENENGAH' | 'TINGGI' | 'MUTLAK';
}

const BESTIARY_ENTRIES: BestiaryEntry[] = [
  {
    id: 'penjaga',
    name: 'Entitas Penjaga Kenanga',
    subtitle: 'Arwah Kepala Panti & Penjaga Gerbang',
    originStory:
      'Ibu Ratna, kepala panti asuhan tahun 1987, memilih mengunci pintu dan memicu kebakaran demi menghentikan kebangkitan ritual kuno di bawah lantai. Namun jiwa penyesalannya terikat abadi pada lonceng jam bandul di serambi utama, menjadi entitas pertama yang menghadang setiap penyelidik.',
    manifestation: 'Wujud wanita bergaun kelabu terbakar dengan tatapan mata hampa bernoda jelaga.',
    weakness: 'Cahaya Ultraviolet [F] dan kilatan stuner [V] yang mengganggu konsentrasi spektralnya.',
    threatLevel: 'TINGGI',
  },
  {
    id: 'archivist',
    name: 'Pengarsip Tanpa Wajah',
    subtitle: 'Penunggu Bundel Dokumen Lantai 2',
    originStory:
      'Perawat yang bertugas mendata tujuh anak yang dihapus dari catatan resmi pada Juli 1987. Saat api membumihanguskan gedung, ia terjebak di ruang arsip lantai atas, berusaha melindungi bundel rahasia hingga wajahnya meleleh bersama tinta dokumen.',
    manifestation: 'Sesosok tinggi berjas abu-abu dengan kepala tanpa wajah, dikelilingi lembaran kertas hampa melayang.',
    weakness: 'Jarak dari cahaya lilin aman di ujung lorong lantai 2 dan semburan sinar UV.',
    threatLevel: 'TINGGI',
  },
  {
    id: 'shadow_child',
    name: 'Gadis Bayangan Asrama',
    subtitle: 'Gema Genggaman Kamar Nomor 4',
    originStory:
      'Salah satu dari tujuh anak asuh yang terkunci di kamar nomor empat pada malam tragedi. Ketakutan mereka saat mencakar gerbang besi sebelum fajar menjelma menjadi gema bayangan yang berputar di koridor barat.',
    manifestation: 'Siluet anak kecil yang merangkak di dinding koridor dan meninggalkan noda air mata.',
    weakness: 'Pil penenang [R] yang menjaga kewarasan pemain dan lampu senter normal.',
    threatLevel: 'MENENGAH',
  },
  {
    id: 'manifestation_ash',
    name: 'Manifestasi Abu Ritual',
    subtitle: 'Konsentrasi Akhir Altar Bawah Tanah',
    originStory:
      'Gabungan energi negatif dari ketujuh anak dan kepala panti yang berkumpul di ruang ritual bawah tanah. Menunggu tiga relik suci disatukan untuk diadili atau disegel.',
    manifestation: 'Pusaran asap hitam beraroma belerang pekat di sekeliling altar batu tua.',
    weakness: 'Kombinasi lengkap Liontin Perak, Kemenyan Putih, dan Buku Harian Asli di Altar Bawah Tanah.',
    threatLevel: 'MUTLAK',
  },
];

/**
 * Jagged scorched & charred aged-paper corners with subtle pulsing ember edges.
 * Displayed across the Journal once the advanced archive (Lantai 2) is unlocked,
 * and intensified on the Catatan Arsip reader parchment.
 */
function BurntCorners({ intensity = 'shell' }: { intensity?: 'shell' | 'card' }) {
  const size = intensity === 'card' ? 'w-20 h-20' : 'w-16 h-16 sm:w-20 sm:h-20';
  const corners: Array<{
    pos: string;
    rot: string;
    sparks: Array<{ left: string; bottom: string; dx: string; delay: string }>;
  }> = [
    {
      pos: 'top-0 left-0',
      rot: '',
      sparks: intensity === 'card' ? [{ left: '24%', bottom: '58%', dx: '6px', delay: '0s' }] : [],
    },
    {
      pos: 'top-0 right-0',
      rot: 'scale-x-[-1]',
      sparks: intensity === 'card' ? [{ left: '28%', bottom: '52%', dx: '-7px', delay: '0.8s' }] : [],
    },
    {
      pos: 'bottom-0 left-0',
      rot: 'scale-y-[-1]',
      sparks: [{ left: '18%', bottom: '20%', dx: '9px', delay: '0.4s' }],
    },
    {
      pos: 'bottom-0 right-0',
      rot: 'scale-[-1]',
      sparks: [{ left: '22%', bottom: '22%', dx: '-8px', delay: '1.3s' }],
    },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden animate-scorch-flare">
      {corners.map((c, idx) => (
        <div key={idx} className={`absolute ${c.pos} ${size} ${c.rot}`}>
          <svg viewBox="0 0 80 80" className="w-full h-full block" aria-hidden="true">
            <defs>
              <radialGradient id={`scorchHalo-${intensity}-${idx}`} cx="0%" cy="0%" r="100%">
                <stop offset="0%" stopColor="#120905" stopOpacity="0.96" />
                <stop offset="32%" stopColor="#4d2410" stopOpacity="0.72" />
                <stop offset="60%" stopColor="#8a4b1f" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#8a4b1f" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Soft sepia burn halo soaking into the aged paper */}
            <path d="M0 0 L78 0 Q56 18 42 40 Q18 58 0 78 Z" fill={`url(#scorchHalo-${intensity}-${idx})`} />
            {/* Jagged dark-brown singed mid-layer */}
            <path
              d="M0 0 L48 0 L41 7 L34 6 L29 14 L23 13 L21 21 L14 23 L13 30 L6 35 L7 42 L0 49 Z"
              fill="#2b1409"
              fillOpacity={intensity === 'card' ? '0.94' : '0.82'}
            />
            {/* Glowing dying ember rim along the jagged burn boundary */}
            <path
              d="M41 1 L35 7 L29 6 L24 14 L18 14 L16 21 L10 24 L10 31 L4 35 L5 41"
              fill="none"
              stroke={intensity === 'card' ? '#ff7d30' : '#e86826'}
              strokeWidth={intensity === 'card' ? '1.8' : '1.4'}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-ember-edge"
            />
            {/* Outer charred ash bite */}
            <path
              d="M0 0 L34 0 L28 5 L22 5 L18 11 L12 12 L10 18 L5 22 L4 29 L0 34 Z"
              fill="#090504"
            />
            {/* Tiny warm ember core dots */}
            <circle cx="24" cy="13" r="1.4" fill="#ffb84d" className="animate-ember-edge" />
            <circle cx="11" cy="24" r="1.1" fill="#ff7326" className="animate-ember-edge" />
          </svg>
          {c.sparks.map((sp, sIdx) => (
            <span
              key={sIdx}
              style={{
                left: sp.left,
                bottom: sp.bottom,
                ['--spark-dx' as string]: sp.dx,
                animationDelay: sp.delay,
              }}
              className="absolute w-1 h-1 rounded-full bg-[#ffae42] shadow-[0_0_5px_#ff6a1a] animate-burn-spark"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function JournalModal({
  hud,
  onClose,
  onTryLink,
  onConsumeItem,
  onPageFlip,
  onStamp,
  onPenScratch,
  onPaperSinge,
  onReadArchive,
  onPlayStory,
  onPlayEvp,
  onStopAudio,
}: JournalModalProps) {
  const [tab, setTab] = useState<TabId>('clues');
  const [selectedClueId, setSelectedClueId] = useState<string | null>(hud.cluesFound[0] ?? null);
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>(ARCHIVE_DIARIES[0].id);
  const [selectedBestiaryId, setSelectedBestiaryId] = useState<string>(BESTIARY_ENTRIES[0].id);
  const [mapFloor, setMapFloor] = useState<1 | 2>(hud.currentFloor);
  const [linkPick, setLinkPick] = useState<string[]>([]);
  const [linkMsg, setLinkMsg] = useState<{ ok: boolean; text: string; stampKey?: number } | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [stampOverlayKey, setStampOverlayKey] = useState<number>(0);
  const [recoilActive, setRecoilActive] = useState(false);

  // Play soft page rustle when opening the journal
  useEffect(() => {
    onPageFlip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerClose = () => {
    if (isClosing) return;
    onPageFlip();
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 220);
  };

  const handleTabSwitch = (nextTab: TabId) => {
    if (nextTab === tab) return;
    onPageFlip();
    setTab(nextTab);
  };

  const selectedClue = selectedClueId ? CLUES[selectedClueId] : null;

  const toggleLinkPick = (id: string) => {
    setLinkMsg(null);
    if (linkPick.includes(id)) {
      setLinkPick(linkPick.filter((x) => x !== id));
    } else if (linkPick.length < 2) {
      setLinkPick([...linkPick, id]);
    } else {
      setLinkPick([linkPick[1], id]);
    }
  };

  const handleLink = () => {
    if (linkPick.length !== 2) return;
    const res = onTryLink(linkPick[0], linkPick[1]);
    if (res.ok) {
      const key = Date.now();
      setLinkMsg({ ok: true, text: `Deduksi Terbuka: ${res.title} — ${res.insight}`, stampKey: key });
      setLinkPick([]);
      // Trigger dramatic 'DIVERIFIKASI' stamp slam + audio thud + subtle card recoil
      setStampOverlayKey(key);
      setRecoilActive(true);
      onStamp();
      setTimeout(() => setRecoilActive(false), 320);
      setTimeout(() => {
        setStampOverlayKey((cur) => (cur === key ? 0 : cur));
      }, 1550);
    } else {
      setLinkMsg({ ok: false, text: 'Kedua bukti ini belum memiliki hubungan langsung. Coba pasangan lain.' });
    }
  };

  const relicCount =
    ((hud.items.relic_locket ?? 0) > 0 ? 1 : 0) +
    ((hud.items.relic_incense ?? 0) > 0 ? 1 : 0) +
    ((hud.items.relic_diary ?? 0) > 0 ? 1 : 0);

  return (
    <div
      className={`absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 safe-p-screen ${
        isClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) triggerClose();
      }}
    >
      <div
        className={`relative w-full max-w-3xl h-[min(90%,620px)] pixel-panel flex flex-col overflow-hidden text-[#ebe4d8] ${
          isClosing ? 'animate-journal-out' : 'animate-journal-in'
        } ${recoilActive ? 'animate-stamp-recoil' : ''} ${
          hud.archiveUnlocked ? 'border-[#7a4526] shadow-[0_0_26px_rgba(184,78,24,0.22)]' : ''
        }`}
      >
        {/* Burnt aged-paper corners across the journal once advanced archive is unlocked */}
        {hud.archiveUnlocked && <BurntCorners intensity="shell" />}

        {/* Dramatic full-journal 'DIVERIFIKASI' rubber stamp slam overlay */}
        {stampOverlayKey > 0 && (
          <div
            key={stampOverlayKey}
            className="pointer-events-none absolute top-1/2 left-1/2 z-40 animate-stamp-slam"
          >
            <div className="px-6 py-2.5 border-[4px] border-double border-[#d9414e] bg-[#1a0a0d]/85 shadow-[0_0_24px_rgba(217,65,78,0.45)] flex flex-col items-center">
              <div className="flex items-center gap-2">
                <Check className="w-5 h-5 text-[#ff6b78]" strokeWidth={3} />
                <span className="font-pixel text-lg sm:text-2xl tracking-[0.18em] text-[#ff5c6a]">
                  DIVERIFIKASI
                </span>
              </div>
              <span className="text-[10px] tracking-[0.26em] text-[#ffd1d5] mt-0.5 font-mono-hud">
                ARSIP KENANGA · 1987
              </span>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#3a3140] bg-[#16121b]">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-[#f0cfa0]">JURNAL INVESTIGASI</h2>
            <p className="text-[11px] text-[#9e94a8]">
              {hud.cluesFound.length}/{Object.keys(CLUES).length} Bukti · {hud.deductionsFound.length}/{EVIDENCE_LINKS.length} Deduksi · Arsip {hud.archiveUnlocked ? `${hud.archiveReadIds.length}/${ARCHIVE_DIARIES.length}` : 'Terkunci'} · {relicCount}/3 Relik
            </p>
          </div>
          <button
            type="button"
            onClick={triggerClose}
            className="w-8 h-8 flex items-center justify-center bg-[#231d29] hover:bg-[#342b3d] border border-[#5a4d66] cursor-pointer"
            aria-label="Tutup Jurnal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-3 py-2 bg-[#110e16] border-b border-[#312938] overflow-x-auto">
          {[
            { id: 'clues' as TabId, label: 'Bukti', icon: Search },
            { id: 'deduction' as TabId, label: 'Hubungkan Bukti', icon: Link2 },
            {
              id: 'archive' as TabId,
              label: hud.archiveUnlocked ? 'Catatan Arsip' : 'Arsip (Terkunci)',
              icon: hud.archiveUnlocked ? BookOpen : Lock,
            },
            { id: 'bestiary' as TabId, label: 'Bestiary Arwah', icon: Skull },
            { id: 'gallery' as TabId, label: 'Galeri Arwah', icon: Ghost },
            { id: 'voice' as TabId, label: 'Arsip Suara', icon: Volume2 },
            { id: 'items' as TabId, label: 'Tas & Relik', icon: Package },
            { id: 'map' as TabId, label: 'Denah Gedung', icon: MapIcon },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  handleTabSwitch(t.id);
                  if (t.id === 'archive' && hud.archiveUnlocked) {
                    onPaperSinge?.();
                    window.setTimeout(() => onPenScratch?.(), 130);
                    onReadArchive?.(selectedArchiveId);
                  }
                  if (t.id === 'map') {
                    setMapFloor(hud.currentFloor);
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#36272e] border-[#c89a4a] text-[#ffdfa8]'
                    : 'bg-transparent border-transparent text-[#a59ab0] hover:bg-[#1e1824] hover:text-[#dfd6e6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content Body — keyed slide animation on every tab switch */}
        <div key={tab} className="flex-1 overflow-y-auto p-4 animate-page-slide">
          {/* === TAB 1: CLUES === */}
          {tab === 'clues' && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full">
              <div className="md:col-span-2 flex flex-col gap-2 overflow-y-auto pr-1">
                {hud.cluesFound.length === 0 ? (
                  <p className="text-xs text-[#9c91a6] py-6 text-center">
                    Belum ada bukti ditemukan. Jelajahi Serambi Utama dan gunakan Senter UV [F].
                  </p>
                ) : (
                  hud.cluesFound.map((cid) => {
                    const c = CLUES[cid];
                    if (!c) return null;
                    const active = selectedClueId === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => {
                          onPageFlip();
                          setSelectedClueId(cid);
                        }}
                        className={`text-left p-2.5 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2c2128] border-[#c89a4a]'
                            : 'bg-[#17131d] border-[#393042] hover:border-[#635373]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[#a99cb5]">
                          <span>{c.category}</span>
                          <span>{c.room}</span>
                        </div>
                        <div className="text-xs font-semibold text-[#f2e8da] mt-0.5">{c.title}</div>
                      </button>
                    );
                  })
                )}
              </div>

              <div
                key={selectedClueId ?? 'none'}
                className="md:col-span-3 bg-[#17131b] border border-[#3c3242] p-4 flex flex-col gap-3 animate-page-slide"
              >
                {selectedClue ? (
                  <>
                    <div>
                      <p className="text-[11px] text-[#bfa993]">
                        {selectedClue.category} · {selectedClue.room}
                      </p>
                      <h3 className="font-pixel text-sm text-[#ffd984] mt-1">{selectedClue.title}</h3>
                    </div>
                    <p className="text-sm leading-relaxed text-[#dfd7cc]">{selectedClue.detail}</p>
                    {selectedClue.uvBonus && (
                      <div className="p-2.5 bg-[#231933] border border-[#7c59ab] text-xs text-[#e0ccff]">
                        {selectedClue.uvBonus}
                      </div>
                    )}
                    {selectedClue.codeHint && (
                      <div className="mt-auto pt-3 border-t border-[#382f3d] flex items-center justify-between text-xs">
                        <span className="text-[#9e94a8]">Petunjuk Kunci:</span>
                        <span className="font-mono-hud text-[#ffd984] font-semibold">
                          {selectedClue.codeHint}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-[#91869c] my-auto text-center">
                    Pilih bukti di sebelah kiri untuk membaca isi lengkapnya.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* === TAB 2: DEDUCTION LINKING === */}
          {tab === 'deduction' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#342c3d]">
                <p className="text-xs text-[#bdb2c7]">
                  Pilih <strong>2 bukti</strong> yang saling berkaitan untuk membuka deduksi baru & memulihkan +8 Saniti.
                </p>
                <button
                  type="button"
                  disabled={linkPick.length !== 2}
                  onClick={handleLink}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold pixel-btn bg-[#b87b39] disabled:bg-[#2a2430] disabled:text-[#7a7085] disabled:border-[#42394a] text-[#140d08] cursor-pointer disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Hubungkan Bukti ({linkPick.length}/2)
                </button>
              </div>

              {linkMsg && (
                <div
                  key={linkMsg.stampKey ?? 'err'}
                  className={`relative overflow-hidden p-3 border text-xs ${
                    linkMsg.ok
                      ? 'bg-[#193026] border-[#66d1a0] text-[#dffae9]'
                      : 'bg-[#361c22] border-[#d96c79] text-[#ffe3e6]'
                  }`}
                >
                  {linkMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {hud.cluesFound.map((cid) => {
                  const c = CLUES[cid];
                  if (!c) return null;
                  const picked = linkPick.includes(cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => toggleLinkPick(cid)}
                      className={`text-left p-2.5 border transition-colors cursor-pointer ${
                        picked
                          ? 'bg-[#362547] border-[#cfa6ff] text-[#f5ebff]'
                          : 'bg-[#17131d] border-[#382f42] hover:border-[#6a587a]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{c.title}</div>
                      <div className="text-[11px] text-[#a59ab0] mt-0.5 line-clamp-1">{c.summary}</div>
                    </button>
                  );
                })}
              </div>

              {/* Discovered Deductions */}
              <div className="pt-2 border-t border-[#342c3d]">
                <h4 className="font-pixel text-xs text-[#f0cfa0] mb-2">
                  DEDUKSI TERBUKA ({hud.deductionsFound.length}/{EVIDENCE_LINKS.length})
                </h4>
                <div className="flex flex-col gap-2">
                  {EVIDENCE_LINKS.map((link) => {
                    const done = hud.deductionsFound.includes(link.id);
                    return (
                      <div
                        key={link.id}
                        className={`relative p-3 border text-xs overflow-hidden ${
                          done
                            ? 'bg-[#211b29] border-[#c89a4a]/80 text-[#ebe4d8]'
                            : 'bg-[#141118] border-[#2c2533] text-[#6d6478]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">
                            {done ? link.title : 'Deduksi Belum Terpecahkan'}
                          </span>
                          {done && (
                            <span className="font-pixel text-[9px] text-[#ff6b78] border border-[#b83e49] px-1.5 py-0.5 -rotate-3 shrink-0">
                              DIVERIFIKASI
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px]">
                          {done
                            ? link.insight
                            : `Hubungkan dua bukti terkait teka-teki (${CLUES[link.clueA]?.category} + ${CLUES[link.clueB]?.category}).`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* === TAB 3: ARCHIVE DIARY COLLECTION (LANTAI 2) === */}
          {tab === 'archive' &&
            (!hud.archiveUnlocked ? (
              <div className="flex flex-col gap-4 items-center text-center py-4 max-w-xl mx-auto">
                <div className="w-12 h-12 flex items-center justify-center bg-[#23151d] border-2 border-[#8c3d48] text-[#ff8a95]">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-pixel text-sm text-[#ffd984]">KOLEKSI ARSIP TERSEGEL</h3>
                  <p className="text-xs text-[#bdb2c7] mt-1.5 leading-relaxed">
                    Lima bundel catatan harian kelam Panti Asuhan Kenanga terkunci di dalam{' '}
                    <strong className="text-[#f2e8da]">Lemari Arsip Besi</strong> di{' '}
                    <strong className="text-[#ffd984]">Ruang Arsip Lantai 2</strong>. Naik melalui tangga
                    kayu di sudut barat daya Perpustakaan & Arsip, lalu pecahkan gembok 4 digit menggunakan
                    lampu UV [F].
                  </p>
                </div>
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 text-left pt-2">
                  {ARCHIVE_DIARIES.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-2.5 bg-[#141018] border border-[#2f2636] text-[#7a6e85] flex items-center gap-2.5"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0 text-[#8f565e]" />
                      <div className="min-w-0">
                        <div className="font-mono-hud text-[10px]">
                          {entry.number} · {entry.date}
                        </div>
                        <div className="text-xs font-medium truncate">Terkunci — ???</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full">
                <div className="md:col-span-2 flex flex-col gap-2 overflow-y-auto pr-1">
                  {ARCHIVE_DIARIES.map((entry) => {
                    const active = selectedArchiveId === entry.id;
                    const read = hud.archiveReadIds.includes(entry.id);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          onPageFlip();
                          if (entry.id !== selectedArchiveId) {
                            onPenScratch?.();
                          }
                          setSelectedArchiveId(entry.id);
                          onReadArchive?.(entry.id);
                        }}
                        className={`text-left p-2.5 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2c1f24] border-[#c89a4a]'
                            : 'bg-[#17121a] border-[#382e3f] hover:border-[#6e5560]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[#a99ab0] font-mono-hud">
                          <span>
                            {entry.number} · {entry.date}
                          </span>
                          {!read && <span className="text-[#ffd984]">BARU</span>}
                        </div>
                        <div className="text-xs font-semibold text-[#f2e8da] mt-0.5">{entry.title}</div>
                        <div className="text-[10px] text-[#9e91a6] line-clamp-1 mt-0.5">
                          {entry.excerpt}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const activeEntry =
                    ARCHIVE_DIARIES.find((e) => e.id === selectedArchiveId) ?? ARCHIVE_DIARIES[0];
                  return (
                    <div
                      key={activeEntry.id}
                      className="md:col-span-3 relative burnt-parchment-card border border-[#734227] p-5 flex flex-col gap-3 animate-page-slide overflow-hidden"
                    >
                      <BurntCorners intensity="card" />
                      <span className="pointer-events-none absolute top-3.5 right-4 z-10 font-pixel text-[9px] text-[#ff8a6b] border border-[#b84632] bg-[#1a0b07]/75 px-1.5 py-0.5 rotate-3">
                        ARSIP TERBUKA
                      </span>
                      <div className="relative z-10 pr-24">
                        <p className="font-mono-hud text-[10px] text-[#d9a673]">
                          BUNDEL {activeEntry.number} · {activeEntry.date}
                        </p>
                        <h3 className="font-pixel text-sm text-[#ffd984] mt-1">
                          {activeEntry.title}
                        </h3>
                        <p className="text-[11px] text-[#bfa595] mt-0.5">
                          Ditulis oleh: {activeEntry.author}
                        </p>
                      </div>
                      <p className="relative z-10 text-[13px] leading-relaxed text-[#ece0d1] whitespace-pre-line">
                        {activeEntry.body}
                      </p>
                      {activeEntry.marginalia && (
                        <div className="relative z-10 p-2.5 bg-[#291512]/90 border-l-2 border-[#cf5a32] text-xs italic text-[#f5d2c4] animate-ink-reveal">
                          {activeEntry.marginalia}
                        </div>
                      )}
                      {onPlayStory && (
                        <button
                          type="button"
                          onClick={() => onPlayStory(activeEntry.id as StorySceneId)}
                          className="relative z-10 mt-auto self-start flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold pixel-btn bg-[#38231e] hover:bg-[#4d2f28] border-[#c88d4a] text-[#ffe5b4] cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5 text-[#ffd984]" />
                          Putar Animasi Cerita
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            ))}

          {/* === TAB: BESTIARY ARWAH & SPECTRAL ORIGIN STORIES === */}
          {tab === 'bestiary' && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 h-full">
              <div className="md:col-span-2 flex flex-col gap-2 overflow-y-auto pr-1">
                {BESTIARY_ENTRIES.map((entry) => {
                  const active = selectedBestiaryId === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        onPageFlip();
                        setSelectedBestiaryId(entry.id);
                      }}
                      className={`text-left p-2.5 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2b1e28] border-[#c89a4a]'
                          : 'bg-[#15111a] border-[#382f42] hover:border-[#6b587a]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#a59ab0]">
                        <span className="text-[#ffd984]">KODE ARWAH</span>
                        <span className={entry.threatLevel === 'MUTLAK' ? 'text-[#e090ff]' : 'text-[#ff7585]'}>
                          {entry.threatLevel}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#f2e8da] mt-0.5">{entry.name}</div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const cur = BESTIARY_ENTRIES.find((e) => e.id === selectedBestiaryId) ?? BESTIARY_ENTRIES[0];
                return (
                  <div
                    key={cur.id}
                    className="md:col-span-3 bg-[#17131b] border border-[#3c3242] p-4 flex flex-col gap-3.5 animate-page-slide overflow-y-auto"
                  >
                    <div>
                      <span className="font-mono-hud text-[10px] text-[#c79e72]">{cur.subtitle}</span>
                      <h3 className="font-pixel text-sm sm:text-base text-[#ffd984] mt-0.5">{cur.name}</h3>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-[#f5a36c]">Kisah Asal-Usul Spektral:</span>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-[#e0d6cb]">{cur.originStory}</p>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-[#8cd8e8]">Manifestasi Fisik:</span>
                      <p className="text-xs text-[#c7d5de] leading-relaxed">{cur.manifestation}</p>
                    </div>
                    <div className="mt-auto pt-3 border-t border-[#382f3d] flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-[#87e0b6]">Kelemahan & Cara Mengatasi:</span>
                      <p className="text-xs text-[#b8adb8] leading-relaxed">{cur.weakness}</p>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* === TAB 4: PARANORMAL GALLERY === */}
          {tab === 'gallery' && <ParanormalGallery hud={hud} />}

          {/* === TAB 5: VOICE ARCHIVE (EVP & AMBIENT) === */}
          {tab === 'voice' && (
            <VoiceArchive
              hud={hud}
              onPlayEvp={(trackId) => onPlayEvp?.(trackId)}
              onStopAudio={() => onStopAudio?.()}
            />
          )}

          {/* === TAB 6: ITEMS & RELICS === */}
          {tab === 'items' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.keys(hud.items).length === 0 ? (
                <p className="text-xs text-[#9c91a6]">Tas masih kosong.</p>
              ) : (
                Object.entries(hud.items).map(([id, count]) => {
                  const def = ITEMS[id];
                  if (!def || count <= 0) return null;
                  return (
                    <div
                      key={id}
                      className="p-3 bg-[#17131d] border border-[#42364a] flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#f2e8da]">{def.name}</span>
                          <span className="font-mono-hud text-[11px] text-[#ffd984]">×{count}</span>
                        </div>
                        <p className="text-[11px] text-[#a99eb3] mt-1">{def.description}</p>
                      </div>
                      {def.usable && (
                        <button
                          type="button"
                          onClick={() => onConsumeItem(def.usable!)}
                          className="px-3 py-1.5 text-[11px] font-bold pixel-btn bg-[#274d3b] hover:bg-[#32634c] border-[#78d9ab] text-[#e8fff3] shrink-0 cursor-pointer"
                        >
                          Pakai
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* === TAB 5: SCHEMATIC MAP (LANTAI 1 & LANTAI 2) === */}
          {tab === 'map' && (
            <div className="flex flex-col gap-3 items-center">
              <div className="flex items-center gap-1 p-1 bg-[#120e17] border border-[#3d3347]">
                {([1, 2] as const).map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => {
                      onPageFlip();
                      setMapFloor(fl);
                    }}
                    className={`px-3 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                      mapFloor === fl
                        ? 'bg-[#36272e] border border-[#c89a4a] text-[#ffdfa8]'
                        : 'border border-transparent text-[#9c91a6] hover:text-[#ece6dc]'
                    }`}
                  >
                    {fl === 1 ? 'Lantai 1 · Gedung Utama' : 'Lantai 2 · Ruang Arsip'}
                  </button>
                ))}
              </div>

              {mapFloor === 1 ? (
                <div className="relative w-full max-w-[540px] aspect-[36/26] bg-[#0b0910] border-2 border-[#473c52] overflow-hidden">
                  {ROOMS.filter((r) => r.id !== 'archive_f2').map((r) => {
                    const visited = hud.visitedRooms.includes(r.id);
                    const isCurrent = hud.roomName === r.name;
                    return (
                      <div
                        key={r.id}
                        style={{
                          left: `${(r.x1 / 36) * 100}%`,
                          top: `${(r.y1 / 26) * 100}%`,
                          width: `${((r.x2 - r.x1 + 1) / 36) * 100}%`,
                          height: `${((r.y2 - r.y1 + 1) / 26) * 100}%`,
                        }}
                        className={`absolute border flex flex-col items-center justify-center text-center p-1 transition-colors ${
                          isCurrent
                            ? 'bg-[#3d2d22] border-[#ffd984] text-[#fff4d8]'
                            : visited
                              ? 'bg-[#1f1a26] border-[#665678] text-[#bfb5c9]'
                              : 'bg-[#110e15] border-[#26202e] text-[#4c4457]'
                        }`}
                      >
                        <span className="text-[9px] sm:text-[10px] font-medium leading-tight">
                          {visited ? r.name : '???'}
                        </span>
                        {r.id === 'library' && visited && (
                          <span className="text-[8px] text-[#ffd984] mt-0.5">↑ Tangga Lt. 2</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="relative w-full max-w-[440px] aspect-[16/13] bg-[#0b0910] border-2 border-[#5c4852] flex flex-col items-center justify-center gap-2 p-4">
                  <div
                    className={`w-[82%] flex-1 border-2 flex flex-col items-center justify-between p-2.5 ${
                      hud.roomName === 'Ruang Arsip Lantai 2'
                        ? 'bg-[#3a2821] border-[#ffd984] text-[#fff4d8]'
                        : hud.visitedRooms.includes('archive_f2')
                          ? 'bg-[#1f1a26] border-[#785e70] text-[#bfb5c9]'
                          : 'bg-[#110e15] border-[#2e2636] text-[#6d6278]'
                    }`}
                  >
                    <div className="text-[9px] font-pixel text-[#ffd984] text-center">
                      {hud.archiveUnlocked ? 'LEMARI ARSIP [TERBUKA]' : 'LEMARI ARSIP [SANDI 4 DIGIT]'}
                    </div>
                    <div className="text-center">
                      <div className="text-xs font-semibold">
                        {hud.visitedRooms.includes('archive_f2') ? 'Ruang Arsip Lantai 2' : '??? (Ruang Utara)'}
                      </div>
                      <div className="text-[9px] text-[#b5a7bd]">
                        Kiri: Jejak UV · Kanan: Buku Registrasi
                      </div>
                    </div>
                  </div>
                  <div className="w-8 h-2 bg-[#4a3942]" />
                  <div
                    className={`w-[82%] flex-1 border-2 flex flex-col items-center justify-between p-2.5 ${
                      hud.roomName === 'Lorong Arsip Lantai 2'
                        ? 'bg-[#1e333c] border-[#7ce8ff] text-[#e6fbff]'
                        : hud.visitedRooms.includes('hall_f2')
                          ? 'bg-[#181c24] border-[#526c7a] text-[#aec7d4]'
                          : 'bg-[#110e15] border-[#2e2636] text-[#6d6278]'
                    }`}
                  >
                    <div className="text-[11px] font-semibold">Lorong Arsip Lantai 2</div>
                    <div className="text-[9px] text-[#8cd8e8]">
                      Waspada: Patroli Acak Pengarsip Tanpa Wajah
                    </div>
                    <div className="text-[10px] text-[#87e0b6]">↓ Tangga ke Perpustakaan (Lt. 1)</div>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-[#a59ab0] text-center">
                Posisi aktif: <strong className="text-[#ffd984]">{hud.roomName} (Lt. {hud.currentFloor})</strong> · Tujuan: {hud.objectiveText}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
