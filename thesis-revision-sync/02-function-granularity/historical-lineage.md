# Lineage Historis

Lineage yang didukung bersifat konservatif: dua perubahan dihubungkan hanya ketika repository, path berkas, dan nama fungsi sama. `buildFunctionLineages()` mengumpulkan change dari beberapa PR, mengurutkannya berdasarkan `committedAt`, mendeduplikasi version object, dan menghasilkan `firstSeenAt`, `lastSeenAt`, serta daftar PR. `functionId` menjadi kunci penghubung.

Didukung:

- perubahan body dengan nama/path stabil;
- perubahan parameter atau signature dengan nama stabil;
- penambahan dan penghapusan ketika signature tampak pada patch;
- fungsi yang sama pada beberapa PR, selama identitas stabil.

Tidak diasosiasikan otomatis:

- rename, move, split, atau merge;
- beberapa callable berbeda dalam satu hunk ambigu;
- anonymous/nested function tanpa nama yang dapat diandalkan;
- overload yang hanya dapat dibedakan melalui informasi tipe/kelas penuh.

Rename yang terdeteksi sebagai signature lama dan baru dengan nama berbeda menghasilkan `mappingStatus=unresolved`, bukan hubungan lineage spekulatif.

Pada snapshot nyata `vercel/next.js` yang dipakai, terbentuk empat lineage group mapped tetapi tidak ada function ID yang muncul pada lebih dari satu PR. Oleh sebab itu, kemampuan pengurutan lintas PR diverifikasi melalui Test 04 sintetis; artefak publik tersebut tidak diklaim sebagai demonstrasi cross-PR positif.
