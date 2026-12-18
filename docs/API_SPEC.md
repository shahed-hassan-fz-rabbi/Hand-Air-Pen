# API specification draft

There is no API or backend in the current prototype. The whiteboard core should communicate with its desktop shell through typed in-process events (`HandObservation`, `EngineOutput`, and `InkEvent`), not a network dependency.

If an account service is later approved, use a versioned HTTPS JSON API with OpenAPI documentation. Initial resource groups to design are `/v1/auth`, `/v1/devices`, `/v1/licenses`, `/v1/subscriptions`, and `/v1/support`. Responses need stable error codes, request IDs, idempotency for activation/payment operations, pagination, rate limits, and audit context. Camera frames, landmarks, and raw handwriting should not be uploaded by these endpoints. Detailed schemas and authentication flows are deferred until deployment, billing provider, retention, and jurisdiction requirements are known.
