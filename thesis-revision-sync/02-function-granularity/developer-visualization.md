# Developer Visualization: Function Evolution Explorer

Visualisasi function-level tersedia pada halaman detail snapshot, di antara
ringkasan snapshot dan workspace historis. Komponen aktualnya adalah
`app/history-viewer/components/FunctionEvolutionExplorer.tsx`.

## Informasi yang ditampilkan

1. **Coverage cards:** jumlah instance yang ditampilkan, mapped, unresolved, dan
   logical function. `outside_function` tetap dipertahankan pada data, tetapi
   tidak dirender karena tidak memiliki konteks fungsi untuk panel kode.
2. **Tab status:** daftar dipisahkan menjadi **Mapped** dan **Unresolved** agar
   developer langsung melihat tingkat keberhasilan pemetaan.
3. **Kartu fungsi distinct:** change instance berstatus `mapped` dikelompokkan
   berdasarkan `functionId`. Satu fungsi hanya memiliki satu kartu yang memakai
   commit paling awal sebagai representatif. Badge **X changes** menunjukkan
   jumlah commit unik pada kronologi fungsi tersebut. Kartu diurutkan dari
   jumlah perubahan terbanyak ke paling sedikit; commit pertama menjadi
   tie-breaker jika jumlahnya sama. Instance `unresolved` dikelompokkan
   berdasarkan direktori file yang sama karena identitas fungsi belum dapat
   dibuktikan, tetapi kesinambungan konteks file masih tersedia.
4. **Filter dan search:** filter PR serta pencarian nama fungsi, file, commit,
   change/function ID, atau alasan mapping berhenti.
5. **Alasan unresolved:** UI tetap menjelaskan alasan pemetaan fungsi belum
   terselesaikan, tetapi tidak menampilkan label `stopped`, tahap deteksi,
   lokasi hunk, atau panel **Mapping stopped here**.
6. **Kronologi commit:** setiap tahap memakai SHA pendek sebagai identitas
   commit dan dipisahkan panah ke kanan hingga commit **Newest**. Urutan ini
   dibentuk dari lineage deterministik, tanpa merender timeline lineage sebagai
   bagian terpisah.
7. **Panel kode:** direktori file, snippet `before` dan `after`, serta version ID
   ditampilkan untuk commit yang dipilih. Baris yang dihapus diberi latar merah
   dan penanda minus pada sisi `before`; baris yang ditambahkan diberi latar
   hijau dan penanda plus pada sisi `after`. Baris konteks tetap netral.
8. **Rationale per perubahan:** kategori, significance, cause–effect–solution,
   evidence source/scope, serta evidence refs yang dapat ditelusuri.
9. **Sinkronisasi Evolution Timeline:** ketika developer memilih commit pada
   kronologi fungsi, Evolution Timeline otomatis memilih PR dan commit yang
   sama, membuka file terdampak pada direktori **Code Snippet**, dan menggulir
   viewport ke patch file tersebut. Dengan demikian, detail fungsi dan konteks
   evolusi tetap terhubung tanpa viewer repository tambahan.

## Sumber data

- Jika `summary/index.json` post-revision menyimpan `functionLineages`, UI
  memakainya secara internal untuk membentuk kronologi commit.
- Untuk snapshot lama, UI menjalankan analisis deterministik pada payload
  `history.json`, sehingga tab, mapping, dan snippet dapat dilihat tanpa LLM.
- LLM tidak membentuk identity, version, range, hunk, atau lineage. LLM hanya
  menyusun narasi `before`, `after`, dan `rationaleEvidence*`; referensinya
  disaring dengan allow-list evidence sebelum disimpan.

## Cara mengakses

1. Jalankan `npm run dev`.
2. Buka salah satu halaman `/history-snapshots/<snapshotId>`.
3. Cari bagian **Function Change Explorer**.
4. Pilih tab **Mapped** atau **Unresolved**, lalu gunakan filter PR/search.
5. Pilih change instance dan commit kronologis untuk membandingkan snippet
   sebelum–sesudah serta rationale-nya.
6. Pilih salah satu commit pada kronologi untuk memfokuskan commit dan file yang
   sama secara otomatis pada bagian **Evolution Timeline → Code Snippet**.
7. Pada tab **Unresolved**, pilih kelompok file untuk melihat kronologi commit,
   kode sebelum–sesudah, rationale, dan alasan pemetaan belum terselesaikan.

Jumlah atau indeks hunk tidak ditampilkan pada daftar change instance maupun
panel commit normal agar fokus tetap pada fungsi, commit, dan perubahan kode.
Informasi hunk tetap dipertahankan dalam model data sebagai evidence, tetapi
tidak ditampilkan pada kartu maupun panel detail explorer.

Production build dan HTTP smoke test terhadap snapshot kasus nyata telah lulus.
Screenshot belum diklaim karena tidak diambil pada eksekusi ini.
