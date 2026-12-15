# Security Specification & Red-Team TDD (Phase 0)

## Data Invariants
1. **AppCard Integrity**: Only verified administrators (`isAdmin()`) may create, edit, publish/unpublish, or delete `/apps/{appId}`. Public visitors may ONLY perform an atomic `+1` `openCount` increment (and `+0` or `+1` `uniqueVisitors`) on published apps. Free/paid metadata (`pricingType`, `priceLabel`, `paymentMethods`, `paymentInstructions`, `paymentContact`), `iconPreset`, and `accentTone` enums are strictly admin-controlled and validated.
2. **AppReview Safety & PII Isolation**: Visitors may create ratings (integer 1..5) and comments (1..600 chars) in `/appReviews/{reviewId}` ONLY for existing published apps with `isVisible == true` and `createdAt == request.time`. No `visitorId`, email, or private contact is stored in `/appReviews`. Only verified administrators can hide/unhide (`isVisible`) or delete reviews. `allow list` strictly requires `resource.data.isVisible == true || isBootstrappedAdmin()`.
3. **AccessLog Integrity**: Visitors can append immutable launch records to `/accessLogs/{logId}` only for existing published apps with server-enforced `openedAt == request.time` and optional bounded `locationLabel` (<= 100 chars). Reads/lists are strictly Admin-only.
4. **AccessRequest PII Isolation**: Buyers can submit a payment confirmation request to `/accessRequests/{requestId}` ONLY for an existing published paid app, with `status == 'pending'` and `createdAt == request.time`. Because `buyerContact` may contain WhatsApp numbers or emails (PII), `get`, `list`, `update`, and `delete` are strictly Admin-only.
5. **PaidGrant Authorization**: Paid app access is controlled exclusively by `/paidGrants/{grantId}` (keyed deterministically by `{appId}__{visitorId}` or `{appId}__{accessCode}`). Only verified administrators can create, toggle (`isActive`), or revoke (`delete`) grants. Visitors can only perform single-document `get` on an exact grant ID (never `list`) and no PII is stored in `paidGrants`.
6. **Admin RBAC**: Only verified `aliefcorp.app@gmail.com` (bootstrapped owner) can list or modify `/admins/{adminUid}`.
7. **ActivityLog Audit Integrity**: Visitors may append immutable `'enter_app'` / `'open_app'` records to `/activityLogs/{logId}` with `actorRole == 'visitor'`, `actorName` (2..80 chars), optional bounded `locationLabel` (<= 100 chars), and `createdAt == request.time`. Only verified administrators (`isAdmin()`) may create `'admin_login'` / `'admin_manage'` records (`actorRole == 'admin'`) or read/list/delete `/activityLogs`. Updates are strictly forbidden (`allow update: if false`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Out-of-Range Star Rating**: Visitor submits `/appReviews/rev_bad` with `rating: 9` or `rating: 4.5` (non-int). -> DENIED (`rating is int && rating >= 1 && rating <= 5`).
2. **Orphaned App Review**: Visitor submits `/appReviews/rev_orphan` referencing nonexistent `appId: "ghost-app"`. -> DENIED (`exists()` & `isPublished == true` check on parent app).
3. **Hidden Review Enumeration**: Non-admin queries `/appReviews` for hidden reviews (`isVisible == false`). -> DENIED (`allow list: if resource.data.isVisible == true || isBootstrappedAdmin()`).
4. **Self-Grant Paid Access**: Unauthenticated visitor attempts `create` on `/paidGrants/dompet-harian__vis_hack`. -> DENIED (`isAdmin()` required).
5. **Pre-Approved Payment Request**: Visitor submits `/accessRequests/req_1` with `status: "approved"`. -> DENIED (`incoming().status == 'pending'` enforced).
6. **PII Scraping on AccessRequests**: Unauthenticated or non-admin user attempts `list` or `get` on `/accessRequests`. -> DENIED (Admin-only reads).
7. **Shadow Field Injection on AppReview/AppCard**: Injects extra `visitorId` or `isVerified: true` field. -> DENIED (`hasOnly` allowlist rejects ghost keys).
8. **Review Tampering by Visitor**: Non-admin tries to edit or delete another user's `/appReviews/{reviewId}`. -> DENIED (`allow update` / `allow delete` require `isAdmin()`).
9. **Email Spoofing Admin**: Unverified token with `email == 'aliefcorp.app@gmail.com'` and `email_verified: false`. -> DENIED (`isVerifiedEmail()` requires `email_verified == true`).
10. **Resource Poisoning (Oversized Strings)**: Review `comment` > 600 chars or `reviewId` > 128 chars. -> DENIED (`isValidId` <= 128 chars, `.size()` bounds on every string).
11. **Backdated Review Timestamp**: Visitor submits `/appReviews/rev_time` with client timestamp instead of `serverTimestamp()`. -> DENIED (`incoming().createdAt == request.time`).
12. **AccessLog / ActivityLog Mutation**: Anyone tries to `update` an existing `/accessLogs/{logId}` or `/activityLogs/{logId}`. -> DENIED (`allow update: if false`).
13. **Admin Audit Spoofing**: Unauthenticated visitor creates `/activityLogs/act_fake` with `actorRole: "admin"` or `eventType: "admin_manage"`. -> DENIED (`isAdmin()` required for admin actorRole/eventTypes).
14. **Oversized Location Spoof**: Visitor submits `/activityLogs/act_loc` with `locationLabel` > 100 chars. -> DENIED (`data.locationLabel.size() <= 100`).
