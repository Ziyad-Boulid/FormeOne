import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://qqarfuygnhomwbpzegfx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxYXJmdXlnbmhvbXdicHplZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3MTU3NDUsImV4cCI6MjA4MDI5MTc0NX0.NtJjoFvKaqn7SBC0q4YTONe2Ygeyt3xI3kc0-Q9yBt0';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function run() {
  try {
    const { data: users, error: uError } = await supabase.from('users').select('*');
    if (uError) console.error("Users Error:", uError.message);
    else console.log("Users count:", users.length, "Users:", users);

    const { data: profiles, error: pError } = await supabase.from('profiles').select('*');
    if (pError) console.error("Profiles Error:", pError.message);
    else console.log("Profiles count:", profiles.length, "Profiles:", profiles);
  } catch (err) {
    console.error(err);
  }
}

run();
