# Deal Desk Orchestrator

**Live demo (real backend, synthetic data): [dealdeskdemo.duckdns.org](https://dealdeskdemo.duckdns.org)** · Design prototype with mock data: [alialnaggar.github.io/DealDeskOrchestrator](https://alialnaggar.github.io/DealDeskOrchestrator/)

A governed pre-approval assessment of B2B sales deals. A salesperson submits one deal as JSON; four rule checks decide whether it can go to approval, what must be corrected, or what cannot be confirmed; a repair loop builds and re-checks corrected copies; the result is a referenced review package that names exactly who must act. Language models only word the result and answer questions about it. **The system is complete and correct with AI switched off.**

> Bachelor thesis project by Ali Alnaggar, Business Informatics, German International University (GIU), Cairo. The system is built and tested; the thesis text is in progress. The source code, company data and test deals are in a private repository; access is available to the supervisor and examiners on request. This page describes the design, the stack and the current status.

## The problem
In an enterprise technology provider, a quote with discounts, custom configuration, delivery dates, credit terms and contract changes is checked by hand against many rules and many people. This is slow, inconsistent and hard to audit. The project asks two questions:

1. Which deal-desk decisions need deterministic rules, which allow bounded language-model reasoning, and how do the two affect constraint compliance, escalation accuracy, latency and cost?
2. Do orchestration-level trace metrics reveal processing failures that final-output accuracy alone does not show?

## What the system does
```mermaid
flowchart LR
  A[Deal JSON] --> B[Intake validation]
  B -- all problems at once --> R[Intake rejected]
  B --> C[Configuration]
  C --> D[Fulfillment]
  D --> E[Pricing]
  E --> F[Credit and payment terms]
  F --> G[Reconcile]
  G --> H[Combine step: who approves]
  H --> I[Review package JSON]
  I --> J[AI wording step + chatbot]
  C -. first fail or unknown stops the chain .-> G
  D -.-> G
  E -.-> G
```
- **Intake** validates the JSON (types, ids, options, dates, payment days, advance, contract changes) and reports **all** problems at once from fixed templates, with no AI.
- **Four checks, in order, plain code:** Configuration (eligibility, requires/excludes, contract changes), Fulfillment (stock, inbound supply, workshop capacity, digital pools, lead times), Pricing (discount ladder, margin floor per category, deal value), Credit and payment terms (exposure, overdue invoices, payment days). The chain **stops at the first failing or unknown check**; later checks are "not assessed".
- **Three outcomes:** ready for approval, needs correction, cannot confirm. Two separate states: intake rejected and run failed. A check can also pass with an approval needed (an approvable exception) without stopping the chain.
- **Cannot confirm** is reserved for real-world uncertainty (stale operational data, unconfirmed supply, no rule row that applies). The system never guesses a missing fact.
- **Combine step** (code): keeps only the highest sales role, removes duplicates, and orders Sales, Finance Director, Legal Counsel, each with the reason, the numbers and the references.
- **Review package:** JSON first (the single source of truth); any page is a view of it. Every number and statement carries a reference to the rule, the record and the formula it came from.

## The repair loop
```mermaid
flowchart TD
  O[Original deal fails a check] --> F{Fix available?}
  F -- no --> N[Needs correction: no safe alternative]
  F -- yes --> K[Code builds a corrected COPY]
  K --> W[Whole chain runs again from the top]
  W -- passes --> P[Verified candidate shown to the sales rep]
  W -- fails a later check --> F
  W -- same candidate twice --> X[Run failed: code defect, logged in trace]
  W -- 5 rounds used --> L[Anomaly logged, best attempt shown]
```
Every fix that changes the deal is built **by code**, never by a model, and re-checked through the **whole** chain, because a fix in one place can break an earlier or later check. Examples of fix builders: lower a discount to the cap or to the margin floor; shorten payment days to the standard maximum or the cap; split a delivery from stock plus a confirmed inbound or from a second warehouse; switch to the other offered option of a built product; add a required product; a minimum advance payment `a = 1 - (credit limit - existing exposure) / deal value`, offered only if `a <= 50%` and not when the customer is already over the limit. Finance and Procurement actions (collect overdue invoices, limit review, order a shortfall) are action lines, not candidate deals. Loop limit: 5 (the number of checks plus one).

## Key rules (illustrative regional profiles)
| Rule | Germany (looser profile) | Egypt (strict profile) |
| --- | --- | --- |
| Discount: Sales Director above / VP Sales above / nobody above | 10% / 20% / 35% | 5% / 15% / 25% |
| Margin band under the category floor (VP Sales) | 2 points | 1 point |
| Deal value: Sales Director above / VP Sales above | 100k / 300k | 50k / 150k |
| Credit exception band over the limit (Finance Director) | 15% | 5% |
| Payment days: standard maximum / cap | 30 / 60 | 45 / 90 |

Exposure = unbilled commitments + open invoices + deal value x (1 - advance %). Overdue above 5% of the credit limit fails. Stock, capacity and pool snapshots are fresh for 24 hours; the unbilled-commitment figure for 7 days. The two profiles are modelling assumptions, not claims about the countries.

## Engineering controls
- **One trace:** an append-only event log with times and durations per run; the run record, run summary and research metrics are views of it.
- **Checkpointing and automatic resume** with LangGraph's PostgreSQL saver; a run that crashes resumes without repeating finished steps; model calls are reserved before they are sent, so a crash cannot send twice.
- **Immutable original and identity checks:** the run identity (deal, data snapshot, rule set, code commit) is frozen and re-checked at every step; evidence is sealed with a SHA-256 digest.
- **Read-only database access** on the assessment path; corrected copies live in a separate slot.
- **Typed contracts** between steps; reconcile marks a missing check result as "run failed", never as "cannot confirm".
- **Grounding:** the wording step and the chatbot may only use references that exist in the package; numbers are checked by code; outputs that fail validation are rejected and counted (a research measure).
- **Default-deny tool scope** for the chatbot's two tools (what-if and rule lookup), each with its own call cap.

## Where AI is used (and where it is not)
- Checks, fixes, numbers, approvals and the order of approvers: **code only**.
- **Wording step:** one shared step after all code steps. Each issue of the finished package gets one plain-language text. Every number and reference is validated by code; a scripted text is the baseline and the fallback.
- **Drafted messages:** made on request from a finished package, never stored in it and never sent: approver message, function message, what changed, root cause. Scripted text when AI is off.
- **Chatbot** over one finished package: answers with validated references ("not in this package" otherwise), a what-if tool that re-runs a corrected copy through the same chain, and a rule-lookup tool that quotes a rule.
- AI is **off by default**. Live calls need an explicit switch and a key. AI never approves, waives a rule, computes an authoritative number, reserves stock or promises delivery.

## Company data and test deals
A synthetic enterprise technology provider, rebuilt from specification files by builder scripts and checked by checkers that read the **loaded** rows: 24 PostgreSQL tables, 14 customers in two sales regions, six delivery destinations, 12 shipping lanes, one fixed business date with all other dates relative to it, and six deliberately designed, documented gaps (for example a product category with no margin floor, a destination without coverage rules, a stale stock record, a stale credit figure) whose correct answer is "cannot confirm". The data is frozen and fingerprinted; **107 test deals** (as JSON) cover every check, every rule zone, the boundaries of the main limits, intake rejection, the orchestrator cases and four showcase deals: *the full repair* (fails all four checks in turn and passes after four verified candidate rounds), *the honest system* (cannot confirm, with an owner named; two variants) and *clean with approvals*.

See [`examples/sample-review-package-full-repair.json`](examples/sample-review-package-full-repair.json): a real package from a development run (synthetic data). The sample package comes from an earlier version and lacks the newest fields. It shows the header, outcome, action list, the candidate with its round log, findings per check and the run record.

## Evaluation design
- **Expected answers** are derived from the frozen data and the rules by a separate script that never sees system output, reviewed by the author, and stored where the system cannot read them (answer-key isolation). The thesis states which parts were prepared with AI assistance.
- **Runs:** rule-only baseline; with AI (repeated 3 times, pass^k); fault runs (crash and resume, repeated candidate, loop limit, missing result).
- **Measures:** constraint compliance, escalation accuracy, stopping-check accuracy, approver correctness, latency and cost per round, share of AI outputs rejected by validation, and trace metrics against final-output accuracy (research question 2).

## Front end
The review console is a plain HTML, CSS and JavaScript app (no build step, no framework) served by the assessment API. Every value on screen comes from the backend: the deal queue, the new-deal form (with example deals, and an Excel template that can be filled and uploaded), the run screen that replays the trace and stops at the first failing check, the review package (actions by role, the corrected candidate, results per repair round, credit gauges and discount ladders, findings, run record), drafted messages, and the chat panel. Dark and light themes; fonts are served from the app itself.

The live demo opens a pre-loaded queue of showcase deals. The earlier clickable design prototype with mock data is kept in [`docs/`](docs/PROTOTYPE.md).

## Run and test (private repository)
For reviewers who have been given access to the code repository.

```
# console with its own throwaway PostgreSQL (needs initdb and pg_ctl, PostgreSQL 16) and the locked packages
pip install -r phase-2-implementation/backend/requirements-m1.1.lock
python phase-2-implementation/backend/scripts/run_console.py --showcase     # prints a link; open it

# console tests (Node 22, no packages)
cd phase-2-implementation/console && node --test tests/*.test.mjs

# backend tests (need an empty PostgreSQL server)
bash company-data/rebuild.sh deal_desk_company
createdb deal_desk_checkpoint
export COMPANY_DATABASE_URL=postgresql:///deal_desk_company CHECKPOINT_DATABASE_URL=postgresql:///deal_desk_checkpoint
export PYTHONPATH=phase-2-implementation/backend
python -m unittest discover -s phase-2-implementation/backend/tests -p 'test_*.py'
```

No paid model call is made by any test. Excel-import tests also need `pip install -r phase-2-implementation/backend/requirements-import.txt`; without it they are skipped.

## Technology
Python 3.12 · FastAPI and Uvicorn (assessment API; Pydantic only at the API edge) · PyYAML · LangGraph 1.2 with PostgresSaver · PostgreSQL 16 with psycopg 3 (CI runs PostgreSQL 18) · a plain-Python rule engine (no framework) · unittest (951 backend tests, including checkpoint-resume tests on a real database) and Node's built-in test runner (81 console tests) · GitHub Actions CI · front end in plain JavaScript · optional `openpyxl` for Excel import · Groq-hosted models behind a replaceable adapter: `openai/gpt-oss-120b` for the wording step, drafts and (selectable) chat; `qwen/qwen3.8-27b` is the chat default. LangChain is not used.

## Status (8 Dec 2026)
Data frozen. Intake, the four checks, the candidate loop, combine step, review package, one trace with automatic resume, the wording step, drafts, chatbot, scoring harness and the review console are built and tested. A rule-only run over all 107 test deals produces 107 valid review packages (99 assessed, 8 intake rejections by design). Next: the evaluation write-up and the thesis text (final submission 5 Jan 2027).

## Contact
The source code, company data and test deals are in a private repository; access is available to the supervisor and examiners on request.
