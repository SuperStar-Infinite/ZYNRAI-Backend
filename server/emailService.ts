import { MailService } from '@sendgrid/mail';

// SendGrid email service for invitation management
// Using SendGrid integration blueprint

if (!process.env.SENDGRID_API_KEY) {
  console.warn("SENDGRID_API_KEY environment variable not set - email functionality will be disabled");
}

const mailService = new MailService();
if (process.env.SENDGRID_API_KEY) {
  mailService.setApiKey(process.env.SENDGRID_API_KEY);
}

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  if (!process.env.SENDGRID_API_KEY) {
    console.error('SendGrid API key not configured, cannot send email');
    return false;
  }

  try {
    await mailService.send({
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text || '',
      html: params.html || '',
    });
    return true;
  } catch (error) {
    console.error('SendGrid email error:', error);
    return false;
  }
}

// Template for team invitation emails
export function generateInvitationEmail(
  inviteeFirstName: string,
  inviteeLastName: string,
  restaurantName: string,
  inviterName: string,
  role: string,
  invitationLink: string
): { subject: string; text: string; html: string } {
  const subject = `You're invited to join ${restaurantName} team`;
  
  const text = `
Hi ${inviteeFirstName} ${inviteeLastName},

${inviterName} has invited you to join the ${restaurantName} team as a ${role}.

To accept this invitation, please click the following link:
${invitationLink}

This invitation will expire in 72 hours.

If you have any questions, please contact your team administrator.

Best regards,
${restaurantName} Team
  `.trim();

  const html = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #333; text-align: center;">Team Invitation</h2>
  
  <p>Hi <strong>${inviteeFirstName} ${inviteeLastName}</strong>,</p>
  
  <p><strong>${inviterName}</strong> has invited you to join the <strong>${restaurantName}</strong> team as a <strong>${role}</strong>.</p>
  
  <div style="text-align: center; margin: 30px 0;">
    <a href="${invitationLink}" 
       style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
      Accept Invitation
    </a>
  </div>
  
  <p style="font-size: 14px; color: #666;">
    This invitation will expire in 72 hours.
  </p>
  
  <p style="font-size: 14px; color: #666;">
    If you have any questions, please contact your team administrator.
  </p>
  
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
  
  <p style="font-size: 12px; color: #888; text-align: center;">
    Best regards,<br>
    ${restaurantName} Team
  </p>
</div>
  `.trim();

  return { subject, text, html };
}

// Send team invitation email
export async function sendInvitationEmail(
  invitation: {
    email: string;
    first_name?: string;
    last_name?: string;
    role: string;
  },
  restaurantName: string,
  inviterName: string,
  invitationToken: string,
  baseUrl?: string
): Promise<boolean> {
  // Use the provided baseUrl or construct from environment
  const domain = baseUrl || process.env.REPLIT_DOMAIN || `${process.env.REPL_SLUG}-${process.env.REPL_OWNER}.replit.app` || 'localhost:5000';
  const invitationLink = `https://${domain}/invite/accept?token=${invitationToken}`;
  
  // Use a proper from email - SendGrid requires a verified sender
  const fromEmail = 'noreply@restaurant-platform.com';
  
  const emailContent = generateInvitationEmail(
    invitation.first_name || 'Team Member',
    invitation.last_name || '',
    restaurantName,
    inviterName,
    invitation.role,
    invitationLink
  );

  return await sendEmail({
    to: invitation.email,
    from: fromEmail,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
  });
}