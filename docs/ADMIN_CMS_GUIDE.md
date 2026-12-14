# Admin CMS Guide (Phase 5)

All audiences below operate the website only (except initial super-admin bootstrap, a CLI task).

- **Dashboard** (`/admin`): platform counts + CMS operations (chapters, topics, pending reviews,
  approved-awaiting-publication, published, pending applications, contributors) from real
  `count()` aggregations.
- **Academic management:** Boards/Classes/Streams/Subjects/Curriculum (5B) plus **Chapters**
  and **Topics** with cascading curriculum selection and chapter→topics deep links.
- **Content management:** Videos, Notes & lessons (notes/lessons/resources), Question bank,
  Question sets — shared manager: filters, preview of the exact revision (incl. answer key for
  authorized roles), draft edit, submit, archive.
- **Workflow:** Review queue (assign-to-self via Start review, preview, approve/request-changes/
  reject with comments; self-review impossible) and **Publishing** (super-admin: approved queue →
  confirm publish → published library with reason-required unpublish).
- **Bulk import** (`/admin/import`): template download → CSV/JSON upload → dry-run preview →
  confirm → per-row results → failed-rows CSV. Structure imports need `content.write`;
  everything lands as drafts.
- **Contributors** (`/admin/contributors`, super-admin): applications list with filters,
  approve with scopes (`board:grade:subject` shorthand), request-info, reject, update scopes,
  suspend/reactivate — all audited + notified.
- **Audit logs** remain the evidence trail for every CMS mutation.

Owner demo flow (Class 8 Mathematics \"Rational Numbers\" / Science \"Force and Pressure\" are
already seeded as development samples): create chapter/topic in Admin → approve a contributor →
contributor uploads video/PDF/question → reviewer approves → super-admin publishes → verify in
Publishing library. Full step-by-step: `PHASE_05_COMPLETE_REPORT.md` §Owner testing guide.
