# BotKos (`botkos.online`)

BotKos adalah aplikasi manajemen kamar dan penyewa kos berbasis web serta bot chat untuk pemilik kos skala kecil hingga menengah di Indonesia (5 sampai 50+ kamar). Pemilik mengelola status kamar, pendaftaran penghuni baru, verifikasi pembayaran, laporan bulanan PDF, dan pengingat jatuh tempo dari satu dashboard, sementara penyewa cukup memakai browser dan WhatsApp atau Telegram tanpa mengunduh aplikasi tambahan.

---

## Ringkasan Masalah yang Diselesaikan

Pemilik kos sering menghadapi empat kendala harian: pencatatan manual di Excel yang rawan selisih, rasa canggung saat menagih sewa tiap bulan, risiko kamar terpesan ganda (*double-booking*), serta bukti transfer yang tercecer di chat pribadi. BotKos merapikan seluruh alur tersebut menjadi sistem real-time yang terhubung langsung ke WhatsApp Business Cloud API resmi Meta dan Telegram Bot API.

---

## Fitur Utama

### 1. Manajemen Properti & Kamar Real-Time
- Pengelolaan multi-properti dalam satu akun pemilik.
- Status kamar diperbarui otomatis: **Tersedia**, **Dibooking** (DP terkonfirmasi), dan **Terisi** (penghuni aktif).
- Spesifikasi kamar lengkap: tipe kamar, lantai, luas (m²), jenis kamar mandi, ukuran kasur, status listrik, perabotan, harga bulanan/tahunan, nominal deposit, nominal DP, foto kamar, serta fasilitas bersama properti.
- Proteksi konsistensi status: sistem menolak perubahan manual status kamar ke **Tersedia** selama masih ada penghuni aktif atau booking berjalan.

### 2. Link Pendaftaran Publik & Anti Double-Booking
- Setiap properti memiliki dua tautan publik khusus:
  - `botkos.online/[slug]/daftar` untuk calon penyewa baru memilih kamar, mengisi data, memilih DP atau bayar lunas, dan mengunggah bukti transfer.
  - `botkos.online/[slug]/bayar` untuk penghuni lama mengunggah bukti pembayaran sewa bulanan atau pelunasan DP menggunakan nomor WhatsApp terdaftar.
- **Proteksi anti double-booking:** kamar yang sudah dihuni penghuni aktif, sedang dibooking DP, ditahan lewat pengajuan sewa, atau sedang menunggu verifikasi bukti pembayaran penuh otomatis hilang dari daftar kamar tersedia.
- Jika pemilik menolak bukti pembayaran pendaftaran/DP, sistem otomatis melepas penahanan kamar agar kembali tersedia.

### 3. Booking DP, Pelunasan, & Siklus Sewa Otomatis
- **Booking DP:** calon penyewa membayar DP untuk mengunci kamar sementara. Setelah pemilik mengonfirmasi DP, status kamar menjadi **Dibooking** dan penyewa memilih batas tanggal pelunasan (maksimal sesuai batas hari `dp_max_days` dari pemilik). Sistem mengirim pengingat sebelum tenggat dan otomatis melepas kamar jika pelunasan melewati batas waktu.
- **Konfirmasi selalu manual:** BotKos tidak pernah menyetujui pembayaran secara otomatis dan tidak menyimpan atau menahan uang sewa. Pemilik memeriksa bukti transfer langsung di dashboard atau lewat tombol/perintah di bot.
- **Siklus sewa bulanan:** setelah penghuni aktif, tagihan periode berikutnya tercatat otomatis setiap bulan.
- **Siklus hidup penghuni:**
  - Status **Akan Pindah** diatur pemilik beserta tanggal keluar; saat tanggal tiba, kamar otomatis dibuka kembali dan pemilik mendapat pengingat pengembalian deposit (jika ada).
  - Penanda tunggakan aktif otomatis jika sewa bulanan lewat lebih dari 5 hari tanpa pembayaran terkonfirmasi. Keputusan akhir ("Tandai Kosong" atau "Masih Tunggu") tetap di tangan pemilik tanpa pengosongan otomatis.

