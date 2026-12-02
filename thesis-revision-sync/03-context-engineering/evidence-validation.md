# Validasi dan Sanitasi Bukti

Validator membentuk allow-list dari ID issue, discussion, commit, patch, dan retrieved document non-future. Referensi yang tidak tersedia dibuang. Bila sebuah `whatChanged` kehilangan seluruh ref, sistem memakai commit terkait yang benar-benar ada; jika tidak ada, fallback ke issue dan mengubah source menjadi `inferred`.

Discussion narrative tanpa discussion ref valid dibuang. Retrospective outcome hanya menerima ref dari dokumen berarah `future`. Validitas ini membuktikan keberadaan dan scope referensi, bukan entailment semantik penuh. Penilaian apakah isi bukti benar-benar mendukung klaim masih memerlukan audit claim-level/manual review.
