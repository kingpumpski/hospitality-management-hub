# Inventory costing policy

This document records the first provider-independent costing rules for the inventory and recipe bounded context.

## Quantity and money representation

- Stock quantities are integer thousandths; 1.000 unit is represented by 1000.
- Unit and extended costs use integer minor currency units.
- Extended costs and weighted-average cost use integer arithmetic with half-up rounding.
- Currency identity and exponent remain explicit; the policy does not assume that every currency has two fractional digits.

## Valuation

- Moving weighted-average cost recalculates the average after a receipt using the prior quantity/cost and receipt quantity/cost.
- FIFO previews oldest-first consumption, with deterministic timestamp and identifier ordering.
- FIFO preview does not lock, persist or reserve stock. A persistence adapter must lock eligible layers and commit layer depletion and the corresponding inventory movement atomically.
- Negative stock is not made valid by a costing calculation.

## Recipe costing

- Recipe batch cost is the sum of extended ingredient costs.
- Cost per output unit is normalized using the declared recipe yield.
- Waste, trim loss, yield variance, labor, energy, overhead, taxes and target margin require explicit inputs and separate policies; none are silently assumed.

## Integration boundary

These functions do not create purchase orders, receive stock, consume stock, post inventory journals, persist recipes or calculate menu selling prices. Those operations require tenant-scoped authorization, transaction boundaries, idempotency, audit/outbox records and concurrency controls.
