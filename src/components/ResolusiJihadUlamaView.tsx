import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  ShieldCheck,
  HeartHandshake,
  Coins,
  Users,
  Scale,
  Compass,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  Landmark,
  Flame,
  Sliders,
  Award,
  Globe,
  MessageSquareText,
  Leaf,
  ChevronRight,
  ScrollText,
} from 'lucide-react';
import { playNotificationTone } from '../services/audioNotification';

interface ResolusiJihadUlamaViewProps {
  onNavigateToTab?: (tab: string) => void;
}

interface DalilJihadItem {
  id: string;
  source: string;
  title: string;
  arabic: string;
  transliteration: string;
  translation: string;
  essence: string;
  pillarFocus: 'Harta & Jiwa' | 'Lisan & Keilmuan' | 'Keadilan & Pengawasan';
}

interface UlamaRoleItem {
  id: string;
  number: string;
  title: string;
  classicEra1945: string;
  contemporaryEra: string;
  concreteActions: string[];
  linkedAppTab?: { tabId: string; label: string };
}

const DALIL_JIHAD_LIST: DalilJihadItem[] = [
  {
    id: 'qs-taubah-41',
    source: 'QS. At-Taubah (9) : 41',
    title: 'Mobilisasi Total dengan Harta dan Jiwa Raga di Jalan Allah',
    arabic:
      'انفِرُوا خِفَافًا وَثِقَالًا وَجَاهِدُوا بِأَمْوَالِكُمْ وَأَنفُسِكُمْ فِي سَبِيلِ اللَّهِ ۚ ذَٰلِكُمْ خَيْرٌ لَّكُمْ إِن كُنتُمْ تَعْلَمُونَ',
    transliteration:
      'Infirū khifāfaw wa śiqālaw wa jāhidū bi-amwālikum wa anfusikum fī sabīlillāh, żālikum khairul lakum in kuntum ta\'lamūn.',
    translation:
      '“Berangkatlah kamu baik dalam keadaan merasa ringan maupun merasa berat, dan berjihadlah dengan harta dan dirimu di jalan Allah. Yang demikian itu adalah lebih baik bagimu jika kamu mengetahui.”',
    essence:
      'Syariat mendahulukan penyebutan harta (bi-amwalikum) sebelum jiwa raga (wa anfusikum) dalam hampir semua ayat jihad. Artinya, kekuatan ekonomi umat, logistik, wakaf, dan pengorbanan finansial adalah fondasi penopang keberlangsungan perjuangan fisik maupun peradaban.',
    pillarFocus: 'Harta & Jiwa',
  },
  {
    id: 'qs-shaff-10-11',
    source: 'QS. Ash-Shaff (61) : 10–11',
    title: 'Perniagaan Ilahi (Tijarah) yang Membebaskan dari Azab Pedih',
    arabic:
      'تُؤْمِنُونَ بِاللَّهِ وَرَسُولِهِ وَتُجَاهِدُونَ فِي سَبِيلِ اللَّهِ بِأَمْوَالِكُمْ وَأَنفُسِكُمْ ۚ ذَٰلِكُمْ خَيْرٌ لَّكُمْ إِن كُنتُمْ تَعْلَمُونَ',
    transliteration:
      'Tu\'minūna billāhi wa rasūlihī wa tujāhidūna fī sabīlillāhi bi-amwālikum wa anfusikum, żālikum khairul lakum in kuntum ta\'lamūn.',
    translation:
      '“(Yaitu) kamu beriman kepada Allah dan Rasul-Nya dan berjihad di jalan Allah dengan harta dan jiwamu. Itulah yang lebih baik bagi kamu jika kamu mengetahui.”',
    essence:
      'Allah menamai pengorbanan harta dan jiwa sebagai perniagaan (tijarah) paling menguntungkan: imbalannya bukan sekadar proyek duniawi, melainkan ampunan dosa, ketentraman negeri, dan kemenangan abadi (Nashrum minallahi wa fathun qarib).',
    pillarFocus: 'Harta & Jiwa',
  },
  {
    id: 'qs-hujurat-15',
    source: 'QS. Al-Hujurat (49) : 15',
    title: 'Parameter Mukmin Sejati Tanpa Keraguan',
    arabic:
      'إِنَّمَا الْمُؤْمِنُونَ الَّذِينَ آمَنُوا بِاللَّهِ وَرَسُولِهِ ثُمَّ لَمْ يَرْتَابُوا وَجَاهَدُوا بِأَمْوَالِهِمْ وَأَنفُسِهِمْ فِي سَبِيلِ اللَّهِ ۚ أُولَٰئِكَ هُمُ الصَّادِقُونَ',
    transliteration:
      'Innamal-mu\'minūnallażīna āmanū billāhi wa rasūlihī śumma lam yartābū wa jāhadū bi-amwālihim wa anfusihim fī sabīlillāh, ulā\'ika humuṣ-ṣādiqūn.',
    translation:
      '“Sesungguhnya orang-orang mukmin yang sebenarnya adalah mereka yang beriman kepada Allah dan Rasul-Nya kemudian mereka tidak ragu-ragu dan mereka berjihad dengan harta dan jiwanya di jalan Allah. Mereka itulah orang-orang yang benar (Shiddiq).”',
    essence:
      'Kejujuran iman (Shiddiq) diuji pada kesiapan berkontribusi nyata—mengeluarkan sebagian harta halal dan mengabdikan tenaga/kompetensi diri untuk kemaslahatan umat tanpa keraguan.',
    pillarFocus: 'Harta & Jiwa',
  },
  {
    id: 'hr-abu-dawud-lisan',
    source: 'HR. Abu Dawud, An-Nasa\'i & Ahmad',
    title: 'Tiga Instrumen Jihad: Harta, Jiwa Raga, dan Hujjah Lisan',
    arabic:
      'جَاهِدُوا الْمُشْرِكِينَ بِأَمْوَالِكُمْ وَأَنْفُسِكُمْ وَأَلْسِنَتِكُمْ',
    transliteration:
      'Jāhidul-musyrikīna bi-amwālikum wa anfusikum wa alsinatikum.',
    translation:
      '“Berjihadlah melawan kebatilan dengan harta kalian, jiwa raga kalian, dan lisan (hujjah keilmuan) kalian.”',
    essence:
      'Di era informasi dan tata kelola modern, jihad dengan lisan (wa alsinatikum) mencakup kerja intelektual ulama, literasi digital, dakwah bil-hikmah, advokasi publik, dan penolakan terhadap disinformasi serta kezaliman struktural.',
    pillarFocus: 'Lisan & Keilmuan',
  },
  {
    id: 'hr-kalimat-haq',
    source: 'HR. Abu Dawud, At-Tirmidzi & Ibnu Majah',
    title: 'Jihad Tertinggi: Menyampaikan Kebenaran di Hadapan Penguasa',
    arabic:
      'أَفْضَلُ الْجِهَادِ كَلِمَةُ عَدْلٍ عِنْدَ سُلْطَانٍ جَائِرٍ',
    transliteration:
      'Afḍalul-jihādi kalimatu \'adlin \'inda sulṭānin jā\'ir.',
    translation:
      '“Sebaik-baik jihad adalah menyampaikan kalimat keadilan (kebenaran) di hadapan penguasa yang zalim.”',
    essence:
      'Inilah inti peran kenabian ulama Islamicity: menjadi penasihat yang jujur sekaligus pengawas moral kekuasaan (checks and balances), berani mengingatkan penguasa bila menyimpang dari amanah rakyat dan hukum Allah.',
    pillarFocus: 'Keadilan & Pengawasan',
  },
];

