# Deal Desk Orchestrator

**[Open the live demo](https://dealdeskdemo.duckdns.org)**: a guided tour of about two minutes, no sign-in.

Deal Desk Orchestrator reviews large B2B sales deals before people approve them. It checks a deal against the company's rules and data, says whether it can go to approval, suggests corrections that pass every check, and names who must approve and why.

The rule behind every part: **AI drafts, a person confirms, fixed code decides.** No AI takes part in a verdict. With AI switched off, the checks, the verdict and the approvers stay the same.

Bachelor thesis project by Ali Alnaggar, Business Informatics, German International University (GIU), Cairo.

## Try it

1. Open [dealdeskdemo.duckdns.org](https://dealdeskdemo.duckdns.org) and press **Start the tour**.
2. Follow one deal: what is wrong with it, the suggested correction, the new check, and the approvers.
3. At the end, load an example in **New deal**, change a price or a payment term, and check it yourself.

The demo runs the real checks on an invented company. Each visitor can ask the AI up to five questions a day about a review; the questions go to the AI service Groq. Uploads and changes to the rules are switched off. Please do not enter real company information; other visitors use the same demo.

## The problem

In a company that sells technology to other companies, one offer can combine discounts, configured products, delivery dates, credit terms and contract changes. Several people check it by hand against many rules. That is slow, and it is hard to show later why a deal was approved.

## How a deal is reviewed

```mermaid
flowchart LR
  A[Deal] --> B[Intake]
  B --> C[Configuration]
  C --> D[Fulfillment]
  D --> E[Pricing]
  E --> F[Credit and payment terms]
  F --> G[Self-check]
  G --> H[Verdict and approvers]
  H --> I[A person decides]
  C -. first problem stops the checks .-> K[Corrected copy built by code]
  D -.-> K
  E -.-> K
  F -.-> K
  K -. all checks again .-> C
```

| Verdict | Meaning |
|---|---|
| Ready for approval | No rule blocks the deal. The approvers are listed with the reason for each. |
| Needs correction | A rule is broken. Where code finds a corrected deal that passes every check, it is shown. |
| Cannot confirm | A fact is missing or too old. The system names who can supply it and does not guess. |

Before a verdict is shown, a self-check compares the results, limits and approvers with the approved rules and the loaded data. If they differ, no verdict is shown.

## What else the full system does

- **Setup for another company.** AI proposes rules from policy documents, each with its quote. A person accepts, edits or rejects them. Data comes from a read-only database, Excel or CSV files, and a person confirms the matching.
- **Reading inquiries.** AI turns a customer's email, Word, Excel or PDF file into a draft deal that a person confirms.
- **Decisions and history.** People record their decision, with a reason when it goes against the verdict. Later reviews show how similar deals ended.
- **Questions about a review.** A chatbot answers from the finished review and cannot approve or change anything.

## Results

Final tests on version 2.0, with the code fixed beforehand. The companies are invented. The expected answers were written by an AI session before the runs, and the author checked a random sample of 24.

| Question | Result |
|---|---|
| Is the review right for a company it was not adjusted to? (72 deals, rules set up by hand) | Verdict, first problem and approvers all right in 71 |
| And on deals kept back until the end? (75 deals, three companies, rules set up by hand) | All right in 71; none wrongly called ready |
| Is it better than AI alone? (the same 72 deals) | AI alone: all right in 67, and 3 wrongly called ready |
| Can AI set up a company without a person reviewing its drafts? (the same 72 deals) | No. No deal got a verdict until a missing answer was added by hand; then 7 were all right |
| Does it notice damage it was not built for? (1,808 runs with a changed decision) | 1,792 stopped; 16 went through without a warning |

An earlier test on 20 new customer inquiries: AI filled 178 of 186 fields correctly, a simple code reader 23. One run, one model.

## Technology

Python, FastAPI, LangGraph, PostgreSQL, and a front end in plain HTML, CSS and JavaScript with no build step. The rule engine is plain Python. Language models sit behind a replaceable adapter, and every AI call passes one gate that limits what the model may see and checks its reply. Version 2.0 passed 2,851 Python tests, 104 rule engine tests and 272 front end tests.

## Source code

The code, company data and test deals are in a private repository. The supervisor and examiners can ask for access.

An [example review package](examples/sample-review-package-full-repair.json) from an earlier version shows the kind of record a review produces.
