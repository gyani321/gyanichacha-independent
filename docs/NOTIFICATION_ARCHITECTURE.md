# Learning notification centre

The learningInbox callable extends notifications. Existing CMS notices remain in the staff flow. A learner opens Notifications to refresh, filter by category, change read state, dismiss, mark all or open an item. The server rebuilds authorized events on each action. The browser never supplies a destination. Opening a stale or inaccessible item fails and destination services independently enforce access.

The server combines current eligible publications, deliverable assessments, submitted attempts and released results, pending grading, earned achievements, retained report copies, membership state and scoped local announcements. No answer or score is persisted in a preview. Membership state reflects the current record, not a permanent billing ledger. Withdrawn, held, expired or newly restricted targets can disappear from history.

Event keys derive from account, category, type and stable source or local day. Transactions create missing records and retain creation time, dismissal and read state. Listings use up to 80 recent eligible items, five per page. Category filters narrow the view. Mark all covers the eligible window. The unread count applies across categories. Up to 20 previous generic reminders can remain visible. Cleanup defaults to 30 days.

Learning goals are optional. Choose the reminder time, time zone and daily or Monday frequency. Equal quiet-hour endpoints disable quiet time. Other windows include the start and exclude the end, including across midnight. Assessment reminders additionally require opt-in and a current eligible assessment. Changes never award or remove points. Both platform and learner category preferences apply. Refresh is on demand. See [job limits](SCHEDULING_AND_BACKGROUND_JOBS.md).
