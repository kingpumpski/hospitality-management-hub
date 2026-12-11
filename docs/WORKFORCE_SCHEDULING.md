# Workforce shift policy

## Eligibility and assignment

A staff member is eligible for a shift only when they are active, belong to the same organization and property as the shift, and hold every required skill code. Existing overlapping assignments block a new assignment.

## Leave and rest

Approved leave blocks an overlapping assignment. Pending leave is surfaced as a warning for the roster planner; rejected leave does not block assignment. Minimum rest between adjacent shifts is an explicit configuration value, not a universal constant.

## Work-hour limits and coverage

A configurable work-minute ceiling is evaluated over the seven-day window beginning at the proposed shift start. Coverage checks count active assigned staff and verify that every required skill is represented.

## Integration requirements

The policy does not generate rosters, persist assignments, capture attendance, calculate payroll or encode jurisdiction-specific labor law. Production use requires tenant-scoped database transactions, assignment concurrency protection, approval and audit records, local labor-rule configuration, and integration with leave and attendance workflows.
