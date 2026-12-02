# Catatan Migrasi

Tidak ada migration database. Langkah adopsi:

1. Jalankan `npm run test:function-granularity` dan `npx tsc --noEmit`.
2. Snapshot lama tetap dapat dibuka; field baru bersifat opsional.
3. Untuk memperoleh function metadata pada summary, lakukan regeneration eksplisit pada snapshot salinan/eksperimen baru.
4. Jangan menimpa metrics/ground truth lama; beri experiment ID dan version manifest baru.
5. Consumer eksternal harus memperlakukan `functionId` sebagai nullable dan memeriksa `mappingStatus`.

Jika kemudian dibuat tabel function ter-normalisasi, migration harus menjaga JSON asli, unique key change instance, dan relasi evidence; pekerjaan tersebut berada di luar revisi ini.
