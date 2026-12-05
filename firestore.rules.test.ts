/**
 * Security Rules Specification Verification Matrix (Phase 0)
 * Documents expected ALLOW / DENY outcomes across the 12 adversarial payloads
 * enforced by firestore.rules.
 */

export interface RuleTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_SECURITY_CASES: RuleTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated lookup on registered_phones',
    operation: 'get',
    path: '/registered_phones/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Scraping registered_phones via list query',
    operation: 'list',
    path: '/registered_phones',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Enumerating users collection via list query',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Reading another user private profile PII',
    operation: 'get',
    path: '/users/otherUserUid123',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Creating user profile with phoneVerified=false',
    operation: 'create',
    path: '/users/callerUid123',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Creating user profile without atomic registered_phones write',
    operation: 'create',
    path: '/users/callerUid123',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Adding unregistered person as contact to start chat',
    operation: 'create',
    path: '/users/callerUid123/contacts/unregisteredUid999',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Contact phoneHash spoofing belonging to another user',
    operation: 'create',
    path: '/users/callerUid123/contacts/registeredUid456',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Self-contact creation attempt',
    operation: 'create',
    path: '/users/callerUid123/contacts/callerUid123',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Starting chat thread with unregistered participant or spoofed chatId',
    operation: 'create',
    path: '/chats/callerUid123_unregisteredUid999',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Shadow field injection (isAdmin: true) on profile update',
    operation: 'update',
    path: '/users/callerUid123',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Message senderUid spoofing or forged client timestamp',
    operation: 'create',
    path: '/chats/aaaUid_bbbUid/messages/msg1',
    expected: 'PERMISSION_DENIED',
  },
];
