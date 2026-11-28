/**
 * Phase 0 Dirty Dozen security invariants checklist for Firestore rules.
 * Mirrors the exact constraints enforced in firestore.rules and firebase-blueprint.json.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-Tenant Profile Read',
    targetPath: '/users/userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'request.auth.uid != userId',
  },
  {
    id: 2,
    name: 'User Directory Enumeration',
    targetPath: '/users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'No allow list rule on /users collection',
  },
  {
    id: 3,
    name: 'UID Spoofing on Profile Create',
    targetPath: '/users/userB',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().uid must equal request.auth.uid and userId',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    targetPath: '/users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'keys().hasOnly rejects unknown fields such as isAdmin',
  },
  {
    id: 5,
    name: 'Negative Budget Injection',
    targetPath: '/users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'monthlyBudget must be >= 0',
  },
  {
    id: 6,
    name: 'Oversized DisplayName DoS',
    targetPath: '/users/userA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'displayName.size() <= 60',
  },
  {
    id: 7,
    name: 'Client Timestamp Forgery',
    targetPath: '/users/userA/movements/exp-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must equal request.time',
  },
  {
    id: 8,
    name: 'Orphaned Movement Create',
    targetPath: '/users/userA/movements/exp-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Master Gate requires /users/userA profile document to exist',
  },
  {
    id: 9,
    name: 'Cross-Tenant Movement List',
    targetPath: '/users/userA/movements',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list requires isOwner(userId) && resource.data.uid == request.auth.uid',
  },
  {
    id: 10,
    name: 'Zero or Negative Expense Amount',
    targetPath: '/users/userA/movements/exp-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'amount must be > 0',
  },
  {
    id: 11,
    name: 'Path Variable Poisoning',
    targetPath: '/users/userA/movements/bad.id$123',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces ^[a-zA-Z0-9_-]+$',
  },
  {
    id: 12,
    name: 'Immutable UID Tampering on Update',
    targetPath: '/users/userA/movements/exp-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().uid == existing().uid and affectedKeys().hasOnly blocks uid changes',
  },
];
