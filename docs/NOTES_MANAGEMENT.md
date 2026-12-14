# Notes, Lessons & Resources (Phase 5E)

Resource kinds: `pdf`, `image`, `worksheet`, `diagram`, `revision_notes`, `formula_sheet`,
`summary` (file-backed kinds require a verified asset; PDF/PNG/JPEG/WebP only, ceilings in the
upload architecture doc). Lessons (`type=lesson`) store structured blocks
(`heading|paragraph|list|quote|code|math|table|link`) with plain-text payloads validated by Zod;
rendering outputs text nodes only (no HTML injection surface), links restricted to http(s).
No editor dependency was added — the block editor is built from existing primitives
(add/remove/reorder-by-position blocks, preview in library). Tables/math/code are stored as
validated structured data for Phase 6 renderers.

Libraries: `/contributor/notes` (note + lesson + resource managers) and `/admin/notes` mirror
each other with the same scoped lists, previews, draft editing of editable revisions, submit/
archive actions and review feedback display (`reviewComment` on changes-requested revisions).

Safety: executables/HTML/SVG/scripts rejected by MIME allowlist + magic-byte finalize;
oversized files rejected at intent, in Storage rules, and at finalize (defense in depth).
Malware scanning unavailable — documented blocker, publication of file-backed content in cloud
must wait for a scanning decision.
