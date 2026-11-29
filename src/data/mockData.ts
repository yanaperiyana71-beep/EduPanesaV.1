/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Subject, Student, Badge, TeacherAccount } from '../types';

export const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'ipa',
    code: 'IPA',
    name: 'Ilmu Pengetahuan Alam (IPA)',
    category: 'Sains & Teknologi',
    icon: 'Atom',
    themeColor: 'emerald',
    description: 'Penyelidikan ilmiah, klasifikasi makhluk hidup, zat dan perubahannya, serta tata surya.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Yana Periyana, S.Pd., M.Si.',
    teacherEmail: 'yanaperiyana71@guru.smp.belajar.id',
    tpList: [
      {
        id: 'ipa-tp-1',
        subjectId: 'ipa',
        code: 'TP 1.1',
        title: 'Hakikat Ilmu Sains & Metode Ilmiah',
        cpSummary: 'Peserta didik memahami proses penyelidikan ilmiah, variabel percobaan, dan keselamatan kerja di laboratorium.',
        semester: 1,
        description: 'Membahas langkah-langkah metode ilmiah: merumuskan masalah, hipotesis, merancang eksperimen terkontrol, serta analisis data saintifik.',
        videoUrl: 'https://www.youtube.com/watch?v=qAJ8if4320c',
        videoTitle: 'Video Panduan: Langkah Metode Ilmiah & Keselamatan Laboratorium',
        images: [
          {
            id: 'img-ipa-1',
            url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80',
            title: 'Peralatan dan Simbol Bahaya di Laboratorium IPA',
            caption: 'Pengenalan simbol bahaya bahan kimia korosif, mudah meledak, dan teknik penggunaan tabung reaksi yang benar.'
          },
          {
            id: 'img-ipa-2',
            url: 'https://images.unsplash.com/photo-1507668077129-56e32842fceb?auto=format&fit=crop&w=1200&q=80',
            title: 'Alur Sistematis 6 Tahap Metode Ilmiah',
            caption: 'Diagram alur: Observasi -> Hipotesis -> Variabel Bebas/Terikat -> Eksperimen -> Analisis Data -> Kesimpulan.'
          }
        ],
        driveResources: [
          {
            id: 'dr-ipa-1',
            title: 'Modul Ajar TP 1.1 - Hakikat Sains & Metode Ilmiah (PDF)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleDocumentHakikatSains/preview',
            fileType: 'pdf',
            description: 'Modul ajar lengkap Kurikulum Merdeka dilengkapi lembar kerja eksperimen mandiri.',
            sizeInfo: '2.4 MB'
          },
          {
            id: 'dr-ipa-2',
            title: 'Slide Presentasi Interaktif Guru (Google Slides)',
            driveUrl: 'https://docs.google.com/presentation/d/1XexamplePresentationSains/embed',
            fileType: 'slide',
            description: 'Presentasi materi tayang untuk proyektor kelas atau belajar mandiri siswa.',
            sizeInfo: '18 Slides'
          },
          {
            id: 'dr-ipa-3',
            title: 'Lembar Kerja Peserta Didik (LKPD Percobaan)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleLKPDMetodeIlmiah/preview',
            fileType: 'doc',
            description: 'Format lembar kerja laporan pengamatan variabel percobaan.',
            sizeInfo: 'Google Docs'
          }
        ],
        keyPoints: [
          'Metode ilmiah adalah pendekatan sistematis untuk memecahkan fenomena alam.',
          'Variabel bebas diubah oleh peneliti, variabel terikat yang diukur, variabel kontrol dibuat konstan.',
          'Keselamatan kerja di lab meliputi APD, pemahaman simbol piktogram bahan kimia, dan penanganan darurat.'
        ],
        flashcards: [
          {
            id: 'fc-ipa-1',
            front: 'Apa perbedaan Variabel Bebas dan Variabel Terikat?',
            back: 'Variabel bebas adalah faktor yang sengaja diubah/dimanipulasi. Variabel terikat adalah respons atau hasil yang diukur.',
            hint: 'Faktor pemicu vs faktor hasil ukur.'
          },
          {
            id: 'fc-ipa-2',
            front: 'Apa fungsi utama pembuatan Hipotesis?',
            back: 'Hipotesis adalah dugaan atau jawaban sementara terhadap rumusan masalah yang harus diuji melalui eksperimen empiris.',
            hint: 'Jawaban sementara sebelum uji lab.'
          },
          {
            id: 'fc-ipa-3',
            front: 'Mengapa tabung reaksi tidak boleh diarahkan ke wajah saat dipanaskan?',
            back: 'Untuk mencegah semburan zat mendidih atau uap beracun mengenai mata atau wajah praktikan.',
            hint: 'Protokol keselamatan kerja lab.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-ipa-1',
            question: 'Dalam percobaan pengaruh intensitas cahaya terhadap pertumbuhan kecambah, yang merupakan variabel kontrol adalah...',
            options: [
              'Intensitas cahaya matahari',
              'Tinggi batang kecambah',
              'Jenis biji dan volume air penyiraman',
              'Warna daun kecambah'
            ],
            correctAnswerIndex: 2,
            explanation: 'Variabel kontrol adalah faktor yang dibuat sama agar tidak memengaruhi hasil. Jenis biji dan volume air harus konstan.',
            points: 25
          },
          {
            id: 'q-ipa-2',
            question: 'Simbol piktogram bergambar api menyala di atas garis horizontal menandakan bahwa zat tersebut...',
            options: [
              'Mudah meledak (Explosive)',
              'Mudah terbakar (Flammable)',
              'Korosif terhadap kulit',
              'Beracun bagi pernapasan'
            ],
            correctAnswerIndex: 1,
            explanation: 'Simbol kobaran api menandakan bahan Flammable (mudah terbakar bila terkena panas atau percikan).',
            points: 25
          },
          {
            id: 'q-ipa-3',
            question: 'Urutan tahapan metode ilmiah yang paling tepat adalah...',
            options: [
              'Hipotesis -> Masalah -> Eksperimen -> Kesimpulan',
              'Masalah -> Observasi -> Hipotesis -> Eksperimen -> Kesimpulan',
              'Eksperimen -> Hipotesis -> Masalah -> Analisis',
              'Observasi -> Kesimpulan -> Hipotesis -> Eksperimen'
            ],
            correctAnswerIndex: 1,
            explanation: 'Proses ilmiah diawali identifikasi masalah dan observasi, merumuskan hipotesis, melakukan eksperimen, lalu menarik kesimpulan.',
            points: 25
          },
          {
            id: 'q-ipa-4',
            question: 'Bila data eksperimen tidak mendukung hipotesis awal, tindakan ilmiah yang benar adalah...',
            options: [
              'Mengubah data agar sesuai hipotesis',
              'Membuang seluruh hasil penelitian',
              'Menganalisis penyebabnya dan merevisi hipotesis secara jujur',
              'Menyalahkan alat ukur laboratorium'
            ],
            correctAnswerIndex: 2,
            explanation: 'Integritas saintifik mewajibkan peneliti mencatat data apa adanya dan merevisi hipotesis bila tidak terbukti.',
            points: 25
          }
        ]
      },
      {
        id: 'ipa-tp-2',
        subjectId: 'ipa',
        code: 'TP 1.2',
        title: 'Sistem Organisasi Kehidupan: Sel hingga Organisme',
        cpSummary: 'Peserta didik dapat mengidentifikasi struktur sel hewan dan tumbuhan serta hierarki organisasi kehidupan.',
        semester: 1,
        description: 'Studi mendalam perbandingan organel sel tumbuhan dan hewan, diferensiasi jaringan, organ, sistem organ pada makhluk hidup.',
        videoUrl: 'https://www.youtube.com/watch?v=URUJD5NEXC8',
        videoTitle: 'Animasi 3D: Perbandingan Sel Hewan dan Sel Tumbuhan',
        images: [
          {
            id: 'img-ipa-3',
            url: 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?auto=format&fit=crop&w=1200&q=80',
            title: 'Struktur Mikroskopis Sel Tumbuhan & Dinding Sel',
            caption: 'Tampak kloroplas hijau, vakuola besar, dan dinding sel selulosa yang memberi kekakuan struktural.'
          }
        ],
        driveResources: [
          {
            id: 'dr-ipa-4',
            title: 'Bahan Bacaan & Atlas Mikroskopi Sel (Google Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleAtlasSel/preview',
            fileType: 'pdf',
            description: 'Gambar mikroskop preparat sel bawang merah dan epitel pipi manusia.',
            sizeInfo: '3.1 MB'
          }
        ],
        keyPoints: [
          'Sel adalah unit struktural dan fungsional terkecil kehidupan.',
          'Sel tumbuhan memiliki dinding sel dan kloroplas; sel hewan tidak memiliki dinding sel.',
          'Hierarki: Sel -> Jaringan -> Organ -> Sistem Organ -> Organisme.'
        ],
        flashcards: [
          {
            id: 'fc-ipa-4',
            front: 'Organel apa yang berperan sebagai "pembangkit tenaga" (ATP) sel?',
            back: 'Mitokondria, tempat berlangsungnya respirasi seluler untuk menghasilkan energi kimia ATP.',
            hint: 'The powerhouse of the cell.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-ipa-5',
            question: 'Organel yang hanya terdapat pada sel tumbuhan dan berfungsi untuk fotosintesis adalah...',
            options: ['Ribosom', 'Kloroplas', 'Lisosom', 'Sentrosom'],
            correctAnswerIndex: 1,
            explanation: 'Kloroplas mengandung pigmen klorofil yang menangkap energi cahaya matahari untuk proses fotosintesis.',
            points: 50
          },
          {
            id: 'q-ipa-6',
            question: 'Tingkatan organisasi kehidupan tepat setelah jaringan adalah...',
            options: ['Sistem Organ', 'Organ', 'Sel', 'Populasi'],
            correctAnswerIndex: 1,
            explanation: 'Kumpulan beberapa jaringan yang bekerja sama menjalankan fungsi spesifik membentuk Organ (seperti jantung, daun).',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'matematika',
    code: 'MTK',
    name: 'Matematika',
    category: 'Sains & Teknologi',
    icon: 'Calculator',
    themeColor: 'blue',
    description: 'Bilangan rasional, bentuk aljabar, persamaan linier, relasi fungsi, dan geometri bangun ruang.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Drs. Hendra Gunawan',
    teacherEmail: 'hendra.gunawan@guru.smp.belajar.id',
    tpList: [
      {
        id: 'mtk-tp-1',
        subjectId: 'matematika',
        code: 'TP 1.1',
        title: 'Operasi Bentuk Aljabar & Pemodelan Masalah Nyata',
        cpSummary: 'Peserta didik mampu mengidentifikasi suku sejenis, menyederhanakan ekspresi aljabar, dan memodelkan masalah kontekstual.',
        semester: 1,
        description: 'Membahas variabel, koefisien, konstanta, operasi penjumlahan, pengurangan, perkalian suku aljabar serta aplikasi dalam penghitungan biaya dan luas.',
        videoUrl: 'https://www.youtube.com/watch?v=NybHckSEQBI',
        videoTitle: 'Konsep Dasar Aljabar untuk Pemula & Contoh Soal Cerita',
        images: [
          {
            id: 'img-mtk-1',
            url: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1200&q=80',
            title: 'Visualisasi Geometris Perkalian Suku Aljabar',
            caption: 'Model luas persegi panjang untuk mengilustrasikan (a + b)(c + d) = ac + ad + bc + bd.'
          }
        ],
        driveResources: [
          {
            id: 'dr-mtk-1',
            title: 'Buku Saku Rumus & Latihan Aljabar Mandiri (Google Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleMatematikaAljabar/preview',
            fileType: 'pdf',
            description: 'Panduan lengkap rumus cepat dan 50 soal latihan bertingkat.',
            sizeInfo: '1.8 MB'
          },
          {
            id: 'dr-mtk-2',
            title: 'Slide Pembahasan Aljabar Kontekstual (Google Slides)',
            driveUrl: 'https://docs.google.com/presentation/d/1XexampleAljabarSlides/embed',
            fileType: 'slide',
            description: 'Slide interaktif dengan animasi pemodelan belanja pasar ke bentuk aljabar.',
            sizeInfo: '14 Slides'
          }
        ],
        keyPoints: [
          'Bentuk 3x + 5: 3 adalah koefisien, x adalah variabel, dan 5 adalah konstanta.',
          'Penjumlahan dan pengurangan hanya dapat dilakukan pada suku-suku yang sejenis.',
          'Gunakan sifat distributif untuk perkalian suku banyak: a(b + c) = ab + ac.'
        ],
        flashcards: [
          {
            id: 'fc-mtk-1',
            front: 'Sederhanakan ekspresi: 4x + 7y - 2x + 3y',
            back: 'Hasilnya adalah 2x + 10y (gabungkan suku sejenis 4x - 2x = 2x, dan 7y + 3y = 10y).',
            hint: 'Kumpulkan suku dengan variabel yang sama.'
          },
          {
            id: 'fc-mtk-2',
            front: 'Berapakah hasil dari (x + 3)(x - 3)?',
            back: 'x² - 9 (Bentuk selisih dua kuadrat: (a + b)(a - b) = a² - b²).',
            hint: 'Perhatikan tanda tambah dan kurang.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-mtk-1',
            question: 'Hasil penyederhanaan dari bentuk 5a - 3b + 2a + 8b adalah...',
            options: ['7a + 5b', '7a - 11b', '3a + 5b', '10a + 5b'],
            correctAnswerIndex: 0,
            explanation: 'Gabungkan suku variabel a: 5a + 2a = 7a. Gabungkan suku b: -3b + 8b = +5b. Jadi 7a + 5b.',
            points: 30
          },
          {
            id: 'q-mtk-2',
            question: 'Jika x = 4 dan y = -2, nilai dari 3x² - 2y adalah...',
            options: ['44', '52', '40', '50'],
            correctAnswerIndex: 1,
            explanation: '3(4)² - 2(-2) = 3(16) - (-4) = 48 + 4 = 52.',
            points: 35
          },
          {
            id: 'q-mtk-3',
            question: 'Harga 2 buku dan 3 pensil adalah Rp17.000. Jika harga 1 buku = b dan 1 pensil = p, model matematikanya adalah...',
            options: ['2b + 3p = 17.000', '3b + 2p = 17.000', '5(b + p) = 17.000', '2b - 3p = 17.000'],
            correctAnswerIndex: 0,
            explanation: '2 buku dinyatakan 2b dan 3 pensil dinyatakan 3p, dijumlahkan sama dengan 17.000.',
            points: 35
          }
        ]
      }
    ]
  },
  {
    id: 'bahasa-indonesia',
    code: 'BINDO',
    name: 'Bahasa Indonesia',
    category: 'Sosial & Humaniora',
    icon: 'BookOpen',
    themeColor: 'amber',
    description: 'Literasi kritis, analisis teks eksposisi, teks prosedur, karya sastra puisi, dan pidato persuasif.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Nurul Hidayati, M.Pd.',
    teacherEmail: 'nurul.hidayati@guru.smp.belajar.id',
    tpList: [
      {
        id: 'bindo-tp-1',
        subjectId: 'bahasa-indonesia',
        code: 'TP 1.1',
        title: 'Menganalisis Struktur & Kaidah Teks Laporan Hasil Observasi (LHO)',
        cpSummary: 'Peserta didik mampu menganalisis gagasan pokok, struktur pernyataan umum, deskripsi bagian, dan kebahasaan teks LHO.',
        semester: 1,
        description: 'Mempelajari cara menyusun laporan ilmiah berbasis fakta faktual, kaidah kalimat definisi, dan verba relasional.',
        videoUrl: 'https://www.youtube.com/watch?v=F3_8T1F2i-k',
        videoTitle: 'Struktur dan Ciri Kebahasaan Teks Laporan Hasil Observasi',
        images: [
          {
            id: 'img-bindo-1',
            url: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80',
            title: 'Kerangka Penulisan Teks LHO Faktual',
            caption: 'Komposisi: Pernyataan Umum (Klasifikasi) -> Deskripsi Bagian -> Deskripsi Manfaat/Simpulan.'
          }
        ],
        driveResources: [
          {
            id: 'dr-bindo-1',
            title: 'Kumpulan Contoh Teks LHO & Instrumen Penilaian (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleTeksLHO/preview',
            fileType: 'doc',
            description: 'Dilengkapi rubrik asesmen autentik penulisan observasi lingkungan sekolah.',
            sizeInfo: '1.2 MB'
          }
        ],
        keyPoints: [
          'Teks LHO bersifat objektif, faktual, dan tidak memasukkan opini subjektif penulis.',
          'Struktur pokok: Pernyataan umum (definisi), Deskripsi bagian, Deskripsi manfaat.',
          'Ciri bahasa: Memakai verba relasional (adalah, merupakan), istilah teknis/ilmiah, dan kalimat simpleks/kompleks.'
        ],
        flashcards: [
          {
            id: 'fc-bindo-1',
            front: 'Apa perbedaan mendasar antara teks deskripsi dan teks LHO?',
            back: 'Teks deskripsi menggambarkan objek secara spesifik dan subjektif/emosional. Teks LHO menggambarkan objek secara umum dan objektif berbasis fakta ilmiah.',
            hint: 'Subjektif personal vs Objektif ilmiah.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-bindo-1',
            question: '"Komodo (Varanus komodoensis) adalah spesies kadal terbesar di dunia yang mendiami pulau-pulau di NTT." Kalimat ini termasuk bagian...',
            options: ['Deskripsi bagian', 'Pernyataan umum / definisi', 'Deskripsi manfaat', 'Penutup rekomendasi'],
            correctAnswerIndex: 1,
            explanation: 'Kalimat tersebut memuat definisi umum ("adalah spesies kadal terbesar...") yang mengawali teks laporan.',
            points: 50
          },
          {
            id: 'q-bindo-2',
            question: 'Ciri utama informasi dalam teks laporan hasil observasi adalah bersifat...',
            options: ['Fiktif dan imajinatif', 'Subjektif sesuai perasaan', 'Faktual dan objektif', 'Mengandung bujukan komersial'],
            correctAnswerIndex: 2,
            explanation: 'Teks LHO harus berdasarkan fakta nyata hasil pengamatan tanpa rekayasa opini subjektif.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'bahasa-inggris',
    code: 'BING',
    name: 'Bahasa Inggris',
    category: 'Sosial & Humaniora',
    icon: 'Languages',
    themeColor: 'indigo',
    description: 'Descriptive text, recount text, narrative storytelling, and interpersonal communication.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Sarah Jenkins, B.Ed.',
    teacherEmail: 'sarah.jenkins@guru.smp.belajar.id',
    tpList: [
      {
        id: 'bing-tp-1',
        subjectId: 'bahasa-inggris',
        code: 'TP 1.1',
        title: 'Describing People, Places, and Things using Adjectives',
        cpSummary: 'Students are able to produce spoken and written descriptive texts with accurate adjectives and simple present tense.',
        semester: 1,
        description: 'Focuses on identification and description structures, adjective orders, and vivid sensory vocabulary.',
        videoUrl: 'https://www.youtube.com/watch?v=F3S0w0b_N9g',
        videoTitle: 'Mastering Descriptive Text: Structure, Language Features & Examples',
        images: [
          {
            id: 'img-bing-1',
            url: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1200&q=80',
            title: 'Adjective Order & Vocabulary Chart',
            caption: 'Opinion -> Size -> Age -> Shape -> Color -> Origin -> Material -> Purpose.'
          }
        ],
        driveResources: [
          {
            id: 'dr-bing-1',
            title: 'Descriptive Text Worksheets & Audio Transcripts (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleEnglishDescriptive/preview',
            fileType: 'pdf',
            description: 'Vocabulary bank of 100 useful adjectives with sentence builders.',
            sizeInfo: '1.5 MB'
          }
        ],
        keyPoints: [
          'Generic structure: Identification (introducing subject) and Description (details of qualities).',
          'Tense used: Simple Present Tense (S + V1/s/es or S + is/am/are + Adj).',
          'Action verbs and linking verbs are commonly used.'
        ],
        flashcards: [
          {
            id: 'fc-bing-1',
            front: 'What is the correct order: "A (wooden / brown / beautiful) table"?',
            back: '"A beautiful brown wooden table" (Opinion: beautiful, Color: brown, Material: wooden).',
            hint: 'Opinion comes before color and material.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-bing-1',
            question: '"Borobudur is a majestic Buddhist temple located in Magelang, Central Java." This sentence belongs to the...',
            options: ['Identification', 'Reorientation', 'Resolution', 'Steps'],
            correctAnswerIndex: 0,
            explanation: 'The sentence introduces and identifies what object is going to be described.',
            points: 50
          },
          {
            id: 'q-bing-2',
            question: 'Which sentence correctly uses the Simple Present Tense?',
            options: [
              'She have two brown cats.',
              'He walks to school every morning.',
              'They is studying in the library.',
              'The cat sleeping under the table.'
            ],
            correctAnswerIndex: 1,
            explanation: '"He walks to school every morning" follows the subject-verb agreement rule for third-person singular (He + V-s).',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'informatika',
    code: 'INF',
    name: 'Informatika',
    category: 'Sains & Teknologi',
    icon: 'Cpu',
    themeColor: 'purple',
    description: 'Berpikir komputasional, algoritma & logika pemrograman visual, literasi digital, dan jaringan komputer.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Bambang Setyawan, S.Kom., M.T.',
    teacherEmail: 'bambang.setyawan@guru.smp.belajar.id',
    tpList: [
      {
        id: 'inf-tp-1',
        subjectId: 'informatika',
        code: 'TP 1.1',
        title: 'Berpikir Komputasional: 4 Pilar Problem Solving',
        cpSummary: 'Peserta didik mampu menerapkan dekomposisi, pengenalan pola, abstraksi, dan perancangan algoritma pada persoalan sehari-hari.',
        semester: 1,
        description: 'Belajar menyelesaikan masalah kompleks dengan cara berpikir komputasi seperti software engineer profesional.',
        videoUrl: 'https://www.youtube.com/watch?v=mUXo-S7gkds',
        videoTitle: '4 Fondasi Computational Thinking dalam Kehidupan Sehari-hari',
        images: [
          {
            id: 'img-inf-1',
            url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
            title: 'Diagram 4 Pilar Berpikir Komputasional',
            caption: 'Dekomposisi (memecah masalah), Pattern Recognition (mencari kesamaan), Abstraksi (fokus pada hal esensial), Algoritma (langkah bertahap).'
          }
        ],
        driveResources: [
          {
            id: 'dr-inf-1',
            title: 'Modul Informatika: Logika Algoritma & Flowchart (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleInformatikaComputational/preview',
            fileType: 'slide',
            description: 'Slide materi interaktif dengan contoh simulasi flowchart dan game logika.',
            sizeInfo: '2.8 MB'
          }
        ],
        keyPoints: [
          'Dekomposisi: Memecah persoalan besar menjadi komponen-komponen yang lebih kecil dan mudah diselesaikan.',
          'Pengenalan Pola: Mengamati kemiripan atau tren dari masalah terdahulu untuk solusi efisien.',
          'Abstraksi: Menyaring informasi tidak relevan dan berfokus pada informasi inti.',
          'Algoritma: Menyusun langkah-langkah terurut yang logis untuk menyelesaikan tugas.'
        ],
        flashcards: [
          {
            id: 'fc-inf-1',
            front: 'Saat membuat aplikasi Google Maps, detail warna cat rumah diabaikan. Ini contoh pilar apa?',
            back: 'Abstraksi (mengabaikan informasi yang tidak penting bagi rute navigasi jalan).',
            hint: 'Fokus hanya pada informasi penting.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-inf-1',
            question: 'Ketika seorang koki memecah resep masakan tumpeng menjadi langkah memasak nasi, ayam, dan sambal, ia menerapkan...',
            options: ['Abstraksi', 'Dekomposisi', 'Algoritma greedy', 'Enkripsi data'],
            correctAnswerIndex: 1,
            explanation: 'Dekomposisi adalah teknik memecah masalah besar/rumit menjadi bagian-bagian kecil yang mandiri.',
            points: 50
          },
          {
            id: 'q-inf-2',
            question: 'Simbol flowchart berbentuk jajar genjang digunakan untuk menunjukkan...',
            options: ['Proses perhitungan', 'Keputusan / percabangan', 'Input atau Output data', 'Mulai dan Selesai (Terminator)'],
            correctAnswerIndex: 2,
            explanation: 'Jajar genjang merepresentasikan masukan (Input) atau keluaran (Output) data.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'pendidikan-pancasila',
    code: 'PPKN',
    name: 'Pendidikan Pancasila (PPKn)',
    category: 'Sosial & Humaniora',
    icon: 'Shield',
    themeColor: 'red',
    description: 'Nilai-nilai Pancasila, UUD NRI 1945, Bhinneka Tunggal Ika, dan komitmen Negara Kesatuan Republik Indonesia.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Dra. Sri Wahyuni',
    teacherEmail: 'sri.wahyuni@guru.smp.belajar.id',
    tpList: [
      {
        id: 'ppkn-tp-1',
        subjectId: 'pendidikan-pancasila',
        code: 'TP 1.1',
        title: 'Sejarah Perumusan & Penetapan Pancasila sebagai Dasar Negara',
        cpSummary: 'Peserta didik meneladani komitmen para pendiri bangsa dalam sidang BPUPKI dan PPKI serta mengamalkan nilai Pancasila.',
        semester: 1,
        description: 'Menganalisis dinamika perdebatan tokoh bangsa (Ir. Soekarno, Moh. Yamin, Mr. Soepomo) dan semangat Piagam Jakarta.',
        videoUrl: 'https://www.youtube.com/watch?v=kYJv9cK6QkI',
        videoTitle: 'Dokumenter: Perumusan Pancasila & Sidang BPUPKI 1945',
        images: [
          {
            id: 'img-ppkn-1',
            url: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80',
            title: 'Monumen Nasional & Garuda Pancasila',
            caption: 'Lambang negara Garuda Pancasila dengan semboyan Bhinneka Tunggal Ika sebagai perekat keutuhan bangsa.'
          }
        ],
        driveResources: [
          {
            id: 'dr-ppkn-1',
            title: 'Modul Digital: Nilai Sejarah BPUPKI & PPKI (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexamplePPKnPancasila/preview',
            fileType: 'pdf',
            description: 'Ulasan kronologi 29 Mei - 18 Agustus 1945.',
            sizeInfo: '1.9 MB'
          }
        ],
        keyPoints: [
          'Sidang BPUPKI pertama (29 Mei - 1 Juni 1945) membahas rumusan dasar negara.',
          'Istilah Pancasila dicetuskan pertama kali oleh Ir. Soekarno pada tanggal 1 Juni 1945.',
          'Pancasila disahkan secara konstitusional oleh PPKI pada tanggal 18 Agustus 1945.'
        ],
        flashcards: [
          {
            id: 'fc-ppkn-1',
            front: 'Kapan Pancasila resmi disahkan sebagai dasar negara Indonesia?',
            back: '18 Agustus 1945 pada sidang pertama PPKI (bersamaan dengan pengesahan UUD 1945).',
            hint: 'Satu hari setelah Proklamasi Kemerdekaan.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-ppkn-1',
            question: 'Ketua Badan Penyelidik Usaha-usaha Persiapan Kemerdekaan Indonesia (BPUPKI) adalah...',
            options: ['Dr. K.R.T. Radjiman Wedyodiningrat', 'Ir. Soekarno', 'Drs. Mohammad Hatta', 'Mr. Achmad Soebardjo'],
            correctAnswerIndex: 0,
            explanation: 'Dr. K.R.T. Radjiman Wedyodiningrat memimpin sidang BPUPKI dalam merumuskan dasar negara.',
            points: 50
          },
          {
            id: 'q-ppkn-2',
            question: 'Perubahan sila pertama Piagam Jakarta menjadi "Ketuhanan Yang Maha Esa" mencerminkan nilai luhur para pendiri bangsa yaitu...',
            options: [
              'Toleransi demi persatuan dan kesatuan bangsa',
              'Dominasi kelompok tertentu',
              'Ketergesa-gesa dalam mengambil keputusan',
              'Pengaruh intervensi negara asing'
            ],
            correctAnswerIndex: 0,
            explanation: 'Sikap kebesaran hati para tokoh bangsa mengutamakan persatuan seluruh rakyat dari berbagai latar belakang keyakinan.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'ilmu-pengetahuan-sosial',
    code: 'IPS',
    name: 'Ilmu Pengetahuan Sosial (IPS)',
    category: 'Sosial & Humaniora',
    icon: 'Globe',
    themeColor: 'teal',
    description: 'Letak geografis Indonesia, dinamika penduduk, interaksi sosial budaya, sejarah nusantara, dan ekonomi.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Aris Munandar, S.Pd.',
    teacherEmail: 'aris.munandar@guru.smp.belajar.id',
    tpList: [
      {
        id: 'ips-tp-1',
        subjectId: 'ilmu-pengetahuan-sosial',
        code: 'TP 1.1',
        title: 'Kondisi Geografis Indonesia & Potensi Sumber Daya Alam',
        cpSummary: 'Peserta didik memahami pengaruh letak astronomis, geografis, dan geologis terhadap iklim serta keanekaragaman hayati.',
        semester: 1,
        description: 'Menganalisis posisi strategis silang Indonesia antara dua benua dan dua samudera serta zona Ring of Fire.',
        videoUrl: 'https://www.youtube.com/watch?v=0kF5T4FzYlY',
        videoTitle: 'Pengaruh Letak Geologis dan Letak Astronomis Indonesia',
        images: [
          {
            id: 'img-ips-1',
            url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
            title: 'Peta Kepulauan & Maritim Indonesia',
            caption: 'Garis Wallace dan Weber yang membagi fauna Asiatis, Peralihan, dan Australis.'
          }
        ],
        driveResources: [
          {
            id: 'dr-ips-1',
            title: 'Peta Tematik & Atlas Digital Indonesia (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleIPSPeta/preview',
            fileType: 'pdf',
            description: 'Peta lempeng tektonik Indo-Australia, Eurasia, dan Pasifik.',
            sizeInfo: '3.5 MB'
          }
        ],
        keyPoints: [
          'Letak astronomis Indonesia di 6° LU - 11° LS dan 95° BT - 141° BT menyebabkan iklim tropis bercurah hujan tinggi.',
          'Letak geologis di pertemuan 3 lempeng aktif menyebabkan Indonesia kaya mineral dan tanah vulkanik subur.',
          'Fauna Indonesia terbagi atas tipe Asiatis (barat), Peralihan (tengah), dan Australis (timur).'
        ],
        flashcards: [
          {
            id: 'fc-ips-1',
            front: 'Garis khayal yang memisahkan fauna tipe Asiatis dengan fauna tipe Peralihan adalah?',
            back: 'Garis Wallace (antara Kalimantan-Sulawesi dan Bali-Lombok).',
            hint: 'Dinamai dari naturalis Alfred Russel Wallace.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-ips-1',
            question: 'Akibat letak astronomis Indonesia berada di daerah beriklim tropis, Indonesia memiliki keuntungan...',
            options: [
              'Penyinaran matahari berlangsung sepanjang tahun',
              'Memiliki 4 musim yang sangat ekstrem',
              'Sering terjadi badai salju di dataran rendah',
              'Tidak memiliki keanekaragaman flora'
            ],
            correctAnswerIndex: 0,
            explanation: 'Wilayah tropis menerima sinar matahari berlimpah sepanjang tahun dengan dua musim (kemarau dan hujan).',
            points: 50
          },
          {
            id: 'q-ips-2',
            question: 'Komodo dan anoa merupakan contoh fauna khas Indonesia bagian...',
            options: ['Asiatis (Barat)', 'Peralihan (Tengah)', 'Australis (Timur)', 'Kutub'],
            correctAnswerIndex: 1,
            explanation: 'Komodo (Pulau Komodo) dan Anoa (Sulawesi) adalah hewan endemik fauna zona Peralihan.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'pendidikan-agama',
    code: 'PABP',
    name: 'Pendidikan Agama & Budi Pekerti (PABP)',
    category: 'Umum',
    icon: 'HeartHandshake',
    themeColor: 'emerald',
    description: 'Nilai keimanan, akhlak mulia, moderasi beragama, toleransi sosial, dan amal kebajikan.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'H. Ahmad Syukron, M.Ag.',
    teacherEmail: 'ahmad.syukron@guru.smp.belajar.id',
    tpList: [
      {
        id: 'pabp-tp-1',
        subjectId: 'pendidikan-agama',
        code: 'TP 1.1',
        title: 'Membangun Karakter Melalui Kejujuran, Amanah, dan Istiqamah',
        cpSummary: 'Peserta didik memahami dalil dan penerapan perilaku jujur, amanah, dan konsisten (istiqamah) dalam kehidupan nyata.',
        semester: 1,
        description: 'Refleksi mendalam tentang integritas pribadi, menjaga janji, dan keteguhan berpegang pada kebenaran.',
        videoUrl: 'https://www.youtube.com/watch?v=W0o-JqTz5G8',
        videoTitle: 'Kisah Inspiratif: Kejujuran Pedagang & Buah Manis Integritas',
        images: [
          {
            id: 'img-pabp-1',
            url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1200&q=80',
            title: 'Pembiasaan Karakter Berakhlak Mulia di Sekolah',
            caption: 'Praktik budaya senyum, sapa, salam, sopan, santun (5S) serta kantin kejujuran sekolah.'
          }
        ],
        driveResources: [
          {
            id: 'dr-pabp-1',
            title: 'Kumpulan Lembar Refleksi Karakter & Studi Kasus (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexamplePABPRefleksi/preview',
            fileType: 'doc',
            description: 'Panduan refleksi jurnal harian dan latihan studi kasus moralitas.',
            sizeInfo: '1.1 MB'
          }
        ],
        keyPoints: [
          'Jujur (Shiddiq) adalah kesesuaian antara perkataan, keyakinan hati, dan tindakan nyata.',
          'Amanah berarti dapat dipercaya memegang titipan, rahasia, atau tanggung jawab jabatan.',
          'Istiqamah adalah konsistensi menjalankan kebaikan meski menghadapi berbagai godaan.'
        ],
        flashcards: [
          {
            id: 'fc-pabp-1',
            front: 'Apa buah positif dari perilaku istiqamah?',
            back: 'Melahirkan ketenangan batin, memperteguh pendirian moral, dan membuahkan kepercayaan tinggi dari orang lain.',
            hint: 'Konsistensi dalam kebaikan.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-pabp-1',
            question: 'Sikap mengembalikan dompet orang lain yang terjatuh di jalan tanpa mengambil uangnya adalah wujud perilaku...',
            options: ['Jujur dan Amanah', 'Riya dan Takabur', 'Pasrah dan Statis', 'Kikir dan Boros'],
            correctAnswerIndex: 0,
            explanation: 'Mengembalikan barang milik orang lain menunjukkan integritas kejujuran dan tanggung jawab menjaga amanah.',
            points: 50
          },
          {
            id: 'q-pabp-2',
            question: 'Istiqamah dalam kehidupan sehari-hari siswa dapat dicontohkan dengan...',
            options: [
              'Belajar tekun hanya jika besok ada ulangan mendadak',
              'Rajin shalat dan belajar secara teratur setiap hari',
              'Membantu teman dengan pamrih pujian guru',
              'Berhenti berbuat baik saat mendapat teguran'
            ],
            correctAnswerIndex: 1,
            explanation: 'Istiqamah bermakna konsistensi dalam rutinitas kebaikan secara berkesinambungan tanpa henti.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'pjok',
    code: 'PJOK',
    name: 'Pendidikan Jasmani, Olahraga & Kesehatan',
    category: 'Keterampilan',
    icon: 'Activity',
    themeColor: 'orange',
    description: 'Kebugaran jasmani, permainan bola besar & kecil, atletik, senam irama, serta pola makan bergizi seimbang.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Eko Prasetyo, S.Pd.Jas.',
    teacherEmail: 'eko.prasetyo@guru.smp.belajar.id',
    tpList: [
      {
        id: 'pjok-tp-1',
        subjectId: 'pjok',
        code: 'TP 1.1',
        title: 'Kebugaran Jasmani & Komponen Kekuatan Otot Serta Daya Tahan',
        cpSummary: 'Peserta didik mampu mengukur dan mempraktikkan latihan kebugaran jasmani (daya tahan kardiorespirasi, kelenturan, dan kelincahan).',
        semester: 1,
        description: 'Praktik circuit training, tes denyut nadi istirahat vs latihan, serta pencegahan cedera olahraga.',
        videoUrl: 'https://www.youtube.com/watch?v=uK8f1yDug-c',
        videoTitle: 'Panduan Latihan Circuit Training untuk Siswa SMP/SMA',
        images: [
          {
            id: 'img-pjok-1',
            url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80',
            title: 'Pos-Pos Latihan Circuit Training',
            caption: 'Pos 1 Push-up -> Pos 2 Sit-up -> Pos 3 Shuttle run -> Pos 4 Jumping jacks.'
          }
        ],
        driveResources: [
          {
            id: 'dr-pjok-1',
            title: 'Format Kartu Catatan Kebugaran Jasmani Siswa (Spreadsheet)',
            driveUrl: 'https://docs.google.com/spreadsheets/d/1XexamplePJOKSheet/preview',
            fileType: 'sheet',
            description: 'Tabel input denyut nadi, jarak lari 12 menit (Tes Cooper), dan indeks massa tubuh.',
            sizeInfo: 'Google Sheets'
          }
        ],
        keyPoints: [
          'Kebugaran jasmani adalah kesanggupan tubuh melakukan aktivitas sehari-hari tanpa kelelahan berlebih.',
          'Komponen kebugaran: Kekuatan, daya tahan (endurance), kelenturan, kelincahan, dan keseimbangan.',
          'Pemanasan dinamis sebelum olahraga mencegah cedera robek serat otot.'
        ],
        flashcards: [
          {
            id: 'fc-pjok-1',
            front: 'Berapa rumus denyut nadi maksimal (MHR)?',
            back: '220 dikurangi usia (Contoh: untuk usia 15 tahun, MHR = 220 - 15 = 205 denyut per menit).',
            hint: '220 - usia.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-pjok-1',
            question: 'Latihan shuttle run (lari bolak-balik) bertujuan melatih komponen kebugaran...',
            options: ['Kelincahan (Agility)', 'Kelenturan (Flexibility)', 'Kekuatan statis', 'Daya tahan anaerobik'],
            correctAnswerIndex: 0,
            explanation: 'Shuttle run melatih kemampuan mengubah arah tubuh dengan cepat dan tepat tanpa kehilangan keseimbangan (kelincahan).',
            points: 50
          },
          {
            id: 'q-pjok-2',
            question: 'Tujuan utama melakukan pendinginan (cooling down) setelah berolahraga berat adalah...',
            options: [
              'Mempercepat pembuangan asam laktat dan menstabilkan detak jantung',
              'Menaikkan suhu tubuh setinggi mungkin',
              'Membuat otot kaku dan tegang',
              'Menghilangkan kebutuhan minum air putih'
            ],
            correctAnswerIndex: 0,
            explanation: 'Pendinginan mengembalikan detak jantung ke kondisi normal dan melancarkan sirkulasi asam laktat dari otot.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'seni-budaya',
    code: 'SNB',
    name: 'Seni Budaya',
    category: 'Keterampilan',
    icon: 'Palette',
    themeColor: 'pink',
    description: 'Seni rupa 2D & 3D, musik ansambel tradisional & modern, seni tari kreasi nusantara, dan seni teater.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Dewi Anggraini, S.Sn.',
    teacherEmail: 'dewi.anggraini@guru.smp.belajar.id',
    tpList: [
      {
        id: 'snb-tp-1',
        subjectId: 'seni-budaya',
        code: 'TP 1.1',
        title: 'Menggambar Ragam Hias Flora, Fauna, dan Geometris Nusantara',
        cpSummary: 'Peserta didik mampu mengidentifikasi pola ragam hias tradisional nusantara dan mempraktikkan stilasi motif flora/fauna.',
        semester: 1,
        description: 'Mengenal kekayaan motif batik nusantara (Mega Mendung, Kawung, Parang) dan teknik deformasi bentuk kreatif.',
        videoUrl: 'https://www.youtube.com/watch?v=F3_8T1F2i-k',
        videoTitle: 'Teknik Dasar Stilasi Ragam Hias Batik Tradisional Indonesia',
        images: [
          {
            id: 'img-snb-1',
            url: 'https://images.unsplash.com/photo-1582562124811-c09040d0a901?auto=format&fit=crop&w=1200&q=80',
            title: 'Koleksi Motif Ragam Hias Nusantara Klasik',
            caption: 'Filosofi motif batik Kawung melambangkan kesucian dan ketulusan hati.'
          }
        ],
        driveResources: [
          {
            id: 'dr-snb-1',
            title: 'Buku Galeri Ragam Hias 38 Provinsi Indonesia (Drive)',
            driveUrl: 'https://docs.google.com/document/d/1XexampleSeniRagamHias/preview',
            fileType: 'pdf',
            description: 'Panduan visual pola ornamen ukir Jepara, Toraja, Asmat, dan Songket Minangkabau.',
            sizeInfo: '4.2 MB'
          }
        ],
        keyPoints: [
          'Ragam hias merupakan karya seni rupa yang diambil dari bentuk-bentuk flora, fauna, figuratif, dan geometris.',
          'Stilasi adalah teknik mengubah bentuk asli menjadi bentuk hiasan baru tanpa meninggalkan ciri khas utamanya.',
          'Motif geometris menggunakan unsur garis, bidang berulang seperti lingkaran, segitiga, atau pilin.'
        ],
        flashcards: [
          {
            id: 'fc-snb-1',
            front: 'Apa nama motif batik Cirebon yang menyerupai bentuk awan bergulung?',
            back: 'Motif Mega Mendung (melambangkan ketenangan, kesabaran, dan perlindungan).',
            hint: 'Awan pembawa hujan keteduhan.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-snb-1',
            question: 'Teknik menyederhanakan bentuk alami menjadi ornamen dekoratif tanpa menghilangkan karakter aslinya disebut...',
            options: ['Stilasi (Gubahan)', 'Distorsi', 'Fotografi makro', 'Mozaik'],
            correctAnswerIndex: 0,
            explanation: 'Stilasi adalah pengayaan atau penggubahan bentuk dasar benda/tumbuhan menjadi motif ragam hias.',
            points: 50
          },
          {
            id: 'q-snb-2',
            question: 'Motif batik Parang Rusak memiliki makna filosofis mendalam yaitu...',
            options: [
              'Semangat pantang menyerah dan ksatria luhur',
              'Kesuburan tanah pertanian',
              'Kekayaan harta benda semata',
              'Bunga yang sedang bermekaran'
            ],
            correctAnswerIndex: 0,
            explanation: 'Motif Parang berbentuk ombak karang laut melambangkan keteguhan jiwa, tidak pernah putus asa, dan ksatria.',
            points: 50
          }
        ]
      }
    ]
  },
  {
    id: 'prakarya',
    code: 'PKWU',
    name: 'Prakarya & Kewirausahaan (PKWU / Mulok)',
    category: 'Keterampilan',
    icon: 'Sparkles',
    themeColor: 'amber',
    description: 'Kerajinan bahan alam/limbah, budidaya tanaman pangan, pengolahan kuliner nusantara, dan etika wirausaha.',
    gradeLevel: 'Fase D (SMP Kelas VII - IX)',
    teacherName: 'Ratna Sari, S.Pd.',
    teacherEmail: 'ratna.sari@guru.smp.belajar.id',
    tpList: [
      {
        id: 'pkwu-tp-1',
        subjectId: 'prakarya',
        code: 'TP 1.1',
        title: 'Pengolahan Bahan Limbah Keras Organik Menjadi Produk Bernilai Jual',
        cpSummary: 'Peserta didik mampu merancang, memproduksi, mengemas, dan menghitung Harga Pokok Produksi (HPP) produk kerajinan.',
        semester: 1,
        description: 'Pemanfaatan tempurung kelapa, bambu, dan kulit jagung menjadi kerajinan cenderamata ramah lingkungan bernilai ekonomi.',
        videoUrl: 'https://www.youtube.com/watch?v=F3_8T1F2i-k',
        videoTitle: 'Tutorial Kerajinan Bernilai Ekspor dari Tempurung Kelapa',
        images: [
          {
            id: 'img-pkwu-1',
            url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1200&q=80',
            title: 'Koleksi Kerajinan Ramah Lingkungan Siap Jual',
            caption: 'Mangkok tempurung kelapa dipernis alami dan gantungan kunci ukir bambu.'
          }
        ],
        driveResources: [
          {
            id: 'dr-pkwu-1',
            title: 'Kalkulator HPP & Business Plan Canvas Sederhana (Spreadsheet Drive)',
            driveUrl: 'https://docs.google.com/spreadsheets/d/1XexamplePKWUHPP/preview',
            fileType: 'sheet',
            description: 'Rumus otomatis menghitung biaya bahan baku, tenaga kerja, kemasan, dan margin profit.',
            sizeInfo: 'Google Sheets'
          }
        ],
        keyPoints: [
          'Prinsip 3R: Reduce (mengurangi), Reuse (menggunakan kembali), Recycle (mendaur ulang).',
          'Limbah keras organik: Cangkang kerang, tempurung kelapa, sisik ikan, tulang hewan.',
          'HPP = (Total Biaya Bahan Baku + Tenaga Kerja + Overhead) / Jumlah Unit Produk.'
        ],
        flashcards: [
          {
            id: 'fc-pkwu-1',
            front: 'Apa itu HPP dalam kewirausahaan?',
            back: 'Harga Pokok Produksi: Total modal yang dikeluarkan untuk memproduksi satu unit produk sebelum ditambah keuntungan (margin).',
            hint: 'Modal pokok per barang.'
          }
        ],
        quizQuestions: [
          {
            id: 'q-pkwu-1',
            question: 'Di bawah ini yang tergolong limbah keras organik yang dapat diolah menjadi kerajinan adalah...',
            options: ['Pecahan kaca dan kaleng', 'Tempurung kelapa dan cangkang kerang', 'Kantong kresek plastik', 'Kabel tembaga bekas'],
            correctAnswerIndex: 1,
            explanation: 'Tempurung kelapa dan cangkang kerang berasal dari unsur hayati/organik yang berstruktur keras dan padat.',
            points: 50
          },
          {
            id: 'q-pkwu-2',
            question: 'Bila total modal pembuatan 10 buah lampu hias bambu adalah Rp200.000, maka HPP per unitnya adalah...',
            options: ['Rp10.000', 'Rp20.000', 'Rp25.000', 'Rp50.000'],
            correctAnswerIndex: 1,
            explanation: 'Rp200.000 dibagi 10 unit = Rp20.000 per unit.',
            points: 50
          }
        ]
      }
    ]
  }
];

export const INITIAL_BADGES: Badge[] = [
  {
    id: 'badge-explorer',
    title: 'Penjelajah Materi',
    description: 'Membuka dan membaca materi pada 3 TP berbeda.',
    icon: 'Compass',
    unlockedAt: '2026-11-01'
  },
  {
    id: 'badge-quiz-champ',
    title: 'Master Kuis 100',
    description: 'Meraih skor sempurna 100 pada kuis formatif.',
    icon: 'Trophy',
    unlockedAt: '2026-11-03'
  },
  {
    id: 'badge-streak-pro',
    title: 'Pembelajar Tangguh',
    description: 'Aktif belajar selama 5 hari berturut-turut.',
    icon: 'Flame',
    unlockedAt: '2026-11-05'
  },
  {
    id: 'badge-speedster',
    title: 'Kilat Cermat',
    description: 'Menyelesaikan kuis dalam waktu kurang dari 60 detik.',
    icon: 'Zap'
  },
  {
    id: 'badge-polymath',
    title: 'Cendekia 11 Mapel',
    description: 'Menuntaskan seluruh TP di 11 mata pelajaran.',
    icon: 'Award'
  }
];

export const INITIAL_STUDENTS: Student[] = [
  {
    id: 'std-1',
    nisn: '0089123401',
    name: 'Ahmad Fauzi Rahman',
    username: 'ahmad',
    gender: 'L',
    classGroup: 'Kelas VII-A',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&q=80',
    xp: 1450,
    level: 7,
    streakDays: 6,
    badges: ['badge-explorer', 'badge-quiz-champ', 'badge-streak-pro'],
    completedTpIds: ['ipa-tp-1', 'mtk-tp-1', 'inf-tp-1'],
    grades: {
      'ipa': {
        subjectId: 'ipa',
        tpScores: { 'ipa-tp-1': 100, 'ipa-tp-2': 90 },
        formativeAverage: 95,
        summativeScore: 92,
        finalScore: 94,
        letterGrade: 'A',
        competenceDescription: 'Menunjukkan penguasaan sangat optimal dalam menerapkan metode ilmiah dan analisis struktur sel mikroskopis.',
        needsRemedial: false,
      },
      'matematika': {
        subjectId: 'matematika',
        tpScores: { 'mtk-tp-1': 85 },
        formativeAverage: 85,
        summativeScore: 88,
        finalScore: 86,
        letterGrade: 'B',
        competenceDescription: 'Menunjukkan penguasaan yang baik dalam pemodelan bentuk aljabar dan penyelesaian masalah kontekstual.',
        needsRemedial: false,
      },
      'informatika': {
        subjectId: 'informatika',
        tpScores: { 'inf-tp-1': 100 },
        formativeAverage: 100,
        summativeScore: 95,
        finalScore: 98,
        letterGrade: 'A',
        competenceDescription: 'Istimewa dalam penalaran computational thinking, dekomposisi persoalan, dan logika algoritma.',
        needsRemedial: false,
      },
      'bahasa-indonesia': {
        subjectId: 'bahasa-indonesia',
        tpScores: { 'bindo-tp-1': 85 },
        formativeAverage: 85,
        summativeScore: 80,
        finalScore: 83,
        letterGrade: 'B',
        competenceDescription: 'Baik dalam menganalisis struktur laporan hasil observasi dan kaidah kebahasaan objektif.',
        needsRemedial: false,
      },
      'bahasa-inggris': {
        subjectId: 'bahasa-inggris',
        tpScores: { 'bing-tp-1': 90 },
        formativeAverage: 90,
        summativeScore: 90,
        finalScore: 90,
        letterGrade: 'A',
        competenceDescription: 'Sangat baik dalam mendeskripsikan objek menggunakan adjective order dan simple present tense.',
        needsRemedial: false,
      },
      'pendidikan-pancasila': {
        subjectId: 'pendidikan-pancasila',
        tpScores: { 'ppkn-tp-1': 88 },
        formativeAverage: 88,
        summativeScore: 86,
        finalScore: 87,
        letterGrade: 'B',
        competenceDescription: 'Baik dalam meneladani komitmen pendiri bangsa dalam perumusan Pancasila.',
        needsRemedial: false,
      },
      'ilmu-pengetahuan-sosial': {
        subjectId: 'ilmu-pengetahuan-sosial',
        tpScores: { 'ips-tp-1': 85 },
        formativeAverage: 85,
        summativeScore: 85,
        finalScore: 85,
        letterGrade: 'B',
        competenceDescription: 'Menguasai dengan baik letak strategis Indonesia dan pengaruh iklim tropis.',
        needsRemedial: false,
      },
      'pendidikan-agama': {
        subjectId: 'pendidikan-agama',
        tpScores: { 'pabp-tp-1': 95 },
        formativeAverage: 95,
        summativeScore: 90,
        finalScore: 93,
        letterGrade: 'A',
        competenceDescription: 'Sangat istimewa dalam mengamalkan perilaku jujur, amanah, dan istiqamah di sekolah.',
        needsRemedial: false,
      },
      'pjok': {
        subjectId: 'pjok',
        tpScores: { 'pjok-tp-1': 88 },
        formativeAverage: 88,
        summativeScore: 90,
        finalScore: 89,
        letterGrade: 'B',
        competenceDescription: 'Menunjukkan kebugaran jasmani yang baik dan menguasai teknik circuit training.',
        needsRemedial: false,
      },
      'seni-budaya': {
        subjectId: 'seni-budaya',
        tpScores: { 'snb-tp-1': 86 },
        formativeAverage: 86,
        summativeScore: 84,
        finalScore: 85,
        letterGrade: 'B',
        competenceDescription: 'Kreatif dalam membuat stilasi ragam hias motif nusantara.',
        needsRemedial: false,
      },
      'prakarya': {
        subjectId: 'prakarya',
        tpScores: { 'pkwu-tp-1': 92 },
        formativeAverage: 92,
        summativeScore: 90,
        finalScore: 91,
        letterGrade: 'A',
        competenceDescription: 'Sangat terampil dalam menghitung HPP kerajinan limbah keras dan etika wirausaha.',
        needsRemedial: false,
      }
    }
  },
  {
    id: 'std-2',
    nisn: '0089123402',
    name: 'Siti Rahmawati Putri',
    gender: 'P',
    classGroup: 'Kelas VII-A',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    xp: 1680,
    level: 8,
    streakDays: 8,
    badges: ['badge-explorer', 'badge-quiz-champ', 'badge-streak-pro', 'badge-speedster'],
    completedTpIds: ['ipa-tp-1', 'ipa-tp-2', 'mtk-tp-1', 'bing-tp-1'],
    grades: {
      'ipa': {
        subjectId: 'ipa',
        tpScores: { 'ipa-tp-1': 100, 'ipa-tp-2': 100 },
        formativeAverage: 100,
        summativeScore: 98,
        finalScore: 99,
        letterGrade: 'A',
        competenceDescription: 'Luar biasa dalam seluruh capaian pembelajaran IPA, mampu memimpin kelompok eksperimen.',
        needsRemedial: false,
      },
      'matematika': {
        subjectId: 'matematika',
        tpScores: { 'mtk-tp-1': 95 },
        formativeAverage: 95,
        summativeScore: 92,
        finalScore: 94,
        letterGrade: 'A',
        competenceDescription: 'Sangat tangkas dalam memecahkan persamaan aljabar dan soal cerita logika.',
        needsRemedial: false,
      },
      'informatika': {
        subjectId: 'informatika',
        tpScores: { 'inf-tp-1': 92 },
        formativeAverage: 92,
        summativeScore: 90,
        finalScore: 91,
        letterGrade: 'A',
        competenceDescription: 'Sangat baik dalam abstraksi data dan perancangan bagan alir terstruktur.',
        needsRemedial: false,
      },
      'bahasa-indonesia': {
        subjectId: 'bahasa-indonesia',
        tpScores: { 'bindo-tp-1': 92 },
        formativeAverage: 92,
        summativeScore: 94,
        finalScore: 93,
        letterGrade: 'A',
        competenceDescription: 'Sangat mahir menyusun teks laporan observasi dengan diksi ilmiah yang presisi.',
        needsRemedial: false,
      },
      'bahasa-inggris': {
        subjectId: 'bahasa-inggris',
        tpScores: { 'bing-tp-1': 95 },
        formativeAverage: 95,
        summativeScore: 95,
        finalScore: 95,
        letterGrade: 'A',
        competenceDescription: 'Memiliki penguasaan kosa kata luas dan kelancaran menulis teks deskriptif.',
        needsRemedial: false,
      },
      'pendidikan-pancasila': {
        subjectId: 'pendidikan-pancasila',
        tpScores: { 'ppkn-tp-1': 90 },
        formativeAverage: 90,
        summativeScore: 92,
        finalScore: 91,
        letterGrade: 'A',
        competenceDescription: 'Sangat baik dalam memahami hakikat konstitusi dan nilai musyawarah mufakat.',
        needsRemedial: false,
      },
      'ilmu-pengetahuan-sosial': {
        subjectId: 'ilmu-pengetahuan-sosial',
        tpScores: { 'ips-tp-1': 90 },
        formativeAverage: 90,
        summativeScore: 90,
        finalScore: 90,
        letterGrade: 'A',
        competenceDescription: 'Mampu menjelaskan interaksi antarruang di Indonesia secara komprehensif.',
        needsRemedial: false,
      },
      'pendidikan-agama': {
        subjectId: 'pendidikan-agama',
        tpScores: { 'pabp-tp-1': 98 },
        formativeAverage: 98,
        summativeScore: 96,
        finalScore: 97,
        letterGrade: 'A',
        competenceDescription: 'Menjadi teladan adab, sopan santun, dan konsistensi ibadah di lingkungan sekolah.',
        needsRemedial: false,
      },
      'pjok': {
        subjectId: 'pjok',
        tpScores: { 'pjok-tp-1': 85 },
        formativeAverage: 85,
        summativeScore: 85,
        finalScore: 85,
        letterGrade: 'B',
        competenceDescription: 'Baik dalam menjaga stamina dan menguasai teknik peregangan otot.',
        needsRemedial: false,
      },
      'seni-budaya': {
        subjectId: 'seni-budaya',
        tpScores: { 'snb-tp-1': 95 },
        formativeAverage: 95,
        summativeScore: 96,
        finalScore: 95,
        letterGrade: 'A',
        competenceDescription: 'Sangat berbakat dalam pewarnaan gradasi motif Mega Mendung.',
        needsRemedial: false,
      },
      'prakarya': {
        subjectId: 'prakarya',
        tpScores: { 'pkwu-tp-1': 94 },
        formativeAverage: 94,
        summativeScore: 94,
        finalScore: 94,
        letterGrade: 'A',
        competenceDescription: 'Menghasilkan prototipe kemasan cangkang kelapa yang estetik dan siap jual.',
        needsRemedial: false,
      }
    }
  },
  {
    id: 'std-3',
    nisn: '0089123403',
    name: 'Budi Santoso',
    gender: 'L',
    classGroup: 'Kelas VII-A',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
    xp: 720,
    level: 4,
    streakDays: 3,
    badges: ['badge-explorer'],
    completedTpIds: ['pjok-tp-1', 'pkwu-tp-1'],
    grades: {
      'ipa': {
        subjectId: 'ipa',
        tpScores: { 'ipa-tp-1': 65 },
        formativeAverage: 65,
        summativeScore: 68,
        finalScore: 66,
        letterGrade: 'D',
        competenceDescription: 'Perlu bimbingan remedial khusus dalam membedakan variabel bebas dan terikat pada eksperimen sains.',
        needsRemedial: true,
      },
      'matematika': {
        subjectId: 'matematika',
        tpScores: { 'mtk-tp-1': 68 },
        formativeAverage: 68,
        summativeScore: 70,
        finalScore: 69,
        letterGrade: 'D',
        competenceDescription: 'Perlu penguatan konsep dasar perkalian aljabar dan pengerjaan latihan terbimbing.',
        needsRemedial: true,
      },
      'pjok': {
        subjectId: 'pjok',
        tpScores: { 'pjok-tp-1': 96 },
        formativeAverage: 96,
        summativeScore: 95,
        finalScore: 96,
        letterGrade: 'A',
        competenceDescription: 'Sangat prima dalam tes kebugaran jasmani, daya tahan, dan kecepatan shuttle run.',
        needsRemedial: false,
      },
      'prakarya': {
        subjectId: 'prakarya',
        tpScores: { 'pkwu-tp-1': 85 },
        formativeAverage: 85,
        summativeScore: 82,
        finalScore: 84,
        letterGrade: 'B',
        competenceDescription: 'Terampil dalam pengerjaan fisik kerajinan tempurung kelapa secara rapi.',
        needsRemedial: false,
      }
    }
  },
  {
    id: 'std-4',
    nisn: '0089123404',
    name: 'Dewi Lestari',
    gender: 'P',
    classGroup: 'Kelas VII-A',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
    xp: 1220,
    level: 6,
    streakDays: 5,
    badges: ['badge-explorer', 'badge-quiz-champ'],
    completedTpIds: ['pabp-tp-1', 'snb-tp-1', 'ppkn-tp-1'],
    grades: {
      'seni-budaya': {
        subjectId: 'seni-budaya',
        tpScores: { 'snb-tp-1': 98 },
        formativeAverage: 98,
        summativeScore: 95,
        finalScore: 97,
        letterGrade: 'A',
        competenceDescription: 'Karya ragam hias motif Kawung sangat rapi dengan komposisi warna harmonis.',
        needsRemedial: false,
      },
      'pendidikan-agama': {
        subjectId: 'pendidikan-agama',
        tpScores: { 'pabp-tp-1': 90 },
        formativeAverage: 90,
        summativeScore: 88,
        finalScore: 89,
        letterGrade: 'B',
        competenceDescription: 'Baik dalam memahami dalil dan penerapan perilaku amanah sehari-hari.',
        needsRemedial: false,
      },
      'ipa': {
        subjectId: 'ipa',
        tpScores: { 'ipa-tp-1': 80 },
        formativeAverage: 80,
        summativeScore: 82,
        finalScore: 81,
        letterGrade: 'B',
        competenceDescription: 'Mampu menjelaskan simbol keselamatan lab dan merancang prosedur observasi.',
        needsRemedial: false,
      }
    }
  },
  {
    id: 'std-5',
    nisn: '0089123405',
    name: 'Rizky Kurniawan Pratama',
    gender: 'L',
    classGroup: 'Kelas VII-A',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
    xp: 990,
    level: 5,
    streakDays: 4,
    badges: ['badge-explorer'],
    completedTpIds: ['inf-tp-1', 'ips-tp-1'],
    grades: {
      'informatika': {
        subjectId: 'informatika',
        tpScores: { 'inf-tp-1': 95 },
        formativeAverage: 95,
        summativeScore: 90,
        finalScore: 93,
        letterGrade: 'A',
        competenceDescription: 'Sangat tangkas dalam memahami logika flowchart dan konsep komputasi.',
        needsRemedial: false,
      },
      'ilmu-pengetahuan-sosial': {
        subjectId: 'ilmu-pengetahuan-sosial',
        tpScores: { 'ips-tp-1': 82 },
        formativeAverage: 82,
        summativeScore: 84,
        finalScore: 83,
        letterGrade: 'B',
        competenceDescription: 'Cukup baik dalam mengenali persebaran flora dan fauna zona Wallace.',
        needsRemedial: false,
      }
    }
  }
];

export const INITIAL_TEACHERS: TeacherAccount[] = [
  {
    id: 'tch-1',
    nip: '19820512 200801 1 009',
    name: 'Yana Periyana, S.Pd., M.Si.',
    email: 'yanaperiyana71@guru.smp.belajar.id',
    username: 'admin',
    subjectCode: 'IPA',
    subjectName: 'Ilmu Pengetahuan Alam (IPA)',
    role: 'Admin',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    phone: '0812-3456-7890',
    status: 'Aktif',
  },
  {
    id: 'tch-2',
    nip: '19790314 200501 1 004',
    name: 'Drs. Hendra Gunawan',
    email: 'hendra.gunawan@guru.smp.belajar.id',
    username: 'hendra',
    subjectCode: 'MTK',
    subjectName: 'Matematika',
    role: 'Guru Mata Pelajaran',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
    phone: '0813-9876-5432',
    status: 'Aktif',
  },
  {
    id: 'tch-3',
    nip: '19851120 201001 2 012',
    name: 'Nurul Hidayati, M.Pd.',
    email: 'nurul.hidayati@guru.smp.belajar.id',
    username: 'nurul',
    subjectCode: 'BINDO',
    subjectName: 'Bahasa Indonesia',
    role: 'Guru Mata Pelajaran',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80',
    phone: '0812-8765-4321',
    status: 'Aktif',
  },
  {
    id: 'tch-4',
    nip: '19900815 201502 2 008',
    name: 'Sarah Jenkins, B.Ed.',
    email: 'sarah.jenkins@guru.smp.belajar.id',
    username: 'sarah',
    subjectCode: 'BING',
    subjectName: 'Bahasa Inggris',
    role: 'Guru Mata Pelajaran',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=150&q=80',
    phone: '0815-1122-3344',
    status: 'Aktif',
  },
  {
    id: 'tch-5',
    nip: '19880402 201201 1 007',
    name: 'Bambang Setyawan, S.Kom., M.T.',
    email: 'bambang.setyawan@guru.smp.belajar.id',
    username: 'bambang',
    subjectCode: 'INF',
    subjectName: 'Informatika',
    role: 'Guru Mata Pelajaran',
    schoolName: 'SMP Negeri 1 Merdeka Belajar',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
    phone: '0818-9988-7766',
    status: 'Aktif',
  }
];

