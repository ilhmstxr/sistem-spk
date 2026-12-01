import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <div className="font-mono text-3xl font-bold text-slate-900">404</div>
        <h1 className="mt-2 text-base font-bold text-slate-900">Halaman Tidak Ditemukan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Rute yang Anda tuju tidak tersedia di NeoVendor DSS.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
