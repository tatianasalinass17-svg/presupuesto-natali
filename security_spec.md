# Security Specification: Mi Presupuesto Mensual

## 1. Data Invariants
1. A `UserBudgetProfile` at `/users/{userId}` can only be read (`get`), created, or updated by the authenticated owner (`request.auth.uid == userId`). Collection-wide listing on `/users` is disabled to isolate PII (`email`).
2. Every `BudgetMovement` at `/users/{userId}/movements/{movementId}` must belong to an existing `UserBudgetProfile` (`/users/{userId}`) owned by `request.auth.uid` (Master Gate).
3. `uid`, `id`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly match `request.time`.
4. All strings enforce `.size()` bounds, `dateISO` matches `^\d{4}-\d{2}-\d{2}$`, `amount > 0`, and `monthlyBudget >= 0`.
5. `allow list` on `/users/{userId}/movements` explicitly checks `resource.data.uid == request.auth.uid` without `get()`/`exists()` lookups.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Profile Read**: User B attempts `get(/users/userA)` -> `PERMISSION_DENIED`.
2. **User Directory Enumeration**: User B attempts `list(/users)` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Profile Create**: User B creates `/users/userB` with `{ uid: 'userA' }` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A creates `/users/userA` with `{ ..., isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` check).
5. **Negative Budget Injection**: User A sets `monthlyBudget: -500000` -> `PERMISSION_DENIED`.
6. **Oversized DisplayName DoS**: User A sets `displayName` of 500 characters -> `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: User A creates movement with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
8. **Orphaned Movement Create**: User creates movement before `/users/{uid}` profile exists -> `PERMISSION_DENIED` (Master Gate).
9. **Cross-Tenant Movement List**: User B queries `/users/userA/movements` -> `PERMISSION_DENIED`.
10. **Zero/Negative Expense Amount**: User A creates movement with `amount: 0` or `-100` -> `PERMISSION_DENIED`.
11. **Path Variable Poisoning**: User A writes to `/users/userA/movements/invalid.id$123` -> `PERMISSION_DENIED` (`isValidId`).
12. **Immutable UID Tampering on Update**: User A updates movement changing `uid` or `createdAt` -> `PERMISSION_DENIED`.
