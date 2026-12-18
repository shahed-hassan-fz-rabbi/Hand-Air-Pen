# Database schema draft

The offline core has no database today. Local projects should use SQLite with a versioned migration mechanism; cloud identity/licensing is deferred. Proposed initial entities:

| Entity | Main fields | Notes |
| --- | --- | --- |
| `project` | `id`, `title`, `created_at`, `updated_at`, `active_page_id` | Local owner scope; autosave transaction boundary |
| `page` | `id`, `project_id`, `order_index`, `background`, `viewport_json` | Canvas configuration |
| `stroke` | `id`, `page_id`, `tool`, `color`, `width`, `created_at` | Ordered vector stroke metadata |
| `stroke_point` | `stroke_id`, `sequence`, `x`, `y`, `time_offset_ms` | Local normalized board coordinates; no camera frames |
| `setting` | `key`, `value_json`, `updated_at` | Calibration and user preferences; calibration stays local |

Use foreign keys and cascading delete for project/page/stroke ownership. Store a schema version and make migrations recoverable. Cloud tables for users, devices, subscriptions, licenses, payments, support, and audit logs require a separate reviewed API/security design before implementation.
