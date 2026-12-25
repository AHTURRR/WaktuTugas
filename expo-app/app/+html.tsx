import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <title>WaktuTugas — Asisten Jadwal Tugas &amp; Fokus Kuliah</title>
        <meta
          name="description"
          content="Ubah tumpukan deadline kuliah jadi jadwal belajar 14 hari yang realistis, dilengkapi Study Copilot, Auto-Input WA/OCR, timer fokus, dan papan tugas kelas real-time."
        />
        <meta name="theme-color" content="#3B49FF" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#0E0D20" media="(prefers-color-scheme: dark)" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="WaktuTugas — Asisten Jadwal Tugas &amp; Fokus Kuliah" />
        <meta
          property="og:description"
          content="Susun jadwal belajar otomatis 14 hari (WIB) tanpa tabrakan kuliah, lengkap dengan Pomodoro, Study Copilot, dan link tugas sekelas real-time."
        />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: webPolishCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const webPolishCss = `
:root {
  color-scheme: light;
}
:root[data-theme="dark"] {
  color-scheme: dark;
}
body {
  background-color: #F6F7FB;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
  }
  :root:not([data-theme="light"]) body {
    background-color: #0E0D20;
  }
}
:root[data-theme="dark"] body {
  background-color: #0E0D20;
}

/* Hilangkan kotak fokus oranye bawaan browser pada klik mouse, pertahankan :focus-visible yang jelas untuk keyboard */
input, textarea, select, button, a, [role="button"], [role="tab"] {
  outline: none;
}
button:focus-visible,
a:focus-visible,
[role="button"]:focus-visible,
[role="tab"]:focus-visible {
  outline: 2px solid #3B49FF;
  outline-offset: 2px;
}
:root[data-theme="dark"] button:focus-visible,
:root[data-theme="dark"] a:focus-visible,
:root[data-theme="dark"] [role="button"]:focus-visible,
:root[data-theme="dark"] [role="tab"]:focus-visible {
  outline: 2px solid #FFD426;
  outline-offset: 2px;
}

/* Pastikan elemen nonaktif tidak menampilkan cursor pointer */
[aria-disabled="true"],
button:disabled,
input:disabled {
  cursor: not-allowed !important;
}

/* Scrollbar halus dan serasi tema terang & gelap */
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(19, 18, 41, 0.22) transparent;
}
:root[data-theme="dark"] * {
  scrollbar-color: rgba(197, 202, 255, 0.28) #0E0D20;
}
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(19, 18, 41, 0.22);
  border-radius: 999px;
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(19, 18, 41, 0.36);
}
:root[data-theme="dark"] ::-webkit-scrollbar-track {
  background: #0E0D20;
}
:root[data-theme="dark"] ::-webkit-scrollbar-thumb {
  background: rgba(197, 202, 255, 0.26);
}
:root[data-theme="dark"] ::-webkit-scrollbar-thumb:hover {
  background: rgba(197, 202, 255, 0.42);
}
`;
