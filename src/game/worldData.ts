import type {
  ArchiveDiaryDef,
  ClueDef,
  DoorDef,
  EvidenceLinkDef,
  InteractableObj,
  ItemDef,
  RoomDef,
  TileType,
} from './types';

export const TILE_SIZE = 16;
export const MAP_W = 49;
export const MAP_H = 26;

// Room layout across Panti Asuhan Kenanga (Lantai 1: 0..35, Lantai 2: 37..48)
export const ROOMS: RoomDef[] = [
  { id: 'foyer', name: 'Serambi Utama', x1: 12, y1: 10, x2: 23, y2: 16, ambientLight: 0.24 },
  { id: 'hall_west', name: 'Lorong Barat', x1: 9, y1: 11, x2: 12, y2: 15, ambientLight: 0.14 },
  { id: 'hall_east', name: 'Lorong Timur', x1: 23, y1: 11, x2: 26, y2: 15, ambientLight: 0.14 },
  { id: 'library', name: 'Perpustakaan & Arsip', x1: 1, y1: 2, x2: 10, y2: 10, ambientLight: 0.18 },
  { id: 'music', name: 'Ruang Musik Tua', x1: 25, y1: 2, x2: 34, y2: 10, ambientLight: 0.12 },
  { id: 'dorm', name: 'Kamar Asrama Anak', x1: 1, y1: 15, x2: 10, y2: 23, ambientLight: 0.11 },
  { id: 'utility', name: 'Gudang Panel Listrik', x1: 25, y1: 15, x2: 34, y2: 23, ambientLight: 0.10 },
  { id: 'basement', name: 'Ruang Ritual Bawah Tanah', x1: 12, y1: 1, x2: 23, y2: 8, ambientLight: 0.08 },
  { id: 'hall_north', name: 'Tangga Utara', x1: 16, y1: 8, x2: 19, y2: 10, ambientLight: 0.12 },
  { id: 'archive_f2', name: 'Ruang Arsip Lantai 2', x1: 38, y1: 3, x2: 47, y2: 11, ambientLight: 0.13 },
  { id: 'hall_f2', name: 'Lorong Arsip Lantai 2', x1: 38, y1: 12, x2: 47, y2: 19, ambientLight: 0.09 },
];

