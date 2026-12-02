# Tipe Perubahan yang Didukung

Klasifikasi lama tetap dipertahankan: kondisi kontrol/loop, statement, komentar, class/interface, parameter, return type, dan perpindahan statement. Perbedaannya, klasifikasi kini dilekatkan pada kunci `commit + file + hunk + function scope + category`.

| Skenario | Status | Catatan |
|---|---|---|
| Body fungsi berubah | Didukung heuristik | Signature harus tampak pada header/konteks hunk |
| Parameter/signature berubah | Didukung terbatas | Nama fungsi harus tetap sama |
| Add/delete fungsi | Didukung terbatas | Signature berada pada sisi tambah/hapus |
| Dua fungsi, kategori sama | Didukung | Seed tetap terpisah |
| Import/config/module statement | Dibedakan | `outside_function` |
| Rename/move/split/merge | Tidak didukung | `unresolved`, tanpa lineage otomatis |
| Multi-language | Terbatas | Regex, bukan parser AST |
