# Second Challenge: Options for Free-Tier Restore

**Corrections:** The $25.99 price is owner-approved, so I withdraw my "unsupported premise" objection. You're also right that my earlier option A mixed up keeping the cap with expanding restore. I'm treating your implementation evidence as reported, not something I've verified.

## The options
- **A (current behaviour):** This is coherent and the guardrails exist. The gap is recovery. A user who bought Plus and lost their phone may have a new device that can't verify Plus yet, for example while offline. They can't restore their own over-limit backup. Text reports only partly cover this.
- **B (allow import over the cap, block new additions):** This closes the recovery gap. Its effect on sales is unknown. It depends on how "legitimate" is defined, and that's a decision for you.
- **C (free full backups too):** This removes the main thing Plus offers. I have no evidence it's needed.

## Recommendation: B, with "legitimate" defined narrowly
I'd limit it to archives the app itself created. Nothing is authorized yet.

## Tests to run (synthetic data, none run yet)
1. Import a 35-item legitimate archive on the free tier while offline. Everything should be readable, new additions blocked, and the limit stated.
2. Force-close the app partway through the import. The result should be all-or-nothing, with the current collection kept.
3. Try importing an archive the app didn't create. It should be rejected before staging, with nothing changed.
4. Check that full backup creation is still Plus-only.
