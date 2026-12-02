# Mekanisme Retrieval PostgreSQL

`PostgresHistoryStore.ts` mengindeks dokumen historis ke `rag_documents` dan mencari menggunakan PostgreSQL Full-Text Search. Query dibentuk dari judul, ringkasan, commit, serta istilah kode; hasil diberi arah temporal `past`, `current`, atau `future` terhadap target PR.

Dokumen masa lalu dapat mendukung konteks keputusan. Dokumen masa depan hanya boleh dipakai sebagai retrospective outcome, bukan sebab asli. Generated summary dapat diindeks sebagai dokumen retrieval, tetapi evidence refs yang dibawa tetap harus menunjuk artefak historis asal. Summary tidak boleh menjadi bukti sirkular bagi klaimnya sendiri.

Jika PostgreSQL tidak tersedia, summary generation tetap dapat berjalan dengan context lokal dan retrieval method/fallback harus tercatat pada output.
