---
name: quote-tax-boundary
description: Check the explicitly selected tax and rounding policy instead of inferring legal tax rates from currency or locale.
---
# QuoteGuard line tax boundary (QA-TAX-1)

This synthetic quote contract supports only taxPolicy = line-half-up-explicit-bps.
Require an explicit tax rate in integer basis points on every line, including zero if applicable.
Do not infer a rate from AED, language, customer address or product type. The source must
supply the policy; an unknown or missing rate causes abstention. This is not tax advice.
First subtract the conserved order-discount allocation from each nonnegative gross line amount.
Then compute the line tax as net × taxBps / 10000, rounded half up to a minor unit using exact integers.
For nonnegative inputs, this is floor((2 × net × taxBps + 10000) / 20000).
Sum rounded line taxes. Do not round an invoice-wide tax instead, because even at identical rates,
line rounding and total rounding can differ. Example: two one-minor-unit lines at explicit
5000 bps each produce one tax unit per line (two total); rounding the sum once would yield one.

This model intentionally excludes tax-inclusive prices, jurisdictional rounding rules, exemptions,
compound duties, negative credit notes and multiple currencies. For these cases, stop
and ask for an applicable separate contract instead of treating the estimate as legally compliant.