export const CLUES: Record<string, ClueDef> = {
  foto_polaroid_spektral: {
    id: 'foto_polaroid_spektral',
    title: 'Foto Spektral Polaroid',
    room: 'Seluruh Panti',
    category: 'Artefak',
    summary: 'Hasil jepretan kamera polaroid instan yang merekam siluet arwah gentayangan.',
    detail:
      'Kertas foto polaroid menunjukkan wujud keperakan seorang anak tanpa wajah di koridor redup. Catatan di sisi belakang: "Mereka tidak berniat jahat, mereka hanya tersesat dalam kobaran api masa lalu."',
  },
  buku_tamu: {
    id: 'buku_tamu',
    title: 'Buku Tamu 1987',
    room: 'Serambi Utama',
    category: 'Dokumen',
    summary: 'Catatan malam terakhir sebelum Panti Kenanga ditutup.',
    detail:
      'Halaman terakhir basah dan hangus di tepinya: "Kebakaran pecah tepat pukul tiga pagi. Lonceng jam bandul terhenti ketika asap turun dari tangga utara. Jangan percaya pada bayangan di cermin."',
    uvBonus: 'Di sela tanggal tertulis tinta ultraviolet: "Pukul 03:..."',
    codeHint: '03:__ pada Jam Bandul',
  },
  jejak_uv_serambi: {
    id: 'jejak_uv_serambi',
    title: 'Tulisan Kapur UV Serambi',
    room: 'Serambi Utama',
    category: 'UV',
    summary: 'Tanda pendar ungu di dekat jam bandul antik.',
    detail:
      'Hanya terlihat di bawah sinar lampu UV: ":15 — KEMBALIKAN WAKTU SEBELUM ARWAH MENGETUK. Di balik jarum tersimpan kunci ruang lagu."',
    requiresUV: true,
    codeHint: '__:15 pada Jam Bandul',
  },
  pesan_jam: {
    id: 'pesan_jam',
    title: 'Sisa Catatan Jam Bandul',
    room: 'Serambi Utama',
    category: 'Artefak',
    summary: 'Carik kertas berkarat yang jatuh dari rongga jam.',
    detail:
      'Tulisan tangan gemetar kepala panti: "Tujuh anak tidak pernah keluar dari lorong ini. Nomor itu kugunakan sebagai sandi kedua di brankas arsipku."',
    codeHint: 'Digit ke-2 Brankas = 7',
  },
  kertas_nada: {
    id: 'kertas_nada',
    title: 'Lembar Partitur Hangus',
    room: 'Perpustakaan & Arsip',
    category: 'Dokumen',
    summary: 'Lagu pengantar tidur yang terpotong api.',
    detail:
      'Terdapat empat garis melodi: "RE — ... — LA — ... . Mainkan perlahan agar kotak tersembunyi di bawah piano tua terbuka."',
    codeHint: 'Melodi: RE - ? - LA - ?',
  },
  partitur_uv: {
    id: 'partitur_uv',
    title: 'Nada Bercahaya Dinding Musik',
    room: 'Ruang Musik Tua',
    category: 'UV',
    summary: 'Urutan nada tersembunyi di balik cat mengelupas.',
    detail:
      'Sinar UV membongkar coretan jari-jari kecil: "RE → FA → LA → MI. Setelah nada keempat, jangan menoleh ke cermin."',
    requiresUV: true,
    codeHint: 'Urutan Piano: RE - FA - LA - MI',
  },
  foto_asrama: {
    id: 'foto_asrama',
    title: 'Foto Kamar Terkunci',
    room: 'Kamar Asrama Anak',
    category: 'Dokumen',
    summary: 'Potret sepia anak-anak di depan pintu kamar bernomor.',
    detail:
      'Di balik foto tertulis: "Pintu kamar nomor 4 selalu digembok dari luar. Itu angka pertama yang selalu kuingat tiap malam."',
    codeHint: 'Digit ke-1 Brankas = 4',
  },
  lukisan_uv: {
    id: 'lukisan_uv',
    title: 'Angka di Balik Lukisan',
    room: 'Lorong Timur',
    category: 'UV',
    summary: 'Bekas cakaran yang menyala terang di bawah UV.',
    detail:
      'Terpahat dua garis romawi di bawah frame lukisan: "II — Dua kali lonceng berdentang setelah api padam. Sandi ketiga brankas."',
    requiresUV: true,
    codeHint: 'Digit ke-3 Brankas = 2',
  },
  catatan_dinding_uv: {
    id: 'catatan_dinding_uv',
    title: 'Catatan Terakhir Kepala Panti',
    room: 'Gudang Panel Listrik',
    category: 'UV',
    summary: 'Coretan tergesa-gesa di samping panel sekring.',
    detail:
      'Tinta UV: "Jam 9 malam semua lampu dimatikan. Sembilan — angka terakhir brankas arsip. Jangan hidupkan saklar D, arusnya akan membangunkan Penjaga!"',
    requiresUV: true,
    codeHint: 'Digit ke-4 Brankas = 9 · Saklar D = OFF',
  },
  catatan_teknisi: {
    id: 'catatan_teknisi',
    title: 'Skema Daya Bawah Tanah',
    room: 'Kamar Asrama Anak',
    category: 'Dokumen',
    summary: 'Panduan voltase panel listrik lama.',
    detail:
      'Tabel sederhana tertulis rapi: "A = 2V · B = 3V · C = 4V · D = 5V. Pintu bawah tanah hanya membuka jika arus tepat 9 Volt stabil."',
    codeHint: 'Panel Listrik: Total harus tepat 9V',
  },
  gambar_anak: {
    id: 'gambar_anak',
    title: 'Gambar Krayon Ritual',
    room: 'Kamar Asrama Anak',
    category: 'Artefak',
    summary: 'Sketsa empat simbol lingkaran kapur.',
    detail:
      'Di bagian atas kertas tertulis dengan krayon merah: "Kunci Penjaga di bawah tanah: Atas (API), Kanan (AIR), Bawah (TANAH), Kiri (ANGIN). Bawa Liontin, Kemenyan, dan Buku Harian Asli."',
    codeHint: 'Ritual: Atas=API · Kanan=AIR · Bawah=TANAH · Kiri=ANGIN',
  },
  buku_registrasi_lt2: {
    id: 'buku_registrasi_lt2',
    title: 'Buku Registrasi Pemindahan',
    room: 'Ruang Arsip Lantai 2',
    category: 'Dokumen',
    summary: 'Daftar anak yang dihapus dari catatan resmi pada Juli 1987.',
    detail:
      'Kolom terakhir disilang tinta merah: "07 anak dipindahkan ke ruang bawah tanah malam itu. Jangan biarkan pengawas baru membuka lemari besi. Digit akhir gembok arsip: __07."',
    codeHint: 'Gembok Arsip Lantai 2: __07',
  },
  jejak_uv_arsip_lt2: {
    id: 'jejak_uv_arsip_lt2',
    title: 'Tanggal Tinta UV Arsip',
    room: 'Ruang Arsip Lantai 2',
    category: 'UV',
    summary: 'Stempel tanggal berpendar ungu di atas lantai berdebu.',
    detail:
      'Sinar UV membongkar catatan tergesa-gesa Perawat Dewi: "12 — Malam kedua belas, ketika Ibu Ratna mengunci pintu dari luar. Dua digit pertama gembok lemari arsip."',
    requiresUV: true,
    codeHint: 'Gembok Arsip Lantai 2: 12__',
  },
  nota_masa_nyata: {
    id: 'nota_masa_nyata',
    title: 'Catatan Penambat Realiti',
    room: 'Serambi & Perpustakaan',
    category: 'Dokumen',
    summary: 'Panduan mematahkan gelung masa dengan jam & tarikh dunia sebenar.',
    detail:
      'Kertas kuning bertulis tangan: "Jam 1987 mengikat hantu, tetapi hanya masa dan tarikh HARI INI di jam tanganmu sendiri mampu membuka segel terakhir di altar."',
    codeHint: 'Gunakan jam & tarikh sebenar pada telefon/peranti anda!',
  },
  rakaman_telefon: {
    id: 'rakaman_telefon',
    title: 'Transkrip Telefon Dail',
    room: 'Serambi Utama',
    category: 'Kesaksian',
    summary: 'Sambungan terakhir dari talian telefon antik malam kebakaran.',
    detail:
      'Tiga panggilan yang tersimpan pada piring dail: (1) Talian kecemasan bomba dunia sebenar (994/999/113), (2) Sambungan 0315 panti, (3) Tarikh hari ini format DDMM.',
    codeHint: 'Telefon Antik: Bomba → 0315 → DDMM hari ini',
  },
  siaran_radio: {
    id: 'siaran_radio',
    title: 'Pelekat Frekuensi Radio',
    room: 'Kamar Asrama Anak',
    category: 'Artefak',
    summary: 'Frekuensi siaran malam untuk memintas bisikan statik.',
    detail:
      'Di tepi radio berdebu tertulis: "AM 870 (tahun 1987), FM 103.5 (03:15), dan saluran hidup FM (88 + jam sekarang).1 MHz!"',
    codeHint: 'Radio: AM 870 · FM 103.5 · FM (88+Jam).1',
  },
  nota_dos_selamat: {
    id: 'nota_dos_selamat',
    title: 'Panduan Antiseptik Selamat',
    room: 'Ruang Arsip Lantai 2',
    category: 'Dokumen',
    summary: 'Nota keselamatan kimia & rawatan asas harian.',
    detail:
      'Peringatan Perawat Dewi: "Jangan sesekali mencampur peluntur (clorox) dengan cuka/asid! Untuk ubat penenang herba selamat, guna air suam 40°C (100 ml) + madu + garam + kayu putih."',
    codeHint: 'Dos Selamat: 100 ml · 40°C · tanpa peluntur',
  },
};

