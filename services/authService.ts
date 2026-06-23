import { supabase } from './supabaseService';
import { UserRole } from '../types';

// ============== AUTHENTICATION ==============

const DEFAULT_ROLE: UserRole = 'student';

const normalizeRole = (role: unknown): UserRole => {
  return role === 'admin' ? 'admin' : DEFAULT_ROLE;
};

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  role?: UserRole;
}

export interface AuthResponse {
  success: boolean;
  user?: AuthUser;
  error?: string;
}

/**
 * Register a new user with email and password
 */
export async function registerUser(email: string, password: string, name: string): Promise<AuthResponse> {
  try {
    // First, sign up with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          role: DEFAULT_ROLE,
        }
      }
    });

    if (authError) throw authError;
    if (!authData.user) throw new Error('No user returned from signup');

    // Then create user profile in the users table
    // Role is stored in auth metadata and the app-level profile layer, not the users table.
    const { error: profileError } = await supabase
      .from('users')
      .insert([
        {
          id: authData.user.id,
          email: email,
          name: name,
          created_at: new Date().toISOString()
        }
      ]);

    if (profileError) throw profileError;

    // Also create default entry in profiles table
    const { error: profilesInsertError } = await supabase
      .from('profiles')
      .insert([
        {
          id: authData.user.id,
          points: 0,
          level: 1,
          badges: [],
          enrolled_courses: [],
          quiz_history: []
        }
      ]);

    if (profilesInsertError) throw profilesInsertError;

    return {
      success: true,
      user: {
        id: authData.user.id,
        email: authData.user.email || '',
        name: name,
        role: DEFAULT_ROLE
      }
    };
  } catch (error: any) {
    console.error('Registration error:', error);
    return {
      success: false,
      error: error.message || 'Registration failed'
    };
  }
}

/**
 * Login with email and password
 */
export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  try {
    // Sign in with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) throw authError;
    if (!authData.user) throw new Error('No user returned from login');

    // Fetch user profile from database
    const { data: userProfile, error: profileError } = await supabase
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError && profileError.code !== 'PGRST116') {
      // PGRST116 is "not found" error, which might be ok for new users
      throw profileError;
    }

    return {
      success: true,
      user: {
        id: authData.user.id,
        email: authData.user.email || '',
        name: userProfile?.name || authData.user.user_metadata?.name || '',
        role: normalizeRole(userProfile?.role ?? authData.user.user_metadata?.role)
      }
    };
  } catch (error: any) {
    console.error('Login error:', error);
    return {
      success: false,
      error: error.message || 'Invalid email or password'
    };
  }
}

/**
 * Logout the current user
 */
export async function logoutUser(): Promise<AuthResponse> {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { success: true };
  } catch (error: any) {
    console.error('Logout error:', error);
    return {
      success: false,
      error: error.message || 'Logout failed'
    };
  }
}

/**
 * Get the current session
 */
export async function getCurrentSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  } catch (error) {
    console.error('Session error:', error);
    return null;
  }
}

/**
 * Get the current user
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    
    if (!user) return null;

    // Fetch user profile
    const { data: userProfile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    return {
      id: user.id,
      email: user.email || '',
      name: userProfile?.name || user.user_metadata?.name || '',
      role: normalizeRole(userProfile?.role ?? user.user_metadata?.role)
    };
  } catch (error) {
    console.error('Get user error:', error);
    return null;
  }
}

/**
 * Listen to auth state changes
 */
export function onAuthStateChange(callback: (user: AuthUser | null) => void) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
    if (session?.user) {
      const user = await getCurrentUser();
      callback(user);
    } else {
      callback(null);
    }
  });

  return subscription;
}

/**
 * Reset password (send reset email)
 */
export async function resetPassword(email: string): Promise<AuthResponse> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });

    if (error) throw error;

    return {
      success: true,
      error: 'Check your email for password reset instructions'
    };
  } catch (error: any) {
    console.error('Reset password error:', error);
    return {
      success: false,
      error: error.message || 'Failed to send reset email'
    };
  }
}
