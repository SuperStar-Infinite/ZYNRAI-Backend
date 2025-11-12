import { randomBytes, createHash } from 'crypto';
import { storage } from './storage';
import { sendInvitationEmail } from './emailService';
import type { InsertInvitation } from '@shared/schema';

// Token generation utilities
export function generateSecureToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateTokenExpiration(hoursFromNow: number = 72): Date {
  const expiration = new Date();
  expiration.setHours(expiration.getHours() + hoursFromNow);
  return expiration;
}

// Rate limiting for invitations
const invitationRateLimit = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(emailOrUserId: string, maxInvites: number = 10, windowMinutes: number = 60): boolean {
  const now = Date.now();
  const key = emailOrUserId;
  
  const current = invitationRateLimit.get(key);
  if (!current || now > current.resetTime) {
    invitationRateLimit.set(key, {
      count: 1,
      resetTime: now + (windowMinutes * 60 * 1000)
    });
    return true;
  }
  
  if (current.count >= maxInvites) {
    return false;
  }
  
  current.count += 1;
  return true;
}

// Main invitation service functions
export interface CreateInvitationParams {
  restaurantId: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role: string;
  invited_by: string;
  restaurantName: string;
  inviterName: string;
}

export async function createInvitation(params: CreateInvitationParams): Promise<{
  success: boolean;
  invitation?: any;
  token?: string;
  error?: string;
}> {
  try {
    // Check rate limits
    if (!checkRateLimit(params.email, 5, 60)) {
      return { success: false, error: 'Too many invitations sent to this email. Please try again later.' };
    }
    
    if (!checkRateLimit(params.invited_by, 20, 60)) {
      return { success: false, error: 'You have reached your invitation limit. Please try again later.' };
    }

    // Check for existing pending invitation
    const existingInvitations = await storage.getInvitations(params.restaurantId, 'pending');
    const existingInvite = existingInvitations.find(inv => inv.email === params.email);
    
    if (existingInvite) {
      return { success: false, error: 'An invitation is already pending for this email address.' };
    }

    // Generate secure token and hash it
    const token = generateSecureToken();
    const token_hash = hashToken(token);
    
    // Create invitation
    const invitationData = {
      restaurant_id: params.restaurantId,
      email: params.email,
      first_name: params.first_name || '',
      last_name: params.last_name || '',
      role: params.role as 'staff' | 'manager' | 'admin',
      invited_by: params.invited_by,
      token_hash,
      expires_at: generateTokenExpiration(),
      status: 'pending'
    };

    const invitation = await storage.createInvitation(invitationData);

    // Send invitation email with proper domain
    const domain = process.env.REPL_SLUG && process.env.REPL_OWNER 
      ? `${process.env.REPL_SLUG}-${process.env.REPL_OWNER}.replit.app`
      : 'localhost:5000';
      
    console.log(`Sending invitation email to ${params.email} with link: https://${domain}/invite/accept?token=${token}`);
    
    const emailSent = await sendInvitationEmail(
      {
        email: params.email,
        first_name: params.first_name,
        last_name: params.last_name,
        role: params.role
      },
      params.restaurantName,
      params.inviterName,
      token,
      domain
    );

    if (!emailSent) {
      console.warn(`Invitation created but email failed to send for ${params.email}`);
    }

    return {
      success: true,
      invitation,
      token: token, // Return the plain token for testing purposes
    };
  } catch (error) {
    console.error('Error creating invitation:', error);
    return { success: false, error: 'Failed to create invitation. Please try again.' };
  }
}

