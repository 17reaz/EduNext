# Public Application Portal

The public portal supports student admission, teacher applications, staff applications and alumni registration.

## Public routes

- `/apply/:schoolSlug` — application type selection and forms.
- `/apply/:schoolSlug/:type` — one application form.
- `/application-status/:schoolSlug` — status lookup using application number and email/phone.
- `/alumni/:schoolSlug` — opted-in alumni directory and published reunions/events.

## Supporting documents

Applicants submit the application first. The response includes a random 256-bit upload token that is stored only as a SHA-256 hash with a 48-hour expiry. The browser sends each file to the `upload-public-application-document` Edge Function. The function validates the token, document count, MIME type and file signature, then writes the file to the private `application-documents` bucket. Files are stored under `school_id/submission_id/` and metadata is saved in `public.application_documents`.

The bucket accepts PDF, JPEG, PNG and WebP up to 10 MB per file. The bucket is private; authenticated school users with `applications.view.view` can create short-lived signed URLs. No public object URLs are exposed.

## Email and SMS notifications

Application submission and review changes create notification queue entries. Authorized school administrators send queued messages from the application review screen.

- Email delivery uses the existing `send-email` Edge Function, school email permission checks, Resend idempotency and the communications email log.
- SMS delivery uses the existing `send-sms` Edge Function, Bangladesh phone validation, the school's SMS wallet reservation/ledger and reconciliation flow.
- Delivery attempts are recorded in `public.application_notification_logs`. A `sent` status means the provider accepted the request, not that the recipient confirmed receipt.
- Email and SMS permissions and available SMS credits are checked by the existing communication services. The application portal does not bypass school permissions, billing or SMS wallet balances.

The existing communication services use these Supabase Edge Function secrets:

| Secret | Used for |
| --- | --- |
| `RESEND_API_KEY` | Resend email delivery |
| `EMAIL_FROM` | Verified sender, e.g. `EduNex <no-reply@your-verified-domain.example>` |
| `SMS_API_USER` | SendMySMS account |
| `SMS_API_KEY` | SendMySMS API credential |

The Supabase project URL, anon key and service-role key are supplied by the Edge Functions runtime. Never put provider secrets in Vite/browser environment variables.

The school can set its notification email and phone in Applications → Portal settings.

## Visual form builder

Applications → Portal settings provides per-type visual form fields. Add fields, reorder them by drag-and-drop, select text/email/phone/number/date/textarea/select, set required/visible, and configure select options. The form schema is stored in `application_portal_settings.form_fields` and required custom fields are validated again by the database RPC.

## Alumni directory and events

Alumni → Directory lists tenant-scoped records. Public directory visibility is opt-in and can be toggled by authorized staff. Approving an alumni application creates an alumni record. Alumni → Events manages draft/published/cancelled/completed reunions and registrations. Published events and opted-in profiles appear on the public alumni hub. Public event registrations are validated and capacity-limited by a database RPC.

## Permissions

- `applications.view.view` — review submitted applications and read supporting documents.
- `applications.manage.manage` — review applications and send review notifications.
- `applications.settings.view` — publish the portal and configure form/notification settings.
- `alumni.records.view` — view alumni records and directory.
- `alumni.update.update` — update alumni profile visibility.
- `alumni.events.manage` — manage events and registrations.
- `communications.email.send` / `communications.sms.send` — send queued email/SMS using existing communication services; SMS also requires available school wallet credits.

All records are scoped by `school_id`. Private documents remain in the private Storage bucket.
