# Researcher Action Required

The implementation and local technical export are complete. The following items require researcher judgment, external comparison output, or presentation tooling and must not be inferred automatically.

| Required item | Why | Thesis chapter | Recommended action | Expected output | Impact |
|---|---|---|---|---|---|
| Human review of Silver Ground Truth | The stored reference is a raw GitHub evidence proxy, not an adjudicated rationale set | III/V | Review every atomic claim against original evidence and record corrections | Reviewed JSON plus audit log | Blocks definitive BERTScore interpretation |
| Claim-level semantic verification | A valid evidence ID does not prove that the cited text semantically supports the generated claim | V | Complete `06-evaluation-support/claim-audit-template.csv` | Signed/dated CSV | Blocks factual-validity claims |
| Rationale Completeness annotation | TP/FN requires human relevance and coverage decisions | III/V | Complete `rationale-completeness-template.csv` for all three tools | Completed CSV and RC calculations | Blocks RC result reporting |
| GitHub Copilot output | No local comparison output exists | V | Run the frozen prompt/data protocol and save unedited output | Function-mapped JSON | Blocks three-tool comparison |
| GitKraken AI output | No local comparison output exists | V | Run the same frozen protocol and save unedited output | Function-mapped JSON | Blocks three-tool comparison |
| Developer evaluation | No participant responses, durations, SUS, or qualitative data exist | V | Conduct the approved study using the supplied tasks | De-identified dataset and analysis | Blocks developer-study findings |
| Application screenshots | Automated browser capture was not available in this execution | IV/V | Follow `04-system-implementation/screenshot-requirements.md` | PNG/SVG with captions | Does not block technical writing |
| Rendered diagrams | Editable Mermaid exists, but no Mermaid renderer is installed | III/IV | Render `08-diagrams/source/*.mmd` to SVG | 16 SVG files | Does not block method writing |
| GitHub-hosted CI/CD verification | The actual workflow and local three-condition evidence exist, but no external test-repository run was triggered | IV/V | Configure the two repository secrets, run workflow dispatch and one merged test PR, then retain the workflow URL/log artifacts | Workflow URL, job summary, and uploaded logs | Blocks production CI/CD effectiveness claim |
| Webhook security decision | Current webhook checks an optional shared header but not GitHub HMAC signature | IV/VI | Decide whether to implement HMAC verification and queueing before production | Security decision record | Blocks production-readiness claim |
