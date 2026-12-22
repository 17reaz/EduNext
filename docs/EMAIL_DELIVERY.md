# EduNex Email Delivery

EduNex sends school email notifications through Resend from the verified sender
`no-reply@no-reply.reaz.shop`.

## Production secrets

Open the Supabase project → Edge Functions → Secrets and add:

| Name | Value |
| --- | --- |
| `RESEND_API_KEY` | The Resend API key (keep it private) |
| `EMAIL_FROM` | `EduNex <no-reply@no-reply.reaz.shop>` |

The Edge Function also uses Supabase's built-in `SUPABASE_URL` and
`SUPABASE_ANON_KEY` environment variables. Never add the Resend key to a
`VITE_*` variable, browser code, or Git.

## Sending flow

1. The signed-in school user opens Communications → New message.
2. The frontend invokes the `send-email` Edge Function with the school ID,
   recipient, subject and plain-text message.
3. The Edge Function validates the user JWT and checks
   `can_send_school_email(school_id)`.
4. Resend accepts the message; the function stores a tenant-scoped entry in
   `communications.email_logs`.
5. The Communications → Messages / Delivery logs views show the latest 20
   send attempts.

The status `sent` means Resend accepted the API request. It does not mean the
recipient's mailbox has confirmed delivery. Provider webhooks can be added later
to track delivered, bounced and complained events.

## Security

- The Resend API key is server-only and never returned to the browser.
- The Edge Function requires a valid Supabase JWT.
- Sending requires the school-scoped `communications.email.send` permission.
- Email logs use RLS and are scoped to school membership.
- This first version sends one plain-text message to one recipient per request.
