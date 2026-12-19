import { ComplaintCategory, PillarType, TransactionType } from '../types';

export type SdgDimension =
  | 'Sosial'
  | 'Ekonomi'
  | 'Lingkungan'
  | 'Hukum & Tata Kelola';

export interface SdgGoalItem {
  number: number;
  code: string;
  title: string;
  shortTitle: string;
  englishTitle: string;
  color: string;
  dimension: SdgDimension;
  isCorePriority: boolean;
  pilar: PillarType;
  maqashid: string;
  description: string;
  amanahGovAction: string;
  linkedModuleTab: string;
  linkedModuleLabel: string;
  linkedCategories: ComplaintCategory[];
  linkedTransactionTypes: TransactionType[];
  baselineScore: number; // 0 - 100
  targetScore: number; // 0 - 100
  indicators: Array<{
    code: string;
    label: string;
    targetText: string;
    unitLabel: string;
  }>;
}

export const SDG_DIMENSION_COLORS: Record<SdgDimension, string> = {
  Sosial: '#e11d48',
  Ekonomi: '#d97706',
  Lingkungan: '#059669',
  'Hukum & Tata Kelola': '#0284c7',
};

export const SDG_GOALS: SdgGoalItem[] = [
  {
    number: 1,
    code: 'SDG 1',
    title: 'Tanpa Kemiskinan',
    shortTitle: 'Tanpa Kemiskinan',
    englishTitle: 'No Poverty',
    color: '#E5243B',
    dimension: 'Sosial',
    isCorePriority: true,
    pilar: 'Amanah',
    maqashid: 'Hifdzul Mal (Menjaga hak harta fakir miskin)',
    description:
      'Mengakhiri kemiskinan dalam segala bentuk melalui perlindungan sosial yang tepat sasaran, transparan, dan bebas pemotongan ilegal.',
    amanahGovAction:
      'Pencatatan penyaluran Bantuan Sosial (Bansos) secara terbuka di buku besar blockchain dan kanal pengaduan warga atas salah sasaran penerima.',
    linkedModuleTab: 'transparansi',
    linkedModuleLabel: 'Buku Transparansi Transaksi',
    linkedCategories: ['Bansos & Bantuan Sosial'],
    linkedTransactionTypes: ['PENYALURAN_BANSOS'],
    baselineScore: 84,
    targetScore: 95,
    indicators: [
      {
        code: '1.3.1',
        label: 'Ketepatan sasaran penyaluran bansos terverifikasi on-chain',
        targetText: '100% tercatat & terbuka',
        unitLabel: 'Transparansi',
      },
      {
        code: '1.4.2',
        label: 'Layanan pengaduan bansos tanpa pungutan biaya',
        targetText: 'Rp 0 biaya administrasi',
        unitLabel: 'Akses Warga',
      },
    ],
  },
  {
    number: 2,
    code: 'SDG 2',
    title: 'Tanpa Kelaparan',
    shortTitle: 'Tanpa Kelaparan',
    englishTitle: 'Zero Hunger',
    color: '#DDA63A',
    dimension: 'Sosial',
    isCorePriority: false,
    pilar: 'Amanah',
    maqashid: 'Hifdzun Nafs (Menjamin kecukupan pangan warga)',
    description:
      'Menghilangkan kelaparan, mencapai ketahanan pangan dan gizi baik, serta memperkuat distribusi bantuan pangan darurat warga.',
    amanahGovAction:
      'Monitoring distribusi paket pangan bantuan sosial agar tidak terjadi penimbunan, keterlambatan, atau penurunan kualitas di tingkat kelurahan.',
    linkedModuleTab: 'pengaduan',
    linkedModuleLabel: 'Layanan & Pengaduan',
    linkedCategories: ['Bansos & Bantuan Sosial'],
    linkedTransactionTypes: ['PENYALURAN_BANSOS'],
    baselineScore: 79,
    targetScore: 90,
    indicators: [
      {
        code: '2.1.1',
        label: 'Kecepatan tindak lanjut laporan kelangkaan pangan warga',
        targetText: '≤ 24 jam respons awal',
        unitLabel: 'SLA Layanan',
      },
    ],
  },
  {
    number: 3,
    code: 'SDG 3',
    title: 'Kehidupan Sehat & Sejahtera',
    shortTitle: 'Kesehatan Layak',
    englishTitle: 'Good Health & Well-Being',
    color: '#4C9F38',
    dimension: 'Sosial',
    isCorePriority: true,
    pilar: 'Shiddiq',
    maqashid: 'Hifdzun Nafs (Perlindungan jiwa & kesehatan publik)',
    description:
      'Menjamin kehidupan yang sehat dan mendorong kesejahteraan bagi seluruh masyarakat di segala usia melalui fasilitas kesehatan prima.',
    amanahGovAction:
      'Audit pengadaan alat & logistik medis puskesmas secara terbuka serta pelaporan layanan kesehatan lapangan yang terpantau SLA-nya.',
    linkedModuleTab: 'pengaduan',
    linkedModuleLabel: 'Layanan & Pengaduan',
    linkedCategories: ['Kesehatan & Puskesmas'],
    linkedTransactionTypes: ['PENGADAAN_MEDIS'],
    baselineScore: 86,
    targetScore: 95,
    indicators: [
      {
        code: '3.8.1',
        label: 'Transparansi pengadaan obat & alat medis puskesmas',
        targetText: '100% tervalidasi konsensus',
        unitLabel: 'Audit Medis',
      },
      {
        code: '3.8.2',
        label: 'Penyelesaian aduan pelayanan kesehatan sesuai SLA',
        targetText: '≥ 90% tepat waktu',
        unitLabel: 'Kepatuhan SLA',
      },
    ],
  },
  {
    number: 4,
    code: 'SDG 4',
    title: 'Pendidikan Berkualitas',
    shortTitle: 'Pendidikan',
    englishTitle: 'Quality Education',
    color: '#C5192D',
    dimension: 'Sosial',
    isCorePriority: false,
    pilar: 'Tabligh',
    maqashid: 'Hifdzul Aql (Literasi & kecerdasan umat)',
    description:
      'Menjamin pendidikan berkualitas yang inklusif dan merata serta memperluas literasi digital, hukum publik, dan kesadaran ekologi warga.',
    amanahGovAction:
      'Modul Edukasi Krisis Planet, Tanya AmanahGov AI, dan dokumentasi terbuka tata kelola Islamicity untuk mencerdaskan warga.',
    linkedModuleTab: 'edukasi-iklim',
    linkedModuleLabel: 'Edukasi Krisis Planet',
    linkedCategories: [],
    linkedTransactionTypes: [],
    baselineScore: 82,
    targetScore: 92,
    indicators: [
      {
        code: '4.7.1',
        label: 'Akses modul edukasi pembangunan berkelanjutan & ekologi',
        targetText: 'Terbuka untuk seluruh RT/RW',
        unitLabel: 'Literasi Publik',
      },
    ],
  },
  {
    number: 5,
    code: 'SDG 5',
    title: 'Kesetaraan Gender',
    shortTitle: 'Kesetaraan',
    englishTitle: 'Gender Equality',
    color: '#FF3A21',
    dimension: 'Sosial',
    isCorePriority: false,
    pilar: 'Amanah',
    maqashid: 'Keadilan & kehormatan martabat setiap warga',
    description:
      'Menjamin akses setara tanpa diskriminasi bagi perempuan dan laki-laki dalam layanan publik, perizinan UMKM, dan perlindungan hak warga.',
    amanahGovAction:
      'Sistem antrean dan pengaduan digital objektif berbasis ID tiket tanpa preferensi pribadi serta perlindungan privasi NIK (UU PDP).',
    linkedModuleTab: 'pengaduan',
    linkedModuleLabel: 'Layanan & Pengaduan',
    linkedCategories: ['Administrasi Kependudukan'],
    linkedTransactionTypes: [],
    baselineScore: 80,
    targetScore: 90,
    indicators: [
      {
        code: '5.5.1',
        label: 'Akses layanan publik digital setara tanpa diskriminasi',
        targetText: '100% berbasis antrean objektif',
        unitLabel: 'Inklusivitas',
      },
    ],
  },
  {
    number: 6,
    code: 'SDG 6',
    title: 'Air Bersih & Sanitasi Layak',
    shortTitle: 'Air & Sanitasi',
    englishTitle: 'Clean Water & Sanitation',
    color: '#26BDE2',
    dimension: 'Lingkungan',
    isCorePriority: false,
    pilar: 'Amanah',
    maqashid: 'Hifdzul Bi’ah (Menjaga kebersihan sumber kehidupan)',
    description:
      'Menjamin ketersediaan serta pengelolaan air bersih dan sanitasi yang berkelanjutan untuk semua lapisan masyarakat.',
    amanahGovAction:
      'Pemetaan aduan drainase, gorong-gorong tersumbat, dan akses air bersih di Peta Lapangan interaktif agar cepat tertangani.',
    linkedModuleTab: 'peta',
    linkedModuleLabel: 'Peta Lapangan',
    linkedCategories: ['Infrastruktur Jalan'],
    linkedTransactionTypes: [],
    baselineScore: 76,
    targetScore: 88,
    indicators: [
      {
        code: '6.1.1',
        label: 'Tindak lanjut titik aduan sanitasi & saluran air terpetakan',
        targetText: '100% berkoordinat GPS',
        unitLabel: 'Pemetaan',
      },
    ],
  },
  {
    number: 7,
    code: 'SDG 7',
    title: 'Energi Bersih & Terjangkau',
    shortTitle: 'Energi Bersih',
    englishTitle: 'Affordable & Clean Energy',
    color: '#FCC30B',
    dimension: 'Lingkungan',
    isCorePriority: false,
    pilar: 'Fathanah',
    maqashid: 'Efisiensi sumber daya & pencegahan israf (pemborosan)',
    description:
      'Menjamin akses energi yang terjangkau, andal, berkelanjutan, dan modern bagi seluruh rumah tangga dan fasilitas publik.',
    amanahGovAction:
      'Edukasi efisiensi energi rumah tangga dan dorongan inisiatif penerangan lingkungan hemat energi di level RT/RW.',
    linkedModuleTab: 'edukasi-iklim',
    linkedModuleLabel: 'Edukasi Krisis Planet',
    linkedCategories: [],
    linkedTransactionTypes: [],
    baselineScore: 74,
    targetScore: 86,
    indicators: [
      {
        code: '7.3.1',
        label: 'Kampanye penghematan energi di fasilitas layanan publik',
        targetText: 'Integrasi modul Eco-Edu',
        unitLabel: 'Efisiensi',
      },
    ],
  },
  {
    number: 8,
    code: 'SDG 8',
    title: 'Pekerjaan Layak & Pertumbuhan Ekonomi',
    shortTitle: 'Ekonomi & UMKM',
    englishTitle: 'Decent Work & Economic Growth',
    color: '#A21942',
    dimension: 'Ekonomi',
    isCorePriority: true,
    pilar: 'Fathanah',
    maqashid: 'Hifdzul Mal (Penguatan ekonomi rakyat & anti-pungli)',
    description:
      'Mendorong pertumbuhan ekonomi inklusif dan berkelanjutan, kesempatan kerja produktif, serta kemudahan perizinan bagi UMKM.',
    amanahGovAction:
      'Perizinan usaha mikro & UMKM bebas biaya (Rp 0) yang tercatat cepat di buku besar transparansi untuk menggerakkan ekonomi lokal.',
    linkedModuleTab: 'transparansi',
    linkedModuleLabel: 'Buku Transparansi Transaksi',
    linkedCategories: ['Perizinan Usaha & UMKM'],
    linkedTransactionTypes: ['PERIZINAN_USAHA'],
    baselineScore: 88,
    targetScore: 95,
    indicators: [
      {
        code: '8.3.1',
        label: 'Penerbitan izin UMKM tanpa biaya pungli (Rp 0)',
        targetText: '100% bebas biaya resmi',
        unitLabel: 'Dukungan UMKM',
      },
    ],
  },
  {
    number: 9,
    code: 'SDG 9',
    title: 'Industri, Inovasi & Infrastruktur',
    shortTitle: 'Infrastruktur',
    englishTitle: 'Industry, Innovation & Infrastructure',
    color: '#FD6925',
    dimension: 'Ekonomi',
    isCorePriority: true,
    pilar: 'Fathanah',
    maqashid: 'Kemajuan teknologi bermanfaat (Ilmu Nafi’)',
    description:
      'Membangun infrastruktur tangguh, mendorong industrialisasi inklusif, dan mempercepat inovasi digital pelayanan publik.',
    amanahGovAction:
      'Integrasi pemantauan jalan/jembatan rusak, QR code tiket dinamis, serta infrastruktur audit blockchain SHA-256 mandiri.',
    linkedModuleTab: 'peta',
    linkedModuleLabel: 'Peta Lapangan',
    linkedCategories: ['Infrastruktur Jalan'],
    linkedTransactionTypes: [],
    baselineScore: 87,
    targetScore: 95,
    indicators: [
      {
        code: '9.1.1',
        label: 'Penanganan keluhan infrastruktur jalan terverifikasi bukti lokasi',
        targetText: '≤ 72 jam verifikasi & aksi',
        unitLabel: 'Infrastruktur',
      },
      {
        code: '9.c.1',
        label: 'Digitalisasi bukti layanan dengan QR Code & PDF ber-checksum',
        targetText: '100% tiket terdigitalisasi',
        unitLabel: 'Inovasi Digital',
      },
    ],
  },
  {
    number: 10,
    code: 'SDG 10',
    title: 'Berkurangnya Kesenjangan',
    shortTitle: 'Tanpa Kesenjangan',
    englishTitle: 'Reduced Inequalities',
    color: '#DD1367',
    dimension: 'Sosial',
    isCorePriority: false,
    pilar: 'Tabligh',
    maqashid: 'Keadilan sosial (Al-‘Adalah) lintas kelompok warga',
    description:
      'Mengurangi ketimpangan akses pelayanan publik dan memastikan warga rentan mendapatkan prioritas penanganan yang adil.',
    amanahGovAction:
      'Pengurutan aduan otomatis berbasis tingkat urgensi (Darurat–Rendah), mode kontras tinggi, dan layanan administrasi kependudukan inklusif.',
    linkedModuleTab: 'pengaduan',
    linkedModuleLabel: 'Layanan & Pengaduan',
    linkedCategories: ['Administrasi Kependudukan', 'Bansos & Bantuan Sosial'],
    linkedTransactionTypes: ['PENYALURAN_BANSOS'],
    baselineScore: 81,
    targetScore: 92,
    indicators: [
      {
        code: '10.2.1',
        label: 'Prioritisasi tiket kategori Darurat & warga rentan',
        targetText: '100% terpantau SLA kritis',
        unitLabel: 'Keadilan Akses',
      },
    ],
  },
  {
    number: 11,
    code: 'SDG 11',
    title: 'Kota & Permukiman Berkelanjutan',
    shortTitle: 'Kota Lestari',
    englishTitle: 'Sustainable Cities & Communities',
    color: '#FD9D24',
    dimension: 'Lingkungan',
    isCorePriority: true,
    pilar: 'Tabligh',
    maqashid: 'Kemakmuran kampung & tata ruang amanah (Imaratul Ardh)',
    description:
      'Menjadikan kota dan permukiman inklusif, aman, tangguh, serta berkelanjutan melalui partisipasi aktif tingkat RT/RW.',
    amanahGovAction:
      'Program RT/RW Inovatif (Sampah Selesai di RT), pemetaan titik aduan infrastruktur kota, dan pengawasan kualitas lingkungan.',
    linkedModuleTab: 'community-dev',
    linkedModuleLabel: 'RT/RW Inovatif',
    linkedCategories: ['Infrastruktur Jalan'],
    linkedTransactionTypes: [],
    baselineScore: 85,
    targetScore: 94,
    indicators: [
      {
        code: '11.6.1',
        label: 'Inisiatif pengelolaan sampah tuntas di tingkat RT/RW',
        targetText: 'Terintegrasi komunitas',
        unitLabel: 'Lingkungan Kota',
      },
    ],
  },
  {
    number: 12,
    code: 'SDG 12',
    title: 'Konsumsi & Produksi Bertanggung Jawab',
    shortTitle: 'Konsumsi Bijak',
    englishTitle: 'Responsible Consumption',
    color: '#BF8B2E',
    dimension: 'Lingkungan',
    isCorePriority: false,
    pilar: 'Fathanah',
    maqashid: 'Larangan berlebihan & merusak (La Tusrifu)',
    description:
      'Menjamin pola konsumsi dan produksi berkelanjutan melalui pengurangan sampah rumah tangga dan efisiensi pengadaan publik.',
    amanahGovAction:
      'Pengelolaan sampah organik/anorganik di tingkat RT/RW serta audit pengadaan barang pemerintah agar efisien tanpa mark-up.',
    linkedModuleTab: 'community-dev',
    linkedModuleLabel: 'RT/RW Inovatif',
    linkedCategories: [],
    linkedTransactionTypes: ['PENGADAAN_MEDIS'],
    baselineScore: 78,
    targetScore: 90,
    indicators: [
      {
        code: '12.5.1',
        label: 'Pengurangan residu sampah melalui pemilahan RT/RW',
        targetText: 'Edukasi & aksi lokal aktif',
        unitLabel: 'Ekonomi Sirkular',
      },
    ],
  },
  {
    number: 13,
    code: 'SDG 13',
    title: 'Penanganan Perubahan Iklim',
    shortTitle: 'Aksi Iklim',
    englishTitle: 'Climate Action',
    color: '#3F7E44',
    dimension: 'Lingkungan',
    isCorePriority: true,
    pilar: 'Fathanah',
    maqashid: 'Hifdzul Bi’ah (Tanggung jawab khalifah menjaga bumi)',
    description:
      'Mengambil tindakan cepat untuk mengatasi perubahan iklim dan dampaknya melalui edukasi, mitigasi, dan ketangguhan warga.',
    amanahGovAction:
      'Kanal Edukasi Krisis Planet ("Dari Gang Kecil untuk Indonesia") dan pemberdayaan RT/RW sebagai garda depan adaptasi iklim.',
    linkedModuleTab: 'edukasi-iklim',
    linkedModuleLabel: 'Edukasi Krisis Planet',
    linkedCategories: [],
    linkedTransactionTypes: [],
    baselineScore: 83,
    targetScore: 92,
    indicators: [
      {
        code: '13.3.1',
        label: 'Ketersediaan edukasi mitigasi krisis iklim berbasis warga',
        targetText: 'Aktif & dapat diakses publik',
        unitLabel: 'Mitigasi Iklim',
      },
    ],
  },
  {
    number: 14,
    code: 'SDG 14',
    title: 'Ekosistem Lautan',
    shortTitle: 'Ekosistem Laut',
    englishTitle: 'Life Below Water',
    color: '#0A97D9',
    dimension: 'Lingkungan',
    isCorePriority: false,
    pilar: 'Amanah',
    maqashid: 'Pelestarian sumber daya air dan pesisir',
    description:
      'Melestarikan dan memanfaatkan secara berkelanjutan samudra, laut, dan sumber daya kelautan dengan mencegah sampah plastik dari hulu.',
    amanahGovAction:
      'Pencegahan aliran sampah plastik dari gang dan drainase permukiman ke sungai hingga laut lewat program Sampah Selesai di RT.',
    linkedModuleTab: 'edukasi-iklim',
    linkedModuleLabel: 'Edukasi Krisis Planet',
    linkedCategories: [],
    linkedTransactionTypes: [],
    baselineScore: 73,
    targetScore: 85,
    indicators: [
      {
        code: '14.1.1',
        label: 'Pengurangan kebocoran sampah plastik dari hulu RT/RW',
        targetText: 'Kampanye zero-leakage aktif',
        unitLabel: 'Pencegahan Hulu',
      },
    ],
  },
  {
    number: 15,
    code: 'SDG 15',
    title: 'Ekosistem Daratan',
    shortTitle: 'Ekosistem Darat',
    englishTitle: 'Life on Land',
    color: '#56C02B',
    dimension: 'Lingkungan',
    isCorePriority: false,
    pilar: 'Amanah',
    maqashid: 'Larangan berbuat kerusakan di muka bumi (QS 7:56)',
    description:
      'Melindungi, merestorasi, dan meningkatkan pemanfaatan berkelanjutan ekosistem daratan, ruang terbuka hijau, dan lingkungan permukiman.',
    amanahGovAction:
      'Dorongan penghijauan mikro di lingkungan warga serta pemantauan cepat keluhan kerusakan fasilitas ruang publik.',
    linkedModuleTab: 'community-dev',
    linkedModuleLabel: 'RT/RW Inovatif',
    linkedCategories: [],
    linkedTransactionTypes: [],
    baselineScore: 77,
    targetScore: 88,
    indicators: [
      {
        code: '15.1.1',
        label: 'Keterlibatan warga dalam ruang hijau lingkungan RT/RW',
        targetText: 'Kolaborasi warga & kelurahan',
        unitLabel: 'Konservasi',
      },
    ],
  },
  {
    number: 16,
    code: 'SDG 16',
    title: 'Perdamaian, Keadilan & Kelembagaan Tangguh',
    shortTitle: 'Tata Kelola & Hukum',
    englishTitle: 'Peace, Justice & Strong Institutions',
    color: '#00689D',
    dimension: 'Hukum & Tata Kelola',
    isCorePriority: true,
    pilar: 'Shiddiq',
    maqashid: 'Inti pemerintahan amanah, adil & anti-korupsi (QS 4:58)',
    description:
      'Mendorong masyarakat yang damai dan inklusif, akses keadilan bagi semua, serta membangun lembaga publik yang efektif, akuntabel, dan bebas korupsi.',
    amanahGovAction:
      'Inti platform AmanahGov: kanal laporan pungli & integritas, audit otomatis blockchain SHA-256 + Merkle Root, serta laporan resmi PDF ber-checksum.',
    linkedModuleTab: 'blockchain',
    linkedModuleLabel: 'Audit Otomatis Blockchain',
    linkedCategories: ['Laporan Pungli & Integritas', 'Administrasi Kependudukan'],
    linkedTransactionTypes: ['AUDIT_INTEGRITAS', 'PENGADUAN_WARGA'],
    baselineScore: 94,
    targetScore: 100,
    indicators: [
      {
        code: '16.5.1',
        label: 'Integritas rantai blok & deteksi otomatis manipulasi data',
        targetText: '100% blok terverifikasi SAH',
        unitLabel: 'Anti-Korupsi',
      },
      {
        code: '16.6.1',
        label: 'Penerbitan laporan resmi instansi ber-checksum SHA-256',
        targetText: 'Siap audit BPK/Inspektorat',
        unitLabel: 'Akuntabilitas',
      },
      {
        code: '16.10.2',
        label: 'Keterbukaan akses informasi status aduan & transaksi publik',
        targetText: 'Real-time terbuka 24/7',
        unitLabel: 'Transparansi',
      },
    ],
  },
  {
    number: 17,
    code: 'SDG 17',
    title: 'Kemitraan untuk Mencapai Tujuan',
    shortTitle: 'Kemitraan',
    englishTitle: 'Partnerships for the Goals',
    color: '#19486A',
    dimension: 'Hukum & Tata Kelola',
    isCorePriority: true,
    pilar: 'Tabligh',
    maqashid: 'Ta’awun (Gotong royong pemerintah, warga & ulama)',
    description:
      'Memperkuat sarana pelaksanaan dan merevitalisasi kemitraan antara pemerintah daerah, warga, komunitas RT/RW, sektor swasta, dan tokoh masyarakat.',
    amanahGovAction:
      'Sinergi multi-pihak antara OPD, pengawas integritas, warga pelapor, perangkat RT/RW, dan peran ulama dalam tata kelola Islamicity.',
    linkedModuleTab: 'islamicity',
    linkedModuleLabel: 'Tata Kelola Islamicity',
    linkedCategories: ['Perizinan Usaha & UMKM'],
    linkedTransactionTypes: ['AUDIT_INTEGRITAS'],
    baselineScore: 89,
    targetScore: 96,
    indicators: [
      {
        code: '17.17.1',
        label: 'Kolaborasi aktif warga, OPD, RT/RW & lembaga pengawas',
        targetText: '4 pilar tata kelola terhubung',
        unitLabel: 'Kemitraan',
      },
    ],
  },
];
