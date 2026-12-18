# Admin User Guide — GyaniChacha (Phase 5J.4)

For Super Admins, editors, reviewers and administrators. Everything below is
server-checked: buttons you can see are a guide — the backend always has the
final say, and errors explain why.

## The workspace (sidebar)

- **Workspace** — Overview (what needs attention + quick actions), Curriculum
  (the folder explorer), Content Studio (all learning content), Question Bank
  (questions + question sets).
- **Management** — Contributors, Review & Publish (one pipeline), Users &
  Access (registered users + cloud testers).
- **Tools** — Import & Export, Activity Logs, Settings.

Old addresses (`/admin/videos`, `/admin/notes`, `/admin/questions`,
`/admin/review`, …) still work and open the matching new workspace tab.

## Building the academic structure (Curriculum)

The explorer is a folder tree: Board → Class → Stream (only where you add
one) → Subject → Chapter → Topic → Learning content.

- **+ Add a class** on a board row: pick the class number. That's it —
  streams are never added automatically.
- **+ Add stream** (Classes 11–12 only): associate an existing stream or
  type a new name. Optional and explicit.
- **+ Add subject** on a class/stream row: type the subject name. If that
  subject already exists in the catalogue you'll be offered **Use existing**
  instead of creating a duplicate. The curriculum mapping is created for
  you in the same step.
- **+ Create chapter / + Create topic**: title + suggested number/order.
  Hindi title, description, difficulty and objectives live under
  **Advanced settings**.
- Every creation lands in view immediately (highlighted) and stays after
  refresh. If something fails, the form stays open with the reason.
- The `⋯` menu on any row: Edit, Bulk add chapters/topics, CSV import
  (subjects), Move up/down (chapters/topics), Archive/Restore (guarded —
  the server refuses when dependents exist).
- **Educational Boards** (board creation/editing) is linked from the
  Curriculum header.

## Content Studio

One **Create content** button → pick a type (Video, Written lesson, Notes,
Resource, Question) → pick the academic location (Board/Class/Subject/
Chapter/Topic cascade) → fill in the content → **Save draft** or
**Submit for review**. Tabs filter the library: All / Videos / Written
lessons / Notes & resources / Questions. Shared filters: curriculum,
chapter, topic, status, author, kind, language, search. Rows show the
academic breadcrumb, author, type and last-modified date. **Load more**
continues past the first page.

Notes come in two flavours: **Written lesson** (block editor in the
browser, no file needed) and **Notes (file)** (PDF/image upload — needs
Cloud Storage; on Spark you'll see an explanation instead of a broken
upload). External YouTube videos work everywhere.

## Question Bank

**Questions** tab: create/edit/duplicate drafts, preview (statement +
options; answer key visible only to authorized roles), submit for review.
**Question sets** tab: build ordered sets from approved/published
questions (pick in order, move with ↑/↓). From any approved/published
question row, **Add to set** appends it to an existing draft set.

## Review & Publish

One pipeline: **Review queue → Drafts / Changes requested → Approved →
Published**. Open a preview to read the exact revision (including history
and, for reviewers, the answer key). Actions offered depend on your role
and the item's state; only a verified active Super Admin can [review their own work](CMS_CONTENT_LIFECYCLE.md). The Approved tab
shows a short preflight (parent curriculum status, missing files) before
you publish. Unpublishing requires a reason.

## Contributors

Applications land in **Contributors** (Super Admin). Approve only with at
least one scope: pick Board (+ optional Class, + optional Subject) in the
scope picker — scopes can be widened later with **Update scopes**.
Suspend immediately cuts access (checked on every request); content stays.

## Users & Access

- **Registered users**: provisioned GyaniChacha accounts and roles.
- **Cloud testers** (Super Admin only): every Firebase identity with
  verification/provisioning/membership state. **Grant access** requires
  ticking the adult-tester confirmation (a verified email alone doesn't
  prove age) and choosing a duration; **Extend** renews; **Revoke** ends
  access immediately. Tester membership alone grants no role.

## Overview, Import & Export, Settings, Activity Logs

- **Overview** leads with quick actions and the four numbers that need
  action (pending reviews, pending applications, published resources,
  topics without resources), alerts, and recent activity. “Unavailable”
  means the count can't be computed at current scale — never a guess.
- **Import & Export**: bulk content import (dry-run → preview → confirm,
  always drafts, templates included), a shortcut to the Explorer's
  structure import, and a one-click academic-structure CSV export
  (admin-only lists; no answer keys or learner data).
- **Settings**: your role/permissions (read-only), environment and
  storage status, language, sign-out.
- **Activity Logs**: server-written audit trail for admin actions.