const ULAMA_CONTEMPORARY_ROLES: UlamaRoleItem[] = [
  {
    id: 'moral-compass',
    number: '01',
    title: 'Penjaga Nurani & Pengawas Moral Kekuasaan (Waratsatul Anbiya)',
    classicEra1945:
      'Mengeluarkan fatwa Resolusi Jihad 22 Oktober 1945 yang mewajibkan umat mempertahankan kedaulatan negeri dari penjajahan fisik.',
    contemporaryEra:
      'Menjaga independensi mimbar dari politik transaksional; berani mengoreksi kebijakan yang merugikan rakyat, menyuarakan anti-korupsi, serta memastikan pejabat publik memegang prinsip Al-Qawiyyu Al-Amin.',
    concreteActions: [
      'Menolak amplop suap atau legitimasi agama untuk proyek manipulatif.',
      'Menyuarakan audit terbuka APBD/APBN & transparansi anggaran publik.',
      'Membimbing aparatur agar takut kepada hisab akhirat di atas tekanan oligarki.',
    ],
    linkedAppTab: { tabId: 'blockchain', label: 'Lihat Audit Rantai AmanahGov' },
  },
  {
    id: 'jihad-harta-wakaf',
    number: '02',
    title: 'Arsitek Jihad Harta: Wakaf Produktif, Zakat & Kemandirian Ekonomi',
    classicEra1945:
      'Memobilisasi logistik dapur umum, lumbung padi pesantren, dan harta pribadi ulama serta santri untuk membiayai pergerakan kemerdekaan.',
    contemporaryEra:
      'Mengonversi potensi zakat, infaq, sedekah, dan wakaf (ZISWAF) menjadi dana abadi produktif: rumah sakit rakyat gratis, beasiswa teknologi, dan pembiayaan UMKM bebas jerat rentenir serta pinjol ribawi.',
    concreteActions: [
      'Digitalisasi tata kelola ZISWAF dan kas masjid agar tercatat akuntabel 100%.',
      'Menginisiasi koperasi syariah berbasis masjid untuk memutus rantai pinjol ilegal.',
      'Menggerakkan sedekah infrastruktur sosial (air bersih, pangan lansia & difabel).',
    ],
    linkedAppTab: { tabId: 'transparansi', label: 'Buka Buku Transparansi Kas' },
  },
  {
    id: 'jihad-ilmu-digital',
    number: '03',
    title: 'Pelopor Jihad Keilmuan, Literasi Digital & Etika Kecerdasan Buatan',
    classicEra1945:
      'Membuka jaringan madrasah dan majelis taklim sebagai benteng kesadaran bangsa dari pembodohan kolonial.',
    contemporaryEra:
      'Membimbing umat menghadapi tsunami disinformasi, judi online, dan disrupsi AI. Ulama Islamicity hadir di ruang digital dengan hujjah berbasis data, fikih kontemporer (maqashid syariah), dan adab bermedia sosial.',
    concreteActions: [
      'Menghadirkan fatwa dan panduan etis terkait teknologi AI, privasi data, dan transaksi digital.',
      'Membangun pusat literasi anti-hoaks dan cek fakta di tingkat masjid/komunitas.',
      'Mendorong generasi muda muslim menguasai sains, kriptografi, dan rekayasa sosial.',
    ],
    linkedAppTab: { tabId: 'tanya', label: 'Uji Tanya AmanahGov (AI)' },
  },
  {
    id: 'advokasi-mustadhafin',
    number: '04',
    title: 'Pembela Kaum Lemah (Mustadh\'afin) & Advokasi Pelayanan Publik',
    classicEra1945:
      'Melindungi desa dan rakyat jelata agar tidak ditindas oleh penguasaan paksa serta kerja paksa penjajah.',
    contemporaryEra:
      'Menjadi penyambung suara warga kecil yang dipersulit birokrasinya, korban pungutan liar, buruh, petani, dan penyandang disabilitas agar hak dasar kesehatan, bansos, dan kependudukannya terpenuhi tanpa diskriminasi.',
    concreteActions: [
      'Membentuk posko aduan umat berbasis masjid yang terhubung ke kanal resmi pemerintah.',
      'Mengawal penyaluran bantuan sosial agar tepat sasaran 100% ke warga yang berhak.',
      'Memastikan layanan publik ramah difabel, lansia, dan warga prasejahtera.',
    ],
    linkedAppTab: { tabId: 'pengaduan', label: 'Kanal Pengaduan Warga' },
  },
  {
    id: 'ekoteologi-alam',
    number: '05',
    title: 'Penggerak Ekoteologi & Jihad Menyelamatkan Lingkungan (Khalifah fil Ardh)',
    classicEra1945:
      'Menjaga tanah air sebagai amanah titipan Ilahi agar tetap berdaulat bagi generasi penerus.',
    contemporaryEra:
      'Memimpin kesadaran bahwa merusak sungai, menumpuk sampah, dan memicu krisis iklim bertentangan dengan maqashid syariah. Menggerakkan pesantren dan RT/RW menjadi pelopor pemilahan sampah dari sumber dan ketahanan pangan pekarangan.',
    concreteActions: [
      'Khutbah dan kajian rutin tentang fikih lingkungan (Fiqh al-Bi\'ah) & larangan israf.',
      'Program Masjid Eco-Zero Waste & konversi jelantah/kompos menjadi kas sosial warga.',
      'Menghidupkan gerakan penghijauan gang sempit dan biopori serapan air.',
    ],
    linkedAppTab: { tabId: 'community-dev', label: 'Toolkit RT/RW Inovatif' },
  },
  {
    id: 'ukhuwah-peradaban',
    number: '06',
    title: 'Perekat Ukhuwah Wathaniyah & Penjaga Persatuan Bangsa',
    classicEra1945:
      'Menyatukan beragam ormas, santri, dan komponen masyarakat dalam satu komando resolusi demi keutuhan Indonesia merdeka.',
    contemporaryEra:
      'Meredam polarisasi identitas di tahun politik maupun ruang maya; mengedepankan dialog hikmah, toleransi antar-elemen bangsa, serta sinergi ulama-umara yang sehat dan saling mengoreksi menuju Baldatun Thayyibatun.',
    concreteActions: [
      'Menginisiasi forum musyawarah lintas tokoh RT/RW, pemuda, dan akademisi.',
      'Menolak ujaran kebencian dan politik pecah belah berbasis sentimen sempit.',
      'Menjadikan masjid sebagai pusat pelayanan sosial yang terbuka bagi seluruh warga.',
    ],
    linkedAppTab: { tabId: 'beranda', label: 'Kembali ke Beranda Amanah' },
  },
];

