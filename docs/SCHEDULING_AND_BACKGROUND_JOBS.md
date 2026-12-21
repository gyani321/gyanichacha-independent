# Scheduling and background jobs

Render Free can sleep. Spark does not provide guaranteed scheduled execution here. There is no public job URL, Cloud Scheduler, scheduled function or external cron. Only confirmed Super Admin simulation in the isolated demo can trigger work. Hosted operational controls remain disabled.

Each run rotates through at most five saved preference documents. It evaluates active adult learners, their local date, consent-independent self-report preferences, platform settings and current eligibility. It considers the most recent closed week and month, refreshes the inbox and considers up to six email events per learner. No unbounded catch-up is attempted. Reminders are due on or after the selected clock time outside quiet hours. A missed day may be skipped.

A transaction takes a two-minute lease on a deterministic hashed reportJobs key. A future due time, live lease or terminal record prevents acquisition. Only the lease holder can finalize. Failure waits one minute times the attempt number and the third attempt is terminal. The next authorized pass can reacquire expired leases for still-eligible work. Reports, notifications and simulated mail use deterministic record keys. Retry is demand-driven and limited to events still in the selection window. Jobs store generic errors and no message body.

Hourly cleanup considers up to 80 old reports and 80 learning notifications. Access is independently constrained on retrieval. An expired record may remain until a later pass. Historical grades and official learning data are outside cleanup.

Phase 11 dependency only. Before production, separately approve reliable authenticated execution, persistent dispatch and dead-letter review, catch-up and deduplication across outages, processing budgets, deletion guarantees, monitoring and alerting. Revalidate recipient permissions immediately before dispatch. Nothing in this phase activates that infrastructure.
