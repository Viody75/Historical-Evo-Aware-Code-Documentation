# Rencana Pengujian

Tujuan pengujian adalah memverifikasi perilaku deterministik yang ditambahkan, bukan mengukur akurasi empiris. Fixture sintetis dipakai agar kondisi dan ekspektasi dapat dikontrol. Test 08 memakai validator yang sama dengan pipeline summary.

Perintah eksekusi:

```bash
env -u NODE_EXTRA_CA_CERTS -u NODE_USE_SYSTEM_CA npm run test:function-granularity
env -u NODE_EXTRA_CA_CERTS -u NODE_USE_SYSTEM_CA npx tsc --noEmit
```

Kriteria umum: tidak ada identitas fungsi palsu, instance berbeda tidak digabung, lineage ambigu tidak dihubungkan, dan evidence ref invalid tidak lolos.

Visualisasi diverifikasi melalui production build dan HTTP smoke test pada
halaman snapshot aktual. Pengujian ini memastikan panel dirender; pengujian
interaksi browser otomatis dan screenshot tetap dapat ditambahkan terpisah.
