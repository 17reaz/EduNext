# Supabase Auth password policy

EduNex signup requires passwords that are 12–72 characters and include lowercase, uppercase, a digit, and a symbol.

## Required hosted-project setting

The browser check is a usability layer only. Supabase Auth must enforce the same policy server-side so direct Auth API requests cannot bypass it.

In the Supabase Dashboard, open **Authentication → Sign In / Providers → Email → Password Security** and set:

- Minimum password length: **12**
- Required characters: **lowercase, uppercase, digits, and symbols**
- Enable leaked-password protection when the project plan supports it.

The project administrator must apply and verify these hosted Auth settings before closing issue #59. Supabase documents password strength and leaked-password protection in its [Password security guide](https://supabase.com/docs/guides/auth/password-security).

Do not log, store, or send plaintext passwords to EduNex application APIs.
