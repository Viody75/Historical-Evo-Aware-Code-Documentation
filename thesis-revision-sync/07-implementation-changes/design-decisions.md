# Keputusan Desain

1. **Heuristic patch parser, bukan AST multi-language.** Pilihan ini feasible dengan payload yang sudah tersedia dan tidak menambah dependency besar. Konsekuensinya, unresolved harus dipertahankan.
2. **Backward-compatible optional fields.** Function metadata ditambahkan pada kontrak summary tanpa menghapus field lama atau memerlukan migration.
3. **Identity konservatif.** Stable ID hanya selama repository/path/name sama; false linkage dianggap lebih berbahaya daripada unresolved.
4. **Instance before grouping.** Seed dibentuk per hunk/category, sedangkan grouping hanya untuk presentasi.
5. **Deterministic identity tetap di luar LLM.** LLM menyusun narasi, tetapi tidak boleh mengganti label, ID, significance, atau reference.
6. **Evidence validator diekstrak sebagai pure function.** Hal ini memungkinkan Test 08 menjalankan kode sanitasi yang sama dengan service.
7. **Empirical output lama tidak ditimpa.** Artefak pre-revision dan post-revision dipisahkan melalui metadata provenance.
