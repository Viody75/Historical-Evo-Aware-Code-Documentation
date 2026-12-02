# Kasus Uji

| ID | Input | Ekspektasi utama |
|---|---|---|
| T01 | satu fungsi dengan body berubah | fungsi, before/after version, dan hunk terpetakan |
| T02 | dua fungsi dalam satu PR | dua change/function ID terpisah |
| T03 | kondisi berubah pada dua fungsi | kategori sama tetapi seed/evidence terpisah |
| T04 | fungsi yang sama pada dua PR | logical ID sama; change/version ID berbeda; lineage tersusun kronologis |
| T05 | patch tanpa rationale manusia | source tetap patch, tidak menjadi fakta intent |
| T06 | rename dalam satu hunk | unresolved tanpa logical function ID |
| T07 | perubahan JSON config | outside_function |
| T08 | ref discussion fiktif | ref dibuang, fallback commit nyata dan inferred |

Fixture ada pada `tests/function-granularity.test.ts` dan seluruhnya ditandai sebagai data sintetis.
