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
  background-color: #F4F7F4;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
  }
  :root:not([data-theme="light"]) body {
    background-color: #0F1A14;
  }
}
:root[data-theme="dark"] body {
  background-color: #0F1A14;
}

/* Hilangkan kotak fokus oranye bawaan browser pada klik mouse, pertahankan :focus-visible yang halus untuk keyboard */
input, textarea, select, button, a, [role="button"], [role="tab"] {
  outline: none;
}
button:focus-visible,
a:focus-visible,
[role="button"]:focus-visible,
[role="tab"]:focus-visible {
  outline: 2px solid #2A7D56;
  outline-offset: 2px;
}
:root[data-theme="dark"] button:focus-visible,
:root[data-theme="dark"] a:focus-visible,
:root[data-theme="dark"] [role="button"]:focus-visible,
:root[data-theme="dark"] [role="tab"]:focus-visible {
  outline: 2px solid #D8EE98;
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
  scrollbar-color: rgba(15, 26, 20, 0.22) transparent;
}
:root[data-theme="dark"] * {
  scrollbar-color: rgba(216, 238, 152, 0.28) #0F1A14;
}
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(15, 26, 20, 0.22);
  border-radius: 999px;
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(15, 26, 20, 0.36);
}
:root[data-theme="dark"] ::-webkit-scrollbar-track {
  background: #0F1A14;
}
:root[data-theme="dark"] ::-webkit-scrollbar-thumb {
  background: rgba(216, 238, 152, 0.26);
}
:root[data-theme="dark"] ::-webkit-scrollbar-thumb:hover {
  background: rgba(216, 238, 152, 0.42);
}
`;
