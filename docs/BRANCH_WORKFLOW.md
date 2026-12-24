# EduNex branch workflow

- `main`: production-ready code; merge only through reviewed pull requests.
- `develop`: integration and testing; merge feature/fix branches here.
- `feature/*`: new features; start from `develop`.
- `fix/*`: bug fixes; start from `develop`.
- `hotfix/*`: production emergencies; start from `main`, then merge into `main` and `develop`.
- `release/*`: release preparation; start from `develop`, then merge into `main` and `develop`.

Examples:

- `feature/student-attendance`
- `fix/login-redirect`
- `hotfix/payment-lockout`
- `release/v1.2.0`

Working branches must not use force-push or branch deletion. Pull requests require approval, code-owner review, and resolved review threads where applicable.
