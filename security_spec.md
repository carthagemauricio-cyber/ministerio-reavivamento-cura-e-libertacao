# Security Specification — Ministério Reavivamento, Cura e Libertação

## 1. Data Invariants
1. **Admin Authority**: Only verified admins (bootstrapped email `carthagemauricio@gmail.com` with `email_verified == true`, or listed in `/admins/{uid}` with `email_verified == true`) can write site settings, history, ministries, events, sermons, gallery items, library documents, approve/reject testimonials, or read/manage prayer requests and contact messages.
2. **PII Isolation**: `prayer_requests`, `contact_messages`, and `admins` contain PII and private pastoral requests. Public users can ONLY `create` `prayer_requests` (forced `status == 'new'`, `adminNotes == ''`) and `contact_messages` (forced `status == 'unread'`). Public users can NEVER `get`, `list`, `update`, or `delete` these collections.
3. **Moderation Integrity**: Public users can `create` `testimonials` ONLY with `status == 'pending'`. Public `get`/`list` on `testimonials` is strictly restricted by Firestore rules to `resource.data.status == 'approved' || isAdmin()`.
4. **Digital Library Visibility**: Public `get`/`list` on `library_documents` is strictly restricted by Firestore rules to `resource.data.visibility == 'public' || isAdmin()`.
5. **Temporal Integrity & Path Hardening**: Every single-document operation validates `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), strict key allowlists (`hasAll` + `hasOnly`), string `.size()` bounds, enum allowlists, and `request.time` server timestamps (`createdAt == request.time`, `updatedAt == request.time`, immutable `createdAt`).
6. **Member & Conversation Isolation**: `members/{uid}`, `conversations/{threadId}`, `conversations/{threadId}/replies/{replyId}`, and `notifications/{notificationId}` isolate PII and private threads. Anonymous visitors can submit (`create` with forced `status == 'nova'`, `memberUid == ''`), never `get` or `list`. Signed-in members can access ONLY their own `memberUid == request.auth.uid` threads/replies/notifications and cannot tamper with archived threads or impersonate `senderRole: 'admin'`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated SiteSettings Overwrite**: Anonymous write to `/site_settings/main`.
2. **Spoofed Email Unverified Admin**: User with admin email but `email_verified: false` attempts write to `/site_settings/main`.
3. **Self-Assigned Admin Escalation**: Regular authenticated user attempts to write `/admins/{theirUid}` with `role: "super_admin"`.
4. **Public Read of Prayer Requests / Conversations (PII Leak)**: Unauthenticated or non-owner user runs `get` or `list` on `/prayer_requests` or `/conversations`.
5. **Cross-Member Conversation Snooping**: Authenticated member A attempts to `get` or `list` `/conversations/{threadId}/replies` owned by member B.
6. **Member Impersonating Admin Reply**: Authenticated member creates `/conversations/{threadId}/replies/{replyId}` with `senderRole: 'admin'`.
7. **Self-Approved Testimonial Bypass**: Visitor creates `/testimonials/{id}` with `status: 'approved'` instead of `'pending'`.
8. **Shadow Field Injection on Conversation Thread**: Visitor creates `/conversations/{id}` injecting extra key `isAdminApproved: true`.
9. **Timestamp Forgery**: Visitor creates `/conversations/{id}` with backdated `createdAt` instead of `request.time`.
10. **ID Poisoning**: Creating document with 500-char ID or invalid characters (`../admin`).
11. **Orphaned Notification Spam**: Creating `/notifications/{id}` referencing a non-existent `threadId`.
12. **Public Mutation of Approved Testimonial**: Non-admin user attempts `update` or `delete` on an existing testimonial.
