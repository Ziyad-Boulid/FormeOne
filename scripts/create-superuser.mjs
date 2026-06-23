import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://qqarfuygnhomwbpzegfx.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxYXJmdXlnbmhvbXdicHplZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3MTU3NDUsImV4cCI6MjA4MDI5MTc0NX0.NtJjoFvKaqn7SBC0q4YTONe2Ygeyt3xI3kc0-Q9yBt0';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const adminSupabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY);

const args = process.argv.slice(2);
const getArg = (name) => {
  const index = args.findIndex(arg => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (index === -1) return '';
  const current = args[index];
  if (current.includes('=')) {
    return current.split('=').slice(1).join('=');
  }
  return args[index + 1] || '';
};

const hasFlag = (name) => args.includes(`--${name}`);

async function askIfMissing(label, argName, secret = false) {
  const provided = getArg(argName);
  if (provided) return provided;

  const rl = readline.createInterface({ input, output });
  try {
    const prompt = secret ? `${label}: ` : `${label}: `;
    return await rl.question(prompt);
  } finally {
    rl.close();
  }
}

const email = await askIfMissing('Admin email', 'email');
const password = await askIfMissing('Admin password', 'password');
const name = await askIfMissing('Admin name', 'name');

if (!email || !password || !name) {
  console.error('Missing required values. Use --email, --password, and --name.');
  process.exit(1);
}

console.log('Creating admin user...');

let authUser = null;

const { data: authData, error: authError } = await supabase.auth.signUp({
  email,
  password,
  options: {
    data: {
      name,
      role: 'admin',
    },
  },
});

if (authError) {
  console.warn('Auth signup warning:', authError.message);
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    console.error('Unable to sign in existing admin user:', signInError.message);
    process.exit(1);
  }

  authUser = signInData.user;
} else {
  authUser = authData.user;
}

if (!authUser) {
  console.error('No auth user available.');
  process.exit(1);
}

const userId = authUser.id;

const { error: usersError } = await supabase
  .from('users')
  .upsert(
    {
      id: userId,
      email,
      name,
    },
    { onConflict: 'id' }
  );

if (usersError) {
  console.error('Failed to write users table row:', usersError.message);
  process.exit(1);
}

const { error: profilesError } = await adminSupabase
  .from('profiles')
  .upsert(
    {
      id: userId,
      points: 0,
      level: 1,
      role: 'admin',
      badges: [],
      enrolled_courses: [],
      quiz_history: [],
    },
    { onConflict: 'id' }
  );

if (profilesError) {
  console.error('Failed to write profiles table row:', profilesError.message);
  process.exit(1);
}

const { error: loginError } = await supabase.auth.signInWithPassword({
  email,
  password,
});

if (loginError) {
  console.warn('Account created, but immediate sign-in verification failed:', loginError.message);
} else {
  console.log('Sign-in verification succeeded.');
}

console.log('');
console.log('Admin user created successfully.');
console.log(`Email: ${email}`);
console.log(`Password: ${password}`);
console.log(`Name: ${name}`);
console.log('');
console.log('Use these credentials in the normal login screen, then open the Admin view.');
