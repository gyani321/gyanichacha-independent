# Firebase Cost Estimate — Controlled Staging (Phase 5B.1F)

**Basis:** official Firebase/Google Cloud pricing pages fetched 2026-12-12
(`firebase.google.com/pricing`, `cloud.google.com/firestore/pricing`). **Estimates only — not
guarantees.** INR figures assume **₹83 = $1** for illustration; billing currency follows the
billing account. Verify current rates in the Google Cloud Pricing Calculator before enabling
billing. **No billing was activated in this phase.**

## 1. Spark vs Blaze (the decision that matters)

|                     | Spark (current)                                                                | Blaze (required for Functions deploy)                           |
| ------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Cost                | Free, no payment method                                                        | Pay-as-you-go; Spark no-cost quotas still apply first           |
| Cloud Functions     | **Not available** (`functions:list` failed; deploy impossible)                 | Available; metered beyond no-cost quotas                        |
| Firestore           | 1 GiB stored, 50K reads/day, 20K writes/day, 20K deletes/day, 10 GiB egress/mo | Same quotas free, then per-unit prices below                    |
| Auth                | Email/password + Google available; 50K MAU free tier (Identity Platform)       | Same at staging scale; phone/SMS billed (not used)              |
| Storage             | Not meaningfully available                                                     | Quotas/prices below; bucket creation is a deploy-phase decision |
| Hosting/App Hosting | Hosting free tier exists (10 GB, 360 MB/day)                                   | Metered beyond; App Hosting bandwidth from 2025-08-01           |

## 2. Unit prices beyond no-cost quotas (official, USD)

- **Functions:** invocations $0.40/M after **2M/mo free**; GB-seconds after 400K/mo free;
  CPU-seconds after 200K/mo free; outbound networking $0.12/GB after 5 GB/mo free.
  Cloud Build: 120 min/day free, then $0.003/min. Artifact Registry: 500 MB free, then
  per-GB storage (check calculator by region).
- **Firestore Standard:** reads **$0.03/100K** after 50K/day free; writes **$0.09/100K** after
  20K/day free; deletes $0.01/100K after 20K/day free; storage ~$0.18/GiB-mo after 1 GiB free
  (daily-averaged); egress $0.12/GiB after 10 GiB/mo (APAC/Europe/Americas band).
- **Storage (`*.appspot.com` legacy):** 5 GB free then $0.026/GB stored; download 1 GB/day free
  then $0.12/GB; ops beyond daily free quotas at $0.05/10K uploads, $0.004/10K downloads.
  (`*.firebasestorage.app` buckets have different regional quotas — check at provisioning.)
- **Auth:** email/password + Google included at staging scale (50K MAU free tier); phone auth
  billed per SMS (not used by this app).
- **App Check:** no-cost product (provider quotas vary); reCAPTCHA Enterprise assessment fees
  apply only per that service’s own pricing/quota — verify before enabling a paid tier.
- **Logging/monitoring:** Cloud Logging has its own free quota; excessive per-call logging is
  the main surprise-cost vector — current callables log sparingly (keep it that way).

## 3. Controlled-staging scenarios (monthly, USD → INR @ ₹83)

Assumptions: 10–50 adult testers, editorial/admin use only, no public traffic, min-instances 0.

| Scenario                      | Usage sketch                                                                                                               | Billable beyond free quotas                                                                                                                                                                    | Estimate                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **A. Light staging**          | 100K invocations; 1.2M Firestore reads/mo (40K/day); 300K writes/mo (10K/day); 0.5 GiB stored; 2 GB egress; 20 deploys/mo  | None — inside every quota                                                                                                                                                                      | **$0 (₹0)** + possible small GB-second/logging overages if cold starts balloon compute; budget alert at ₹500 |
| **B. Busy staging**           | 2.5M invocations; 3M reads/mo (100K/day); 900K writes/mo (30K/day); 2 GiB stored; 15 GB egress; daily deploys in test week | Invocations 0.5M×$0.40=$0.20; reads (50K/day over)×30d=1.5M→$0.45; writes 10K/day over×30=300K→$0.27; storage 1 GiB≈$0.18; egress 5 GiB×$0.12=$0.60; Cloud Build ~60 billable min×$0.003=$0.18 | **≈ $1.90/mo ≈ ₹160/mo** (order-of-magnitude)                                                                |
| **C. Runaway guardrail test** | 10M invocations (loop/attack), 10M reads/mo                                                                                | Invocations 8M×$0.40=$3.20; reads 8.5M→$2.55; plus compute                                                                                                                                     | **≈ $6–10/mo ≈ ₹500–830/mo** — why instance caps + alerts exist                                              |

Takeaway: at controlled-staging scale the expected bill is **₹0–₹200/month**; the financial risk
is misconfiguration (min-instances, unbounded loops, log floods), not normal use. Set the first
budget alert low (e.g. ₹500) deliberately.

## 4. Safeguard checklist (configure BEFORE enabling Blaze)

- [ ] Billing account with payment method; **budget alert** at ₹500 + ₹1,000 + ₹5,000 (alerts
      notify — they do **not** stop billing; see §5).
- [ ] Per-service spend caps where supported (Functions max-instances in code; Firestore/gen2
      quotas) — caps limit blast radius but do not guarantee a hard ₹0 ceiling project-wide.
- [ ] `maxInstances` conservative in code (inventory doc); `minInstances: 0` everywhere.
- [ ] Artifact Registry lifecycle/cleanup policy for old function images (500 MB free tier is
      easy to exceed with frequent deploys).
- [ ] Daily cost review during staging week 1 (Console → Billing reports by SKU).
- [ ] Emergency lever documented: disable callables via redeploy / restrict IAM / pause in
      Console (see `CLOUD_ROLLBACK_PLAN.md`).

## 5. Honest limits of safeguards

Standard Google Cloud **budget alerts do not automatically stop billing** — usage continues and
costs accrue until a human (or an automated response you build) acts. Service-specific spend caps
that do exist limit only that service. There is **no single switch that guarantees “never exceed
₹X project-wide”** on Blaze; the practical control stack is quotas-first design + low alerts +
daily review + quick rollback. Spark remains the only hard-₹0 option, and it cannot run Functions.
