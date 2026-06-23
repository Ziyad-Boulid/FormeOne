import express from 'express';
import type { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

dotenv.config();

const app: Express = express();
const port = process.env.API_PORT || 5000;

// Initialize Supabase Client
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://qqarfuygnhomwbpzegfx.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxYXJmdXlnbmhvbXdicHplZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3MTU3NDUsImV4cCI6MjA4MDI5MTc0NX0.NtJjoFvKaqn7SBC0q4YTONe2Ygeyt3xI3kc0-Q9yBt0';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const adminSupabase: SupabaseClient = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY
);

// Middleware
app.use(cors());
app.use(express.json());

const normalizeRole = (role: unknown): 'student' | 'admin' => {
  return role === 'admin' ? 'admin' : 'student';
};

const formatAdminUser = (user: any) => ({
  ...user,
  role: normalizeRole(user?.role),
});

const ensureAdminAccess = (res: Response) => {
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    res.status(503).json({
      error: 'Admin access requires SUPABASE_SERVICE_ROLE_KEY in the backend environment',
    });
    return false;
  }

  return true;
};

// ============== CLIENTS ENDPOINTS ==============

// Get all clients
app.get('/api/clients', async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    res.json(data || []);
  } catch (error: any) {
    console.error('Error fetching clients:', error);
    res.status(500).json({ error: 'Failed to fetch clients' });
  }
});

// Get single client by ID
app.get('/api/clients/:id', async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('id', req.params.id)
      .single();
    
    if (error) throw error;
    if (!data) {
      return res.status(404).json({ error: 'Client not found' });
    }
    res.json(data);
  } catch (error: any) {
    console.error('Error fetching client:', error);
    res.status(500).json({ error: 'Failed to fetch client' });
  }
});

// Create new client
app.post('/api/clients', async (req: Request, res: Response) => {
  const { name, email, phone, company, status } = req.body;
  try {
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }
    const { data, error } = await supabase
      .from('clients')
      .insert([
        {
          name,
          email,
          phone: phone || null,
          company: company || null,
          status: status || 'active'
        }
      ])
      .select()
      .single();
    
    if (error) throw error;
    res.status(201).json({ message: 'Client created', data });
  } catch (error: any) {
    console.error('Error creating client:', error);
    if (error.code === '23505') {
      res.status(409).json({ error: 'Email already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create client' });
    }
  }
});

// Update client
app.put('/api/clients/:id', async (req: Request, res: Response) => {
  const { name, email, phone, company, status } = req.body;
  try {
    const { data, error } = await supabase
      .from('clients')
      .update({
        name,
        email,
        phone: phone || null,
        company: company || null,
        status: status || 'active'
      })
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    res.json({ message: 'Client updated', data });
  } catch (error: any) {
    console.error('Error updating client:', error);
    res.status(500).json({ error: 'Failed to update client' });
  }
});

// Delete client
app.delete('/api/clients/:id', async (req: Request, res: Response) => {
  try {
    const { error } = await supabase
      .from('clients')
      .delete()
      .eq('id', req.params.id);
    
    if (error) throw error;
    res.json({ message: 'Client deleted' });
  } catch (error: any) {
    console.error('Error deleting client:', error);
    res.status(500).json({ error: 'Failed to delete client' });
  }
});

// ============== COURSES ENDPOINTS ==============

// Get all courses
app.get('/api/courses', async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    res.json(data || []);
  } catch (error: any) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ error: 'Failed to fetch courses' });
  }
});

// Get single course with modules and lessons
app.get('/api/courses/:id', async (req: Request, res: Response) => {
  try {
    const { data: courseData, error: courseError } = await supabase
      .from('courses')
      .select('*')
      .eq('id', req.params.id)
      .single();
    
    if (courseError) throw courseError;
    if (!courseData) {
      return res.status(404).json({ error: 'Course not found' });
    }

    // Get modules
    const { data: modulesData, error: modulesError } = await supabase
      .from('modules')
      .select('*')
      .eq('course_id', req.params.id)
      .order('module_order', { ascending: true });
    
    if (modulesError) throw modulesError;

    // Get lessons for each module
    const modules = await Promise.all(
      (modulesData || []).map(async (module) => {
        const { data: lessonsData, error: lessonsError } = await supabase
          .from('lessons')
          .select('*')
          .eq('module_id', module.id)
          .order('lesson_order', { ascending: true });
        
        if (lessonsError) throw lessonsError;
        return {
          ...module,
          lessons: lessonsData || []
        };
      })
    );

    res.json({ ...courseData, modules });
  } catch (error: any) {
    console.error('Error fetching course:', error);
    res.status(500).json({ error: 'Failed to fetch course' });
  }
});

// Create new course
app.post('/api/courses', async (req: Request, res: Response) => {
  const { title, description, instructor, category, total_lessons } = req.body;
  try {
    if (!title || !instructor) {
      return res.status(400).json({ error: 'Title and instructor are required' });
    }
    const { data, error } = await supabase
      .from('courses')
      .insert([
        {
          title,
          description: description || null,
          instructor,
          category: category || null,
          total_lessons: total_lessons || 0,
          status: 'published'
        }
      ])
      .select()
      .single();
    
    if (error) throw error;
    res.status(201).json({ message: 'Course created', data });
  } catch (error: any) {
    console.error('Error creating course:', error);
    res.status(500).json({ error: 'Failed to create course' });
  }
});

