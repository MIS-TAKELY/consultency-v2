# Church Record-Keeping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Church Khata work for independent churches and linked networks, with controlled reports, practical finance, historical migration, and member/family management.

**Architecture:** Extend the existing NestJS/Drizzle/Next.js monorepo and its organization/branch ownership model. Implement authorization and data contracts in the API/database first, then expose focused user workflows. Each church unit owns records; explicit report grants expose only selected summaries and fields to selected branch recipients.

**Tech Stack:** TypeScript, Next.js, NestJS, Drizzle ORM, PostgreSQL, existing UI and test setup.

**Spec:** [docs/superpowers/specs/2026-11-27-church-recordkeeping-design.md](../specs/2026-11-27-church-recordkeeping-design.md)

## Progress (2026-11-27)

Delivered and verified: Tasks 1–5 and Task 7, plus a transfer/history regression test for Task 6.

- Task 1 hardened after review: report sharing now derives the acting church unit from the signed-in user's verified `church_member.branch_id`; a spoofed `x-branch-id` is rejected. Migration `0006` adds the branch assignment.
- Task 2 panel lives in Settings → Data Sharing & Privacy and previews recipients and fields before saving.
- Task 3 in-kind gifts use the new "In-kind Gift" mode in the transaction drawer and never post vouchers or change cash.
- Task 4 guided setup is at `/finance/opening-balances`, backed by `opening_balance_batch`/`opening_balance_line`.
- Task 5 import screen is at `/finance/historical-giving`: row-by-row entry plus CSV upload with a downloadable template, preview, row-level errors and confirmation.
- Task 7 scenarios live in `apps/api/tests/recordkeeping-e2e.test.ts` (mid-year adoption chain and network report sharing).

Remaining: Task 6 polish (optional profile fields, relationship/visibility pass).

## Global Constraints

- Every church unit has the same core capabilities.
- Each unit owns its finance and member records by default.
- Report sharing is opt-in, recipient-scoped, and field-filtered; it grants no transaction access, editing, or administration.
- Opening balances are identifiable as brought-forward values rather than current-period receipts or expenses.
- In-kind goods/services must not inflate cash balances.
- Member details are not included in shared reports unless explicitly selected.
- Historical summary totals remain distinct from dated individual transactions.

## Review Focus

- Cross-organization/branch ID substitution must not reveal records (Task 1 isolation tests).
- Revoked grants or field filters must stop exposing report data (Tasks 1–2).
- Invalid or unbalanced opening imports must be rejected (Task 4).
- In-kind entries must not affect cash totals; historical summaries must not appear as dated gifts (Tasks 3 and 5).
- Partial imports, duplicate rows, and unknown member references need row-level errors without silent partial posting (Task 5).

---

## File Structure

Follow existing module conventions and confirm exact paths against neighboring code before editing.

- Modify `packages/db/src/schema/branch.ts` and add a migration for explicit report grants if existing fields cannot represent recipients safely.
- Modify `packages/db/src/schema/accounting.ts`, enums, and migrations for opening-balance provenance, in-kind activity, and historical giving as needed.
- Modify `packages/db/src/schema/members.ts` only where migration provenance or transfer history requires it.
- Extend `apps/api/src/modules/branches/`, `finance/`, and `members/` for authorization and workflows.
- Extend corresponding pages/components under `apps/church/app/` for sharing, finance setup, imports, and member records.
- Add/update focused tests under `apps/api/tests/`, `apps/church/tests/`, and existing integration suites.

## Task 1: Branch-scoped report grants

**Files:** branch schema/migration; `apps/api/src/modules/branches/`; branch API tests.

**Interfaces:** Configure source branch sharing with recipient scope `HEAD | ALL | SELECTED`, selected branch IDs where needed, and allowed field keys. Read-only report endpoint returns only authorized aggregates and selected fields.

- [x] Write failing tests for default-off, head-only, selected/all recipients, field filtering, revocation, and cross-organization IDs.
- [x] Run focused API tests and confirm failure.
- [x] Implement validated persistence and report authorization; reuse current visibility fields only if they safely model this contract.
- [x] Run focused API tests and confirm pass.

