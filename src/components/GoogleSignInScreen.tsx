import { ClipboardList, FileSpreadsheet, Printer, ArrowRightLeft } from 'lucide-react';

interface GoogleSignInScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function GoogleSignInScreen({
  onSignIn,
  isSigningIn,
  notice,
}: GoogleSignInScreenProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Retur Blister
        </span>
        <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
          Gudang Sentul · Produksi
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-10 items-stretch">
          <section className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-blue-700 tracking-wide mb-3">
              Terhubung Langsung ke Google Sheets
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] text-balance mb-4">
              Kelola reject blister dan surat jalan retur tanpa olah pivot manual.
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed max-w-xl mb-8">
              Hubungkan akun Google Anda untuk membaca spreadsheet retur blister secara
              langsung, melihat sisa barang yang perlu diretur per vendor, melampirkan foto
              catatan produksi, dan mencetak surat jalan saat vendor datang.
            </p>

            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5 pt-6 border-t border-slate-200">
              <div className="flex items-start gap-3">
                <ArrowRightLeft className="w-4 h-4 text-slate-700 mt-1 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Pantau Sisa vs Sudah Retur
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Total reject, jumlah yang sudah dibuat surat jalan, dan sisa yang perlu
                    diretur dihitung otomatis per vendor.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ClipboardList className="w-4 h-4 text-slate-700 mt-1 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Input Cepat + Foto Catatan
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Simpan foto catatan produksi langsung pada baris data reject saat barang
                    dibawa ke gudang Sentul.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Printer className="w-4 h-4 text-slate-700 mt-1 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Cetak Surat Jalan Siap Pakai
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Pilih barang retur penuh atau sebagian per vendor, lalu cetak surat jalan
                    A4 lengkap dengan kolom tanda tangan.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-4 h-4 text-slate-700 mt-1 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Data Tetap di Spreadsheet Anda
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                    Setiap penambahan dan perubahan selalu meminta konfirmasi sebelum disimpan
                    kembali ke Google Sheets.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 flex items-center">
            <div className="w-full bg-white border border-slate-200 rounded-xl p-8">
              <h2 className="text-lg font-semibold text-slate-900 mb-2">
                Masuk dengan Google
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Gunakan akun Google yang memiliki akses ke spreadsheet retur blister Anda.
              </p>

              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-5 h-5 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
                <span>{isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}</span>
              </button>

              {notice && (
                <p
                  role="alert"
                  className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 leading-relaxed"
                >
                  {notice}
                </p>
              )}

              <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 leading-relaxed space-y-1.5">
                <p className="font-medium text-slate-700">Layanan yang diakses:</p>
                <p>
                  Google Sheets — membaca dan memperbarui data spreadsheet retur blister
                  pilihan Anda.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
