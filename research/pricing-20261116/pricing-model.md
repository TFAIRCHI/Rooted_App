# Rooted pricing and delivery model

Research date: **November 16, 2026**. U.S. churches, USD, before taxes. This is a commercial planning proposal, not a published offer. No checkout, plan entitlements, subscription prices, or billing code were changed for this research. The separate Azure narration implementation is product work requested alongside this document.

This updates the assumptions in the [October pricing draft](../../docs/pricing-model.md). Current source inspection, read-only Azure resource/billing queries, and official vendor pricing pages inform the assessment. Product positioning, support costs, future capacity and willingness to pay remain hypotheses.

## Recommended starting model

Test **$99 per church per month**, with **$990/year** only after the pilot is reliable. Offer the first ten suitable churches **$79/month for their first twelve paid months**, with the subsequent standard price disclosed at enrollment. Provide a thirty-day evaluation covering multiple Sunday-to-weekday cycles. Avoid collecting annual prepayments until repeat use and service reliability are established.

Sell the church a complete weekly discipleship workflow: turn sermon material into church-reviewed studies, publish them on a branded reading page, and let people read, listen and respond. Do not sell Rooted as a replacement for a church management system or as an autonomous theological authority.

Use one public base plan initially. Include all contributors/reviewers, reading access and basic accessibility; meter expensive generation and delivery behind understandable allowances. Keep **SMS outside the base subscription**. Offer Planning Center import only after the church's connection passes acceptance; do not imply it currently sends Rooted content through Planning Center. A future $149/month multi-program option is a test, not a launch requirement.

Why $99 rather than the earlier $79 proposal: the broader workflow now includes image review and natural narration, while onboarding and integration support remain substantial unknowns. The unit-economics scenarios below give $99 more room to absorb those costs. Price is still a buyer experiment, not something justified solely by cloud markup.

## What exists and what can honestly be sold

| Capability | Evidence and limitation | Pricing implication |
| --- | --- | --- |
| Sermon-grounded study creation | Co-writer planning, multi-day dates, source/Scripture checks, complete drafts and revision history exist. Human review remains necessary. | Primary recurring value; charge the church for the workflow. |
| Collaboration and editorial control | Contributor editing, assigned reviewers, approval of exact revisions, scheduling, publication and deletion/withdrawal exist. Recent permission repairs highlight the need for pilot acceptance. | Include contributors and reviewers; approval should not be a premium add-on. |
| Reader experience | Church-branded public reading pages, verified KJV reading, activities, completion indicators, reactions and moderated discussion exist. Local completion is not verified discipleship impact. | Include readers without a per-reader seat fee; large audiences still need capacity planning. |
| Generated study images | Per-study generation, explicit image confirmation and candidate adjustment exist. Limits, retries and provider availability matter. | Include a bounded generation allowance; additional candidates consume allowance. |
| Natural narration | Azure neural narration is being implemented with shared per-publication audio caching. Repeated listens do not require repeated synthesis; storage/transfer still cost money. | Include ordinary study narration in base price with a synthesis allowance, not a fee per listener. |
| Twilio delivery | Consent/suppression, reviewed outbound messages, scheduling, provider callbacks and SMS orchestration exist. Sender registration, configuration, recipient zones and live account acceptance remain church-specific. | Separate usage and sender costs; do not promise unlimited texts. |
| Planning Center | OAuth, selected Publishing-channel episode/notes import and reconciliation adapters exist. Current scope is Publishing, not People texting or an outbound Church Center content publisher. | An import connector is distinct from a delivery channel. Do not charge for capabilities not yet accepted. |
| Email | Azure email invitation capability exists. That does not establish a bulk devotional-email campaign product. | Church can distribute the public URL with its existing email tool; treat managed devotional email as future scope. |
| Push, WhatsApp, native app | No Rooted-owned mobile push/WhatsApp/native app delivery implementation was established in this review. | Research options only; exclude from launch commitments. |
| Commercial billing | No subscription checkout, invoices, proration, tax calculation or commercial plan entitlement system was established. Existing provider budgets are operational controls. | Start with a defined pilot agreement and manual invoicing if appropriate; billing automation is future engineering. |

