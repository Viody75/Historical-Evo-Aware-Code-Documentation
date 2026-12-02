# Evaluation Reproducibility

## Fixed inputs

- Snapshot: `vercel-next-js-2026-12-01T17-09-21-464Z`.
- Stored summaries generated at `2026-12-01T17:44:09.749Z` with model `gpt-5-mini`.
- Ground truth: `history/evaluation/ground-truth.json` copied into this bundle.
- Candidate: `history/evaluation/generated-comparison.json`.
- Encoder: `roberta-large` revision `722cf37b1afa9454edce342e7895e588b6ff1d59`, 17 layers.
- BERTScore hash: `roberta-large_L17_no-idf_version=0.3.12(hug_trans=5.22.2)`.
- Runtime: Python 3.13.5; `bert-score==0.3.13`, module version 0.3.12, `transformers==5.22.2`, `torch==2.15.0`, `tokenizers==0.23.3`.

## Execution

The application service writes JSON inputs and runs `scripts/evaluate-rationales.py` with `--language en --model-type roberta-large --num-layers 17 --batch-size 64 --nthreads 4`. It validates IDs/counts/finite metrics and stores the metric, package versions, encoder revision/hash, and extraction policies. The stored run used the BERTScore engine, not the lexical fallback.

## Reproducibility limits

The encoder identity, cached model revision, BERTScore hash, Python version, and relevant package versions are now recorded. Exact hardware, OS-level libraries, and floating-point execution can still introduce small differences. The exporter copies the stored result rather than downloading or re-running the encoder. External-tool candidates and human RC annotations are absent. Fill `rationale-completeness-template.csv` only after evidence review; calculate `RC = TP / (TP + FN) × 100%` from relevant reference items, reporting the denominator and adjudication procedure.
