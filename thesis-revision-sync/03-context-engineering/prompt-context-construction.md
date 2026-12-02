# Konstruksi Prompt Context

Context pack sekarang berisi:

- metadata PR dan anchor temporal;
- deterministic metrics;
- seluruh `functionChangeInstances`, termasuk unresolved/non-function;
- seed per instance dengan before/after snippet;
- discussion manusia yang telah dibersihkan;
- commit dan patch excerpt;
- retrieved evolution context beserta arah temporal.

System instruction meminta satu `changeContrast` untuk setiap seed dalam urutan yang sama dan melarang perubahan label/signifikansi/ref. LLM berfungsi sebagai penyusun narasi, bukan penentu identitas atau klasifikasi. `prompt-context-example.json` adalah rekonstruksi redacted dari data nyata, bukan klaim sebagai raw API log.
