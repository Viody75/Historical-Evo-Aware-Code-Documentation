# Evaluation Implementation

The implemented quantitative path compares one generated candidate string and one reference string per PR. `RationaleEvaluationService` constructs a raw-evidence proxy from original PR text, non-bot discussions, commit messages, and patch excerpts using balanced round-robin selection (maximum 24 claims; 1,500 characters per claim). The generated candidate includes only `discussionNarratives` (narrative + outcome) and `whatChanged` (change + rationale), preserving their order; background, change contrast, impact, testing, retrospective outcomes, and notes are excluded. `scripts/evaluate-rationales.py` invokes `bert-score==0.3.13` and returns per-pair precision, recall, F1, and macro arithmetic means.

Stored final result: precision **0.837550**, recall **0.805054**, F1 **0.820978** across 3 PR-level pairs. The engine is `bert-score` with encoder `roberta-large`, revision `722cf37b1afa9454edce342e7895e588b6ff1d59`, 17 layers, `idf=false`, and `rescale_with_baseline=false`. The recorded BERTScore hash is `roberta-large_L17_no-idf_version=0.3.12(hug_trans=5.22.2)`.

These values measure semantic similarity to an unreviewed evidence proxy, not factual correctness or rationale completeness. The service contains no implemented Rationale Completeness calculator and no outputs from GitHub Copilot or GitKraken AI.
