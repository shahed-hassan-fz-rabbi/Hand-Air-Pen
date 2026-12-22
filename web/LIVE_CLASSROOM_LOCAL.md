# Local live classroom development

The browser classroom uses LiveKit for media and its reliable data channel for the shared vector board. Server-side routes create rooms, issue short-lived host/guest tokens, and authorize participant removal and meeting end actions. LiveKit credentials stay on the web server.

## Start the local media service

1. Start Docker Desktop.
2. From `web/`, run `docker compose -f docker-compose.livekit.yml up -d`.
3. Copy `.env.local.example` to `.env.local` or add its three `LIVEKIT_*` settings to your existing local file.
4. Start Next.js with `npm run dev` and open `http://localhost:3000/classroom/new`.
5. Use a second browser profile at the generated invite URL to join as a guest.

The compose file binds LiveKit to loopback. The default development key pair is for local testing only and must not be reused for staging. The app server’s per-process guest room limiter is also development scale; hosted deployment needs a shared rate limit and a durable room abuse policy.

## Current behavior

- Host creation, guest display-name join, short-lived role tokens, invite URL/QR, mic, camera, screen share, chat, hand raise, host removal, and end-for-everyone use the LiveKit SDK.
- Camera and microphone start off. Enabling meeting video explicitly publishes media. Air Writing continues to use a separate local camera path and is not sent into the room unless the user independently turns on classroom camera.
- Shared board edits use Yjs updates in LiveKit reliable data packets, split into 11.5 KB chunks. Every participant also saves the shared board in local IndexedDB.
- Low Bandwidth mode manually restarts an active camera track at 180p/10 fps and keeps board updates as vector data while the microphone stays independent. It does not yet measure network quality or switch modes automatically.
- Waiting room, presenter-follow viewport, recording, screen-share permission enforcement, robust host succession, and cross-device reconnect/replay have not been completed. Do not treat the classroom as production ready.
- The local Docker service is loopback only. A participant on another device needs a reachable TLS endpoint and secure browser context for microphone, camera and screen APIs; LAN classroom hosting is a separate service and is not provided here.
