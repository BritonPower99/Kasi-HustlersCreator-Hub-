# Security Specification — PowerDev Music & Entertainment Hub

## 1. Data Invariants
1. Public creator profiles (`/users/{userId}`) contain zero PII (`email`, `phone`, `address`); sensitive account details live exclusively under `/users/{userId}/private/{docId}` readable only by the owner or bootstrapped admin.
2. Every authored document (`tracks`, `dailyUpdates`, `creatorTools`, `releases`, `collaborations`) binds `authorId == request.auth.uid` on create and keeps `authorId` and `createdAt` immutable on update.
3. All `create` and `update` timestamps enforce `request.time`.
4. `CreatorTool.resourceUrl` enforces `https://` scheme and `<= 400` bytes; arrays (`tags`) are bounded to `<= 6` items with string type checks.
5. `DistributionRelease` transitions lock once `status == 'submitted'` (unless admin).
6. All `allow list` rules evaluate `resource.data` directly (public visibility or owner match) rather than relying on client-side query filtering.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Shadow field injection on `/creatorTools/{id}` (`isVerified: true`).
2. Identity spoofing on `/dailyUpdates/{id}` (`authorId` != `request.auth.uid`).
3. Unverified email spoofing (`email_verified == false`) attempting to write `/tracks/{id}`.
4. Reading `/users/{otherId}/private/account` as non-owner.
5. Self-assigning `role: "admin"` or `verified: true` on `/users/{uid}` create.
6. Injecting oversized 2KB document ID on `/tracks/{id}`.
7. Injecting `javascript:alert(1)` into `/creatorTools/{id}.resourceUrl`.
8. Unbounded array (> 6 elements) on `/dailyUpdates/{id}.tags`.
9. Client-forged `createdAt` timestamp != `request.time`.
10. Mutating `authorId` during `/creatorTools/{id}` update.
11. Updating a locked `submitted` `/releases/{id}` record as non-admin.
12. Unauthenticated `list` on `/releases` private distribution queue.
