import { createClient as createSupabaseClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://qqarfuygnhomwbpzegfx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxYXJmdXlnbmhvbXdicHplZ2Z4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3MTU3NDUsImV4cCI6MjA4MDI5MTc0NX0.NtJjoFvKaqn7SBC0q4YTONe2Ygeyt3xI3kc0-Q9yBt0';

export const supabase: SupabaseClient = createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============== CLIENTS ==============

export async function getClients() {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching clients:', error);
    return [];
  }
}

export async function getClientById(id: string | number) {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error fetching client:', error);
    return null;
  }
}

export async function createClient(clientData: {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  status?: 'active' | 'inactive' | 'pending';
}) {
  try {
    const { data, error } = await supabase
      .from('clients')
      .insert([
        {
          name: clientData.name,
          email: clientData.email,
          phone: clientData.phone || null,
          company: clientData.company || null,
          status: clientData.status || 'active'
        }
      ])
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating client:', error);
    throw error;
  }
}

export async function updateClient(id: string | number, clientData: any) {
  try {
    const { data, error } = await supabase
      .from('clients')
      .update(clientData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating client:', error);
    throw error;
  }
}

export async function deleteClient(id: string | number) {
  try {
    const { error } = await supabase
      .from('clients')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error('Error deleting client:', error);
    throw error;
  }
}

// ============== COURSES ==============

export async function getCourses() {
  try {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching courses:', error);
    return [];
  }
}

export async function getCourseById(id: string | number) {
  try {
    const { data: courseData, error: courseError } = await supabase
      .from('courses')
      .select('*')
      .eq('id', id)
      .single();
    
    if (courseError) throw courseError;

    // Get modules
    const { data: modulesData, error: modulesError } = await supabase
      .from('modules')
      .select('*')
      .eq('course_id', id)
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

    return { ...courseData, modules };
  } catch (error) {
    console.error('Error fetching course:', error);
    return null;
  }
}

export async function createCourse(courseData: {
  title: string;
  description?: string;
  instructor: string;
  category?: string;
  total_lessons?: number;
}) {
  try {
    const { data, error } = await supabase
      .from('courses')
      .insert([
        {
          title: courseData.title,
          description: courseData.description || null,
          instructor: courseData.instructor,
          category: courseData.category || null,
          total_lessons: courseData.total_lessons || 0,
          status: 'published'
        }
      ])
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error creating course:', error);
    throw error;
  }
}

export async function updateCourse(id: string | number, courseData: any) {
  try {
    const { data, error } = await supabase
      .from('courses')
      .update(courseData)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating course:', error);
    throw error;
  }
}

export async function deleteCourse(id: string | number) {
  try {
    const { error } = await supabase
      .from('courses')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error('Error deleting course:', error);
    throw error;
  }
}

export async function getCoursesWithDetails() {
  try {
    const { data: coursesData, error: coursesError } = await supabase
      .from('courses')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: true });
    
    if (coursesError) throw coursesError;
    
    const fullCourses = await Promise.all(
      (coursesData || []).map(async (course) => {
        const { data: modulesData, error: modulesError } = await supabase
          .from('modules')
          .select('*')
          .eq('course_id', course.id)
          .order('module_order', { ascending: true });
        
        if (modulesError) throw modulesError;
        
        const modules = await Promise.all(
          (modulesData || []).map(async (module) => {
            const { data: lessonsData, error: lessonsError } = await supabase
              .from('lessons')
              .select('*')
              .eq('module_id', module.id)
              .order('lesson_order', { ascending: true });
            
            if (lessonsError) throw lessonsError;
            
            const lessons = (lessonsData || []).map(l => ({
              id: 'l' + l.id,
              title: l.title,
              duration: l.duration || '10 min',
              completed: false,
              content: l.content || '',
              videoUrl: l.video_url || undefined
            }));
            
            return {
              id: 'm' + module.id,
              title: module.title,
              lessons
            };
          })
        );
        
        return {
          id: 'c' + course.id,
          title: course.title,
          description: course.description || '',
          instructor: course.instructor,
          thumbnail: (!course.thumbnail || course.thumbnail.trim() === '' || course.thumbnail === 'null' || course.thumbnail === 'undefined')
            ? `https://picsum.photos/seed/${encodeURIComponent(course.title)}/400/225`
            : course.thumbnail,
          progress: 0,
          totalLessons: course.total_lessons || 0,
          category: course.category || 'Général',
          modules
        };
      })
    );
    
    return fullCourses;
  } catch (error) {
    console.error('Error fetching courses with details:', error);
    return [];
  }
}

// ============== ENROLLMENTS ==============

export async function getClientEnrollments(clientId: string | number) {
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
      .eq('client_id', clientId)
      .order('enrolled_at', { ascending: false });
    
    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching enrollments:', error);
    return [];
  }
}

export async function enrollClientInCourse(clientId: string | number, courseId: string | number) {
  try {
    const { data, error } = await supabase
      .from('enrollments')
      .insert([
        {
          client_id: clientId,
          course_id: courseId,
          progress: 0,
          status: 'enrolled'
        }
      ])
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error enrolling client:', error);
    throw error;
  }
}

export async function updateEnrollment(enrollmentId: string | number, updateData: any) {
  try {
    const { data, error } = await supabase
      .from('enrollments')
      .update(updateData)
      .eq('id', enrollmentId)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error updating enrollment:', error);
    throw error;
  }
}

// ============== HEALTH CHECK ==============

export async function checkSupabaseHealth() {
  try {
    const { data, error } = await supabase.from('clients').select('COUNT(*)', { count: 'exact' }).limit(1);
    if (error) throw error;
    return { status: 'Supabase is connected' };
  } catch (error) {
    console.error('Supabase connection error:', error);
    return { status: 'Supabase connection failed', error: error };
  }
}
