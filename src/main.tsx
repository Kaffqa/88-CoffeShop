import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ConvexProvider, ConvexReactClient } from 'convex/react';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import './index.css';

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

function MissingConvexBanner() {
  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2B1D14] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-[#E8DDD0] rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-[#4A2C17] text-white px-6 py-4 flex items-center gap-3">
          <img
            src="/logo-88.jpg"
            alt="Logo 88 Coffee"
            className="w-10 h-10 rounded-full object-cover bg-white"
          />
          <div>
            <h1 className="text-lg font-bold">88-FEFO — Setup Backend Convex</h1>
            <p className="text-xs text-[#E8DDD0]">88 Coffee Kota Lama Banyumas</p>
          </div>
        </div>
        <div className="p-6 space-y-4 text-sm">
          <p className="text-[#6E5D50]">
            Aplikasi belum terhubung ke deployment Convex Cloud karena variabel{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#FAF6F0] border border-[#E8DDD0] text-[#2B1D14]">
              VITE_CONVEX_URL
            </code>{' '}
            belum ditemukan.
          </p>
          <ol className="list-decimal list-inside space-y-2 text-[#2B1D14]">
            <li>
              Jalankan <code className="px-1.5 py-0.5 rounded bg-[#FAF6F0] border border-[#E8DDD0]">npx convex dev</code>{' '}
              di terminal proyek untuk login &amp; membuat deployment Convex.
            </li>
            <li>
              Jalankan fungsi seed awal:{' '}
              <code className="px-1.5 py-0.5 rounded bg-[#FAF6F0] border border-[#E8DDD0]">
                npx convex run seed:seedAll
              </code>
            </li>
            <li>
              Muat ulang halaman ini setelah file <code className="px-1.5 py-0.5 rounded bg-[#FAF6F0] border border-[#E8DDD0]">.env.local</code>{' '}
              terbuat otomatis.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root')!);

if (!convexUrl) {
  root.render(
    <React.StrictMode>
      <MissingConvexBanner />
    </React.StrictMode>
  );
} else {
  const convex = new ConvexReactClient(convexUrl);
  root.render(
    <React.StrictMode>
      <ConvexProvider client={convex}>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </ConvexProvider>
    </React.StrictMode>
  );
}