// Update course
app.put('/api/courses/:id', async (req: Request, res: Response) => {
  const { title, description, instructor, category, total_lessons, status } = req.body;
  try {
    const { data, error } = await supabase
      .from('courses')
      .update({
        title,
        description: description || null,
        instructor,
        category: category || null,
        total_lessons: total_lessons || 0,
        status: status || 'published'
      })
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    res.json({ message: 'Course updated', data });
  } catch (error: any) {
    console.error('Error updating course:', error);
    res.status(500).json({ error: 'Failed to update course' });
  }
});

// Delete course
app.delete('/api/courses/:id', async (req: Request, res: Response) => {
  try {
    const { error } = await supabase
      .from('courses')
      .delete()
      .eq('id', req.params.id);
    
    if (error) throw error;
    res.json({ message: 'Course deleted' });
  } catch (error: any) {
    console.error('Error deleting course:', error);
    res.status(500).json({ error: 'Failed to delete course' });
  }
});

// ============== ENROLLMENTS ENDPOINTS ==============

// Get client enrollments
app.get('/api/clients/:clientId/enrollments', async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('enrollments')
      .select(`
        *,
        courses:course_id (
          id,
          title,
          instructor
        )
      `)
      .eq('client_id', req.params.clientId)
      .order('enrolled_at', { ascending: false });
    
    if (error) throw error;
    res.json(data || []);
  } catch (error: any) {
    console.error('Error fetching enrollments:', error);
    res.status(500).json({ error: 'Failed to fetch enrollments' });
  }
});

// Enroll client in course
app.post('/api/enrollments', async (req: Request, res: Response) => {
  const { client_id, course_id } = req.body;
  try {
    if (!client_id || !course_id) {
      return res.status(400).json({ error: 'Client ID and course ID are required' });
    }
    const { data, error } = await supabase
      .from('enrollments')
      .insert([
        {
          client_id,
          course_id,
          progress: 0,
          status: 'enrolled'
        }
      ])
      .select()
      .single();
    
    if (error) throw error;
    res.status(201).json({ message: 'Client enrolled', data });
  } catch (error: any) {
    console.error('Error enrolling client:', error);
    if (error.code === '23505') {
      res.status(409).json({ error: 'Client already enrolled in this course' });
    } else {
      res.status(500).json({ error: 'Failed to enroll client' });
    }
  }
});

// Update enrollment progress
app.put('/api/enrollments/:id', async (req: Request, res: Response) => {
  const { progress, status } = req.body;
  try {
    const { data, error } = await supabase
      .from('enrollments')
      .update({
        progress: progress || 0,
        status: status || 'enrolled'
      })
      .eq('id', req.params.id)
      .select()
      .single();
    
    if (error) throw error;
    res.json({ message: 'Enrollment updated', data });
  } catch (error: any) {
    console.error('Error updating enrollment:', error);
    res.status(500).json({ error: 'Failed to update enrollment' });
  }
});

// ============== HEALTH CHECK ==============

app.get('/api/health', async (req: Request, res: Response) => {
  try {
    const { error } = await supabase.from('clients').select('id').limit(1);
    if (error) throw error;
    res.json({ status: 'API is running', database: 'Supabase connected' });
  } catch (error) {
    res.status(500).json({ status: 'API is running', database: 'Supabase connection failed', error });
  }
});

// ============== ADMIN ENDPOINTS ==============

// Get all admin users
app.get('/api/admin/users', async (req: Request, res: Response) => {
  try {
    if (!ensureAdminAccess(res)) return;

    const { data, error } = await adminSupabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json((data || []).map(formatAdminUser));
  } catch (error: any) {
    console.error('Error fetching admin users:', error);
    res.status(500).json({ error: 'Failed to fetch admin users' });
  }
});

// Get single admin user by ID
app.get('/api/admin/users/:id', async (req: Request, res: Response) => {
  try {
    if (!ensureAdminAccess(res)) return;

    const { data, error } = await adminSupabase
      .from('profiles')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'User not found' });
      }
      throw error;
    }

    if (!data) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(formatAdminUser(data));
  } catch (error: any) {
    console.error('Error fetching admin user:', error);
    res.status(500).json({ error: 'Failed to fetch admin user' });
  }
});

// Update admin user role
app.put('/api/admin/users/:id/role', async (req: Request, res: Response) => {
  const { role } = req.body;

  try {
    if (!ensureAdminAccess(res)) return;

    if (role !== 'student' && role !== 'admin') {
      return res.status(400).json({ error: 'Role must be student or admin' });
    }

    const { data, error } = await adminSupabase
      .from('profiles')
      .update({ role })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'User not found' });
      }
      throw error;
    }

    if (!data) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User role updated', data: formatAdminUser(data) });
  } catch (error: any) {
    console.error('Error updating admin user role:', error);
    res.status(500).json({ error: 'Failed to update user role' });
  }
});

// Delete admin user
app.delete('/api/admin/users/:id', async (req: Request, res: Response) => {
  try {
    if (!ensureAdminAccess(res)) return;

    const { error } = await adminSupabase
      .from('profiles')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;

    res.json({ message: 'User deleted' });
  } catch (error: any) {
    console.error('Error deleting admin user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Start server
app.listen(port, () => {
  console.log(`🚀 EduQuest API server is running at http://localhost:${port}`);
  console.log(`🗄️  Database: Supabase (${SUPABASE_URL})`);
});

