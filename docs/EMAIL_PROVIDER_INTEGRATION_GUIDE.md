# Email integration boundary

No SMTP, live SDK, credential or actual delivery is configured. Firebase continues to handle authentication emails. The EmailProvider contract accepts a rendered message, a verified recipient and a stable idempotency key. The only adapter is deterministic. Outside isolated demo mode it returns disabled. Inside it accepts only valid synthetic addresses under example.test. The only positive result is simulated.

English and Hindi plain text and HTML templates cover welcome, report availability (weekly and monthly), assessment reminders, account and membership updates. Welcome and account templates are previews. The job runner considers eligible report, assessment and membership notices only. Subjects are generic. Messages contain no attachment, grade, answer, learner name or bearer token. Relative links point to an authenticated route and preferences. The report owner is the only mock email destination. Guardian link access is a separate verification flow.

Email is opt-in. Jobs recheck platform and learner categories, adult account status and verified enabled Auth address. A hashed job key prevents concurrent and repeated processing. reportMail tracks kind, simulated state and update time. reportJobs records generic failure and bounded retries. Never count simulation as delivery.

Before enabling real delivery obtain owner approval, select a processor and review privacy, residency, retention and child safety. Configure a verified sender and domain, server secrets, authenticated links on an approved origin, unsubscribe and suppression handling, bounce and complaint processing, provider idempotency, delivery reconciliation, cost limits and alerts. Test these independently with authorized adults before any live rollout.