export const ARCHIVE_DIARIES: ArchiveDiaryDef[] = [
  {
    id: 'arsip_1',
    number: '#01',
    date: '14 Mei 1979',
    author: 'Ibu Ratna (Kepala Panti)',
    title: 'Kedatangan Lonceng Besi',
    excerpt: 'Fondasi baru panti dibangun di atas bekas ruang batu tua.',
    body:
      'Pekerja bangunan menemukan ruang batu kecil di bawah tangga utara saat merenovasi dapur. Di dalamnya hanya ada lonceng besi berkarat tanpa lidah. Sejak benda itu kusimpan di dalam brankas, suhu lantai bawah selalu turun tajam setiap lewat tengah malam — meski kemarau sedang panjang.',
    marginalia: '“Jangan membunyikan lonceng tiga kali.”',
  },
  {
    id: 'arsip_2',
    number: '#02',
    date: '03 November 1982',
    author: 'Ibu Ratna (Kepala Panti)',
    title: 'Kamar Nomor Empat',
    excerpt: 'Alasan sebenarnya mengapa pintu kamar #4 dikunci dari luar.',
    body:
      'Anak-anak dari Kamar Nomor Empat kembali berdiri di depan tangga bawah tanah saat tidur. Mata mereka terpejam, tetapi jari-jari kecil mereka mencakar gerbang besi hingga berdarah. Malam ini aku membalik posisi gerendel pintu agar hanya bisa dibuka dari luar. Aku berbohong pada perawat bahwa mereka sekadar sering mengigau.',
    marginalia: 'Terdapat noda air mata kering di tepi kertas.',
  },
  {
    id: 'arsip_3',
    number: '#03',
    date: '12 Juli 1987',
    author: 'Arsip Rahasia Kepala Panti',
    title: 'Tujuh Nama yang Dihapus',
    excerpt: 'Pengakuan tentang tujuh anak yang hilang dari daftar resmi.',
    body:
      'Tujuh nama kututup dengan tinta hitam agar pemeriksaan kota tidak menemukan kekosongan ranjang: Sari, Bima, Laras, Dimas, Nisa, Edo, dan Rani. Bukan mereka melarikan diri — suara di bawah lantai mulai meniru tawa mereka setiap pukul tiga pagi. Malam ini (12/07) aku menyegel catatan ini di dalam lemari besi agar tak ada yang berani mencari mereka lagi.',
    marginalia: 'Sandi lemari diambil dari tanggal & jumlah mereka: 1207.',
  },
  {
    id: 'arsip_4',
    number: '#04',
    date: '29 Agustus 1987',
    author: 'Perawat Dewi',
    title: 'Surat Peringatan Tinta Ungu',
    excerpt: 'Catatan tersembunyi perawat yang menemukan kebenaran.',
    body:
      'Jika ada orang lain yang menemukan halaman ini, dengarkan aku: Ibu Ratna tidak gila, ia hanya terlalu takut. Aku telah menyembunyikan Liontin Perak di dalam rongga Piano Antik dan Kemenyan Putih di dalam brankasnya. Semua petunjuk penting kutulis dengan tinta ultraviolet supaya arwah Penjaga tak bisa memudarkannya. Gunakan cahaya ungu untuk membaca kebenaran.',
    marginalia: '“Cahaya biasa hanya menipu mata.”',
  },
  {
    id: 'arsip_5',
    number: '#05',
    date: '03 September 1987 · 03:12',
    author: 'Ibu Ratna (Pengakuan Terakhir)',
    title: 'Tiga Menit Sebelum Api',
    excerpt: 'Kebakaran tahun 1987 bukanlah sebuah kecelakaan.',
    body:
      'Jam bandul di serambi tinggal tiga menit lagi menuju 03:15. Listrik sudah kuturunkan dan seluruh perawat kusuruh pulang sejak sore. Aku menumpahkan minyak tanah di tangga utara bukan untuk menyakiti siapa pun — aku membakar gedung ini agar apa pun yang bangkit dari ruang bawah tanah tidak pernah sempat keluar ke jalan kota. Bila kau masih berdiri di sini membaca ini... segel ia di altar sebelum fajar.',
    marginalia: 'Tepi halaman hangus dan berbau asap belerang.',
  },
];

export const EVIDENCE_LINKS: EvidenceLinkDef[] = [
  {
    id: 'ded_jam',
    clueA: 'buku_tamu',
    clueB: 'jejak_uv_serambi',
    title: 'Waktu Terhentinya Jam',
    insight: 'Jam bandul di Serambi Utama harus disetel tepat pada pukul 03:15 untuk membuka laci tersembunyi.',
    puzzleTarget: 'clock',
  },
  {
    id: 'ded_piano',
    clueA: 'kertas_nada',
    clueB: 'partitur_uv',
    title: 'Melodi Pembuka Kotak',
    insight: 'Urutan lengkap tuts piano antik adalah RE → FA → LA → MI (D → F → A → E).',
    puzzleTarget: 'piano',
  },
  {
    id: 'ded_panel',
    clueA: 'catatan_teknisi',
    clueB: 'catatan_dinding_uv',
    title: 'Konfigurasi Aman 9 Volt',
    insight: 'Nyalakan saklar A (2V), B (3V), dan C (4V) untuk tepat 9V. Biarkan saklar D (5V) mati!',
    puzzleTarget: 'breaker',
  },
  {
    id: 'ded_brankas',
    clueA: 'foto_asrama',
    clueB: 'pesan_jam',
    title: 'Separuh Sandi Brankas',
    insight: 'Dua angka awal brankas kepala panti adalah 4-7. Periksa lukisan Lorong Timur dan Gudang Listrik dengan UV untuk sisa angkanya (4729).',
    puzzleTarget: 'safe',
  },
  {
    id: 'ded_arsip',
    clueA: 'jejak_uv_arsip_lt2',
    clueB: 'buku_registrasi_lt2',
    title: 'Gembok Lemari Arsip Lantai 2',
    insight: 'Malam tanggal 12 dan 07 nama yang dihapus membentuk sandi 1207 untuk membuka koleksi catatan harian tersembunyi.',
    puzzleTarget: 'archive_lock',
  },
];

