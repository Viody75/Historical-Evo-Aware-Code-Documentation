# Identifikasi Perubahan pada Tingkat Fungsi

Implementasi berada pada `app/history-viewer/lib/functionGranularity.ts`. Unit analisisnya adalah satu hunk pada satu patch commit. Parser membaca header unified diff, nomor baris sebelum/sesudah, baris konteks, penambahan, dan penghapusan.

Pengenalan callable menggunakan pola deterministik untuk fungsi/metode JavaScript–TypeScript, Python, Rust, Go, serta bentuk metode umum. Urutan pencarian ialah: signature yang berubah, konteks pada header hunk, lalu signature dalam baris konteks. Hasil `mapped` selalu memuat metode deteksi dan tingkat keyakinan. Hasil tanpa signature tidak dipaksakan menjadi fungsi:

- `outside_function`: berkas konfigurasi/non-source atau perubahan import/module yang jelas;
- `unresolved`: source hunk tidak memiliki konteks signature yang cukup;
- `mapped`: nama callable terdeteksi dan identitas dapat dibentuk.

Rentang akhir fungsi bukan hasil AST. `startLine` berasal dari baris signature atau awal hunk dan `endLine` adalah estimasi cakupan hunk. `rangeSource` menjaga keterbatasan tersebut tetap terlihat.

Pada kasus nyata PR `vercel/next.js#95065`, sistem membaca 21 hunk: 6 dipetakan ke callable dan 15 dinyatakan `unresolved`. Proporsi ini adalah keluaran nyata, bukan ukuran akurasi empiris.
