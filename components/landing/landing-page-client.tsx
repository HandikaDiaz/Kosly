"use client"

import Link from "next/link"
import {
  ArrowUpRight,
  BellRing,
  LayoutDashboard,
  Bot,
  ShieldCheck,
  FileWarning,
  EyeOff,
  MessageSquareWarning,
  CheckCircle2,
  Menu,
  X,
} from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { useEffect, useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"
import { BotKosLogo } from "@/components/botkos/botkos-logo"
import { AuthAwareLink } from "@/components/botkos/auth-aware-link"
import { SceneExplainer } from "@/components/landing/scene-explainer"
import { ScrollReveal } from "@/components/landing/scroll-reveal"
import "@/app/landing.css"
import { getTierLimits, getTierPrice } from "@/convex/lib/subscription_tiers"

/* ─── Data ───────────────────────────────────────────────────── */

const PROBLEMS = [
  {
    icon: FileWarning,
    title: "Piutang tidak tercatat",
    desc: "Penyewa bilang sudah bayar, pemilik tidak punya bukti tertulis. Selisih angka baru ketahuan di akhir bulan.",
  },
  {
    icon: EyeOff,
    title: "Kamar kosong baru ketahuan belakangan",
    desc: "Penyewa pindah tanpa kabar, status kamar tidak diperbarui. Potensi pendapatan hilang diam-diam.",
  },
  {
    icon: MessageSquareWarning,
    title: "Penagihan jadi beban sosial",
    desc: "Mengingatkan bayar secara langsung terasa tidak enak. Relasi pemilik-penyewa jadi canggung.",
  },
]

const FEATURES = [
  {
    icon: LayoutDashboard,
    title: "Dashboard Kamar Real-time",
    desc: "Lihat status tiap kamar - lunas, menunggu review, atau telat - dalam satu tampilan yang langsung diperbarui.",
  },
  {
    icon: BellRing,
    title: "Reminder Otomatis",
    desc: "Bot mengirim pengingat jatuh tempo setiap bulan. Tidak perlu menagih manual, tidak ada yang terlewat.",
  },
  {
    icon: Bot,
    title: "Bot Telegram & WhatsApp",
    desc: "Penyewa upload bukti transfer langsung lewat chat. Tidak perlu install aplikasi tambahan.",
  },
  {
    icon: ShieldCheck,
    title: "Estimasi Kas & Kamar Kosong",
    desc: "Hitung uang sewa yang seharusnya masuk bulan ini, pantau jatuh tempo, dan lihat kamar yang akan kosong sebelum kas berkurang.",
  },
]

const getComparisonRows = (pricingEnabled: boolean) => [
  {
    aspect: "Pengingat jatuh tempo sewa",
    botkos: "Otomatis via WhatsApp & Telegram resmi",
    excel: "Manual chat satu per satu tiap bulan",
    conventional: "Notifikasi di aplikasi (sering diabaikan)",
  },
  {
    aspect: "Syarat untuk penyewa",
    botkos: "Tanpa install aplikasi & tanpa buat akun",
    excel: "Kirim foto struk di chat pribadi",
    conventional: "Wajib unduh & login aplikasi penghuni",
  },
  {
    aspect: "Verifikasi bukti transfer",
    botkos: "1-klik dari dashboard atau langsung di chat bot",
    excel: "Cek chat WA lalu ketik ulang ke spreadsheet",
    conventional: "Harus buka portal web/aplikasi admin",
  },
  {
    aspect: "Status kamar & estimasi kas",
    botkos: "Real-time per kamar + rekap laporan PDF",
    excel: "Rawan rumus rusak & lupa diperbarui",
    conventional: "Tersedia, tetapi antarmuka cenderung kompleks",
  },
  {
    aspect: "Biaya penggunaan",
    botkos: pricingEnabled
      ? "Gratis permanen untuk 1–5 kamar (mulai Rp59.000/bln)"
      : "Gratis penuh tanpa batas kamar selama masa uji coba",
    excel: "Gratis, namun menyita waktu operasional",
    conventional: "Umumnya berbayar atau potong komisi transaksi",
  },
] as const

const landingPrice = (tier: "free" | "starter" | "growth" | "pro") =>
  getTierPrice(tier, "monthly") === 0
    ? "Rp0"
    : "Rp" + getTierPrice(tier, "monthly").toLocaleString("id-ID")

const PRICING = [
  {
    tier: "Gratis",
    price: "Rp0",
    period: "",
    desc: "Untuk mencoba, selamanya",
    features: [
      "Hingga " + getTierLimits("free").maxRooms + " kamar",
      "1 properti",
      "Dashboard dasar",
      "Bot Telegram & WhatsApp",
    ],
    cta: "Mulai gratis",
    featured: false,
  },
  {
    tier: "Starter",
    price: landingPrice("starter"),
    period: "/bln",
    desc: "Untuk pemilik kos kecil",
    features: [
      "Hingga " + getTierLimits("starter").maxRooms + " kamar",
      getTierLimits("starter").maxProperties + " properti",
      "Reminder otomatis",
      "Bot Telegram + WhatsApp",
      "Upload bukti penyewa",
    ],
    cta: "Pilih Starter",
    featured: false,
  },
  {
    tier: "Growth",
    price: landingPrice("growth"),
    period: "/bln",
    desc: "Paling populer untuk kos aktif",
    features: [
      "Hingga " + getTierLimits("growth").maxRooms + " kamar",
      getTierLimits("growth").maxProperties + " properti",
      "Semua fitur Starter",
      "Laporan bulanan",
      "Prioritas support",
    ],
    cta: "Pilih Growth",
    featured: true,
    badge: "Paling Populer",
  },
  {
    tier: "Pro",
    price: landingPrice("pro"),
    period: "/bln",
    desc: "Untuk portofolio besar",
    features: [
      "Kamar tak terbatas",
      "Properti tak terbatas",
      "Semua fitur Growth",
      "API akses",
      "Onboarding khusus",
    ],
    cta: "Hubungi kami",
    featured: false,
  },
]

const HERO_ROWS = [
  { room: "Kamar 01", status: "Lunas", statusClass: "lp-hero-row-status-paid", amount: "Rp 1.850.000" },
  { room: "Kamar 05", status: "Menunggu", statusClass: "lp-hero-row-status-warn", amount: "Rp 1.650.000" },
  { room: "Kamar 08", status: "Telat 3 hari", statusClass: "lp-hero-row-status-late", amount: "Rp 1.500.000" },
]

/* ─── Client View ────────────────────────────────────────────── */

export function LandingPageClient({
  initialPricingEnabled = false,
}: {
  initialPricingEnabled?: boolean
}) {
  const reduced = useReducedMotion()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const settings = useQuery(api.appSettings.getPublicSettings)
  const pricingEnabled = settings?.pricingEnabled ?? initialPricingEnabled
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setHydrated(true)
  }, [])

  const heroContainerVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduced ? 0 : 0.12,
      },
    },
  }

  const heroItemVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 28 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reduced ? 0 : 0.6,
        ease: "easeOut" as const,
      },
    },
  }

  const heroCardVariants = {
    hidden: { opacity: 0, y: reduced ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reduced ? 0 : 0.7,
        delay: reduced ? 0 : 0.25,
        ease: "easeOut" as const,
      },
    },
  }

  return (
    <div className="lp-root">
      {/* ── Navbar ── */}
      <header>
        <nav className="lp-nav" aria-label="Navigasi utama">
          <Link href="/" aria-label="BotKos Beranda">
            <BotKosLogo
              size={30}
              textClassName="text-lg font-extrabold text-[var(--ink)] tracking-tight"
            />
          </Link>
          <ul className="lp-nav-links">
            <li><a href="#masalah" className="lp-nav-link">Masalah</a></li>
            <li><a href="#cara-kerja" className="lp-nav-link">Cara Kerja</a></li>
            <li><a href="#fitur" className="lp-nav-link">Fitur</a></li>
            <li><a href="#perbandingan" className="lp-nav-link">Perbandingan</a></li>
            {pricingEnabled ? <li><Link href="/harga" className="lp-nav-link">Harga</Link></li> : null}
          </ul>
          <div className="lp-nav-actions">
            <AuthAwareLink authenticatedHref="/dashboard" className="lp-btn-ghost lp-nav-cta">
              Masuk
            </AuthAwareLink>
            <AuthAwareLink authenticatedHref="/dashboard" className="lp-btn-primary lp-nav-cta">
              Coba Gratis
            </AuthAwareLink>
            <button
              type="button"
              className="lp-menu-button"
              aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          {mobileMenuOpen && (
            <div className="lp-mobile-menu">
              {[
                ["Masalah", "#masalah"],
                ["Cara Kerja", "#cara-kerja"],
                ["Fitur", "#fitur"],
                ["Perbandingan", "#perbandingan"],
                ...(pricingEnabled ? [["Harga", "/harga"]] : []),
              ].map(([label, href]) => (
                href.startsWith("/") ? (
                  <Link key={href} href={href} className="lp-mobile-link" onClick={() => setMobileMenuOpen(false)}>{label}</Link>
                ) : (
                  <a key={href} href={href} className="lp-mobile-link" onClick={() => setMobileMenuOpen(false)}>{label}</a>
                )
              ))}
              <AuthAwareLink authenticatedHref="/dashboard" className="lp-btn-primary lp-mobile-start" onClick={() => setMobileMenuOpen(false)}>
                Mulai gratis <ArrowUpRight size={16} />
              </AuthAwareLink>
            </div>
          )}
        </nav>
      </header>

      <main>
        {/* ── Hero ── */}
        <section className="lp-hero">
          {/* Decorative blobs */}
          <div
            className="lp-blob lp-blob-gold"
            style={{ width: 600, height: 600, top: -200, left: -200 }}
          />
          <div
            className="lp-blob lp-blob-warm"
            style={{ width: 400, height: 400, bottom: -100, right: -100 }}
          />

          <div className="lp-container" style={{ width: "100%", position: "relative", zIndex: 1 }}>
            <div className="lp-hero-inner">
              {/* Left: copy */}
              <motion.div
                initial={false}
                animate={hydrated ? "visible" : false}
                variants={heroContainerVariants}
              >
                <motion.div
                  className="lp-hero-badge"
                  variants={heroItemVariants}
                >
                  <span className="lp-hero-badge-dot" />
                  Aplikasi Manajemen Kos Indonesia
                </motion.div>

                <motion.h1
                  className="lp-hero-headline"
                  variants={heroItemVariants}
                >
                  Tahu siapa sudah bayar.<br />
                  <em>Tanpa perlu tanya.</em>
                </motion.h1>

                <motion.p
                  className="lp-hero-sub"
                  variants={heroItemVariants}
                >
                  <strong>BotKos</strong> adalah aplikasi manajemen kamar dan penyewa kos untuk pemilik kos di Indonesia.
                  Catat kamar real-time, kirim pengingat tagihan sewa otomatis via WhatsApp &amp; Telegram, dan verifikasi bukti pembayaran
                  tanpa memaksa penyewa install aplikasi.
                </motion.p>

                <motion.div
                  className="lp-hero-ctas"
                  variants={heroItemVariants}
                >
                  <AuthAwareLink authenticatedHref="/dashboard" className="lp-btn-primary">
                    Coba Gratis <ArrowUpRight size={16} />
                  </AuthAwareLink>
                  <a href="#cara-kerja" className="lp-btn-ghost">
                    Lihat cara kerjanya
                  </a>
                </motion.div>

                <motion.p
                  variants={heroItemVariants}
                  className="lp-hero-note"
                >
                  {pricingEnabled
                    ? "Gratis selamanya untuk 1–5 kamar pertama. Tidak perlu kartu kredit."
                    : "Akses uji coba gratis terbuka penuh tanpa kartu kredit. Siap dipakai dalam 5 menit."}
                </motion.p>
              </motion.div>

              {/* Right: hero card */}
              <motion.div
                className="lp-hero-visual"
                initial={false}
                animate={hydrated ? "visible" : false}
                variants={heroCardVariants}
              >
                <div className="lp-hero-card">
                  <div className="lp-hero-card-label">Kas bulan ini</div>
                  <div className="lp-hero-card-amount">Rp 18.450.000</div>
                  <div className="lp-hero-card-rows">
                    {HERO_ROWS.map((row) => (
                      <div key={row.room} className="lp-hero-row">
                        <span className="lp-hero-row-room">{row.room}</span>
                        <span className={row.statusClass}>{row.status}</span>
                        <span className="lp-hero-row-amount">{row.amount}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Floating notification badge */}
                <div className="lp-hero-float-badge">
                  <div className="lp-float-icon">
                    <CheckCircle2 size={16} />
                  </div>
                  <div className="lp-float-text">
                    <div className="lp-float-title">Pembayaran masuk</div>
                    <div className="lp-float-sub">Kamar 03 · Rp 1.800.000</div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ── Problems ── */}
        <section id="masalah" className="lp-section lp-section-tint">
          <div className="lp-container">
            <ScrollReveal>
              <span className="lp-eyebrow">Kenapa perlu BotKos?</span>
              <h2 className="lp-section-title">
                Masalah kos yang sama,<br /> berulang tiap bulan
              </h2>
              <p className="lp-section-sub">
                Bukan karena penyewa nakal - tapi karena prosesnya memang belum punya sistem yang jelas.
              </p>
            </ScrollReveal>

            <div className="lp-problems-grid">
              {PROBLEMS.map((p, i) => (
                <ScrollReveal key={p.title} delay={0.1 + i * 0.12}>
                  <div className="lp-problem-card">
                    <div className="lp-problem-icon">
                      <p.icon size={18} />
                    </div>
                    <h3 className="lp-problem-title">{p.title}</h3>
                    <p className="lp-problem-desc">{p.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── Scene Explainer ── */}
        <section id="cara-kerja" className="lp-section">
          <div className="lp-container">
            <div className="lp-explainer-wrap">
              {/* Left: copy */}
              <div>
                <ScrollReveal>
                  <span className="lp-eyebrow">Cara kerja</span>
                  <h2 className="lp-section-title">
                    Bagaimana cara kerja BotKos?<br /> Dari link ke kas dalam hitungan menit
                  </h2>
                  <p className="lp-section-sub">
                    Penyewa tidak perlu download aplikasi. Pemilik tidak perlu mengejar satu per satu.
                    Semua jalan otomatis lewat chat WhatsApp &amp; Telegram yang sudah mereka pakai sehari-hari.
                  </p>
                </ScrollReveal>

                <ScrollReveal delay={0.15}>
                  <ol style={{ marginTop: "1.75rem", display: "flex", flexDirection: "column", gap: "0.75rem", listStyle: "none", padding: 0 }}>
                    {[
                      "Satu link pendaftaran unik per properti (botkos.online/[nama-kos]/daftar)",
                      "Penyewa isi data diri, pilih kamar, dan unggah bukti transfer sendiri",
                      "Notifikasi langsung masuk ke WhatsApp atau Telegram pemilik kos",
                      "Konfirmasi 1-klik, status kamar dan estimasi kas otomatis ter-update",
                    ].map((item) => (
                      <li key={item} style={{ display: "flex", alignItems: "center", gap: "0.6rem", fontSize: "0.85rem", color: "#6B655F" }}>
                        <CheckCircle2 size={15} style={{ color: "#2D7A53", flexShrink: 0 }} />
                        {item}
                      </li>
                    ))}
                  </ol>
                </ScrollReveal>
              </div>

              {/* Right: animated scene player */}
              <ScrollReveal delay={0.1}>
                <SceneExplainer />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* ── Features ── */}
        <section id="fitur" className="lp-section lp-section-tint">
          <div className="lp-container">
            <ScrollReveal>
              <span className="lp-eyebrow">Fitur utama</span>
              <h2 className="lp-section-title">Semua yang dibutuhkan pemilik kos</h2>
              <p className="lp-section-sub">
                Dibangun khusus untuk pemilik kos Indonesia - bukan alat akuntansi rumit, bukan spreadsheet.
              </p>
            </ScrollReveal>

            <div className="lp-features-grid">
              {FEATURES.map((f, i) => (
                <ScrollReveal key={f.title} delay={0.1 + i * 0.1}>
                  <div className="lp-feature-card">
                    <div className="lp-feature-icon">
                      <f.icon size={20} />
                    </div>
                    <h3 className="lp-feature-title">{f.title}</h3>
                    <p className="lp-feature-desc">{f.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── Ringkasan & Perbandingan (GEO Citability & SEO) ── */}
        <section id="perbandingan" className="lp-section">
          <div className="lp-container">
            <ScrollReveal>
              <span className="lp-eyebrow">Ringkasan &amp; Perbandingan</span>
              <h2 className="lp-section-title">
                Apa itu BotKos dan bagaimana perbandingannya dengan Excel?
              </h2>
              <div className="lp-geo-summary">
                <p>
                  <strong>BotKos (botkos.online)</strong> adalah platform manajemen kamar dan penyewa kos berbasis web yang terintegrasi langsung dengan <strong>WhatsApp Cloud API resmi Meta</strong> dan <strong>Telegram Bot API</strong>. Dirancang khusus untuk pemilik kos di Indonesia dengan skala 5 hingga 50+ kamar, BotKos menggantikan pencatatan buku kas manual maupun spreadsheet Excel yang rawan selisih. Pemilik kos dapat memantau status kamar real-time (lunas, menunggu verifikasi, telat bayar, atau kosong), menerima bukti transfer penyewa lewat satu tautan web tanpa mewajibkan penyewa mengunduh aplikasi, serta mengirim pengingat jatuh tempo sewa secara otomatis setiap bulan.{" "}
                  {pricingEnabled ? (
                    <>
                      BotKos tersedia mulai dari paket <strong>Gratis permanen untuk 1–5 kamar</strong> hingga paket berbayar Starter (Rp59.000/bulan untuk hingga 10 kamar), Growth (Rp109.000/bulan untuk hingga 30 kamar), dan Pro (Rp199.000/bulan tanpa batas kamar).
                    </>
                  ) : (
                    <>
                      Saat ini seluruh fitur BotKos terbuka <strong>gratis penuh tanpa batas jumlah kamar</strong> dan tanpa kartu kredit selama masa akses awal agar pemilik kos dapat langsung terbantu mengelola operasionalnya.
                    </>
                  )}
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.12}>
              <div className="lp-compare-wrap">
                <table className="lp-compare-table">
                  <thead>
                    <tr>
                      <th scope="col">Aspek Operasional</th>
                      <th scope="col" className="lp-compare-highlight">BotKos</th>
                      <th scope="col">Excel / Buku Kas</th>
                      <th scope="col">Aplikasi Kos Konvensional</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getComparisonRows(pricingEnabled).map((row) => (
                      <tr key={row.aspect}>
                        <th scope="row">{row.aspect}</th>
                        <td className="lp-compare-highlight">{row.botkos}</td>
                        <td>{row.excel}</td>
                        <td>{row.conventional}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.2}>
              <div style={{ marginTop: "2.25rem", padding: "1.5rem", borderRadius: "1rem", border: "1px solid #EBD8B7", background: "#FFFFFF", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
                <div>
                  <h3 style={{ fontWeight: 700, fontSize: "1.05rem", color: "#191512" }}>Punya pertanyaan seputar manajemen kos dengan BotKos?</h3>
                  <p style={{ fontSize: "0.875rem", color: "#6B655F", marginTop: "0.25rem" }}>
                    {pricingEnabled
                      ? "Pelajari detail pendaftaran penyewa, reminder WhatsApp, verifikasi bukti transfer, hingga paket harga di halaman FAQ kami."
                      : "Pelajari detail pendaftaran penyewa, reminder WhatsApp, verifikasi bukti transfer, dan keamanan data di halaman FAQ kami."}
                  </p>
                </div>
                <Link href="/faq" className="lp-btn-primary" style={{ whiteSpace: "nowrap" }}>
                  Buka FAQ Lengkap <ArrowUpRight size={16} />
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* ── Pricing ── */}
        {pricingEnabled ? (
          <section id="harga" className="lp-section lp-section-tint">
            <div className="lp-container">
              <ScrollReveal>
                <div style={{ textAlign: "center" }}>
                  <span className="lp-eyebrow">Harga</span>
                  <h2 className="lp-section-title">Transparan dari awal</h2>
                  <p className="lp-section-sub" style={{ marginLeft: "auto", marginRight: "auto", textAlign: "center" }}>
                    Mulai gratis, upgrade sesuai kebutuhan. Tidak ada biaya tersembunyi.
                  </p>
                </div>
              </ScrollReveal>

              <div className="lp-pricing-grid">
                {PRICING.map((plan, i) => (
                  <ScrollReveal key={plan.tier} delay={0.1 + i * 0.1}>
                    <div className={`lp-pricing-card ${plan.featured ? "lp-pricing-card-featured" : ""}`}>
                      {plan.badge && (
                        <div className="lp-pricing-badge">{plan.badge}</div>
                      )}
                      <div className="lp-pricing-tier">{plan.tier}</div>
                      <div className="lp-pricing-price">
                        {plan.price}
                        {plan.period && <span>{plan.period}</span>}
                      </div>
                      <div className="lp-pricing-desc">{plan.desc}</div>
                      <div className="lp-pricing-divider" />
                      <ul className="lp-pricing-features">
                        {plan.features.map((feat) => (
                          <li key={feat} className="lp-pricing-feature-item">{feat}</li>
                        ))}
                      </ul>
                      <AuthAwareLink
                        authenticatedHref="/dashboard/billing"
                        className={`lp-pricing-cta ${plan.featured ? "lp-pricing-cta-featured" : "lp-pricing-cta-ghost"}`}
                      >
                        {plan.cta}
                      </AuthAwareLink>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
              <div className="mt-9 text-center">
                <Link href="/harga" className="lp-btn-ghost">Lihat semua tier dan fitur <ArrowUpRight size={16} /></Link>
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Closing CTA ── */}
        <section className="lp-cta-section">
          <div className="lp-cta-glow" />
          <div className="lp-container">
            <div className="lp-cta-inner">
              <ScrollReveal>
                <h2 className="lp-cta-title">
                  Mulai sekarang,<br />
                  {pricingEnabled ? (
                    <>
                      <em>gratis selamanya</em> untuk 5 kamar
                    </>
                  ) : (
                    <>
                      <em>gratis</em> untuk kelola kos Anda
                    </>
                  )}
                </h2>
                <p className="lp-cta-sub">
                  Tidak perlu kartu kredit. Tidak perlu penyewa install aplikasi.
                  Siap dalam 5 menit.
                </p>
                <div className="lp-cta-actions">
                  <AuthAwareLink authenticatedHref="/dashboard" className="lp-btn-primary">
                    Buat akun gratis <ArrowUpRight size={16} />
                  </AuthAwareLink>
                  <a href="#cara-kerja" className="lp-btn-ghost">
                    Pelajari lebih lanjut
                  </a>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="lp-container">
        <div className="lp-footer">
          <div className="lp-footer-left">
            © 2026 BotKos · botkos.online · Operasional kos otomatis tanpa istilah rumit
          </div>
          <nav className="lp-footer-links" aria-label="Navigasi footer">
            <Link href="/faq" className="lp-footer-link">FAQ</Link>
            {pricingEnabled ? <Link href="/harga" className="lp-footer-link">Harga</Link> : null}
            <Link href="/kebijakan-privasi" className="lp-footer-link">Kebijakan Privasi</Link>
            <Link href="/syarat-ketentuan" className="lp-footer-link">Syarat Layanan</Link>
            <Link href="/bantuan" className="lp-footer-link">Bantuan</Link>
          </nav>
          <div className="lp-footer-right">Dibuat untuk pemilik kos Indonesia</div>
        </div>
      </footer>
    </div>
  )
}
