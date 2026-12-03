# Panduan Aktifkan Google Sign-In (Supabase + Expo)

Implementasi kode **Google Sign-In** sudah siap di:
- `expo-app/src/data/supabaseClient.ts` (`detectSessionInUrl: Platform.OS === 'web'`)
- `expo-app/src/state/AuthContext.tsx` (`signInWithGoogle()` untuk Web + Android/iOS via `expo-web-browser` & `expo-linking`)
- `expo-app/app/login.tsx` (Tombol utama **Lanjutkan dengan Google** + tab **Demo Lokal**)

Untuk mengaktifkannya di Supabase Cloud:

1. **Google Cloud Console (Credentials -> OAuth 2.0 Client ID)**:
   - Buat **Web application** OAuth Client ID.
   - Tambahkan **Authorized redirect URI**:
     `https://<project-ref>.supabase.co/auth/v1/callback`
   - Salin **Client ID** dan **Client Secret**.

2. **Supabase Dashboard (Authentication -> Providers -> Google)**:
   - Aktifkan toggle **Enable Sign in with Google**.
   - Tempel **Client ID** dan **Client Secret** dari langkah 1, lalu simpan.

3. **Supabase Dashboard (Authentication -> URL Configuration -> Redirect URLs)**:
   - Tambahkan URL berikut ke daftar **Redirect URLs**:
     - `waktutugas://auth/callback` (untuk aplikasi Android/iOS)
     - `http://localhost:8081` (untuk Expo Web lokal)
     - Domain produksi web Anda (jika sudah di-deploy).
