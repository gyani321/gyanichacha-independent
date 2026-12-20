# Owner requirements before Razorpay integration

Razorpay is a proposed option. None of the following decisions or credentials is assumed.

| Decision | Owner input or approval needed |
| --- | --- |
| Scope and provider | Confirm provider, one-time purchases versus recurring mandates, permitted countries, test-only scope and separate approval for an adapter, SDK installation and merchant onboarding. |
| Business identity | Approved merchant entity, authorized signatory, settlement account and onboarding status, support and grievance contacts, public policies and verified domain. Supply sensitive information directly to the provider through approved channels. |
| Payer eligibility | Approved adult payer flow, eligibility verification, consent and privacy review. Decide whether any future account other than a self-declared adult learner may pay. Existing staging restrictions remain. |
| Offer catalogue | Exact INR prices in paise per interval, plan version, bilingual capabilities, academic scope, eligible resources, effective dates, treatment of existing subscribers and whether prices include taxes. |
| Discounts | Approved codes, fixed paise or percentage, applicability, dates and time zone, caps, rounding, stacking, refund reuse and minimum payable amount. Test codes are disposable. |
| Recurring terms | Billing anchor, end-of-month behavior, renewal notice, consent or mandate, retry schedule, grace, expiry, plan changes, proration and cancellation cutoff. |
| Refunds and disputes | Eligibility windows, partial and full access effects, reversal of prepaid renewals, chargeback handling, approvers, confirmation process, audit and customer communication. |
| Invoice and records | Obtain qualified tax and legal review. Provide applicable registrations, billing address, service and tax treatment, invoice numbering, receipt wording, credit notes, retention and deletion requirements. No GST or tax values are inferred. |
| Configuration | Approved sandbox account, test key identifiers, server-only secrets and webhook signing material delivered through a secure configuration channel, rotation owners, allowed origins, return URLs, webhook URL and subscribed events. Keep live credentials separate. |
| Operations | Reconciliation frequency, outage recovery, monitoring and escalation, reconciliation reports, hosting availability, backup and rollback plan, cost limits and explicit approval for any new billable infrastructure. |
| Release | Provider sandbox acceptance, security and privacy signoff, owner acceptance of staging and distinct authorization for public webhooks, production credentials, deployment and live charges. |

Do not put merchant secrets in chat, screenshots, public environment variables, browser bundles or source control. Tax invoice generation stays unavailable pending the necessary configuration and review.
