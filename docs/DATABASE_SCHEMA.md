# Database schema draft

The offline core has no database today. Local projects should use SQLite with a versioned migration mechanism; cloud identity/licensing is deferred. Proposed initial entities:

| Entity | Main fields | Notes |
| --- | --- | --- |
| `project` | `id`, `title`, `created_at`, `updated_at`, `active_page_id` | Local owner scope; autosave transaction boundary |
| `page` | `id`, `project_id`, `order_index`, `background`, `viewport_json` | Canvas configuration |
| `stroke` | `id`, `page_id`, `tool`, `color`, `width`, `created_at` | Ordered vector stroke metadata |
| `stroke_point` | `stroke_id`, `sequence`, `x`, `y`, `time_offset_ms` | Local normalized board coordinates; no camera frames |
| `setting` | `key`, `value_json`, `updated_at` | Calibration and user preferences; calibration stays local |

Use foreign keys and cascading delete for project/page/stroke ownership. Store a schema version and make migrations recoverable. The browser prototype stores guest boards in IndexedDB; the Windows prototype stores versioned `.likhio` files and recovery data. The separate cloud schema, RLS rules, and current gaps are documented in [SAAS_DATABASE_SCHEMA.md](SAAS_DATABASE_SCHEMA.md). Hosted use still requires review of authorization, retention, and recovery behavior.
