# Church Record-Keeping for Independent Churches and Branch Networks

## Intent

Make Church Khata approachable for both small independent congregations and larger church networks. Every church unit, including the head church, sub-branches, and xori mandali, should use the same core features and keep its own records. The hierarchy should express the church relationship and support carefully controlled report sharing without making a child branch's records visible by default.

## Goals

- Let a church start using the system at any point in its financial year, with guided opening balances and an auditable start date.
- Record cash and non-cash financial activity, including donated goods or services such as chairs or chai, with optional estimated values clearly distinguished from money received.
- Support routine income, giving, expenses, funds, receipts, and useful financial reports.
- Make branch relationships clear as a parent-child chain. Any unit can have children and a parent, and every unit has the same core capabilities.
- Allow each branch to choose whether it shares reports, the recipient scope (head church, all relevant branches, or selected branches from a dropdown), and which financial and member details appear.
- Support practical member, family, and relationship records while keeping routine setup and entry simple.
- Make migration from paper and spreadsheets practical for church-wide balances and per-member histories, including past tithes and other contributions.
- Let a single independent church use the system without configuring branches.

## Non-goals

- A head church does not automatically control another branch's day-to-day work or see its underlying records.
- Report sharing does not grant access to transactions, editing, or administration.
- The initial product is not a replacement for jurisdiction-specific tax, audit, or statutory accounting advice.

## Constraints and current foundations

The existing application already has parent-linked branches, branch visibility settings, branch-scoped finance behavior, accounting ledgers with opening balances, and member/family relationship structures. The design should extend these foundations rather than introduce a separate hierarchy or duplicate record system. Existing branch visibility fields suggest field-level controls can be carried into report sharing, but the intended recipient selection and member-detail controls need to be made explicit and understandable.

## Approaches considered

1. **Small-church-first, branch support later.** Lowest initial complexity, but delays a stated priority: branch independence and hierarchy.
2. **One product with optional complexity (selected).** Every church uses the same core tools; single churches can ignore hierarchy, while networks can add linked units and opt-in reports. This best fits the goal of serving both sizes.
3. **Network-first.** Optimizes for central administration and consolidated oversight, but risks making independent branches feel subordinate and could burden small churches.

## Product model

### Church units and reports

- Model branches, sub-branches, and xori mandali as equivalent church units in a parent-child chain; “head” is a relationship in the chain, not a privileged feature set.
- Each unit owns its finance and member records by default.
- A unit can explicitly allow report sharing, select the intended recipient scope (head only, all relevant units, or selected units from a branch dropdown), and choose which report fields are included.
- Member details shown in a shared report are separately configurable by the sharing branch. Do not include member-level data unless explicitly selected.
- A recipient sees only the shared report view and only the fields selected by the source branch. Changing recipient scope or fields should be visible and auditable.
- Provide a clear branch selector and hierarchy path so users know which unit they are working in. No data should silently switch scope.

### Finance

- Provide a guided adoption setup for fiscal-year start/end dates, currency, and opening balances as of the chosen start date. Opening balances should be identifiable as brought-forward values rather than current-period receipts or expenses.
- Provide historical-data migration alongside opening balances. Import or enter dated past contributions per member when source records include that detail; when records are incomplete, allow a clearly labeled historical summary total per member and giving type as of a selected cutoff date. Keep summaries distinct from individual dated transactions so they are not mistaken for verified receipts.
- Allow spreadsheet import with validation and a review step before records are added. Keep manual entry available for paper records and corrections.
- Use a consistent transaction flow for income and expenses, with optional details for fund/category, date, donor/payee, notes, and supporting evidence.
- Support cash gifts and in-kind goods/services. In-kind entries capture description, quantity/unit where useful, donor, and optional estimated value; they must not inflate cash balances.
- Support financial reports for a selected period and branch, with clear totals and export/print options. Shared reports use the same field permissions described above.
- Make common actions easy to find and keep advanced accounting detail available without forcing it on every church.

### Members and families

- Support member profiles, family grouping, and relationships, with a small required field set and optional church-specific details.
- Keep records branch-owned by default. Treat a move between branches as an explicit transfer or reassignment rather than silently sharing a profile.
- Allow a branch to select member fields for a shared report, independently of financial report fields.

## Calls for the builder

- Default single-church setup has one unit and no required hierarchy work.
- Each unit may simultaneously have a parent and its own child units.
- Fiscal-year dates and currency are configurable per church organization; opening-balance setup is guided.
- Basic import/export should support adoption from paper or spreadsheet records, while avoiding a large migration project as a prerequisite.
- Prefer detailed historical transactions when reliable source details exist; use member-level historical summary totals when they do not. This hybrid approach preserves useful history while keeping migration effort proportionate to the quality of old records.
- “All relevant units” means the branch's chosen reporting scope in its church chain; the builder must make exact ancestor/descendant routing consistent with recipient selection and avoid implicit relay beyond the configured recipients.
- Branch dropdown selection refers to church units beneath/within the head church hierarchy, not individual people. Member details are a separate field-selection control.

## Success indicators

- A small church can set up and record a routine cash or in-kind gift without needing to understand the branch hierarchy or accounting terminology.
- A network can represent its real church chain, and each unit can work independently with the same core tools.
- A branch can preview exactly which recipients and fields will be included in a shared report before enabling it.
- Opening balances remain distinguishable from current-period activity, and donated goods/services do not appear as cash received.
- Member giving history can be migrated with source detail preserved where available, and summary-only history is clearly identified as such.

## Remaining implementation choices

The builder should map these behaviors onto existing schema, routes, and authorization rules; determine exact report field catalogs and wording; and define how branch transfers preserve member history. The recommendation is to validate the sharing controls with church users before expanding the report field list.
