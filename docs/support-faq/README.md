# Support corpus

T1.12. The pipeline that turns answering the same question twice into an asset.

## The problem it solves

Every answer the team gives in Dev Help is written once, in Discord, and then
lost. The next person asking the same thing gets it typed out again from
scratch. That is the most expensive recurring cost in the offer, and it repeats
forever because nothing accumulates.

It is also the only corpus that could make an AI assistant answer like *us*
rather than like a generic model. Fase 4's assistant is explicitly gated on this
existing (plan T4.1), which is why capture starts now, passively, long before
the assistant is built. A corpus takes months of real traffic to become useful;
starting it the week the assistant is scheduled would be starting it too late.

## The loop

```
Dev Help answer  ──POST /api/admin/support-answers──▶  SupportAnswer (unapproved)
                                                              │
                                                       review + approve
                                                              │
                        pnpm corpus:export  ◀──────────────────┘
                                │
                                ▼
                       docs/support-faq/*.md  ──▶  reviewed in PRs
                                │
                                ▼
                       Fase 4 assistant (T4.2-T4.4)
```

Support feeds the corpus, the corpus reduces support.

## Logging an answer

After answering something in Dev Help that was not obviously one-off:

```bash
curl -X POST https://fivemcoach.com/api/admin/support-answers \
  -H 'Content-Type: application/json' \
  -d '{
    "question": "Why does my server hang on \"Loading screen\" after adding a new script?",
    "answer": "...what you actually told them...",
    "source": "dev_help",
    "tags": "startup,resources,esx",
    "sourceUrl": "https://discord.com/channels/.../..."
  }'
```

Admin auth required. `source` is one of `dev_help`, `ticket`, `call`, `faq`.

Keep it low friction. A capture step that costs the answerer more than a few
seconds does not get used, and an unused pipeline produces an empty corpus.
Paste what you actually wrote — a cleaned-up version is a different answer to a
different question, and the value here is in real phrasing against real problems.

## Approval

Entries are created **unapproved** and stay out of the export until reviewed.
A wrong answer in the corpus trains a wrong assistant, and it looks
authoritative while doing it, so export is opt-in rather than default.

Pass `"approved": true` when logging something you are already sure of, or
approve later. `GET /api/admin/support-answers` returns the queue with a
`pending` count.

## Exporting

```bash
pnpm corpus:export
```

Writes one Markdown file per entry into this directory, with frontmatter
carrying `id`, `source` and `tags`. Files are regenerated, so edit the source
row and re-export rather than editing a file by hand.

Committed to the repo on purpose: the corpus is reviewed in pull requests, which
is the cheapest place to catch a wrong answer, and it survives the database.

## What is in here today

The export seeds from `src/data/faq.ts` — the 24 published, owner-approved site
FAQ answers. Those are real answering that already exists, and the corpus should
not start empty when we have them.

They are tagged `source: faq` so nobody mistakes them for captured Dev Help
traffic. **There is no real Dev Help volume in the corpus yet.** The flywheel
only starts turning when the team begins logging answers as they give them, and
until then the export says so explicitly rather than letting the FAQ count stand
in for support capture.

