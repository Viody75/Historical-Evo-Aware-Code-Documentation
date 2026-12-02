# LLM Interaction

Provider: OpenAI Responses API (`POST https://api.openai.com/v1/responses`). Stored final model: `gpt-5-mini`. Requests use low reasoning effort, low verbosity, and strict JSON Schema.

Generation has two stages. The main call produces background, discussion narratives, what-changed statements, impact, testing, retrospective outcomes, and notes. Change contrast is generated in batches of eight with an 8,000-token output cap. If a batch is missing, reordered, or invalid JSON, it is recursively split; authentication/network errors are not disguised by splitting.

System instructions require English structured narratives, supplied commit/evidence IDs only, cause–effect–solution rationale, conservative inference, and temporal separation. Candidate discussion text is routed locally but must still be judged relevant by generation. Deterministic labels, significance, IDs, and implementation refs cannot be renamed. The exact final-code system instructions and request settings are exported in `examples/actual-prompt-template.json` from the constants used by `SnapshotSummaryService`.

The earlier HTTP request was not logged. Therefore, `examples/prompt-context.json` is explicitly a reconstruction and is not presented as an exact historical request body; `examples/llm-response.json` is stored validated output. Credentials are never exported.
