---
name: quote-reconcile
description: Verify a quoted amount and its declared line breakdown with narrow, explicit arithmetic invariants.
---
# QuoteGuard reconciliation and abstention (QA-RECON-1)

After checking currency, integer inputs, declared discount and line tax rules, independently
compute each line's gross, allocated discount, net, tax and final amount. Compute document
subtotal, discount, net, tax and total as sums of line values. Compare every declared field
to the exact computed value and require one-to-one line identifiers. Reject missing or extra
declared line identifiers or malformed integer fields. A matching overall total alone is insufficient:
a discount or tax recorded on the wrong line may cancel elsewhere while the grand total remains correct.

Return PASS only for exact agreement with this narrow synthetic contract, MISMATCH with
specific fields when structurally valid data differs, or ABSTAIN with a reason for invalid,
missing or unsupported input. No status is an allegation of fraud or a legal/tax statement.
Do not modify, send, approve or pay the quote automatically. The human decides next steps.
A Knolo receipt proves retrieval integrity against the pinned knowledge image; independent
arithmetic tests are the evidence of calculation behavior, not the receipt alone.