Source anchors: [co-writer orchestration](../../backend/src/modules/study-workflows.ts), [editorial and publishing](../../backend/src/api/core-routes.ts), [public reader](../../frontend/components/member-study-reader.tsx), [Planning Center adapter](../../backend/src/integrations/planning-center.ts), [integration boundaries](../../backend/src/integrations/README.md), [public SMS workflow](../../backend/src/api/public-sms-routes.ts). These paths are relative to this research folder's parent structure; source files reside at the repository root under `backend/` and `frontend/`.

## Market comparison

Official public pages checked November 16, 2026. Monthly prices below use monthly billing, not discounted annual equivalents. These products overlap only partly; the comparison does not claim feature parity.

| Product | Published price anchor | Closest overlap | Implication for Rooted |
| --- | --- | --- | --- |
| Pulpit AI | Basic **$39/month**, five uploads; Standard **$59/month**, ten uploads. Basic annual price **$421.20**, reflecting its stated 10% annual discount. | Sermon summaries, discussion guides, devotionals and content reuse. | Generated text alone faces a $39–$59 price anchor. Rooted needs buyers to value the continuing editorial/member workflow. [Pricing](https://www.pulpitai.com/pricing) |
| Sermon Shots | Silver Suite **$67/month**, or **$684/year** ($57/month equivalent). Gold **$97/month**, or **$1,044/year**. | Sermon content generation, discussion guides, five-day devotionals, image/content tools. | A serious direct competitor for the same sermon-content budget. Rooted should lead with reviewed study delivery, rather than broad media repurposing. [Pricing](https://sermonshots.com/pricing/) |
| Planning Center Publishing | Essential **free**; Plus **$15/month**; Premium **$32/month**. | Church Center pages, themes, sermon notes and media channels. | Distribution and church-app familiarity are inexpensive. Rooted must add preparation and editorial value, not merely a page with an audio player. [Publishing pricing](https://www.planningcenter.com/publishing) |
| Planning Center People/Church Center | People database and base Church Center app/web platform are **free**. Texting is separately paid. | Member database, communication and existing congregation access. | Position as a complement to existing church systems. [Pricing](https://www.planningcenter.com/pricing) |
| Clearstream | **$35/month** for 1,000 credits; **$59** for 2,500; **$119** for 6,000. Its plans also include email and other communications features. | Church communications and distribution of study links. | Churches may prefer their existing delivery vendor. Do not require them to duplicate messaging spend. Credits are not interchangeable with Twilio segments. [Pricing](https://clearstream.io/pricing) |
| Breeze/Tithely ChMS | Church management advertised at **$72/month**; payment processing and other bundles have separate terms. | Adjacent church software budget, not sermon-to-study production. | $99 is a meaningful purchase compared with a broader management tool. Demonstrate actual weekly staff time saved. [Pricing](https://www.breezechms.com/pricing) |

Rooted at $99/month costs $40 more than Pulpit Standard and $32 more than Sermon Shots Silver on monthly billing. A buyer must value collaboration, exact-revision approval and the reader experience enough to justify that difference. Interview churches that would otherwise combine an AI tool, manual review, an existing church page and an existing text/email service.

## Delivery choices and who pays

| Delivery choice | Working model | Rooted fee proposal | Costs paid elsewhere / boundary |
| --- | --- | --- | --- |
| Rooted web page and shared link | Publish once; church distributes its URL in announcements, website or QR code. | Included in $99. | Hosting, storage and transfer are Rooted costs; reader acquisition remains church work. |
| Church's existing email/text vendor | Church copies the published URL into its own message. | Included; no connector surcharge for copying a URL. | Church retains its vendor bill. Rooted does not claim delivery analytics from a channel it did not send through. |
| Twilio managed delivery | Rooted schedules authorized short notifications linking to the approved study. | Test **$15/month delivery administration**, plus actual provider charges at cost; no usage markup initially. | Include sender rental, registration/campaign, carrier fees, segments, inbound traffic, failures and taxes in reconciliation. Feature is conditional on operational acceptance. |
| Planning Center manual link placement | Church adds the Rooted URL to an appropriate existing page, note or message. | Included handoff. | Church pays any required Planning Center plan/credits. A page link does not automatically create a push notification. |
| Planning Center Publishing import | Import authorized sermon episode/notes context into Rooted; delivery still happens separately. | During validated pilot, include standard supported import. Later test **$19/month managed connector** only if monitoring/support cost warrants it. | A relevant Publishing subscription may be needed; account-specific permissions apply. No current promise to write studies back into Planning Center or send People texts through API. |
| Planning Center People texting | Church staff send an approved public link using People lists. | No Rooted usage charge for manual handoff. | Planning Center charges the church. The current Rooted Publishing connector does not automate this step. |
| New native push/WhatsApp/bulk email | Future discovery and engineering. | No launch price or entitlement yet. | Delivery economics, permissions, recipient consent and vendor approval need separate validation. |

Planning Center's current instructions state **$0.02 per purchased credit plus $5/month for the toll-free number**, one-way sending with no received replies. Its documented restrictions include no images, shortened URLs, keywords or two-way messaging; long content can consume additional credits. Use the full public study URL and test actual length/encoding. [Official People texting instructions](https://help.planningcenter.com/en/139182-send-a-text-to-a-list.html)

Do not describe Planning Center delivery as “free because we integrate.” An inbound import connection supplies sermon context; a congregation delivery channel supplies notifications. They solve different problems and have different permissions and charges.

## SMS unit economics

Twilio's U.S. public base rate is **$0.0083 per outbound SMS segment**. Listed long-code outbound carrier fees for major carriers are **$0.0035–$0.005**, producing a planning range of **$0.0118–$0.0133 per outbound segment** before other fees. Sender/route pricing must be checked for the chosen account. [Twilio U.S. pricing](https://www.twilio.com/en-us/sms/pricing/us)

Assume 13 study notifications per month (approximately three each week), one segment each. These are delivery costs in addition to the Rooted subscription, not total product prices.

| Opted-in recipients | Recipient messages / segments | Twilio outbound variable cost | Planning Center People credits + $5 number |
| --- | ---: | ---: | ---: |
| 100 | 1,300 | $15.34–$17.29 | $31.00 |
| 500 | 6,500 | $76.70–$86.45 | $135.00 |
| 2,000 | 26,000 | $306.80–$345.80 | $525.00 |

Twilio columns exclude number rental, registration/campaign charges, inbound messages, failed-message charges and tax. Planning Center estimates assume one credit per recipient send; confirm packaging and segment rules in the church's account. Neither estimate is a fixed quote. Two-segment messages roughly double the variable portion, not the number rental. Unicode and emojis can change segmentation.

Example: a 500-person church on Rooted Standard plus Twilio would budget **$190.70–$200.45/month** before Twilio fixed/other fees: $99 subscription + $15 administration + $76.70–$86.45 outbound traffic. The same church manually using People texts budgets **$234/month**, before any extra Publishing subscription or longer-message credits: $99 + $135. Existing vendor subscriptions are incremental only when newly required.

Provide a send estimate before authorization, an agreed monthly limit, delivery/suppression evidence, alerts at 80% and 100%, and approval before extra spend. Do not send the entire devotional by SMS. Operational caps/alerts described as commercial policy are not all implemented today.

## Infrastructure spending observed so far

Read-only Azure Cost Management query, retrieved November 16, 2026, scoped to **resource group `rooted_study_app`**, `ActualCost` / `PreTaxCost`, monthly aggregation, **October 1 through November 16** (query exclusive upper boundary November 17). It returned USD, with no continuation page. These are reported accrued costs, not a paid invoice or guaranteed final total. November is partial and Azure reporting can lag.

| Service | October reported | November to date reported |
| --- | ---: | ---: |
| Azure Container Apps | $1.036554 | $10.705638 |
| Azure DNS | $0.093492 | $0.251550 |
| Azure Database for PostgreSQL | $0.000000 | $0.000000 |
| Azure Monitor | $0.174899 | $1.495968 |
| Container Registry | $0.986430 | $2.596204 |
| Foundry Models | $0.035653 | $0.345041 |
| Email | Not returned | $0.002000 |
| Storage | Not returned | $0.000012 |
| Bandwidth, Log Analytics, Microsoft Entra | $0 for returned rows | $0 for returned rows |
| **Total** | **$2.33** | **$15.40** |

**Combined reported cost for this date range: $17.72.** Sum unrounded source amounts before rounding. Evidence: [query body](azure-cost-query.json), [raw Azure response](azure-actual-costs.json). This is not a claim about lifetime spending outside the query window or resource group. The line items above do not include unobserved Twilio invoices, registrar/domain payments, development tools, taxes, founder labor or costs in other Azure groups/subscriptions. Request those statements before calculating full cash invested.

The observed PostgreSQL charge of zero is not proof of permanent free database service. Validate the applicable grant/offer and expiry. The deployed database is `Standard_B1ms`, Burstable, 32 GB, Central US. Current frontend minimum is one 0.5-vCPU/1-GiB replica; API and worker each have minimum one 0.25-vCPU/0.5-GiB replica. An older frontend also exists with minimum zero. These differ from the older research's scale-to-zero example. This research did not change or delete any infrastructure.

Treat the earlier **$95/month Azure budget alert** as a control target, not actual expenditure and not a spending cap. For planning, use **$100–$150/month shared platform overhead** until a full month of steady-state billing is available, and stress-test **$250/month**. These are explicit planning allowances, not provider quotes. Add known registrar, tooling and business overhead separately. Increased replicas, logs, backup retention, database expiry and egress can change the outcome.

Do not divide the current $17.72 by a tiny number of pilot churches and call that the long-term marginal cost. Separate sunk development/pilot spending, recurring shared overhead and per-church usage.

## Neural audio economics

Azure's public pricing page renders some amounts dynamically. The saved [Azure Retail Prices API response](azure-speech-retail.json) gives East US **Azure Speech / S1 Neural Text To Speech Characters: $15 per 1M characters**, consumption pricing. That meter is the planning reference for the selected standard neural voice, not HD, custom voice training, long-audio synthesis or Voice Live. Confirm the actual account's meter on its invoice. [Azure Speech pricing](https://azure.microsoft.com/en-us/pricing/details/speech/), [Retail Prices API reference](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices).

For 25 distinct published studies/month, averaging 6,000 narrated characters:

```text
Monthly synthesis = 25 × 6,000 = 150,000 characters
Planning synthesis cost = 150,000 / 1,000,000 × $15 = $2.25/church/month
```

At 250,000 synthesized characters, this reference rate gives **$3.75**. Repeated listeners reuse the same cached recording; changing a publication or retrying a failed/uncertain synthesis can add generation cost. SSML/provider character accounting can differ from raw application text; use a buffer and reconcile actual metering.

Transfer scales with listening: a six-minute 96-kbit/s MP3 is about **4.32 MB**. At 25 studies and 100 complete listeners per study, that is about **10.8 GB/month** before protocol/retries. At 500 listeners it is about **54 GB**. This is why shared synthesis is inexpensive but unlimited transfer must still be capacity/cost reviewed. Private Blob storage plus controlled serving is preferable to keeping MP3 bytes in the application database.

The initial implementation has one standard neural voice, on-demand cached narration, a server-side character allowance and no billable synthesis for unpublished previews. It is not voice cloning, an audiobook-generation service, or a custom-voice entitlement. Long-form studies outside the supported narration limit need a later chunked/batch design; the full study text remains available.

## Proposed packaging and allowances

| Offer | Proposed price | Included / boundaries |
| --- | --- | --- |
| Founding church | $79/month for twelve paid months, then $99 | First ten qualified churches, one workspace/program, same core safeguards and bounded usage; feedback participation, no lifetime price. |
| Rooted Church | $99/month; later $990/year | One church workspace and primary weekly study program, all contributors/reviewers, reader pages, editorial workflow, activities, ordinary narration and email support. |
| Ministry Team, future hypothesis | $149/month; later $1,490/year | Up to three separately recurring teaching programs; launch only when observed usage and support justify defined allowances. |
| Assisted launch, optional | $199 once | One bounded onboarding session and first-week walkthrough; no unlimited content migration or sermon writing. |
| Managed SMS, conditional | $15/month + actual provider costs | Sender onboarding/monitoring within a defined scope, separately authorized usage and fixed fees; no unlimited SMS. |
| Managed Planning Center import, future test | $19/month if justified | Only an accepted supported import connector; no claim of automated outbound delivery. |

Candidate base allowance: **25 newly generated study drafts, 25 image generation/edit attempts, and 250,000 narration characters/month**, plus an internal dollar ceiling for planning conversations and revisions. Five studies/week can yield 25 in a five-week month. Image edits consume the image allowance; ordinary text edits should not silently become a new church program. Measure real AI jobs before committing to a final dollar ceiling.

These are commercial design targets, not a statement that the app currently enforces every allowance. In particular, the current default image-task limit is 20 per church/month, while this proposed offer includes 25; reconcile that configuration before advertising the offer. The narration allowance is an operational spend control, not subscription billing. Do not market “unlimited AI” or let users purchase unbounded overages accidentally.

Annual $990 is ten monthly payments: 16.7% discount, $82.50 recognized monthly revenue. Do not stack annual and founding discounts. If generation runs out, keep already-created studies, approval, reading and existing audio accessible. Offer explicit top-ups after measuring actual incremental cost; do not invent a profitable overage rate from token counts alone.

## Contribution and break-even model

Planning assumptions per active church/month, excluding SMS and shared overhead:

| Direct cost | Base | Higher-use/support case |
| --- | ---: | ---: |
| Text AI | $4.00 | $10.00 |
| Images | $4.00 | $10.00 |
| Neural synthesis | $2.25 | $3.75 |
| Incremental storage/transfer/auth | $1.75 | $8.00 |
| Support | $10.00: 15 minutes at $40/hour | $30.00: 45 minutes at $40/hour |
| Contingency | $3.00 | $3.00 |
| **Non-payment direct cost** | **$25.00** | **$64.75** |

AI/image costs are allowances, not inferred from the very small pilot bill. Use actual image resolution/quality and retry usage before finalizing. Payment processing is modeled at **2.9% + $0.30** purely as an assumption, not a verified merchant agreement; subscription-billing products, tax, international cards and disputes can add costs.

| Revenue scenario | Allocated payment fee | Direct cost total | Contribution | Contribution margin |
| --- | ---: | ---: | ---: | ---: |
| $79 founding, base | $2.59 | $27.59 | $51.41 | 65.1% |
| $99 standard, base | $3.17 | $28.17 | $70.83 | 71.5% |
| $990 annual, base (monthly allocation) | $2.42 | $27.42 | $55.08 | 66.8% |
| $99 standard, higher use/support | $3.17 | $67.92 | $31.08 | 31.4% |

Formula: `contribution = recognized subscription revenue − direct service costs − payment fees`. This management measure includes support labor and a contingency; it is not asserted accounting gross margin. Fixed platform costs belong in shared overhead, not again in every church's variable storage estimate.

At $70.83 contribution per standard monthly church, covering $150 shared infrastructure requires **3 churches**; a $250 stress case requires **4**. Covering $150 plus $5,000/month of additional founder/business overhead requires **73 churches**. Founder compensation here must exclude support labor already included above. These break-even counts exclude acquisition spend, churn and a founding/annual plan mix.

Ten standard monthly churches yield $990 revenue, $708.30 contribution, and $558.30 after $150 shared infrastructure, before other business overhead. Fifty yield $4,950 revenue, $3,541.50 contribution, and $3,391.50 after the same shared infrastructure assumption; infrastructure may need to rise at that scale. Do not present these as a growth forecast.

## Validation and launch decisions

1. Recruit churches with a named study owner and an available separate reviewer. Test $79 founding and $99 standard willingness to pay against the alternatives above.
2. Observe at least four complete sermon-to-weekday cycles. Record study completion through the editorial process, staff minutes saved, source corrections, failed/retried jobs and support minutes. Reading clicks do not prove spiritual outcomes.
3. Capture per-church AI/image/speech usage, audio cache hits, storage/transfer and actual delivery segments. Compare model allowance with real five-Sunday months.
4. Validate Twilio account/sender ownership, registration, consent and full invoice reconciliation before managed SMS is sold. Keep its bill separate from the core subscription.
5. Validate Planning Center connection, permission scope, note import and disconnect. If churches want automatic outbound publishing or People texting, confirm supported APIs and obtain vendor acceptance before estimating engineering or promising delivery.
6. Reconcile October/November Azure costs with invoices, grant expiry, domain/tooling bills and a full steady-state month. Review the running legacy frontend separately; do not assume it can be removed without checking use.
7. Decide trial rules, cancellation/export, retention, invoice/tax ownership, customer support scope, scholarships and usage top-ups. Then write commercial requirements before building billing.

Proceed with a small paid pilot once the promised flows are accepted. Keep the base product readable and useful when a paid external provider is unavailable. Revisit price after measured support and retention data; do not lower it merely because a grant temporarily makes the database free.