export async function acceptInvitation(token: string, userData: {
  password: string;
  first_name?: string;
  last_name?: string;
}): Promise<{
  success: boolean;
  user?: any;
  error?: string;
}> {
  try {
    const token_hash = hashToken(token);
    const invitation = await storage.getInvitationByToken(token_hash);

    if (!invitation) {
      return { success: false, error: 'Invalid invitation token.' };
    }

    if (invitation.status !== 'pending') {
      return { success: false, error: 'This invitation has already been processed.' };
    }

    if (new Date() > new Date(invitation.expires_at)) {
      await storage.updateInvitationStatus(invitation.id, 'expired');
      return { success: false, error: 'This invitation has expired.' };
    }

    // Check if user already exists
    const existingUser = await storage.getUserByEmail(invitation.email);
    if (existingUser) {
      return { success: false, error: 'An account with this email already exists.' };
    }

    // Create new user account
    const hashedPassword = createHash('sha256').update(userData.password).digest('hex');
    const newUser = await storage.createUser({
      email: invitation.email,
      password_hash: hashedPassword,
      first_name: userData.first_name || invitation.first_name || '',
      last_name: userData.last_name || invitation.last_name || '',
      role: 'manager', // Default role for invited users
      is_active: true
    });

    // Create user-restaurant relationship
    await storage.inviteUserToRestaurant({
      user_id: newUser.id,
      restaurant_id: invitation.restaurant_id,
      role: invitation.role,
      invited_by: invitation.invited_by,
      accepted_at: new Date()
    });

    // Create member in Supabase (for team management)
    try {
      await storage.createMemberInSupabase({
        email: newUser.email,
        first_name: newUser.first_name,
        last_name: newUser.last_name,
        role: invitation.role,
        restaurant_id: invitation.restaurant_id,
        status: 'active',
        hire_date: new Date().toISOString(),
        department: null, // Can be updated later
        phone: null // Can be updated later
      });
      console.log(`Successfully created member in Supabase for ${newUser.email}`);
    } catch (memberError) {
      console.warn('Failed to create member in Supabase, but user account creation succeeded:', memberError);
      // Don't fail the entire invitation acceptance if member creation fails
    }

    // Mark invitation as accepted
    await storage.updateInvitationStatus(invitation.id, 'accepted');

    return {
      success: true,
      user: newUser
    };
  } catch (error) {
    console.error('Error accepting invitation:', error);
    return { success: false, error: 'Failed to accept invitation. Please try again.' };
  }
}

export async function rejectInvitation(token: string, reason?: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const token_hash = hashToken(token);
    const invitation = await storage.getInvitationByToken(token_hash);

    if (!invitation) {
      return { success: false, error: 'Invalid invitation token.' };
    }

    if (invitation.status !== 'pending') {
      return { success: false, error: 'This invitation has already been processed.' };
    }

    await storage.updateInvitationStatus(invitation.id, 'rejected', {
      rejection_reason: reason
    });

    return { success: true };
  } catch (error) {
    console.error('Error rejecting invitation:', error);
    return { success: false, error: 'Failed to reject invitation.' };
  }
}

// Utility function to resend invitation
export async function resendInvitation(invitationId: number, inviterName: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const invitation = await storage.getMember(invitationId) as any; // This should be getInvitation
    if (!invitation) {
      return { success: false, error: 'Invitation not found.' };
    }

    if (invitation.status !== 'pending') {
      return { success: false, error: 'Can only resend pending invitations.' };
    }

    // Generate new token and update expiration
    const newToken = generateSecureToken();
    const new_token_hash = hashToken(newToken);
    
    // Update invitation with new token and expiration
    await storage.updateInvitationStatus(invitation.id, 'pending', {
      expires_at: generateTokenExpiration()
    });
    
    // TODO: Update token_hash in database - need to add this to storage interface

    // Get restaurant name (you'd need to implement this)
    const restaurant = await storage.getRestaurant(invitation.restaurant_id);
    
    // Resend email
    const emailSent = await sendInvitationEmail(
      invitation,
      restaurant?.name || 'Restaurant',
      inviterName,
      newToken
    );

    if (!emailSent) {
      return { success: false, error: 'Failed to send invitation email.' };
    }

    return { success: true };
  } catch (error) {
    console.error('Error resending invitation:', error);
    return { success: false, error: 'Failed to resend invitation.' };
  }
}

// Cleanup expired invitations (run periodically)
export async function cleanupExpiredInvitations(): Promise<number> {
  try {
    const expiredCount = await storage.expireOldInvitations();
    console.log(`Expired ${expiredCount} old invitations`);
    return expiredCount;
  } catch (error) {
    console.error('Error cleaning up expired invitations:', error);
    return 0;
  }
}