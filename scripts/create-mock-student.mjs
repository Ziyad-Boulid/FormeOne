import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://qqarfuygnhomwbpzegfx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxYXJmdXlnbmhvbXdicHplZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3MTU3NDUsImV4cCI6MjA4MDI5MTc0NX0.NtJjoFvKaqn7SBC0q4YTONe2Ygeyt3xI3kc0-Q9yBt0';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function run() {
  const email = 'eleve@formeone.com';
  const password = 'student123';
  const name = 'Lucas Dubois';

  console.log(`Creating mock student user (${email})...`);

  // 1. Sign up user in Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name,
        role: 'student',
      },
    },
  });

  let userId = null;

  if (authError) {
    console.log('User might already exist in Auth. Attempting to sign in to fetch ID...');
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      console.error('Failed to authenticate mock user:', signInError.message);
      process.exit(1);
    }
    userId = signInData.user.id;
  } else {
    userId = authData.user.id;
  }

  console.log(`User authenticated. ID: ${userId}`);

  // 2. Upsert in users table
  const { error: usersError } = await supabase
    .from('users')
    .upsert(
      {
        id: userId,
        email,
        name,
        created_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

  if (usersError) {
    console.error('Failed to write users table row:', usersError.message);
    process.exit(1);
  }

  // 3. Upsert in profiles table (excluding role column since it does not exist in schema)
  const { error: profilesError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        points: 350,
        level: 2,
        badges: [
          { id: 'b2', name: 'Savant Fou', icon: '🧪', description: 'Terminer 3 leçons' }
        ],
        enrolled_courses: ['c1'],
        quiz_history: [
          { lessonId: 'l1', score: 85, difficulty: 'easy', date: new Date().toISOString() },
          { lessonId: 'l2', score: 90, difficulty: 'medium', date: new Date().toISOString() }
        ],
      },
      { onConflict: 'id' }
    );

  if (profilesError) {
    console.error('Failed to write profiles table row:', profilesError.message);
    process.exit(1);
  }

  console.log('Mock student user created and populated successfully!');
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
}

run();
