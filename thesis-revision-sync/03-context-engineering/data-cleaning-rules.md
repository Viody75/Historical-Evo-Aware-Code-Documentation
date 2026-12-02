# Aturan Pembersihan Data

| Data | Transformasi | Dipertahankan/Dibuang | Alasan |
|---|---|---|---|
| Markdown/HTML discussion | tag dan formatting dibersihkan untuk prompt | teks substantif dipertahankan | mengurangi noise tanpa mengubah sumber snapshot |
| Bot/deployment chatter | difilter dari ringkasan discussion | dibuang dari prompt naratif | bukan diskusi manusia substantif |
| Discussion panjang | middle truncation dengan marker | awal/akhir dipertahankan | batas context dan transparansi omission |
| Patch | excerpt maksimal 120 baris/6.000 karakter, total 60.000 | patch sumber tetap utuh di snapshot | mengendalikan ukuran prompt |
| Retrieved document | maksimal 2.500 karakter, total 18.000 | metadata/ref dipertahankan | context budget |
| Credential | tidak diekspor | selalu dibuang/redacted | keamanan |
| Evidence ref invalid | disaring | hanya ID yang dapat di-resolve | mencegah citation palsu |

Aturan ini bersifat engineering decision dari kode repository, bukan threshold yang diklaim berasal dari publikasi akademik.
