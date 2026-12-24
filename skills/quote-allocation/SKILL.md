---
name: quote-allocation
description: Allocate a quoted order-level discount to individual lines in a deterministic way without losing minor units.
---
# QuoteGuard proportional discount allocation (QA-ALLOC-1)

This pack defines a deliberately narrow synthetic quoting contract, not a tax or accounting standard.
Use integer currency minor units throughout. Reject floating-point money, negative amounts,
duplicate line identifiers, missing policies, or mixed currencies instead of guessing. For
positive quantity and nonnegative unit price, gross line amount = quantity × unit price.
When an explicit cart-wide discount is specified, it must not exceed total gross.

Allocate discount proportionately: for each line, take the floor of discount × gross / total gross.
Sort eligible lines by descending exact integer remainder; break ties by ascending ASCII line
identifier. Distribute the remaining one-minor-unit amounts to that order. Give zero-gross lines
nothing. Verify allocated sum exactly equals the requested discount and that no line is overdrawn.
When total gross is zero, only zero discount is valid. Do not silently round each discount
independently: e.g., discount 1 on two equal one-unit lines must allocate one unit in total, not two.

This guarantees conservation, a stable tie-break, and a result independent of presentation order.
It does not prove the commercial appropriateness of the allocated prices.
