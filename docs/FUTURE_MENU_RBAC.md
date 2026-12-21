# EduNex Future Institute Menu & RBAC Reference

> Planning backup based on the user-provided FEMS Education ERP sidebar extraction (demo.fems.education), extracted 2026-12-21. The source describes 18 top-level modules and 117 navigation items. This is a reference blueprint only; FEMS URLs are not EduNex routes.

## Product decision

- The institute-level Super Admin (EduNex school Owner) should eventually see and manage the complete institute menu.
- Other users should see only the modules/actions granted to them by EduNex RBAC.
- For now, render the future menu in the dashboard for visual review only. It is not a functional module router.
- Do not treat menu visibility as authorization. Future pages, RPCs, APIs and database access must enforce permissions server-side and through RLS.
- Do not permanently grant every user all permissions. Current broad visibility is a temporary development preview.

## Reference menu (18 modules / 117 items)

### Teaching & Self-Care
- My teaching day; My profile; Attendance & leave; Salary & payslips; Inbox; Employee directory.

### Admission
- Overview; Applicants; Assessments; Question papers; Collections; Settings.

### Students
- Records; Prefects; Take attendance; Diary; Applications; Enrollment; Sibling verification; ID & access cards; Profile update requests; Reports; Data checks; Settings.

### Discipline
- Overview; Incident reports; Weekly bag & uniform check; Parent communications.

### Academic
- Overview; Routines; Substitutions; Teacher assignments; Lesson plans; Teacher studio; Syllabus; Curriculum plan; Curriculum frameworks; Book list; Session migration; Reports; Data checks; Settings.

### Exam
- Overview; Exam management; Marks & evaluation; Junior assessments; Remarks & comments; Reports; Exam documents; Data checks; Settings.

### Alumni
- Applications; Records.

### Accounts
- Overview; Payment collections; Fee concessions; Group invoices; Expenses & disbursements; Vouchers; Reports; Settings.

### Inventory
- Items & stock; Purchases; Stock operations; Fixed assets; Depreciation; Reports; Settings.

### HR
- Employees; Attendance; Applications; Payroll; Schedule override; Profile update requests; Data checks; Reports; Settings.

### Library
- Browse books; Circulation; Catalogue; Patrons; Overdue; Reports; Settings.

### Transport
- Transport requests; Passenger assignments; Fuel; Maintenance; Reports; Settings.

### Material Distribution
- Distribution; Reports; Settings.

### Admin Service
- Service requests; Collections; Settings.

### Resources
- Documents; Settings.

### Communications
- New message; Messages; Templates; Delivery logs; Newsletters; Settings.

### ACL & System
- Users; Roles; Permission catalog; Audit Trail; Institutions; Print template catalog; Payment gateways; Attendance connections; Critical alerts; Feature announcements; Bank logs.

### Help & Support
- Knowledge base; Support tickets.

## Future RBAC design requirements

- Use stable module-scoped permission keys, for example `students.view`, `students.create`, `students.update`, and `students.delete`.
- Separate navigation visibility from action-level permissions where necessary.
- Roles and role-permission mappings must be scoped to each school/institute.
- Owner/Super Admin receives full institute-level access through an explicit, auditable policy.
- Admin, teacher, accountant, librarian, transport staff and other roles receive only assigned permissions.
- Enforce authorization in database RLS and trusted RPC/API functions; frontend route/sidebar guards are supplementary only.
- Audit role changes and sensitive administrative actions.
- Add automated authorization tests for Owner, Admin and staff roles.

## Implementation status

- [ ] Full reference menu displayed in dashboard as view-only navigation.
- [ ] EduNex routes and module screens implemented.
- [ ] Role and permission management UI implemented.
- [ ] Server-side permission enforcement completed for each module/action.
- [ ] Automated RBAC and RLS tests completed.

## Important

This document preserves the intended product direction. The uploaded source JSON contains the detailed original FEMS href and item-type mapping; those hrefs are reference metadata only and must not be copied as EduNex routes.
