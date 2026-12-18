# Privacy and security model draft

- Camera frames and calibration data stay on device by default. The camera opens only after a user action and closes immediately when tracking stops or the app exits.
- Do not persist or upload video. Any future recording feature must be explicit, visibly active, user controlled, and local until the user exports or shares a file.
- Store calibration profiles under the user's local application data folder with OS user access controls. Minimize account data and never store camera footage in cloud services.
- Future account and license endpoints require TLS, short lived credentials, server side authorization, rate limits, audit events for administrator actions, and secret rotation.
- Use least privilege for admin roles, record changes, and avoid placing payment card data in AirPen systems. Payment provider integration remains sandbox only until a separately authorized launch.
- Threat modeling, dependency scanning, signing/update review, retention rules, incident handling, and a privacy notice are release blockers, not completed controls.
