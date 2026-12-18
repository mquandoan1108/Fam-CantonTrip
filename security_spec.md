# Security Specification — Canton Trip 2027

## 1. Data Invariants
1. Only authenticated users whose `request.auth.token.email.lower()` is `doanminhquan1108@gmail.com` or `luongtieuvy123@gmail.com` can read or write any document under `/trips/gz2027`.
2. All other `tripId` values and root paths are denied by default.
3. Every document enforces strict `keys().hasAll(...)` and `keys().hasOnly(...)` schema validation, `isValidId()` on document IDs, bounded string sizes, numeric sanity bounds, and immutable `createdBy` on updates.
4. `updatedBy` must match the authenticated actor (`quan` for `doanminhquan1108@gmail.com`, `vy` for `luongtieuvy123@gmail.com`).
5. `updatedAt` must equal `request.time` (`serverTimestamp()`).
6. `meta/seed` cannot be overwritten or deleted once seeded (`seeded == true`), preventing accidental re-seeding.
7. `activityLog` entries are append-only (no update or delete).
8. `bookings` strictly prohibit sensitive passport/visa number fields or document photo fields via `hasOnly()`.

## 2. Adversarial Payloads Blocked (Dirty Dozen)
1. Unauthenticated read on `/trips/gz2027/expenses/exp1` -> `PERMISSION_DENIED`.
2. Third-party email (`stranger@gmail.com`) read/write -> `PERMISSION_DENIED`.
3. Write to another trip `/trips/other/settings/main` -> `PERMISSION_DENIED`.
4. Shadow field injection (`{ ..., isAdmin: true }`) on `expenses` -> `PERMISSION_DENIED`.
5. Sensitive PII injection (`{ ..., passportNumber: 'B123456' }`) on `bookings` -> `PERMISSION_DENIED`.
6. Spoofed actor (`updatedBy: 'vy'` when signed in as Quân) -> `PERMISSION_DENIED`.
7. Mutating `createdBy` during update -> `PERMISSION_DENIED`.
8. Oversized string (>300 chars in `note`, >1000 chars in `content`) -> `PERMISSION_DENIED`.
9. Negative `amountVND` or `fxCnyVnd <= 0` -> `PERMISSION_DENIED`.
10. Unbounded `stops` array (>25 items) in `itineraryDays` -> `PERMISSION_DENIED`.
11. Deleting or overwriting `meta/seed` -> `PERMISSION_DENIED`.
12. Deleting or tampering with `activityLog` entries -> `PERMISSION_DENIED`.