### 4. Bot WhatsApp & Telegram + Asisten AI Ramah Privasi
- **Notifikasi & verifikasi 1-klik:** saat bukti pembayaran masuk, pemilik menerima ringkasan transaksi beserta foto bukti di Telegram atau WhatsApp untuk langsung dikonfirmasi atau ditolak.
- **Perintah cepat & chat natural (AI):** pemilik dapat mengetik perintah `/status`, `/belum_bayar`, `/kamar_kosong`, `/laporan`, atau langsung bertanya dengan bahasa Indonesia sehari-hari seperti *"siapa yang belum bayar bulan ini?"*, *"ada kamar kosong?"*, bahkan tetap dipahami saat terjadi salah ketik seperti `/sttaatus`.
- **Privasi AI (0% PII):** seluruh angka kamar, okupansi, dan tunggakan diambil dari database terverifikasi. Sistem tidak pernah mengirimkan nama, nomor telepon, atau data pribadi penyewa ke layanan AI, sehingga bebas halusinasi angka dan tetap mematuhi UU PDP No. 27 Tahun 2022.
- **Fallback deterministik:** jika layanan AI sedang tidak tersedia, bot tetap merespons akurat memakai heuristik lokal dan format laporan bawaan.

### 5. Pengingat WhatsApp Resmi Meta Berbasis Opt-In
- BotKos menggunakan **WhatsApp Business Cloud API resmi Meta** dengan template kategori `UTILITY` yang telah disetujui Meta (seperti konfirmasi penerimaan bukti bayar beserta gambar resi dan pengingat jatuh tempo sewa H-7, H-3, dan hari-H).
- **Perlindungan anti-spam (`tenantConfirmedAt`):** pengiriman template otomatis hanya berjalan bagi penyewa yang sudah tercatat memberikan persetujuan (*opt-in*) melalui salah satu dari tiga jalur:
  1. Mencentang persetujuan notifikasi WhatsApp saat mendaftar di `/{slug}/daftar`.
  2. Menghubungi nomor bot WhatsApp BotKos terlebih dahulu.
  3. Konfirmasi eksplisit dari pemilik saat menginput data penghuni lama secara manual.

### 6. Laporan Bulanan PDF & Portal Penghuni
- Rekap keuangan bulanan otomatis yang dapat diunduh dalam format PDF berkop surat resmi, merangkum total pendapatan terkonfirmasi, okupansi kamar, dan daftar pembayaran per periode.
- Akses portal penghuni & rapor riwayat pembayaran sewa yang dapat dibagikan penyewa secara terkontrol.

### 7. Keamanan Data, Verifikasi Opsional, & Panel Admin
- **Lapisan verifikasi opsional:** pemilik dapat mengajukan badge terverifikasi melalui verifikasi identitas (KTP + selfie), dokumen kepemilikan properti, dan verifikasi lokasi. Tidak ada fitur inti yang dikunci bila pemilik belum mengajukan verifikasi.
- **Proteksi dokumen sensitif:** file identitas tidak pernah dibagikan lewat tautan publik permanen. Akses diperiksa ulang pada setiap permintaan berdasarkan sesi pemilik atau admin dan dicatat dalam log audit akses.
- **Panel Admin:** menyediakan manajemen verifikasi identitas/properti, peninjauan pembayaran langganan, penanganan laporan penyewa, pusat tiket bantuan, serta alat bantu *bulk setup* properti dan kamar untuk onboarding pemilik baru.

---

## Alur Kerja End-to-End

