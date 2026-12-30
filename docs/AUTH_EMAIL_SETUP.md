# EduNex authentication email delivery

EduNex Auth emails (signup confirmation, password recovery and initial school invitations) are sent by Supabase Auth through its configured custom SMTP provider. School communications and invitation resends use the Resend API from server-side Edge Functions. These are separate transports and must both be configured.

## Supabase Auth SMTP

In the EduNex Supabase project open Authentication → Emails → SMTP Settings and enable custom SMTP:

| Setting | Value |
| --- | --- |
| Host | smtp.resend.com |
| Port | 465 (SSL) |
| Username | resend |
| Password | Resend API key (server-side only) |
| Sender email | no-reply@no-reply.reaz.shop |
| Sender name | EduNex |

Use the Resend API key as SMTP password. Never commit it to Git, put it in a VITE_ variable, or paste it into chat. Confirm that the sender domain is verified in Resend and that SPF, DKIM and DMARC records are valid. Disable click/open tracking for Auth emails if it rewrites one-time Supabase links.

## Auth URL configuration

Set Site URL to https://edu.reaz.shop and add these exact redirect URLs:
- https://edu.reaz.shop/auth/callback
- https://edu.reaz.shop/reset-password
- https://edu.reaz.shop/accept-invitation
- http://localhost:5173/auth/callback
- http://localhost:5173/reset-password
- http://localhost:5173/accept-invitation

Keep email confirmation enabled. Do not disable confirmation to work around delivery failures.

## Edge Function secrets

The existing send-email and invite-school-member functions use:
- RESEND_API_KEY
- EMAIL_FROM = EduNex <no-reply@no-reply.reaz.shop>

The invitation function uses the fixed production callback URL by default; set INVITE_REDIRECT_URL only if a different approved production URL is required. Keep all keys in Supabase Edge Function Secrets.

## Flows covered by the application

- Signup: sends a confirmation email with a callback redirect.
- Resend confirmation: allows an unconfirmed user to request another confirmation email.
- Teacher invitation: creates a Supabase Auth invite and provisions a pending school membership. Confirmation activates the invitation.
- Password recovery: sends a recovery link and accepts a valid recovery session to update the password.

## Manual acceptance test

Use fresh test email addresses you control:
1. Signup, verify that Resend receives the Auth confirmation email, click it and confirm the user lands on /auth/callback and is signed in.
2. On an unconfirmed account, use Resend verification email and verify a new email arrives.
3. Invite a new teacher from Staff, confirm the initial invitation email arrives, open it, set a password, and verify the membership becomes active.
4. Use Forgot your password, open the reset email, set a new password, and sign in with it.
5. Check Resend Email Logs for accepted/delivered/bounced status and Supabase Auth Logs for Auth send failures.

Provider delivery cannot be proven without sending to a real mailbox and checking provider logs.