## Task 2: Report-sharing controls and preview

**Files:** branch settings pages/components, API client/types, church UI tests.

**Interfaces:** Consume Task 1 contract. Provide head-only/all/selected branch controls, separate member and finance field controls, and a preview before sharing.

- [x] Write failing UI tests for default-off, recipient and field selection, preview, and revocation state.
- [x] Run focused tests and confirm failure.
- [x] Implement controls using existing branch context; show hierarchy labels to identify units clearly.
- [x] Run focused tests and confirm pass.

## Task 3: Cash and in-kind financial activity

**Files:** accounting schema/enums/migrations; finance API; finance forms/pages; finance workflow tests.

**Interfaces:** Transaction types distinguish cash from in-kind goods/services. In-kind records include description, donor, date, optional quantity/unit and estimated value; they do not post to cash balances.

- [x] Write failing tests for cash income/expense and in-kind entries with/without estimated value, including cash-report exclusion.
- [x] Run focused tests and confirm failure.
- [x] Implement schema/API behavior with audit metadata and branch ownership.
- [x] Implement clear transaction entry choice and validation.
- [x] Run focused tests and confirm pass.

## Task 4: Fiscal-year setup and opening balances

**Files:** organization/accounting schema and migration as needed; finance API and setup UI; finance workflow tests.

**Interfaces:** Guided setup accepts fiscal dates, currency, start date, and opening amounts by ledger. Opening values are distinguishable from current activity and reconcile with the existing accounting model.

- [x] Write failing tests for mid-year adoption, per-ledger balances, duplicate submission, invalid dates, and unbalanced data.
- [x] Run focused tests and confirm failure.
- [x] Implement validation, provenance, and idempotency safeguards.
- [x] Implement review/confirmation setup UI.
- [x] Run focused tests and confirm pass.

## Task 5: Member/family and historical giving migration

**Files:** member/accounting schema and migrations as needed; member/finance APIs; import service/review UI; member and giving tests.

**Interfaces:** Import dated member contributions where source detail exists. For incomplete history, store a distinct summary by member and giving type, amount/currency, and as-of date. Preview validates rows before posting and reports actionable row-level errors.

- [x] Write failing tests for dated contributions, summary-only totals, distinction from current receipts, duplicates, unknown members, and malformed amounts.
- [x] Run focused tests and confirm failure.
- [x] Implement validated import/preview and persistence with provenance and branch ownership.
- [x] Implement template, preview, errors, and confirmation UI; keep manual entry for paper records.
- [x] Run focused tests and confirm pass.

## Task 6: Member/family usability and branch transfers

**Files:** member API and member/family pages/forms; migration only if transfer history requires it; member workflow tests.

**Interfaces:** Consume branch ownership and Task 5 history contracts. Explicit transfer/reassignment preserves giving and relationship history.

- [ ] Write failing tests for optional profile fields, family relationships, branch visibility, transfer history, and giving-history continuity.
- [ ] Run focused tests and confirm failure.
- [ ] Implement simple member/family workflows and explicit transfer behavior.
- [ ] Run focused tests and confirm pass.

## Task 7: Adoption and sharing integration

**Files:** existing integration/e2e suites and setup/help copy.

- [x] Add end-to-end scenario for standalone mid-year adoption, member history import, in-kind gift, and branch-filtered report.
- [x] Add end-to-end scenario for a network sharing selected fields to selected branches only.
- [x] Run focused scenarios and confirm pass.
- [x] Review scope indicators and import error guidance in changed screens.

## Self-review

- Spec coverage: branch/report controls Tasks 1–2; activity Task 3; opening setup Task 4; historical giving migration Task 5; member/family and transfers Task 6; integrated adoption Task 7.
- Task 1 establishes the sharing contract before Task 2 consumes it; Task 5 establishes history contracts before Task 6 uses them.
- Review-focus cases have owning tasks and tests identified above.
- The approved design spans connected subsystems, so the plan stages them as independently reviewable deliveries.
