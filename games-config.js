// =====================================================================
// KRAMOS G PROJECT GAMES COLLECTION - PENGATURAN PEMILIK & DAFTAR GAME
// Kategori resmi: 'Balapan' | 'Aksi' | 'Pengetahuan' | 'Game Dua Player'
// =====================================================================
window.KRAMOS_OWNER = {
  ownerName: 'KRAMOS G PROJECT',
  pin: '2026' // Ganti PIN pemilik sesuai keinginanmu!
};

window.KRAMOS_GAMES = [
  {
    id: 'endless-driving',
    number: '01',
    title: 'KRAMOS G PROJECT Endless Driving',
    genre: 'Balapan',
    status: 'released',
    version: 'v1.0 Final',
    aspect: 'phone',
    path: 'games/endless-driving.html',
    cover: 'assets/cover-endless-driving.jpg',
    description: 'Game balap mobil 3D bernuansa jalanan Indonesia dengan 3 mobil aerodinamis (Sedan, SUV, MPV), 4 map (Perkotaan, Pedesaan, Sawah, Gunung), POV kokpit setir kanan, cuaca Pagi/Sore/Malam + hujan interaktif, dan klakson unik tiap mobil.',
    controls: [
      'HP / Sentuh: Tombol Kiri/Kanan, Gas, Rem, serta dock kanan (POV, Lampu, Wiper, Klakson).',
      'Keyboard: A/D atau Panah untuk belok, W Gas, S Rem, C/V ganti POV, L Lampu, X Wiper, H Klakson.'
    ]
  },
  {
    id: 'cyber-runner',
    number: '02',
    title: 'KRAMOS G PROJECT Cyber Runner',
    genre: 'Aksi',
    status: 'released',
    version: 'v1.0',
    aspect: 'phone',
    path: 'games/cyber-runner.html',
    cover: 'assets/cover-cyber-runner.jpg',
    description: 'Game aksi lari 3D di atas atap gedung cyber 3 jalur dengan 4 karakter ninja 3D, lompat & slide hindari laser, tebas drone dengan katana slow-motion, 4 power-up, dan cuaca dinamis Pagi/Sore/Malam + hujan acak tiap 250 meter.',
    controls: [
      'HP / Sentuh: Geser (Swipe) Kiri/Kanan/Atas/Bawah atau tombol arah + tombol ⚡ TEBAS untuk menebas drone.',
      'Keyboard: A/D atau Panah pindah jalur, W/↑/Spasi lompat, S/↓ slide, F/Shift tebas katana.'
    ]
  }
];