export const ITEMS: Record<string, ItemDef> = {
  key_music: {
    id: 'key_music',
    name: 'Kunci Ruang Musik',
    description: 'Kunci kuningan kecil dengan ukiran nada G.',
    kind: 'key',
  },
  fuse: {
    id: 'fuse',
    name: 'Sikring Listrik',
    description: 'Tabung keramik 9V utuh dari kompartemen piano.',
    kind: 'part',
  },
  key_basement: {
    id: 'key_basement',
    name: 'Kunci Bawah Tanah',
    description: 'Kunci besi berat bertanda tengkorak Kenanga.',
    kind: 'key',
  },
  relic_locket: {
    id: 'relic_locket',
    name: 'Liontin Perak',
    description: 'Relik 1/3 — Mengikat kenangan hangat para penghuni panti.',
    kind: 'relic',
  },
  relic_incense: {
    id: 'relic_incense',
    name: 'Kemenyan Putih',
    description: 'Relik 2/3 — Dupa pengusir kabut hitam di ruang ritual.',
    kind: 'relic',
  },
  relic_diary: {
    id: 'relic_diary',
    name: 'Buku Harian Asli',
    description: 'Relik 3/3 — Pengakuan terakhir kepala panti tahun 1987.',
    kind: 'relic',
  },
  pill: {
    id: 'pill',
    name: 'Pil Penenang',
    description: 'Memulihkan +42 Saniti dan meredakan gemetar serta halusinasi.',
    kind: 'consumable',
    usable: 'pill',
  },
  battery: {
    id: 'battery',
    name: 'Baterai Cadangan',
    description: 'Mengisi ulang +55% daya senter, lampu UV, dan kilatan Flash.',
    kind: 'consumable',
    usable: 'battery',
  },
};

export function createInitialMap(): TileType[][] {
  const map: TileType[][] = Array.from({ length: MAP_H }, () =>
    Array.from({ length: MAP_W }, () => 0 as TileType)
  );

  const fillRect = (x1: number, y1: number, x2: number, y2: number, tile: TileType) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (y >= 0 && y < MAP_H && x >= 0 && x < MAP_W) map[y][x] = tile;
      }
    }
  };

  const carveRoomWithWalls = (x1: number, y1: number, x2: number, y2: number, floor: TileType) => {
    fillRect(x1 - 1, y1 - 2, x2 + 1, y2 + 1, 5); // wall masonry border
    fillRect(x1, y1 - 1, x2, y1 - 1, 6); // front wallpaper face
    fillRect(x1, y1, x2, y2, floor);
  };

  // Carve rooms
  carveRoomWithWalls(12, 10, 23, 16, 1); // Foyer
  carveRoomWithWalls(1, 2, 10, 10, 1); // Library
  carveRoomWithWalls(25, 2, 34, 10, 1); // Music room
  carveRoomWithWalls(1, 15, 10, 23, 2); // Dormitory
  carveRoomWithWalls(25, 15, 34, 23, 4); // Utility
  carveRoomWithWalls(12, 2, 23, 7, 10); // Basement ritual chamber

  // Decorative rugs
  fillRect(15, 12, 20, 14, 3); // foyer red runner
  fillRect(4, 4, 8, 7, 3); // library rug
  fillRect(28, 4, 32, 7, 3); // music rug
  fillRect(15, 3, 20, 6, 11); // ritual chalk floor

  // Corridors connecting foyer to all wings
  fillRect(9, 12, 12, 14, 2); // West corridor into Foyer
  fillRect(8, 10, 10, 15, 2); // North-South West connector (Library <-> Dorm)
  fillRect(8, 11, 9, 11, 2);
  fillRect(23, 12, 26, 14, 2); // East corridor into Foyer
  fillRect(25, 10, 27, 15, 2); // North-South East connector (Music <-> Utility)
  fillRect(17, 7, 18, 10, 4); // North stairs to Basement

  // Windows along Foyer & top rooms
  map[9][14] = 9;
  map[9][21] = 9;
  map[1][4] = 9;
  map[1][8] = 9;
  map[1][27] = 9;
  map[1][31] = 9;
  map[14][3] = 9;

  // Doors markers (open passage tiles placed cleanly)
  map[10][9] = 8; // Library door
  map[15][9] = 8; // Dorm door
  map[10][25] = 5; // Wall framing locked Music Room door
  map[10][26] = 7; // Music room locked door
  map[10][27] = 5; // Wall framing locked Music Room door
  map[15][26] = 8; // Utility door
  map[8][17] = 7; // Basement locked gate
  map[8][18] = 7;

  // South exit door wallpaper framing
  map[17][17] = 5;
  map[17][18] = 5;

  // === LANTAI 2: RUANG ARSIP & LORONG ARSIP (isolated upper floor region x: 38..47, y: 3..19) ===
  carveRoomWithWalls(38, 3, 47, 11, 1);
  fillRect(40, 5, 45, 9, 3); // dusty crimson archive runner rug
  map[2][40] = 9; // rain window left
  map[2][45] = 9; // rain window right

  // Carve Lorong Arsip Lantai 2 directly south of Ruang Arsip
  carveRoomWithWalls(38, 13, 47, 19, 2);
  fillRect(42, 14, 43, 18, 3); // narrow hallway runner
  // Open archway connecting Ruang Arsip (y=11) <-> Lorong Arsip (y=13)
  fillRect(42, 11, 43, 13, 2);
  map[12][42] = 8;
  map[12][43] = 8;
  // Side rain window along upper corridor
  map[12][39] = 9;
  map[12][46] = 9;
  map[18][42] = 4; // landing stone at top of staircase
  map[18][43] = 4;

  return map;
}

export function createInitialDoors(): DoorDef[] {
  return [
    {
      id: 'door_music',
      tx: 26,
      ty: 10,
      horizontal: true,
      label: 'Pintu Ruang Musik',
      locked: true,
      requiredItem: 'key_music',
      roomHint: 'Terkunci. Periksa jam bandul di Serambi Utama dengan lampu UV.',
    },
    {
      id: 'door_basement_1',
      tx: 17,
      ty: 8,
      horizontal: true,
      label: 'Gerbang Bawah Tanah',
      locked: true,
      requiredItem: 'key_basement',
      requiredPuzzle: 'breaker',
      roomHint: 'Butuh aliran listrik 9V (Panel Listrik) dan Kunci Bawah Tanah (Brankas Arsip).',
    },
    {
      id: 'door_basement_2',
      tx: 18,
      ty: 8,
      horizontal: true,
      label: 'Gerbang Bawah Tanah',
      locked: true,
      requiredItem: 'key_basement',
      requiredPuzzle: 'breaker',
      roomHint: 'Butuh aliran listrik 9V (Panel Listrik) dan Kunci Bawah Tanah (Brankas Arsip).',
    },
  ];
}

