# QuoteGuard: receipt-backed quote reconciliation
## Knolo challenge, lane 3

A small print business receives a 2.09 AED quote. The grand total balances, but the entire discount is attached to the wrong product. A second quote claims a tax rate not actually supplied by the business. Aggregate-only checks miss the first and guessing the rate makes the second worse.

**QuoteGuard** is an original open-source, local-first knowledge pack and reference checker for agents reconciling quoted amounts. It is not a tax engine: the data is fictional, the calculation contract explicitly supplies the rate and rounding policy, and the checker abstains if that policy is absent or unsupported. It never approves a quote or moves money.

| Guide | Contract |
| --- | --- |
| QA-ALLOC-1 | Conserve every minor unit of a proportional discount; deterministic remainder and tie-break rules |
| QA-TAX-1 | Explicit tax basis points, line-by-line half-up rounding; never infer rules from locale |
| QA-RECON-1 | Audit each line and document total; report PASS, MISMATCH or ABSTAIN |

## Quick review

Requires Node.js 24, npm, and access to the public npm registry for the initial dependency install. After installation, all examples, pack retrieval and verification run locally, without an API key or external model.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
node audit.mjs fixtures/correct.json
node audit.mjs fixtures/hidden-swap.json  # exit 1 (expected mismatch)
node audit.mjs fixtures/missing-rate.json # exit 2 (expected abstention)
```

The 9 Node tests include an exhaustive sweep of 41,743 small integer allocation configurations and their reverse-order equivalents, checks for line-level offsetting discrepancies, per-line half-up rounding, overflow and malformed inputs. The fixtures have independently declared values: correct and hidden-swap both claim a 209-minor-unit total, but the latter is reported as MISMATCH because two lines disagree. The missing-rate fixture abstains rather than assuming a tax rate. See [demo output](evidence/audit-demo.json).

## Pinned Knowledge Image and real receipts

Built with `@knolo/box@0.1.2`, mounted with `@knolo/mcp@0.2.4`, verified and cited with `@knolo/cli@6.2.11`, the published versions named in the challenge brief.

- Image: [pack/skills.v5](pack/skills.v5)
- Byte SHA-256: `b536a822df6cb752851b532fde06f64c0d08f11f4aa3c31477f19b574eb4c6ca`
- State root: `sha256-112816dc1cebc116a121b7cb38697f5b56df075903167d9683d26d937b7f7cbc`
- [Pins](pack/pins.json) · [Policy](pack/policy.json) · [retrieval summary](evidence/query-summary.json)

A publisher built and exported the skills-only image; a separate receiver mounted its exact bytes and retrieved all three topic-specific skills through a real stdio MCP connection. Each query was then exported to a caller-redacted portable receipt and checked using the official CLI. No memory, transcripts, credentials, real client data or local configuration paths are included.

| Guide | Portable receipt | Verify | Cite |
| --- | --- | --- | --- |
| QA-ALLOC-1 | [bundle](evidence/allocation.receipt.json) | [output](evidence/allocation.verify.json) | [output](evidence/allocation.cite.json) |
| QA-TAX-1 | [bundle](evidence/tax.receipt.json) | [output](evidence/tax.verify.json) | [output](evidence/tax.cite.json) |
| QA-RECON-1 | [bundle](evidence/reconcile.receipt.json) | [output](evidence/reconcile.verify.json) | [output](evidence/reconcile.cite.json) |

For example:

```sh
./node_modules/.bin/knolo receipt verify evidence/allocation.receipt.json --pack pack/skills.v5
./node_modules/.bin/knolo receipt cite evidence/allocation.receipt.json --pack pack/skills.v5
```

`npm run verify` checks image integrity, all three bundled receipts and citations, a one-byte modified pack (rejected), and all six valid-but-wrong-topic receipt swaps (rejected at the application's expected-query check). A Knolo receipt attests retrieval integrity against its pin, not the correctness of quote arithmetic, legal compliance or the real-world provenance of a price. The independently executable arithmetic tests establish the implemented contract.

## Rebuild and reproduce

```sh
node scripts/build.mjs
```

Replays the publisher and receiver from source in separate temporary local homes under `.replay/`; builds and exports a skills-only pack, mounts at the verified SHA-256 pin, makes real MCP queries, and exports/verifies/cites receipts. It does not alter the submitted artifact or evidence. Build metadata and receipt IDs may differ.

## Boundaries and provenance

One currency per quote, nonnegative integer minor-unit money, explicit integer tax basis points, stable ASCII line identifiers. No tax-inclusive pricing, credit notes, mixed currencies, jurisdiction-specific compliance advice, payment collection, or approval. Apache-2.0 original code, synthetic fixtures and source skills; official Knolo dependencies retain their own licenses. This is a standalone example, not a claim of endorsement or official integration.

The source and tests were created and validated with OpenAI AI assistance for a prospective human entrant. The entrant must personally approve the public Apache-2.0 release and stand behind the submission before it is posted.