export const ResolusiJihadUlamaView: React.FC<ResolusiJihadUlamaViewProps> = ({
  onNavigateToTab,
}) => {
  const [activeSubView, setActiveSubView] = useState<
    'doktrin' | 'peran-ulama' | 'simulator-kontribusi'
  >('doktrin');
  const [selectedDalilId, setSelectedDalilId] = useState<string>(DALIL_JIHAD_LIST[0].id);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(ULAMA_CONTEMPORARY_ROLES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Interactive Simulator States: Jihad Harta, Jiwa Raga, & Peran Keilmuan/Ulama
  const [monthlyZiswafRp, setMonthlyZiswafRp] = useState<number>(500000); // Rp 100k - 10jt
  const [halalEconomyCompliance, setHalalEconomyCompliance] = useState<number>(90); // 0-100%
  const [weeklyKhidmatHours, setWeeklyKhidmatHours] = useState<number>(6); // 0-20 jam/minggu
  const [integrityCourageScore, setIntegrityCourageScore] = useState<number>(92); // 0-100%
  const [knowledgeDakwahHours, setKnowledgeDakwahHours] = useState<number>(4); // 0-15 jam/minggu

  // Personal Resolusi Commitment Checklist
  const [checkedCommitments, setCheckedCommitments] = useState<string[]>([
    'ziswaf-rutin',
    'anti-pungli-suap',
  ]);

  const toggleCommitment = (id: string) => {
    setCheckedCommitments((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    try {
      playNotificationTone('success');
    } catch {
      // ignore audio error
    }
  };

  const handleCopyDalil = (item: DalilJihadItem) => {
    const payload = `${item.title}\n(${item.source})\n\n${item.arabic}\n\n${item.translation}\n\nMakna & Aktualisasi: ${item.essence}`;
    navigator.clipboard.writeText(payload);
    setCopiedId(item.id);
    try {
      playNotificationTone('success');
    } catch {
      // ignore
    }
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Calculations for Simulator
  const simMetrics = useMemo(() => {
    // Harta score (0-100): combination of ZISWAF commitment + halal/anti-riba hygiene
    const ziswafNormalized = Math.min(100, Math.round((monthlyZiswafRp / 2500000) * 60 + 20));
    const hartaScore = Math.round(ziswafNormalized * 0.55 + halalEconomyCompliance * 0.45);

    // Jiwa Raga score (0-100): weekly khidmat hours + moral courage rejecting corruption
    const khidmatNormalized = Math.min(100, Math.round((weeklyKhidmatHours / 12) * 100));
    const jiwaRagaScore = Math.round(khidmatNormalized * 0.45 + integrityCourageScore * 0.55);

    // Lisan / Ulama / Ilmu score (0-100)
    const ilmuNormalized = Math.min(100, Math.round((knowledgeDakwahHours / 8) * 100));
    const keilmuanScore = Math.round(ilmuNormalized * 0.6 + checkedCommitments.length * 8);
    const boundedKeilmuan = Math.min(100, keilmuanScore);

    const overallReadiness = Math.round((hartaScore + jiwaRagaScore + boundedKeilmuan) / 3);

    // Tangible annual social impact estimates
    const annualZiswafRp = monthlyZiswafRp * 12;
    const foodPackagesFunded = Math.floor(annualZiswafRp / 150000); // Rp 150rb per paket sembako dhuafa
    const annualKhidmatHours = (weeklyKhidmatHours + knowledgeDakwahHours) * 52;

    let profileTitle = 'Perintis Khidmat Umat';
    let profileGuidance =
      'Tingkatkan konsistensi sedekah produktif dan jam pengabdian sosial agar daya dorong perubahan di lingkungan makin terasa.';
    if (overallReadiness >= 85) {
      profileTitle = 'Penggerak Peradaban Islamicity (Al-Mujahid bil-Mal wan-Nafs)';
      profileGuidance =
        'Keseimbangan kuat antara kontribusi harta halal, ketangguhan jiwa raga melayani rakyat, dan kecerdasan literasi ummah. Siap menjadi teladan kepemimpinan di tingkat komunitas hingga instansi.';
    } else if (overallReadiness >= 68) {
      profileTitle = 'Pilar Aktif Kemandirian & Amanah Publik';
      profileGuidance =
        'Komitmen harta dan tenaga sudah berjalan solid. Perkuat peran penyebaran literasi kebenaran (jihad bil-lisan) dan keterlibatan advokasi hak warga sekitar.';
    }

    return {
      hartaScore,
      jiwaRagaScore,
      keilmuanScore: boundedKeilmuan,
      overallReadiness,
      annualZiswafRp,
      foodPackagesFunded,
      annualKhidmatHours,
      profileTitle,
      profileGuidance,
    };
  }, [
    monthlyZiswafRp,
    halalEconomyCompliance,
    weeklyKhidmatHours,
    integrityCourageScore,
    knowledgeDakwahHours,
    checkedCommitments.length,
  ]);

  const activeRole =
    ULAMA_CONTEMPORARY_ROLES.find((r) => r.id === selectedRoleId) || ULAMA_CONTEMPORARY_ROLES[0];

  const formatRupiah = (amount: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Hero Banner: Resolusi Jihad Harta & Jiwa Raga + Peran Ulama */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/85 border border-emerald-500/35 rounded-3xl p-6 sm:p-9 shadow-2xl space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-300 font-medium">
          <span className="font-bold tracking-wide text-emerald-400">
            Resolusi Jihad Peradaban
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="text-slate-300">Bil-Amwal wal-Anfus</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="text-amber-300">Peran Ulama Islamicity Kontemporer</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug max-w-4xl">
          Resolusi Jihad di Jalan Allah dengan{' '}
          <span className="text-emerald-400">Harta</span> dan{' '}
          <span className="text-teal-300">Jiwa Raga</span> serta Peran Strategis Ulama Islamicity Saat Ini
        </h2>

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-4xl">
          Menghidupkan kembali ruh <strong>Resolusi Jihad 22 Oktober 1945</strong> ke dalam konteks tata kelola negara dan masyarakat modern: menyalurkan harta halal (wakaf produktif, zakat, dan pemberdayaan ekonomi) serta mengabdikan jiwa raga dan keilmuan untuk membebaskan umat dari korupsi, kebodohan, kemiskinan, dan ketidakadilan birokrasi.
        </p>

        {/* Sub-navigation controls inside Resolusi Jihad */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            onClick={() => setActiveSubView('doktrin')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubView === 'doktrin'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
                : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700/80'
            }`}
            id="tab-rj-doktrin"
          >
            <BookOpen className="w-4 h-4" />
            <span>Dalil &amp; Konsep Harta–Jiwa Raga</span>
          </button>

          <button
            onClick={() => setActiveSubView('peran-ulama')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubView === 'peran-ulama'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
                : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700/80'
            }`}
            id="tab-rj-ulama"
          >
            <Landmark className="w-4 h-4" />
            <span>6 Peran Ulama Islamicity Saat Ini</span>
          </button>

          <button
            onClick={() => setActiveSubView('simulator-kontribusi')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubView === 'simulator-kontribusi'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
                : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700/80'
            }`}
            id="tab-rj-simulator"
          >
            <Sliders className="w-4 h-4" />
            <span>Simulator Kontribusi &amp; Ikrar Aksi</span>
          </button>
        </div>
      </div>

      {/* SECTION A: DOKTRIN QUR'ANI & KONSEP JIHAD HARTA + JIWA RAGA */}
      {activeSubView === 'doktrin' && (
        <div className="space-y-6">
          {/* 3-Pillar Breakdown Strip: Harta, Jiwa Raga, Lisan/Ilmu */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-400">01. Jihad bil-Amwal (Harta)</span>
                <Coins className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="text-base font-bold text-white">
                Ekonomi Umat, Wakaf Produktif &amp; Anti-Korupsi
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Dalam Al-Qur'an, harta disebut lebih dahulu sebelum jiwa. Di era kini, jihad harta diwujudkan lewat zakat terdistribusi tepat, wakaf infrastruktur pendidikan/kesehatan, pembiayaan UMKM bebas riba, serta menjaga ketat kas negara dari pungli dan pencurian anggaran (<em>ghulul</em>).
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-sky-400">02. Jihad bin-Nafs (Jiwa Raga)</span>
                <HeartHandshake className="w-5 h-5 text-sky-400" />
              </div>
              <h3 className="text-base font-bold text-white">
                Khidmat Lapangan, Bela Kebenaran &amp; Ketangguhan Profesi
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Menyerahkan tenaga, keahlian profesi, waktu, dan keberanian moral untuk melayani rakyat yang membutuhkan, turun tanggap bencana, menjaga kedaulatan lingkungan hidup, serta tetap teguh menolak suap meski menghadapi tekanan kekuasaan.
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-400">03. Jihad bil-Lisan (Keilmuan)</span>
                <ScrollText className="w-5 h-5 text-amber-400" />
              </div>
              <h3 className="text-base font-bold text-white">
                Fatwa Keberpihakan Umat &amp; Pengawasan Berbasis Hujjah
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Meneruskan estafet para ulama pendiri bangsa: memadukan ilmu syariat dengan data faktual guna meluruskan kebijakan publik yang menyimpang, melawan hoaks dan judi digital, serta mencerdaskan kesadaran kewargaan.
              </p>
            </div>
          </div>

          {/* Historical Bridge: Resolusi Jihad 1945 -> Islamicity 2026 */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Compass className="w-5 h-5 text-emerald-400" />
                  <span>Spektrum Historis: Dari Resolusi Jihad 22 Oktober 1945 ke Era Islamicity</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kesinambungan perjuangan ulama menjaga kedaulatan iman, tanah air (Hifzhul Wathan), dan martabat rakyat.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-400 shrink-0">
                1945 → 2026
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-amber-400 font-bold">
                  Resolusi Jihad 1945 (KH. Hasyim Asy'ari &amp; Para Ulama)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Menetapkan bahwa membela kedaulatan negeri dari ancaman penjajahan kembali hukumnya fardhu 'ain bagi setiap muslim dalam radius 94 km—menggerakkan harta benda, lumbung pesantren, serta jiwa raga santri dan rakyat hingga puncaknya pada pertempuran 10 November 1945.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-500/30 space-y-2">
                <div className="text-emerald-400 font-bold">
                  Resolusi Jihad Islamicity Masa Kini (Tata Kelola &amp; Peradaban)
                </div>
                <p className="text-slate-200 leading-relaxed">
                  Musuh rakyat hari ini bukan lagi meriam penjajah asing, melainkan <strong>korupsi berjamaah, ketimpangan ekonomi, judi online &amp; riba, perusakan ekologi, serta penyalahgunaan wewenang</strong>. Jihad masa kini adalah merebut kembali integritas sistem pemerintahan melalui transparansi, wakaf produktif, dan keberanian moral ulama–umara.
                </p>
              </div>
            </div>
          </div>

          {/* Dalil Accordion / Interactive Explorer */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-400" />
                  <span>5 Landasan Wahyu &amp; Sunnah Jihad Harta, Jiwa Raga, dan Keadilan</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Pilih dalil di bawah untuk menelaah teks Arab, transliterasi, terjemahan, serta makna aplikasinya.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {DALIL_JIHAD_LIST.map((item) => {
                const isOpen = selectedDalilId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      isOpen
                        ? 'bg-slate-950 border-emerald-500/60 shadow-lg'
                        : 'bg-slate-950/50 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div
                      onClick={() => setSelectedDalilId(isOpen ? '' : item.id)}
                      className="p-4 sm:p-5 flex items-start sm:items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold flex-wrap">
                          <span className="font-mono">{item.source}</span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-400">{item.pillarFocus}</span>
                        </div>
                        <h4 className="text-sm sm:text-base font-bold text-white">
                          {item.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyDalil(item);
                          }}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
                          title="Salin dalil dan penjelasan"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <ChevronRight
                          className={`w-5 h-5 text-slate-400 transition-transform ${
                            isOpen ? 'rotate-90 text-emerald-400' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-800/80 space-y-4 animate-in fade-in duration-150">
                        <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-950/50 to-slate-900 border border-emerald-500/25 space-y-2">
                          <p className="text-xl sm:text-2xl font-serif text-emerald-100 leading-loose text-right dir-rtl">
                            {item.arabic}
                          </p>
                          <p className="text-xs text-emerald-300/85 italic font-mono">
                            {item.transliteration}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <span className="text-xs font-bold text-slate-400">Terjemahan:</span>
                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-serif italic">
                            {item.translation}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                          <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Relevansi Tata Kelola Islamicity Saat Ini:</span>
                          </span>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {item.essence}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION B: 6 PERAN ULAMA ISLAMICITY SAAT INI */}
      {activeSubView === 'peran-ulama' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Landmark className="w-5 h-5 text-emerald-400" />
                <span>Peta Peran Strategis Ulama Islamicity di Era Kontemporer</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Ulama bukan sekadar pengisi seremoni kekuasaan, melainkan kompas moral, arsitek ekonomi syariah, pelindung rakyat lemah, dan penggerak peradaban digital yang bersih.
              </p>
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
              6 Mandat Utama
            </div>
          </div>

          {/* Two-Zone Layout: Selector Left + Deep Detail Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left List */}
            <div className="lg:col-span-5 space-y-2.5">
              {ULAMA_CONTEMPORARY_ROLES.map((role) => {
                const isSelected = role.id === activeRole.id;
                return (
                  <button
                    key={role.id}
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'bg-emerald-950/50 border-emerald-500 text-white shadow-lg'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                    }`}
                    id={`btn-ulama-role-${role.id}`}
                  >
                    <span
                      className={`text-xs font-mono font-bold px-2 py-1 rounded-lg shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {role.number}
                    </span>
                    <div className="space-y-1">
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        {role.title}
                      </div>
                      <div className="text-[11px] text-slate-400 line-clamp-1">
                        {role.concreteActions[0]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Deep Focus Panel */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl">
              <div className="space-y-2 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono font-bold">
                  <span>Mandat Keulamaan {activeRole.number}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>Transformasi Kontemporer</span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
                  {activeRole.title}
                </h3>
              </div>

              {/* Comparison: Era 1945 vs Masa Kini */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-[11px] font-bold text-amber-400 block">
                    Akar Sejarah (Era Resolusi Jihad 1945)
                  </span>
                  <p className="text-slate-300 leading-relaxed">
                    {activeRole.classicEra1945}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-emerald-950/35 border border-emerald-500/35 space-y-1.5">
                  <span className="text-[11px] font-bold text-emerald-400 block">
                    Aktualisasi Ulama Islamicity Saat Ini
                  </span>
                  <p className="text-slate-100 leading-relaxed">
                    {activeRole.contemporaryEra}
                  </p>
                </div>
              </div>

              {/* Concrete Action Points */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Langkah Konkret di Tengah Masyarakat &amp; Pemerintahan:</span>
                </h4>
                <ul className="space-y-2">
                  {activeRole.concreteActions.map((act, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-slate-300 bg-slate-950/70 border border-slate-800/80 p-3 rounded-xl"
                    >
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">
                        {idx + 1}.
                      </span>
                      <span className="leading-relaxed">{act}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Link to App Module */}
              {activeRole.linkedAppTab && onNavigateToTab && (
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-xs text-slate-400">
                    Implementasi langsung di ekosistem AmanahGov:
                  </span>
                  <button
                    onClick={() => onNavigateToTab(activeRole.linkedAppTab!.tabId)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{activeRole.linkedAppTab.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION C: SIMULATOR KONTRIBUSI JIHAD HARTA, JIWA RAGA & IKRAR AKSI */}
      {activeSubView === 'simulator-kontribusi' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-1.5">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-emerald-400" />
              <span>Simulator Peta Kontribusi Jihad Harta, Jiwa Raga &amp; Peran Keilmuan</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-300">
              Ukur kesiapan kontribusi personal maupun komunitas masjid/RT dalam mewujudkan resolusi jihad peradaban masa kini tanpa meninggalkan tugas profesi sehari-hari.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Sliders & Checklist Controls (7 cols) */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
              {/* Group 1: Jihad Harta */}
              <div className="space-y-4 border-b border-slate-800 pb-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                    <Coins className="w-4 h-4" />
                    <span>Dimensi Jihad Harta (Bil-Amwal)</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
                    Skor: {simMetrics.hartaScore}/100
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Alokasi Zakat, Infaq &amp; Wakaf Produktif / Bulan:</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {formatRupiah(monthlyZiswafRp)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="100000"
                    max="5000000"
                    step="100000"
                    value={monthlyZiswafRp}
                    onChange={(e) => setMonthlyZiswafRp(Number(e.target.value))}
                    className="w-full accent-emerald-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Komitmen Harta Halal (Bebas Riba, Judi &amp; Pungli):</span>
                    <span className="font-mono font-bold text-emerald-400 tabular-nums">
                      {halalEconomyCompliance}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={halalEconomyCompliance}
                    onChange={(e) => setHalalEconomyCompliance(Number(e.target.value))}
                    className="w-full accent-emerald-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Group 2: Jihad Jiwa Raga */}
              <div className="space-y-4 border-b border-slate-800 pb-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-sky-400 flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4" />
                    <span>Dimensi Jihad Jiwa Raga (Bin-Nafs)</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-sky-300 tabular-nums">
                    Skor: {simMetrics.jiwaRagaScore}/100
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Waktu Khidmat Sosial / Lingkungan / Komunitas per Minggu:</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {weeklyKhidmatHours} Jam/mg
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    value={weeklyKhidmatHours}
                    onChange={(e) => setWeeklyKhidmatHours(Number(e.target.value))}
                    className="w-full accent-sky-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Keberanian Moral Menolak Suap &amp; Membela Kebenaran:</span>
                    <span className="font-mono font-bold text-sky-400 tabular-nums">
                      {integrityCourageScore}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={integrityCourageScore}
                    onChange={(e) => setIntegrityCourageScore(Number(e.target.value))}
                    className="w-full accent-sky-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Group 3: Jihad Ilmu & Peran Keulamaan */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-400 flex items-center gap-2">
                    <BookOpen className="w-4 h-4" />
                    <span>Dimensi Keilmuan &amp; Dakwah Digital (Bil-Lisan)</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                    Skor: {simMetrics.keilmuanScore}/100
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Jam Belajar, Kajian, &amp; Edukasi Anti-Hoaks per Minggu:</span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {knowledgeDakwahHours} Jam/mg
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="15"
                    value={knowledgeDakwahHours}
                    onChange={(e) => setKnowledgeDakwahHours(Number(e.target.value))}
                    className="w-full accent-amber-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                {/* Action Checklist */}
                <div className="pt-2 space-y-2">
                  <span className="text-xs font-bold text-slate-300 block">
                    Pakta Aksi Resolusi Harian (Pilih Komitmen Anda):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { id: 'ziswaf-rutin', label: 'Wakaf/Infaq rutin bulanan lewat kanal transparan' },
                      { id: 'anti-pungli-suap', label: 'Nol toleransi terhadap suap, pungli & gratifikasi' },
                      { id: 'dukung-umkm', label: 'Prioritaskan produk UMKM halal & bebas riba' },
                      { id: 'edukasi-masjid', label: 'Aktif hidupkan literasi & ekologi berbasis masjid/RT' },
                    ].map((chk) => {
                      const active = checkedCommitments.includes(chk.id);
                      return (
                        <button
                          key={chk.id}
                          onClick={() => toggleCommitment(chk.id)}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-all flex items-start gap-2 cursor-pointer ${
                            active
                              ? 'bg-emerald-950/60 border-emerald-500 text-emerald-100 font-semibold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              active ? 'text-emerald-400' : 'text-slate-600'
                            }`}
                          />
                          <span>{chk.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Output Projection Panel (5 cols) */}
            <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/60 border border-emerald-500/40 rounded-2xl p-6 space-y-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <span className="text-xs font-bold text-emerald-400 block">
                    Proyeksi Dampak Nyata (1 Tahun)
                  </span>
                  <h4 className="text-lg font-extrabold text-white mt-0.5">
                    {simMetrics.profileTitle}
                  </h4>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[11px] text-slate-400 block">Kesiapan</span>
                  <span className="text-2xl font-mono font-black text-emerald-400 tabular-nums">
                    {simMetrics.overallReadiness}%
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {simMetrics.profileGuidance}
              </p>

              {/* Quantitative Annual Impact */}
              <div className="grid grid-cols-1 gap-3">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Akumulasi Harta Terhimpun / Tahun
                    </span>
                    <span className="text-lg font-mono font-bold text-emerald-400 tabular-nums">
                      {formatRupiah(simMetrics.annualZiswafRp)}
                    </span>
                  </div>
                  <Coins className="w-6 h-6 text-emerald-500/60" />
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Setara Paket Pangan Dhuafa &amp; Yatim
                    </span>
                    <span className="text-lg font-mono font-bold text-amber-300 tabular-nums">
                      {simMetrics.foodPackagesFunded} Paket Keluarga
                    </span>
                  </div>
                  <Users className="w-6 h-6 text-amber-500/60" />
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      Total Dedikasi Jiwa Raga &amp; Ilmu / Tahun
                    </span>
                    <span className="text-lg font-mono font-bold text-sky-300 tabular-nums">
                      {simMetrics.annualKhidmatHours} Jam Khidmat
                    </span>
                  </div>
                  <Award className="w-6 h-6 text-sky-500/60" />
                </div>
              </div>

              {/* Action CTA linking to Transparency */}
              {onNavigateToTab && (
                <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                  <button
                    onClick={() => onNavigateToTab('transparansi')}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Pantau Penyaluran Transparan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onNavigateToTab('community-dev')}
                    className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Aksi Tingkat RT/RW
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResolusiJihadUlamaView;
