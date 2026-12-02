# Identitas dan Versi Fungsi

Tiga identitas dibedakan secara eksplisit:

| Entitas | Pembentukan | Makna |
|---|---|---|
| Logical function | hash `repository:filePath:functionName` | Fungsi yang sama selama nama dan lokasi stabil |
| Function version | hash `functionId:commitSha:before/after` | Objek keadaan fungsi pada sisi patch tertentu |
| Change instance | hash repo, PR, commit, file, hunk, dan scope | Satu kejadian perubahan individual |

ID dibuat dengan FNV-1a 32-bit untuk kestabilan lokal, bukan sebagai mekanisme keamanan. Selain ID, `FunctionChangeInstance` menyimpan objek `identity`, `beforeVersion`, dan `afterVersion`. Objek versi memuat commit, side, file, signature, range, snippet, dan detection method. `beforeVersion` kosong pada penambahan fungsi dan `afterVersion` kosong pada penghapusan. Karena payload GitHub saat ini tidak menyimpan parent SHA, `parentCommitSha` sengaja `null`; versi “before” berarti sisi kiri patch commit, bukan source lengkap yang diambil ulang dari parent.

Kontrak baru bersifat opsional pada summary lama sehingga snapshot terdahulu tetap dapat dibaca tanpa migrasi database.
