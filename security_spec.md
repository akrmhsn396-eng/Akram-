# Security Specification (Phase 0)

## Data Invariants
1. No user can write to `/users/{userId}` without an authenticated Firebase session with `email_verified == true` and matching `request.auth.uid == userId`, and without atomically creating `/registered_phones/{phoneHash}` (`existsAfter`).
2. `/registered_phones/{phoneHash}` forbids all `list` queries (`allow list: if false`) and never stores raw phone numbers or email addresses; only exact `get` lookups by verified users are permitted.
3. No user can create a contact in `/users/{userId}/contacts/{contactUid}` unless `/users/{contactUid}` exists with `phoneVerified == true` AND `/registered_phones/{phoneHash}` exists with `ownerUid == contactUid`, and `contactUid != userId`.
4. No user can create a `/chats/{chatId}` thread unless `chatId == participantA + '_' + participantB`, `participantA < participantB`, the caller is one of the two participants, and BOTH `/users/{participantA}` and `/users/{participantB}` exist with `phoneVerified == true`.
5. No user can read or write `/chats/{chatId}/messages/{messageId}` unless they are `participantA` or `participantB` of `/chats/{chatId}` and `senderUid == request.auth.uid`.

## Dirty Dozen Adversarial Payloads (Must All Be Denied)
1. Unauthenticated `get` on `/registered_phones/{hash}` (`request.auth == null`).
2. `list` query on `/registered_phones` to scrape registered hashes.
3. `list` query on `/users` to enumerate user emails and phone numbers.
4. `get` on `/users/{otherUid}` by another signed-in user (PII leak attempt).
5. Creating `/users/{uid}` with `phoneVerified: false` or mismatched `uid`.
6. Creating `/users/{uid}` without atomic `/registered_phones/{phoneHash}` write (`existsAfter` fails).
7. Creating `/users/{uid}/contacts/{fakeUid}` where `/users/{fakeUid}` does not exist (unregistered person).
8. Creating `/users/{uid}/contacts/{validUid}` with a `phoneHash` belonging to a third user (mismatch check fails).
9. Creating `/users/{uid}/contacts/{uid}` (self-chat contact attempt).
10. Creating `/chats/{chatId}` with an unregistered `participantB` or unsorted/spoofed `chatId`.
11. Sending a shadow field (`isAdmin: true`) inside a `/users/{uid}` or `/chats/{chatId}` create/update payload.
12. Creating `/chats/{chatId}/messages/{msgId}` with client-forged `createdAt` instead of `request.time` or spoofed `senderUid`.
