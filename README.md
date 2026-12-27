# 3D RAB — Desain Bangunan 3D + RAB

Aplikasi Next.js untuk membuat desain bangunan 3D sekaligus menghitung Rencana
Anggaran Biaya (RAB). Data proyek disimpan di **SQLite** melalui Drizzle ORM.

## Menjalankan

```bash
npm install
cp .env.example .env   # opsional, lihat bagian Database
npm run dev
```

Buka http://localhost:3000.

Perintah lain:

```bash
npm run build      # build produksi
npm run start      # jalankan hasil build
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
```

## Database (SQLite)

- Driver: [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3)
  (native module, tidak di-bundle oleh Next.js — lihat `serverExternalPackages`
  di `next.config.ts`).
- ORM: `drizzle-orm/better-sqlite3`, skema di `src/db/schema.ts`.
- Lokasi berkas default: `./data/app.db`. Ubah lewat variabel lingkungan:

  ```env
  DATABASE_URL="file:./data/app.db"     # relatif terhadap root proyek
  DATABASE_URL="file:/var/data/app.db"  # path absolut
  DATABASE_URL=":memory:"               # untuk pengujian
  ```

  Bila `DATABASE_URL` tidak diset, aplikasi memakai `file:./data/app.db`.

- Tabel `projects` dibuat otomatis saat pertama kali dipakai
  (`src/db/ensure.ts`), jadi aplikasi langsung jalan tanpa langkah migrasi.
- Perintah Drizzle Kit (opsional, untuk mengelola skema secara eksplisit):

  ```bash
  npm run db:push      # sinkronkan skema ke berkas SQLite (idempoten)
  npm run db:generate  # buat berkas migrasi SQL di ./drizzle
  npm run db:studio    # GUI Drizzle Studio
  ```

- Berkas database (`data/*`, `*.db`, `*.db-wal`, `*.db-shm`) tidak di-commit.

### Tipe data

| Konsep        | Tipe SQLite                                     |
| ------------- | ----------------------------------------------- |
| `id`          | `INTEGER PRIMARY KEY AUTOINCREMENT`             |
| `name`, `type`| `TEXT`                                          |
| `elements`, `settings` | `TEXT` berisi JSON (`mode: "json"` di Drizzle, otomatis encode/decode) |
| `created_at`, `updated_at` | `INTEGER` milidetik epoch (`mode: "timestamp_ms"`, dibaca sebagai `Date`) |

### Catatan deploy (serverless, mis. Vercel)

Fungsi serverless hanya punya filesystem yang bisa ditulis di `/tmp` dan bersifat
sementara, sehingga berkas SQLite lokal tidak persisten. Untuk data yang bertahan,
gunakan path absolut ke volume persisten (`DATABASE_URL="file:/var/data/app.db"`)
atau driver libSQL/Turso, dan ganti driver di `src/db/index.ts` bila diperlukan.
