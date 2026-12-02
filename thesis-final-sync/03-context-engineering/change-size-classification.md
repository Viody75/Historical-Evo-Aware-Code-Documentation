# Change Size Classification

The local weighted scope is:

`W = 3F + 2C + H + ceil((A + D) / 40)`

where `F` is unique files, `C` commits, `H` hunks, `A` additions, and `D` deletions.

- **Large** when `W ≥ 24`, or `F ≥ 8`, or `C ≥ 5`, or `H ≥ 12`.
- **Medium** when `W ≥ 10`, or `F ≥ 3`, or `C ≥ 2`, or `H ≥ 4`.
- **Small** otherwise.

- PR #101978: F=10, C=5, H=29, A=234, D=87, W=78 → **large**.
- PR #101540: F=21, C=3, H=71, A=842, D=464, W=173 → **large**.
- PR #100612: F=18, C=6, H=34, A=402, D=118, W=113 → **large**.

The weights and thresholds are transparent project heuristics for visualization and prompt support; they require empirical calibration before broader generalization.
