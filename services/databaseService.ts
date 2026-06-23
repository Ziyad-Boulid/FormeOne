// Re-export all functions from Supabase Service
export {
  getClients,
  getClientById,
  createClient,
  updateClient,
  deleteClient,
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getCoursesWithDetails,
  getClientEnrollments,
  enrollClientInCourse,
  updateEnrollment,
  checkSupabaseHealth
} from './supabaseService';

// This file now acts as a proxy to the Supabase service for backward compatibility
// All database operations use Supabase instead of MySQL

