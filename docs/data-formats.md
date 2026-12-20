# Data ownership and backups

## Book to Action

Existing database name `second-brain-v2`, IndexedDB version 1 and domain schema 2 are unchanged. Original IDs, review intervals, relationships, trash and settings remain in their existing stores. The original localStorage key `book-to-action-v1` is preserved as recovery data. Drafts retain the existing single-editor contract.

The existing `second-brain` JSON format remains supported. Restoring records and the accompanying draft uses one IndexedDB transaction. Restoration never accesses the Problem Finder database.

Book questions live in optional `sources[].recallQuestions`. Each has string fields `id`, `chapter`, `page`, `prompt` and optionally a nonblank `highlightId`. Only an active highlight in the same book can supply the original text. Missing or trashed targets leave questions usable. Practice answers exist only in the active textarea. Older backups with no questions or no links remain readable. Phase 1 builds reject linked questions.

Permanent deletion detaches references from surviving records. Cards retained after deleting their concept use `conceptId: null`. Removing a card removes its review events. Removing a book removes its embedded questions. Both modules limit bulk deletion to their own trashed records.

## Problem Finder

Database `problem-finder-v1`, IndexedDB version 1, object store `state`, key `current`:

```json
{"schema":1,"revision":0,"entries":[],"drafts":[]}
```

Each entry has `id`, `title`, `date`, four `answers`, four boolean `unknown` flags, boolean `review` (pin), and optional `createdAt`, `updatedAt`, `deletedAt`. Drafts use the same shape but may have an empty title or unfinished answers. Date may be empty for imported records with no usable date. Missing original dates are not invented.

Drafts are keyed by entry ID. Saving a completed entry and removing its draft is atomic. Completing requires a nonempty Observe answer and either an answer or an explicit unknown flag in each remaining step. A missing title is derived from Observe. Draft persistence, pinning, trash, restoration and file imports all increment revision. Stale tabs cannot overwrite newer data; a conflict leaves the visible editor intact.

Backup envelope: `{format:"problem-finder", version:1, exportedAt, data}`. Includes drafts and trash. Validate the complete file before replacing any data; show a preview and export the previous state. The entire replacement is one transaction. A Book backup is rejected by this importer, and vice versa.

Legacy Problem Finding MVP (`version:1`, `cycle`, `completedDays`, `entries`, `draft`) is imported separately as an additive operation. Entry IDs are namespaced as `legacy:<id>`. The original entry is preserved in `legacy`, including cycle/day metadata, without exposing challenge tracking in the UI. Imported drafts use a stable ID based on original creation time. Repeated imports skip identical source records; changed source content with the same ID aborts without overwriting. A completed imported draft is not reintroduced as a draft.

Only JSON is a restore format. Book Markdown export is for reading. Files and databases are local to the browser origin; moving between file URLs, localhost and hosting requires explicit export/import. No cloud sync is implemented.
