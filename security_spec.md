# Security Specification — Universidad Privada Random Portal

## 1. Data Invariants

1. **Default Deny**: Every unmatched path is denied read and write access (`allow read, write: if false`).
2. **Identity & Privilege Protection**: Only verified administrators (`isAdmin()`, bootstrapped for `sec.jhon26@gmail.com` with `email_verified == true` or verified marker doc in `/admins/{uid}`) may create/update/delete `portalConfig`, `noticias`, `cursos`, `seminarios`, `pagos`, and assign privileged roles.
3. **Self-Registration Role Guard**: On `/users/{userId}` creation, a non-admin user may only create their own profile with `role == 'alumno'` and may never change `role`, `uid`, `email`, or `createdAt` on update.
4. **PII Isolation**: `/users/{userId}`, `/pagos/{pagoId}`, `/registros/{registroId}`, and `/inscripcionesSeminarios/{inscripcionId}` are never publicly readable or listable. List rules enforce `resource.data.userId == request.auth.uid || isAdmin()`.
5. **Draft Protection**: `noticias`, `cursos`, and `seminarios` only permit public `get`/`list` when `resource.data.publicado == true`. Unpublished drafts require `isAdmin()`.
6. **Temporal & Schema Integrity**: Every write passes its `isValid[Entity]()` validator checking required keys, allowed keys (`hasOnly`), string length limits, numeric bounds, ID regex (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).
7. **Referential Integrity**: Creating a `/registros/{id}` or `/inscripcionesSeminarios/{id}` requires `exists()` of the referenced course or seminar.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)

1. Unauthenticated write to `/noticias/n1` with `{ titulo: "Hack", publicado: true }`.
2. Unverified admin spoof: `email: "sec.jhon26@gmail.com"`, `email_verified: false` updating `/portalConfig/main`.
3. Self-privilege escalation on `/users/{uid}` create with `{ role: "gestor" }`.
4. Shadow field injection on `/users/{uid}` update with `{ isAdmin: true }`.
5. ID poisoning on `/noticias/{id}` create with 200-char ID or invalid characters (`../hack`).
6. Value poisoning on `/noticias/n1` update with `titulo: 12345` or 500-char string.
7. Cross-user PII read: Alumno A requesting `get /users/alumnoB`.
8. Blanket list scraping: Alumno A querying `list /pagos` without `where('userId', '==', uid)`.
9. Client timestamp spoofing: creating `/noticias/n1` with hardcoded `createdAt: "2020-01-01"`.
10. Draft leakage: unauthenticated `get` on `/noticias/draft1` where `publicado == false`.
11. Orphaned enrollment: creating `/registros/r1` referencing non-existent `cursoId: "ghost_course"`.
12. Terminal state tampering: student updating an `aprobado` `/registros/r1` back to `en_curso` or modifying `nota`.
