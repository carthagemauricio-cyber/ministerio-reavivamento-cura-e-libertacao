/**
 * Security Rule Verification Scenarios (Dirty Dozen)
 * Run with Firebase Emulator Suite when available.
 */
export const dirtyDozenCases = [
  { name: 'Unauthenticated SiteSettings Overwrite', path: '/site_settings/main', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed Email Unverified Admin', path: '/site_settings/main', op: 'update', auth: { email: 'carthagemauricio@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'Self-Assigned Admin Escalation', path: '/admins/user123', op: 'create', auth: { uid: 'user123', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Public Read of Conversations (PII Leak)', path: '/conversations/thread1', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-Member Conversation Reply Snooping', path: '/conversations/thread_memberB/replies/r1', op: 'list', auth: { uid: 'memberA' }, expected: 'PERMISSION_DENIED' },
  { name: 'Member Impersonating Admin Reply', path: '/conversations/thread_memberA/replies/r2', op: 'create', auth: { uid: 'memberA' }, payload: { senderRole: 'admin' }, expected: 'PERMISSION_DENIED' },
  { name: 'Self-Approved Testimonial Bypass', path: '/testimonials/t1', op: 'create', payload: { status: 'approved' }, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection on Conversation', path: '/conversations/thread2', op: 'create', payload: { isAdminApproved: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Timestamp Forgery on Conversation', path: '/conversations/thread3', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'ID Poisoning on Event', path: '/events/' + 'a'.repeat(200), op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned Notification Creation', path: '/notifications/notif1', op: 'create', payload: { threadId: 'nonexistent_thread' }, expected: 'PERMISSION_DENIED' },
  { name: 'Public Mutation of Approved Testimonial', path: '/testimonials/t1', op: 'update', expected: 'PERMISSION_DENIED' }
];
