# Perbandingan Sebelum dan Sesudah

| Aspek | Sebelum | Sesudah |
|---|---|---|
| Unit seed | satu per kategori global PR | satu per commit/file/hunk/category |
| Dua fungsi, kategori sama | evidence digabung | change ID dan evidence terpisah |
| Identitas fungsi | tidak tersedia | logical/version/change IDs |
| Non-function change | tidak eksplisit | `outside_function` |
| Ambiguity | dapat terserap ke kategori PR | `unresolved` dengan metode deteksi |
| Prompt | metrics + seed kategori | ditambah function instances dan metadata scope |
| Final summary | PR-level | tetap PR-level, ditambah function traceability |
| Evidence sanitizer | private di service | pure reusable dan teruji |
| Database | JSON/RAG schema lama | tidak berubah; field baru tetap pada JSON |

Perubahan tidak mengubah fakta historis atau output eksperimen lama. Fingerprint schema 3 mencegah reuse diam-diam ketika regeneration secara eksplisit dilakukan.
