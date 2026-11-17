export interface IslamicQuote {
  id: string;
  arabic: string;
  translation: string;
  source: string;
  theme: 'Adab & Akhlak' | 'Sholat & Ibadah' | 'Birrul Walidain' | 'Menuntut Ilmu' | 'Kejujuran & Amanah' | 'Kebersihan & Kerapihan' | 'Sabar & Syukur';
  lesson: string;
}

export const ISLAMIC_QUOTES: IslamicQuote[] = [
  {
    id: 'quote-1',
    arabic: 'إِنَّمَا بُعِثْتُ لِأُتَمِّمَ صَالِحَ الْأَخْلَاقِ',
    translation: '“Sesungguhnya aku diutus hanya untuk menyempurnakan kesalehan akhlak.”',
    source: 'HR. Ahmad & Al-Bukhari (Al-Adab Al-Mufrad no. 273)',
    theme: 'Adab & Akhlak',
    lesson: 'Akhlak mulia dan adab islami adalah inti risalah Rasulullah SAW yang harus tampak dalam pergaulan sehari-hari di sekolah dan rumah.',
  },
  {
    id: 'quote-2',
    arabic: 'وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوٓا۟ إِلَّآ إِيَّاهُ وَبِٱلْوَٰلِدَيْنِ إِحْسَٰنًا',
    translation: '“Dan Tuhanmu telah memerintahkan agar kamu jangan menyembah selain Dia dan hendaklah berbuat baik kepada ibu bapak.”',
    source: 'QS. Al-Isra\': 23',
    theme: 'Birrul Walidain',
    lesson: 'Berbakti kepada orang tua dengan mendoakan, mencium tangan, serta mematuhi nasihat mereka adalah jalan keberkahan hidup.',
  },
  {
    id: 'quote-3',
    arabic: 'إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا',
    translation: '“Sesungguhnya shalat itu adalah fardhu yang ditentukan waktunya atas orang-orang yang beriman.”',
    source: 'QS. An-Nisa\': 103',
    theme: 'Sholat & Ibadah',
    lesson: 'Menjaga sholat fardhu di awal waktu secara berjamaah melatih kedisiplinan dan menjaga hubungan utama dengan Allah SWT.',
  },
  {
    id: 'quote-4',
    arabic: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    translation: '“Barang siapa menempuh jalan untuk menuntut ilmu, maka Allah akan memudahkan baginya jalan menuju surga.”',
    source: 'HR. Muslim no. 2699',
    theme: 'Menuntut Ilmu',
    lesson: 'Setiap langkah belajar, mencatat, dan menghafal Al-Qur\'an merupakan investasi amal jariyah menuju ridha dan surga Allah.',
  },
  {
    id: 'quote-5',
    arabic: 'عَلَيْكُمْ بِالصِّدْقِ فَإِنَّ الصِّدْقَ يَهْدِي إِلَى الْبِرِّ وَإِنَّ الْبِرَّ يَهْدِي إِلَى الْجَنَّةِ',
    translation: '“Hendaklah kalian senantiasa bersikap jujur, karena kejujuran membimbing kepada kebaikan dan kebaikan membimbing ke surga.”',
    source: 'HR. Bukhari no. 6094 & Muslim no. 2607',
    theme: 'Kejujuran & Amanah',
    lesson: 'Kejujuran dalam belajar, berbicara, dan mengisi checklist amalan harian melahirkan ketenangan jiwa dan kemuliaan derajat.',
  },
  {
    id: 'quote-6',
    arabic: 'لَا يَدْخُلُ الْجَنَّةَ مَنْ كَانَ فِي قَلْبِهِ مِثْقَالُ ذَرَّةٍ مِنْ كِبْرٍ',
    translation: '“Tidak akan masuk surga orang yang di dalam hatinya ada kesombongan seberat biji zarrah.”',
    source: 'HR. Muslim no. 91',
    theme: 'Adab & Akhlak',
    lesson: 'Tawadhu\' (rendah hati) kepada guru, teman, dan siapapun adalah hiasan paling indah bagi seorang santri Al Azhar.',
  },
  {
    id: 'quote-7',
    arabic: 'الطَّهُورُ شَطْرُ الْإِيمَانِ',
    translation: '“Kesucian dan kebersihan itu adalah sebagian dari iman.”',
    source: 'HR. Muslim no. 223',
    theme: 'Kebersihan & Kerapihan',
    lesson: 'Menjaga kebersihan diri, kerapihan seragam, tempat sholat, dan kelas merupakan wujud nyata keimanan seorang mukmin.',
  },
  {
    id: 'quote-8',
    arabic: 'تَبَسُّمُكَ فِي وَجْهِ أَخِيكَ لَكَ صَدَقَةٌ',
    translation: '“Senyummu di hadapan saudaramu adalah sedekah bagimu.”',
    source: 'HR. At-Tirmidzi no. 1956 (Shahih)',
    theme: 'Adab & Akhlak',
    lesson: 'Budaya 5S (Senyum, Salam, Sapa, Sopan, Santun) menebarkan kasih sayang dan bernilai pahala sedekah di sisi Allah SWT.',
  },
  {
    id: 'quote-9',
    arabic: 'أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ',
    translation: '“Amalan yang paling dicintai Allah adalah amalan yang konsisten (istiqomah) walaupun sedikit.”',
    source: 'HR. Bukhari no. 6464 & Muslim no. 782',
    theme: 'Sholat & Ibadah',
    lesson: 'Istiqomah membaca 1 lembar Al-Qur\'an, sholat dhuha 2 rakaat, dan dzikir harian jauh lebih dicintai dibanding amal banyak yang terputus.',
  },
  {
    id: 'quote-10',
    arabic: 'رِضَا الرَّبِّ فِي رِضَا الْوَالِدَيْنِ، وَسَخَطُ الرَّبِّ فِي سَخَطِ الْوَالِدَيْنِ',
    translation: '“Ridha Allah tergantung pada ridha kedua orang tua, dan murka Allah tergantung pada murka kedua orang tua.”',
    source: 'HR. At-Tirmidzi no. 1899 (Hasan Shahih)',
    theme: 'Birrul Walidain',
    lesson: 'Keberhasilan dan kemudahan belajar anak bermula dari keridhaan, doa tulus, dan senyuman kedua orang tua di rumah.',
  },
  {
    id: 'quote-11',
    arabic: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    translation: '“Sebaik-baik kalian adalah orang yang belajar Al-Qur\'an dan mengajarkannya.”',
    source: 'HR. Al-Bukhari no. 5027',
    theme: 'Menuntut Ilmu',
    lesson: 'Menjaga hafalan, membagusi tajwid, serta mengamalkan Al-Qur\'an menjadikan kita insan terbaik umat ini.',
  },
  {
    id: 'quote-12',
    arabic: 'لَا يَحِلُّ لِمُسْلِمٍ أَنْ يَهْجُرَ أَخَاهُ فَوْقَ ثَلَاثِ لَيَالٍ',
    translation: '“Tidak halal bagi seorang muslim mendiamkan saudaranya lebih dari tiga malam.”',
    source: 'HR. Al-Bukhari no. 6077 & Muslim no. 2560',
    theme: 'Adab & Akhlak',
    lesson: 'Saling memaafkan, menjaga ukhuwah islamiyah, dan tidak menyimpan dendam menjaga keberkahan lingkungan sekolah.',
  },
  {
    id: 'quote-13',
    arabic: 'يَا غُلَامُ، سَمِّ اللَّهَ، وَكُلْ بِيَمِينِكَ، وَكُلْ مِمَّا يَلِيكَ',
    translation: '“Wahai anak muda, sebutlah nama Allah (bacalah Bismillah), makanlah dengan tangan kananmu, dan makanlah makanan yang dekat denganmu.”',
    source: 'HR. Al-Bukhari no. 5376 & Muslim no. 2022',
    theme: 'Adab & Akhlak',
    lesson: 'Adab makan dan minum sesuai sunnah dengan duduk, menggunakan tangan kanan, serta mengucap syukur menjaga adab santri mulia.',
  },
  {
    id: 'quote-14',
    arabic: 'وَٱصْبِرْ عَلَىٰ مَآ أَصَابَكَ ۖ إِنَّ ذَٰلِكَ مِنْ عَزْمِ ٱلْأُمُورِ',
    translation: '“Dan bersabarlah terhadap apa yang menimpamu, sesungguhnya yang demikian itu termasuk hal-hal yang diutamakan.”',
    source: 'QS. Luqman: 17',
    theme: 'Sabar & Syukur',
    lesson: 'Kesabaran saat menghadapi ujian pelajaran, kelelahan menghafal, dan tantangan kedisiplinan akan berbuah manis.',
  },
  {
    id: 'quote-15',
    arabic: 'مَنْ لَا يَرْحَمِ النَّاسَ لَا يَرْحَمْهُ اللَّهُ',
    translation: '“Barang siapa yang tidak menyayangi sesama manusia, maka Allah tidak akan menyayanginya.”',
    source: 'HR. Al-Bukhari no. 7376 & Muslim no. 2319',
    theme: 'Adab & Akhlak',
    lesson: 'Kasih sayang kepada adik kelas, teman sebaya, dan rasa hormat kepada kakak kelas adalah pondasi sekolah yang aman dan damai.',
  },
  {
    id: 'quote-16',
    arabic: 'مَنْ غَشَّنَا فَلَيْسَ مِنَّا',
    translation: '“Barang siapa yang berbuat curang kepada kami, maka ia bukan termasuk golongan kami.”',
    source: 'HR. Muslim no. 101',
    theme: 'Kejujuran & Amanah',
    lesson: 'Hindari kecurangan saat ujian sholat, kuis kelas, maupun pengisian lembar amalan. Integritas adalah harga mati santri.',
  },
  {
    id: 'quote-17',
    arabic: 'لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ ۖ وَلَئِن كَفَرْتُمْ إِنَّ عَذَابِى لَشَدِيدٌ',
    translation: '“Sesungguhnya jika kamu bersyukur, niscaya Aku akan menambah (nikmat) kepadamu, tetapi jika kamu mengingkari (nikmat-Ku), maka pasti azab-Ku sangat berat.”',
    source: 'QS. Ibrahim: 7',
    theme: 'Sabar & Syukur',
    lesson: 'Syukuri nikmat kesehatan, orang tua yang peduli, guru yang tulus membimbing, dan kesempatan menuntut ilmu di Al Azhar.',
  },
  {
    id: 'quote-18',
    arabic: 'الصَّلَاةُ نُورٌ، وَالصَّدَقَةُ بُرْهَانٌ، وَالصَّبْرُ ضِيَاءٌ',
    translation: '“Sholat itu adalah cahaya, sedekah itu adalah bukti, dan sabar itu adalah sinar yang menerangi.”',
    source: 'HR. Muslim no. 223',
    theme: 'Sholat & Ibadah',
    lesson: 'Sholat memancarkan nurani yang bersih di wajah dan perilaku hamba, membimbing kita dari perbuatan keji dan munkar.',
  },
  {
    id: 'quote-19',
    arabic: 'إِنَّ اللَّهَ يُحِبُّ إِذَا عَمِلَ أَحَدُكُمْ عَمَلًا أَنْ يُتْقِنَهُ',
    translation: '“Sesungguhnya Allah menyukai seseorang yang apabila mengerjakan sesuatu pekerjaan, ia melakukannya secara itqan (profesional & sungguh-sungguh).”',
    source: 'HR. Al-Baihaqi dalam Syu\'abul Iman no. 4931',
    theme: 'Menuntut Ilmu',
    lesson: 'Kerjakan tugas sekolah, setoran hafalan, dan pembiasaan adab dengan kesungguhan terbaik, bukan sekadar menggugurkan kewajiban.',
  },
  {
    id: 'quote-20',
    arabic: 'الْمُؤْمِنُ الْقَوِيُّ خَيْرٌ وَأَحَبُّ إِلَى اللَّهِ مِنَ الْمُؤْمِنِ الضَّعِيفِ وَفِي كُلٍّ خَيْرٌ',
    translation: '“Mukmin yang kuat lebih baik dan lebih dicintai oleh Allah daripada mukmin yang lemah, namun pada keduanya ada kebaikan.”',
    source: 'HR. Muslim no. 2664',
    theme: 'Adab & Akhlak',
    lesson: 'Kuatkan iman, fisik yang bugar, akhlak yang tangguh, dan semangat pantang menyerah dalam menggapai cita-cita mulia.',
  },
];

/**
 * Returns a deterministic quote for the given date (day of year).
 * Refreshes naturally every morning at 00:00.
 */
export function getDailyIslamicQuote(dateInput?: Date | string): IslamicQuote {
  const d = dateInput
    ? typeof dateInput === 'string'
      ? new Date(dateInput)
      : dateInput
    : new Date();

  // Day of year calculation: 1 to 366
  const start = new Date(d.getFullYear(), 0, 0);
  const diff = d.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  const dayOfYear = Math.floor(diff / oneDay);

  const index = Math.abs(dayOfYear) % ISLAMIC_QUOTES.length;
  return ISLAMIC_QUOTES[index];
}

/**
 * Get quote by index (for previewing / shuffling)
 */
export function getQuoteByIndex(index: number): IslamicQuote {
  const safeIndex = ((index % ISLAMIC_QUOTES.length) + ISLAMIC_QUOTES.length) % ISLAMIC_QUOTES.length;
  return ISLAMIC_QUOTES[safeIndex];
}
