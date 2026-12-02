# Batasan Implementasi

1. Mekanisme bersifat patch-based heuristic, bukan AST atau language server.
2. Header hunk Git tidak selalu mencantumkan fungsi; kasus tersebut sengaja `unresolved`.
3. Satu hunk yang mencakup beberapa callable berbeda dianggap ambigu.
4. Nomor akhir fungsi adalah estimasi cakupan hunk, bukan batas sintaksis lengkap.
5. Parent commit tidak tersedia pada kontrak historis saat ini; before/after adalah sisi unified diff.
6. `functionId` berubah ketika file atau nama berubah sehingga move/rename tidak disambungkan.
7. Referensi hunk baru belum menjadi jenis referensi mandiri dalam database; referensi patch tetap dipakai oleh validator LLM.
8. Tidak ada migration tabel ter-normalisasi; metadata tersimpan pada JSON summary/raw payload.
9. Passing fixture tests membuktikan perilaku fungsional untuk skenario tersebut, bukan akurasi populasi repository publik.