```mermaid
flowchart TD
    A["Pemilik bagikan link /{slug}/daftar"] --> B["Calon penyewa pilih kamar tersedia"]
    B --> C["Isi data diri, opt-in WhatsApp, & upload bukti transfer"]
    C --> D{"Jenis Pembayaran"}
    D -- "DP Booking" --> E["Booking pending & kamar otomatis terkunci"]
    D -- "Bayar Lunas" --> F["Tenant pending & kamar otomatis terkunci"]
    E --> G["Notifikasi ke Pemilik (Dashboard, WA, Telegram)"]
    F --> G
    G --> H{"Keputusan Pemilik"}
    H -- "Ditolak" --> I["Pembayaran ditolak & kamar kembali tersedia"]
    H -- "Dikonfirmasi (DP)" --> J["Kamar status Dibooking; tunggu pelunasan sesuai tenggat"]
    J -- "Pelunasan dikonfirmasi" --> K["Kamar status Terisi & penghuni Aktif"]
    J -- "Lewat tenggat" --> I
    H -- "Dikonfirmasi (Lunas)" --> K
    K --> L["Siklus tagihan bulanan & pengingat WA otomatis (opt-in)"]
    L --> M["Penghuni bayar rutin via /{slug}/bayar"]
    M --> G
```

---

## Status Akses & Model Bisnis

Saat ini seluruh fitur utama BotKos dibuka **gratis penuh tanpa batas jumlah kamar dan tanpa kartu kredit** selama masa akses awal agar pemilik kos dapat langsung menggunakannya dalam operasional sehari-hari.

Untuk fase pertumbuhan mendatang, arsitektur langganan bertingkat disiapkan berdasarkan total kamar aktif per akun pemilik:

| Paket | Kapasitas Kamar | Harga Bulanan | Harga Tahunan | Kapasitas Properti |
| --- | --- | --- | --- | --- |
| Gratis | 1–5 kamar | Rp0 | - | 1 properti |
| Starter | 6–20 kamar | Rp59.000 | Rp590.000 | 1 properti |
| Growth | 21–40 kamar | Rp109.000 | Rp1.090.000 | Hingga 3 properti |
| Pro | 41+ kamar | Rp199.000 | Rp1.990.000 | Tak terbatas |

BotKos tidak menerapkan penagihan otomatis tanpa persetujuan. Proses upgrade dan pembayaran langganan dilakukan secara transparan melalui verifikasi manual di dashboard.

---

## Ringkasan Tech Stack

- **Frontend & SSR:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, Leaflet.
- **Backend & Database Real-Time:** Convex (reactive queries, transactional mutations, scheduled cron jobs, file storage, HTTP webhooks).
- **Autentikasi:** Convex Auth dengan Google OAuth untuk pemilik dan admin.
- **Otomasi Bot & AI:** WhatsApp Business Cloud API (Meta), Telegram Bot API, dan Gemini API (klasifikasi intent natural & personalisasi pengantar tanpa PII).
- **Dokumen & Analitik:** `pdf-lib` untuk generasi laporan bulanan PDF dan PostHog untuk analitik produk.
- **SEO & GEO:** Metadata dinamis SSR, JSON-LD (`Organization`, `SoftwareApplication`, `BreadcrumbList`, `FAQPage`), `sitemap.xml`, `robots.txt` ramah AI crawler, dan `llms.txt`.

---

## Batasan Produk yang Disengaja

- **Bukan penyelenggara jasa pembayaran (PJP):** BotKos hanya mencatat transaksi dan membantu verifikasi bukti transfer langsung antara penyewa dan pemilik kos; BotKos tidak menampung atau meneruskan dana sewa.
- **Tidak ada auto-vacate:** sistem tidak pernah mengosongkan kamar secara sepihak akibat keterlambatan bayar tanpa keputusan pemilik.
- **Tidak ada perhitungan prorata otomatis:** penyesuaian sewa parsial di tengah bulan tetap mengikuti kesepakatan langsung antara pemilik dan penyewa.

---

## Tautan & Dukungan

- **Situs Resmi:** [https://botkos.online](https://botkos.online)
- **Tanya Jawab (FAQ):** [https://botkos.online/faq](https://botkos.online/faq)
- **Pusat Bantuan:** [https://botkos.online/bantuan](https://botkos.online/bantuan)
- **Kebijakan Privasi:** [https://botkos.online/kebijakan-privasi](https://botkos.online/kebijakan-privasi)
- **Syarat & Ketentuan:** [https://botkos.online/syarat-ketentuan](https://botkos.online/syarat-ketentuan)
- **Email Dukungan:** support@botkos.online