export function createInitialInteractables(): InteractableObj[] {
  return [
    // === SERAMBI UTAMA (FOYER) ===
    {
      id: 'front_exit',
      tx: 17,
      ty: 16,
      w: 2,
      h: 1,
      solid: true,
      kind: 'front_door',
      label: 'Pintu Keluar Utama',
      examineText:
        'Pintu kayu ini disegel rantai gaib dari luar. Arwah Penjaga Kenanga tidak akan membiarkan siapa pun keluar sebelum ritual pengusiran selesai.',
      lowSanityText: 'TIDAK ADA JALAN KELUAR. KAU SUDAH TERCATAT DI SINI.',
    },
    {
      id: 'lamp_foyer',
      tx: 15,
      ty: 11,
      solid: true,
      kind: 'candle',
      label: 'Lampu Minyak Hangat',
      safeZone: true,
      examineText: 'Nyala api kecil ini menenangkan pikiranmu. Tetap dekat cahaya untuk memulihkan Saniti.',
    },
    {
      id: 'clock_puzzle',
      tx: 19,
      ty: 10,
      solid: true,
      kind: 'clock',
      label: 'Jam Bandul Antik',
      puzzleId: 'clock',
      emfStrength: 4,
      examineText: 'Jarum jam bandul membeku. Ada celah kunci di balik angkanya.',
    },
    {
      id: 'desk_foyer',
      tx: 13,
      ty: 11,
      solid: true,
      kind: 'desk',
      label: 'Meja Resepsionis',
      clueId: 'buku_tamu',
      emfStrength: 2,
      examineText: 'Kau menemukan Buku Tamu tahun 1987 terbuka pada malam tragedi.',
    },
    {
      id: 'uv_foyer_chalk',
      tx: 20,
      ty: 11,
      solid: false,
      kind: 'uv_stain',
      label: 'Coretan Kapur Tersembunyi',
      requiresUV: true,
      clueId: 'jejak_uv_serambi',
      emfStrength: 4,
      examineText: 'Di bawah sinar UV, tanda kapur ungu muncul di lantai dekat jam bandul.',
    },
    {
      id: 'foyer_battery',
      tx: 22,
      ty: 15,
      solid: false,
      kind: 'battery',
      label: 'Baterai Cadangan',
      itemId: 'battery',
      oneShot: true,
      examineText: 'Baterai lama yang masih terisi penuh ditemukan di sudut rak.',
    },
    {
      id: 'chair_foyer',
      tx: 13,
      ty: 15,
      solid: true,
      kind: 'bench',
      label: 'Bangku Tunggu',
      examineText: 'Debu tebal menumpuk. Sebuah bekas telapak tangan kecil terlihat di sandarannya.',
      lowSanityText: 'Seolah ada seseorang yang baru saja bangkit dari bangku ini.',
    },
    {
      id: 'realtime_clock_puzzle',
      tx: 22,
      ty: 11,
      solid: true,
      kind: 'clock',
      label: 'Jam Hidup Masa Nyata',
      puzzleId: 'realtime_clock',
      emfStrength: 4,
      examineText: 'Jam moden ini berdetik gila. Ia menuntut WAKTU SEBENAR perantimu sekarang untuk mengikat realiti!',
    },
    {
      id: 'rotary_phone_puzzle',
      tx: 21,
      ty: 15,
      solid: true,
      kind: 'desk',
      label: 'Telefon Dail Antik',
      puzzleId: 'rotary_phone',
      emfStrength: 3,
      examineText: 'Telefon dail hitam berdering tanpa kabel. Dail nombor kecemasan & kod masa sebenar untuk mendengar rakaman.',
    },

    // === LORONG BARAT & TIMUR ===
    {
      id: 'portrait_west',
      tx: 11,
      ty: 12,
      solid: false,
      kind: 'portrait',
      label: 'Lukisan Anak Panti',
      examineText: 'Mata dalam lukisan ini terasa mengikuti langkahmu setiap kali kau berkedip.',
      lowSanityText: 'Mulut lukisan itu bergerak pelan... membisikkan namamu.',
    },
    {
      id: 'portrait_east_uv',
      tx: 25,
      ty: 11,
      solid: false,
      kind: 'portrait',
      label: 'Lukisan Lorong Timur',
      requiresUV: true,
      clueId: 'lukisan_uv',
      emfStrength: 4,
      examineText: 'Sinar UV memperlihatkan ukiran angka romawi II di bawah bingkai lukisan.',
    },
    {
      id: 'east_lamp',
      tx: 24,
      ty: 14,
      solid: true,
      kind: 'candle',
      label: 'Lilin Lorong',
      safeZone: true,
      examineText: 'Lilin masih menyala tenang walau angin berhembus dingin.',
    },

    // === PERPUSTAKAAN & ARSIP ===
    {
      id: 'fireplace_lib',
      tx: 5,
      ty: 2,
      solid: true,
      kind: 'fireplace',
      label: 'Perapian Hangat',
      safeZone: true,
      examineText: 'Bara hangat masih membara samar. Beristirahatlah sejenak untuk menenangkan pikiran.',
    },
    {
      id: 'bookshelf_1',
      tx: 2,
      ty: 2,
      w: 2,
      h: 1,
      solid: true,
      kind: 'bookshelf',
      label: 'Rak Arsip Kuno',
      examineText: 'Deretan catatan anak asuh tahun 1974–1987. Banyak halaman disobek paksa.',
    },
    {
      id: 'bookshelf_2',
      tx: 8,
      ty: 2,
      w: 2,
      h: 1,
      solid: true,
      kind: 'bookshelf',
      label: 'Rak Partitur & Jurnal',
      clueId: 'kertas_nada',
      emfStrength: 3,
      examineText: 'Terselip selembar partitur hangus di antara buku nyanyian lama.',
    },
    {
      id: 'safe_puzzle',
      tx: 2,
      ty: 5,
      solid: true,
      kind: 'safe',
      label: 'Brankas Kepala Panti',
      puzzleId: 'safe',
      emfStrength: 5,
      examineText: 'Brankas besi 4 digit. Butuh kombinasi angka dari petunjuk di seluruh gedung.',
    },
    {
      id: 'lib_pill',
      tx: 6,
      ty: 8,
      solid: false,
      kind: 'pill',
      label: 'Pil Penenang',
      itemId: 'pill',
      oneShot: true,
      examineText: 'Sebotol pil penenang milik perawat jaga.',
    },
    {
      id: 'lib_desk',
      tx: 5,
      ty: 5,
      w: 2,
      h: 1,
      solid: true,
      kind: 'table',
      label: 'Meja Kerja Arsip',
      examineText: 'Terdapat peta coretan kasar dengan tanda silang merah di Ruang Bawah Tanah.',
    },
    {
      id: 'calendar_lock_puzzle',
      tx: 9,
      ty: 5,
      solid: true,
      kind: 'desk',
      label: 'Kalendar Meja Abadi',
      puzzleId: 'calendar_lock',
      emfStrength: 4,
      examineText: 'Kalendar mekanikal ini terkunci pada tahun 1987. Tetapkan HARI, TARIKH, BULAN & TAHUN sebenar hari ini!',
    },

    // === RUANG MUSIK ===
    {
      id: 'piano_puzzle',
      tx: 29,
      ty: 4,
      w: 2,
      h: 1,
      solid: true,
      kind: 'piano',
      label: 'Piano Antik',
      puzzleId: 'piano',
      emfStrength: 5,
      examineText: 'Tuts piano berdebu namun salah satu senarnya masih bergetar sendiri.',
    },
    {
      id: 'uv_music_wall',
      tx: 27,
      ty: 2,
      solid: false,
      kind: 'uv_stain',
      label: 'Dinding Nada UV',
      requiresUV: true,
      clueId: 'partitur_uv',
      emfStrength: 4,
      examineText: 'Sinar UV menampilkan urutan nada bercahaya ungu: RE → FA → LA → MI.',
    },
    {
      id: 'music_mirror',
      tx: 33,
      ty: 3,
      solid: true,
      kind: 'mirror',
      label: 'Cermin Retak',
      examineText: 'Pantulanmu tampak sedikit terlambat bergerak sepersekian detik...',
      lowSanityText: 'Wajah di cermin tersenyum lebar sementara wajahmu tidak!',
    },
    {
      id: 'music_battery',
      tx: 33,
      ty: 8,
      solid: false,
      kind: 'battery',
      label: 'Baterai Cadangan',
      itemId: 'battery',
      oneShot: true,
      examineText: 'Baterai tertinggal di samping kotak mikrofon tua.',
    },
    {
      id: 'gramophone',
      tx: 26,
      ty: 7,
      solid: true,
      kind: 'gramophone',
      label: 'Gramofon Tua',
      emfStrength: 2,
      examineText: 'Piringan hitam berputar sendiri setengah lingkaran lalu berhenti dengan desisan.',
    },

    // === KAMAR ASRAMA ANAK ===
    {
      id: 'bed_1',
      tx: 2,
      ty: 16,
      solid: true,
      kind: 'bed',
      label: 'Ranjang Besi #1',
      examineText: 'Selimut tipis terlipat rapi, seolah seseorang masih tidur di sini kemarin malam.',
    },
    {
      id: 'bed_2',
      tx: 2,
      ty: 20,
      solid: true,
      kind: 'bed',
      label: 'Ranjang Besi #4',
      clueId: 'foto_asrama',
      emfStrength: 3,
      examineText: 'Di bawah bantal ranjang bernomor 4 terselip foto sepia tua.',
    },
    {
      id: 'dorm_lamp',
      tx: 5,
      ty: 18,
      solid: true,
      kind: 'candle',
      label: 'Lampu Meja Asrama',
      safeZone: true,
      examineText: 'Cahaya kuning hangat melindungi sudut kamar ini dari bisikan malam.',
    },
    {
      id: 'dorm_paper_tech',
      tx: 7,
      ty: 16,
      solid: false,
      kind: 'paper',
      label: 'Skema Panel Listrik',
      clueId: 'catatan_teknisi',
      emfStrength: 2,
      examineText: 'Kertas catatan teknisi berisi tabel tegangan listrik 9 Volt.',
    },
    {
      id: 'dorm_drawing',
      tx: 8,
      ty: 21,
      solid: false,
      kind: 'paper',
      label: 'Gambar Krayon Anak',
      clueId: 'gambar_anak',
      emfStrength: 4,
      examineText: 'Sketsa empat simbol elemen yang menjelaskan urutan ritual ruang bawah tanah.',
    },
    {
      id: 'dorm_pill',
      tx: 4,
      ty: 22,
      solid: false,
      kind: 'pill',
      label: 'Pil Penenang',
      itemId: 'pill',
      oneShot: true,
      examineText: 'Kau menemukan satu botol Pil Penenang tambahan di dekat lemari.',
    },
    {
      id: 'radio_tuner_puzzle',
      tx: 9,
      ty: 17,
      solid: true,
      kind: 'gramophone',
      label: 'Radio Analog FM/AM',
      puzzleId: 'radio_tuner',
      emfStrength: 4,
      examineText: 'Radio antik berdengung statik. Laraskan frekuensi AM/FM mengikut tahun 1987, pukul 03:15 & jam sebenar sekarang.',
    },

    // === GUDANG PANEL LISTRIK ===
    {
      id: 'breaker_puzzle',
      tx: 32,
      ty: 16,
      solid: true,
      kind: 'breaker',
      label: 'Panel Listrik 9V',
      puzzleId: 'breaker',
      emfStrength: 5,
      examineText: 'Panel sekring utama untuk membuka kunci elektronik bawah tanah.',
    },
    {
      id: 'nurse_quiz_desk',
      tx: 28,
      ty: 17,
      solid: true,
      kind: 'desk',
      label: 'Meja Sumpah Perawat',
      puzzleId: 'nurse_quiz',
      emfStrength: 4,
      examineText: 'Buku catatan evaluasi malam berisi kuiz teka-teki sejarah panti.',
    },
    {
      id: 'uv_utility',
      tx: 30,
      ty: 16,
      solid: false,
      kind: 'uv_stain',
      label: 'Catatan UV Dinding Panel',
      requiresUV: true,
      clueId: 'catatan_dinding_uv',
      emfStrength: 4,
      examineText: 'Tulisan peringatan menyala di samping panel listrik!',
    },
    {
      id: 'crate_1',
      tx: 27,
      ty: 19,
      solid: true,
      kind: 'crate',
      label: 'Peti Kayu Lembap',
      examineText: 'Tumpukan selimut tua dan kaleng cat kosong.',
    },
    {
      id: 'util_battery',
      tx: 33,
      ty: 21,
      solid: false,
      kind: 'battery',
      label: 'Baterai Cadangan',
      itemId: 'battery',
      oneShot: true,
      examineText: 'Baterai industri di atas kotak perkakas.',
    },
    {
      id: 'util_pill',
      tx: 26,
      ty: 22,
      solid: false,
      kind: 'pill',
      label: 'Pil Penenang',
      itemId: 'pill',
      oneShot: true,
      examineText: 'Kotak P3K tua masih menyimpan satu dosis Pil Penenang.',
    },

    // === RUANG RITUAL BAWAH TANAH ===
    {
      id: 'basement_diary',
      tx: 14,
      ty: 4,
      solid: false,
      kind: 'relic',
      label: 'Buku Harian Asli',
      itemId: 'relic_diary',
      oneShot: true,
      emfStrength: 5,
      examineText: 'Kau menemukan Relik terakhir: Buku Harian Asli Kepala Panti 1987!',
    },
    {
      id: 'ritual_altar',
      tx: 17,
      ty: 4,
      w: 2,
      h: 1,
      solid: true,
      kind: 'altar',
      label: 'Altar Pengusiran',
      puzzleId: 'ritual',
      emfStrength: 5,
      examineText: 'Lingkaran kapur tempat menyegel Arwah Penjaga Kenanga.',
    },
    {
      id: 'cryptogram_wall',
      tx: 19,
      ty: 2,
      solid: true,
      kind: 'altar',
      label: 'Dinding Kriptogram Kuno',
      puzzleId: 'cryptogram',
      emfStrength: 4,
      examineText: 'Pahatan simbol kuno berisi teka-teki sandi perlindungan bawah tanah.',
    },
    {
      id: 'basement_candle_l',
      tx: 13,
      ty: 6,
      solid: true,
      kind: 'candle',
      label: 'Lilin Ritual',
      safeZone: true,
      examineText: 'Lilin suci ini memberi ruang bernapas singkat sebelum menghadapi Penjaga.',
    },
    {
      id: 'basement_candle_r',
      tx: 22,
      ty: 6,
      solid: true,
      kind: 'candle',
      label: 'Lilin Ritual',
      safeZone: true,
      examineText: 'Cahaya hangat yang menolak kabut bawah tanah.',
    },

    // === TANGGA NAIK KE LANTAI 2 (Di sudut barat daya Perpustakaan & Arsip) ===
    {
      id: 'stairs_to_f2',
      tx: 1,
      ty: 8,
      solid: false,
      kind: 'stairs_up',
      label: 'Tangga ke Ruang Arsip Lantai 2',
      emfStrength: 2,
      examineText: 'Tangga kayu sempit menuju ruang arsip lama di lantai atas.',
    },

    // === RUANG ARSIP LANTAI 2 (x: 38..47, y: 3..11) & LORONG ARSIP (y: 13..19) ===
    {
      id: 'stairs_to_f1',
      tx: 42,
      ty: 18,
      solid: false,
      kind: 'stairs_down',
      label: 'Turun ke Perpustakaan (Lantai 1)',
      examineText: 'Kembali menuruni tangga kayu menuju Lantai 1.',
    },
    {
      id: 'f2_hall_lamp',
      tx: 45,
      ty: 17,
      solid: true,
      kind: 'candle',
      label: 'Lilin Lorong Atas',
      safeZone: true,
      examineText: 'Cahaya kecil di ujung lorong lantai 2. Sosok Pengarsip enggan mendekati api.',
    },
    {
      id: 'f2_crate_l',
      tx: 39,
      ty: 15,
      solid: true,
      kind: 'crate',
      label: 'Peti Berkas Lembap',
      examineText: 'Tumpukan surat pengaduan tahun 1981 yang belum pernah dikirim.',
      lowSanityText: 'Terdengar ketukan pelan dari dalam peti ini.',
    },
    {
      id: 'f2_crate_r',
      tx: 46,
      ty: 14,
      solid: true,
      kind: 'crate',
      label: 'Kardus Buku Absen',
      examineText: 'Buku absen penuh coretan tinta hitam pada halaman Juli 1987.',
    },
    {
      id: 'f2_hall_portrait',
      tx: 40,
      ty: 13,
      solid: false,
      kind: 'portrait',
      label: 'Potret Pengarsip Lama',
      examineText: 'Wajah dalam lukisan ini tergores tinta hitam hingga tak bersisa.',
      lowSanityText: 'Tinta di lukisan itu menetes pelan seolah baru saja dicoret.',
    },
    {
      id: 'archive_cabinet_puzzle',
      tx: 42,
      ty: 3,
      w: 2,
      h: 1,
      solid: true,
      kind: 'archive_cabinet',
      label: 'Lemari Arsip Terkunci',
      puzzleId: 'archive_lock',
      emfStrength: 5,
      examineText: 'Lemari besi tua berisi 5 bundel catatan harian Panti Asuhan Kenanga. Digembok kode 4 digit.',
    },
    {
      id: 'archive_shelf_l',
      tx: 39,
      ty: 3,
      w: 2,
      h: 1,
      solid: true,
      kind: 'bookshelf',
      label: 'Rak Bundel 1974–1982',
      examineText: 'Arsip finansial dan surat resmi yang sebagian besar dimakan ngengat dan debu.',
    },
    {
      id: 'archive_shelf_r',
      tx: 45,
      ty: 3,
      w: 2,
      h: 1,
      solid: true,
      kind: 'bookshelf',
      label: 'Rak Bundel 1983–1987',
      examineText: 'Hampir semua map bulan Juli–September 1987 kosong. Seseorang menyimpannya di lemari besi.',
    },
    {
      id: 'archive_lamp',
      tx: 45,
      ty: 5,
      solid: true,
      kind: 'candle',
      label: 'Lampu Baca Arsip',
      safeZone: true,
      examineText: 'Lentera kecil ini masih menyimpan minyak hangat. Zona aman dari tekanan kegelapan.',
    },
    {
      id: 'archive_desk',
      tx: 40,
      ty: 6,
      solid: true,
      kind: 'desk',
      label: 'Meja Sortir Tua',
      examineText: 'Ada bekas tinta hitam yang tumpah serta stempel bertuliskan “RAHASIA — JANGAN DIBUKA”.',
      lowSanityText: 'Kertas di meja bergetar seperti ditiup napas seseorang tepat di sebelah telingamu.',
    },
    {
      id: 'archive_ledger',
      tx: 46,
      ty: 8,
      solid: false,
      kind: 'paper',
      label: 'Buku Registrasi Pemindahan',
      clueId: 'buku_registrasi_lt2',
      emfStrength: 3,
      examineText: 'Terdapat catatan 07 nama anak yang dihapus dan bagian akhir sandi lemari arsip (__07).',
    },
    {
      id: 'uv_archive_floor',
      tx: 40,
      ty: 8,
      solid: false,
      kind: 'uv_stain',
      label: 'Tanggal Tinta UV Arsip',
      requiresUV: true,
      clueId: 'jejak_uv_arsip_lt2',
      emfStrength: 4,
      examineText: 'Di bawah sinar UV, angka “12” muncul berpendar ungu di atas lantai berdebu.',
    },
    {
      id: 'archive_battery',
      tx: 39,
      ty: 10,
      solid: false,
      kind: 'battery',
      label: 'Baterai Cadangan',
      itemId: 'battery',
      oneShot: true,
      examineText: 'Baterai kamera arsip lama yang masih penuh dayanya.',
    },
    {
      id: 'archive_pill',
      tx: 46,
      ty: 10,
      solid: false,
      kind: 'pill',
      label: 'Pil Penenang',
      itemId: 'pill',
      oneShot: true,
      examineText: 'Sebotol pil penenang milik Perawat Dewi tersembunyi di balik tumpukan koran.',
    },
    {
      id: 'medicine_mix_puzzle',
      tx: 46,
      ty: 6,
      solid: true,
      kind: 'desk',
      label: 'Kotak Ubat & Dos Farmasi',
      puzzleId: 'medicine_mix',
      emfStrength: 3,
      examineText: 'Botol ubat & cecair kimia dunia sebenar. Bancuh dos antiseptik herba yang selamat — jangan campur peluntur!',
    },
    {
      id: 'compass_sundial_puzzle',
      tx: 45,
      ty: 13,
      solid: true,
      kind: 'table',
      label: 'Kompas & Arah Matahari',
      puzzleId: 'compass_sundial',
      emfStrength: 4,
      examineText: 'Kompas loyang antik. Laraskan jarum mengikut kedudukan sebenar matahari atau bulan di langit sekarang!',
    },
  ];
}

// Ghost patrol route spanning corridors and wings
export const GHOST_WAYPOINTS: Array<{ x: number; y: number }> = [
  { x: 10.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 15.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 21.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 26.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 26.5 * TILE_SIZE, y: 18.5 * TILE_SIZE },
  { x: 26.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 17.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 9.5 * TILE_SIZE, y: 13.5 * TILE_SIZE },
  { x: 9.5 * TILE_SIZE, y: 18.5 * TILE_SIZE },
  { x: 5.5 * TILE_SIZE, y: 19.5 * TILE_SIZE },
  { x: 9.5 * TILE_SIZE, y: 18.5 * TILE_SIZE },
  { x: 9.5 * TILE_SIZE, y: 7.5 * TILE_SIZE },
  { x: 5.5 * TILE_SIZE, y: 6.5 * TILE_SIZE },
  { x: 9.5 * TILE_SIZE, y: 7.5 * TILE_SIZE },
];

export const LOW_SANITY_WHISPERS = [
  'Jangan matikan senter...',
  'Pukul 03:15...',
  'Kamar nomor 4 masih terkunci',
  'Dia berdiri tepat di belakangmu',
  'Cermin itu tidak memantulkanmu',
  'Mengapa kau kembali ke sini?',
  'Dengar suara piano itu?',
  'Tutup matamu... sebentar saja...',
  'Korek apinya padam...',
  'Jangan percaya tulisan di lantai',
];

// Randomized patrol waypoints for Pengarsip Tanpa Wajah on Lantai 2
export const ARCHIVIST_WAYPOINTS: Array<{ x: number; y: number }> = [
  { x: 39.5 * TILE_SIZE, y: 14.5 * TILE_SIZE },
  { x: 42.5 * TILE_SIZE, y: 15.5 * TILE_SIZE },
  { x: 45.5 * TILE_SIZE, y: 14.5 * TILE_SIZE },
  { x: 40.5 * TILE_SIZE, y: 17.5 * TILE_SIZE },
  { x: 42.5 * TILE_SIZE, y: 12.0 * TILE_SIZE },
  { x: 42.5 * TILE_SIZE, y: 8.5 * TILE_SIZE },
  { x: 39.5 * TILE_SIZE, y: 7.5 * TILE_SIZE },
  { x: 45.5 * TILE_SIZE, y: 7.5 * TILE_SIZE },
  { x: 44.5 * TILE_SIZE, y: 16.5 * TILE_SIZE },
];

export const ARCHIVIST_WHISPERS = [
  'Kembalikan berkas itu...',
  'Namamu belum tercatat di sini...',
  'Jangan baca bundel kelima!',
  'Tujuh nama tidak boleh diingat...',
  'Lorong ini bukan milikmu...',
];
