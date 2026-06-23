import React, { useEffect, useState } from 'react';
import AdminSidebar from './AdminSidebar';
import { supabase } from '../../services/supabaseService';
import { INITIAL_COURSES, AVAILABLE_BADGES } from '../../App';
import { Course, UserProfile, QuizHistoryEntry, Badge } from '../../types';
import { generateCourseStructure } from '../../services/geminiService';

interface AdminDashboardProps {
  onLogout: () => void;
}

interface JoinedUser {
  id: string;
  email: string;
  name: string;
  created_at: string;
  points: number;
  level: number;
  role: 'student' | 'admin';
  badges: Badge[];
  enrolledCourses: string[];
  quizHistory: QuizHistoryEntry[];
}

interface SupabaseCourse {
  id: string | number;
  title: string;
  description: string | null;
  instructor: string;
  category: string | null;
  total_lessons: number;
  status: string;
  created_at?: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [users, setUsers] = useState<JoinedUser[]>([]);
  const [supabaseCourses, setSupabaseCourses] = useState<SupabaseCourse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filtering
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // Selected user for detail modal & edits
  const [selectedUser, setSelectedUser] = useState<JoinedUser | null>(null);
  const [isEditingUser, setIsEditingUser] = useState<boolean>(false);
  const [editPoints, setEditPoints] = useState<number>(0);
  const [editLevel, setEditLevel] = useState<number>(1);
  const [editRole, setEditRole] = useState<'student' | 'admin'>('student');
  
  // Course editing state
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editingCourse, setEditingCourse] = useState<any>(null);
  
  // Course creation form
  const [isCreatingCourse, setIsCreatingCourse] = useState<boolean>(false);
  const [courseForm, setCourseForm] = useState({
    title: '',
    description: '',
    instructor: '',
    category: '',
    total_lessons: 3,
  });
  const [generationStatus, setGenerationStatus] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch Users & Profiles from Supabase client-side
      const { data: usersData, error: usersError } = await supabase
        .from('users')
        .select('*');

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*');

      if (usersError) throw usersError;
      if (profilesError) throw profilesError;

      // 2. Fetch Courses from Supabase client-side
      const { data: coursesData, error: coursesError } = await supabase
        .from('courses')
        .select('*')
        .order('created_at', { ascending: false });

      if (coursesError) throw coursesError;

      setSupabaseCourses(coursesData || []);

      // 3. Join users and profiles client-side
      const joined: JoinedUser[] = (usersData || []).map((u: any) => {
        const profile = (profilesData || []).find((p: any) => p.id === u.id) || {};
        return {
          id: u.id,
          email: u.email || '',
          name: u.name || 'Utilisateur anonyme',
          created_at: u.created_at || '',
          points: profile.points || 0,
          level: profile.level || 1,
          role: profile.role || 'student',
          badges: profile.badges || [],
          enrolledCourses: profile.enrolled_courses || [],
          quizHistory: profile.quiz_history || [],
        };
      });

      setUsers(joined);
    } catch (err: any) {
      console.error('Error loading admin dashboard data:', err);
      setError(err.message || 'Impossible de charger les données.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Calculate course completion progress for a single user
  const getUserCourseProgress = (user: JoinedUser, courseId: string) => {
    const course = INITIAL_COURSES.find(c => c.id === courseId);
    if (!course) return 0;
    
    const lessonIds = new Set<string>();
    course.modules.forEach(m => m.lessons.forEach(l => lessonIds.add(l.id)));
    
    if (lessonIds.size === 0) return 0;

    const completedCount = (user.quizHistory || []).filter(
      (qh) => lessonIds.has(qh.lessonId) && qh.score >= 70
    ).length;

    return Math.round((completedCount / lessonIds.size) * 100);
  };

  // Actions
  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    try {
      setLoading(true);
      // Update profile in profiles table
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          points: editPoints,
          level: editLevel,
          role: editRole
        })
        .eq('id', selectedUser.id);

      if (profileError) throw profileError;

      // Update local state
      setUsers(prev => prev.map(u => u.id === selectedUser.id ? {
        ...u,
        points: editPoints,
        level: editLevel,
        role: editRole
      } : u));
      
      setSelectedUser(prev => prev ? {
        ...prev,
        points: editPoints,
        level: editLevel,
        role: editRole
      } : null);

      setIsEditingUser(false);
      alert('Profil mis à jour avec succès !');
    } catch (err: any) {
      alert(`Erreur lors de la mise à jour : ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleResetProgress = async (user: JoinedUser) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir réinitialiser toute la progression de ${user.name} ? Cela supprimera son historique de quiz et ses cours inscrits.`)) {
      return;
    }

    try {
      setLoading(true);
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          points: 0,
          level: 1,
          enrolled_courses: [],
          quiz_history: [],
          badges: []
        })
        .eq('id', user.id);

      if (profileError) throw profileError;

      // Reload data
      await loadData();
      
      // Update selected user if currently open
      if (selectedUser && selectedUser.id === user.id) {
        setSelectedUser(prev => prev ? {
          ...prev,
          points: 0,
          level: 1,
          enrolledCourses: [],
          quizHistory: [],
          badges: []
        } : null);
      }

      alert('Progression réinitialisée avec succès !');
    } catch (err: any) {
      alert(`Erreur de réinitialisation : ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (user: JoinedUser) => {
    if (!window.confirm(`ATTENTION : Êtes-vous sûr de vouloir supprimer définitivement le compte de ${user.name} ? Cette action est irréversible.`)) {
      return;
    }

    try {
      setLoading(true);
      
      // 1. Delete profile
      const { error: profileError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', user.id);
      if (profileError) throw profileError;

      // 2. Delete user account from users table
      const { error: userError } = await supabase
        .from('users')
        .delete()
        .eq('id', user.id);
      if (userError) throw userError;

      // Reload data
      await loadData();
      setSelectedUser(null);
      alert('Utilisateur supprimé avec succès.');
    } catch (err: any) {
      alert(`Erreur lors de la suppression : ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEditCourse = async (course: SupabaseCourse) => {
    try {
      setLoading(true);
      
      // Fetch modules for the course
      const { data: modulesData, error: modulesError } = await supabase
        .from('modules')
        .select('*')
        .eq('course_id', course.id)
        .order('module_order', { ascending: true });
        
      if (modulesError) throw modulesError;
      
      // Fetch lessons for all modules
      const modulesWithLessons = await Promise.all(
        (modulesData || []).map(async (m) => {
          const { data: lessonsData, error: lessonsError } = await supabase
            .from('lessons')
            .select('*')
            .eq('module_id', m.id)
            .order('lesson_order', { ascending: true });
            
          if (lessonsError) throw lessonsError;
          return {
            ...m,
            lessons: lessonsData || []
          };
        })
      );
      
      setEditingCourse({
        ...course,
        modules: modulesWithLessons
      });
      setIsEditModalOpen(true);
    } catch (err: any) {
      alert(`Erreur lors du chargement du cours : ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCourseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    
    try {
      setLoading(true);
      
      // 1. Update course info in Supabase
      const { error: courseError } = await supabase
        .from('courses')
        .update({
          title: editingCourse.title,
          description: editingCourse.description,
          instructor: editingCourse.instructor,
          category: editingCourse.category
        })
        .eq('id', editingCourse.id);
        
      if (courseError) throw courseError;
      
      // 2. Update lessons in Supabase
      for (const m of editingCourse.modules) {
        for (const l of m.lessons) {
          const { error: lessonError } = await supabase
            .from('lessons')
            .update({
              title: l.title,
              video_url: l.video_url || null
            })
            .eq('id', l.id);
            
          if (lessonError) throw lessonError;
        }
      }
      
      // 3. Refresh course list in admin dashboard
      setSupabaseCourses(prev => prev.map(c => c.id === editingCourse.id ? {
        ...c,
        title: editingCourse.title,
        instructor: editingCourse.instructor,
        category: editingCourse.category
      } : c));
      
      setIsEditModalOpen(false);
      setEditingCourse(null);
      alert("Cours mis à jour avec succès !");
    } catch (err: any) {
      alert(`Erreur lors de l'enregistrement : ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title || !courseForm.instructor) return;

    let createdCourseId: any = null;

    try {
      setLoading(true);
      
      // 1. Generate course structure with Gemini
      setGenerationStatus("Génération de la structure du cours avec Gemini AI...");
      const structure = await generateCourseStructure(courseForm.title, courseForm.total_lessons);
      
      // 2. Validate structure
      if (!structure || !structure.title || !structure.modules || !Array.isArray(structure.modules) || structure.modules.length === 0) {
        throw new Error("La structure générée par l'IA est invalide. Veuillez réessayer.");
      }

      setGenerationStatus("Création du brouillon du cours...");
      
      // 3. Create course with status='draft'
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .insert([
          {
            title: structure.title || courseForm.title,
            description: courseForm.description || structure.description || null,
            instructor: courseForm.instructor,
            category: courseForm.category || null,
            total_lessons: structure.modules.reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0),
            status: 'draft',
          }
        ])
        .select()
        .single();

      if (courseError) throw courseError;
      createdCourseId = courseData.id;

      // 4. Insert modules
      for (let i = 0; i < structure.modules.length; i++) {
        const m = structure.modules[i];
        setGenerationStatus(`Insertion du module ${i + 1}/${structure.modules.length} : "${m.title}"...`);
        
        const { data: moduleData, error: moduleError } = await supabase
          .from('modules')
          .insert([
            {
              course_id: createdCourseId,
              title: m.title,
              module_order: i + 1,
            }
          ])
          .select()
          .single();

        if (moduleError) throw moduleError;

        // 5. Insert lessons for this module
        if (m.lessons && Array.isArray(m.lessons)) {
          const lessonsToInsert = m.lessons.map((l: any, j: number) => ({
            module_id: moduleData.id,
            title: l.title,
            content: l.content || null,
            duration: l.duration || '10 min',
            video_url: l.videoUrl || 'bMknfKXIFA8', // use generated video ID or safe React course fallback
            lesson_order: j + 1,
          }));

          const { error: lessonsError } = await supabase
            .from('lessons')
            .insert(lessonsToInsert);

          if (lessonsError) throw lessonsError;
        }
      }

      // 6. If everything succeeds: update course status to 'published'
      setGenerationStatus("Publication du cours...");
      const { data: finalCourseData, error: publishError } = await supabase
        .from('courses')
        .update({ status: 'published' })
        .eq('id', createdCourseId)
        .select()
        .single();

      if (publishError) throw publishError;

      // 7. Refresh admin list and local state
      setSupabaseCourses(prev => [finalCourseData, ...prev]);
      setIsCreatingCourse(false);
      setCourseForm({
        title: '',
        description: '',
        instructor: '',
        category: '',
        total_lessons: 3,
      });

      alert(`Le cours "${finalCourseData.title}" a été généré avec succès par l'IA et enregistré dans Supabase !`);
    } catch (err: any) {
      console.error("Error creating course:", err);
      // Rollback: delete draft course on failure
      if (createdCourseId) {
        setGenerationStatus("Une erreur est survenue. Nettoyage du brouillon...");
        await supabase
          .from('courses')
          .delete()
          .eq('id', createdCourseId);
      }
      alert(`Erreur lors de la création du cours : ${err.message || err}`);
    } finally {
      setLoading(false);
      setGenerationStatus(null);
    }
  };

  const handleDeleteCourse = async (course: SupabaseCourse) => {
    if (!window.confirm(`ATTENTION : Êtes-vous sûr de vouloir supprimer définitivement le cours "${course.title}" ? Cette action est irréversible.`)) {
      return;
    }

    try {
      setLoading(true);
      
      // 1. Fetch modules of the course
      const { data: dbModules, error: modulesError } = await supabase
        .from('modules')
        .select('id')
        .eq('course_id', course.id);

      if (modulesError) throw modulesError;

      const moduleIds = (dbModules || []).map(m => m.id);

      if (moduleIds.length > 0) {
        // 2. Delete lessons of modules
        const { error: lessonsError } = await supabase
          .from('lessons')
          .delete()
          .in('module_id', moduleIds);

        if (lessonsError) throw lessonsError;

        // 3. Delete modules
        const { error: deleteModulesError } = await supabase
          .from('modules')
          .delete()
          .in('id', moduleIds);

        if (deleteModulesError) throw deleteModulesError;
      }

      // 4. Delete course row
      const { error: courseError } = await supabase
        .from('courses')
        .delete()
        .eq('id', course.id);

      if (courseError) throw courseError;

      // Update local state
      setSupabaseCourses(prev => prev.filter(c => c.id !== course.id));
      alert(`Le cours "${course.title}" a été supprimé avec succès.`);
    } catch (err: any) {
      alert(`Erreur lors de la suppression du cours : ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const isUserAdmin = (u: JoinedUser) => {
    return u.role === 'admin' || 
           u.email.toLowerCase() === 'admin' || 
           u.email.toLowerCase().startsWith('admin@') || 
           u.email.toLowerCase().includes('admin') ||
           u.name.toLowerCase().includes('admin');
  };

  // Filtered Users List
  const filteredUsers = users.filter((u) => {
    if (isUserAdmin(u)) return false; // Exclure les administrateurs de la liste des apprenants
    const query = searchTerm.toLowerCase();
    return u.name.toLowerCase().includes(query) || u.email.toLowerCase().includes(query);
  });

  // Overview Stats
  const studentUsers = users.filter(u => !isUserAdmin(u));
  const totalStudents = studentUsers.length;
  const totalPoints = studentUsers.reduce((acc, u) => acc + u.points, 0);
  const avgLevel = studentUsers.length > 0 ? (studentUsers.reduce((acc, u) => acc + u.level, 0) / studentUsers.length).toFixed(1) : '1';
  const totalBadgesEarned = studentUsers.reduce((acc, u) => acc + (u.badges ? u.badges.length : 0), 0);

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-800">
      <AdminSidebar
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        onLogout={onLogout}
      />

      <main className="flex-1 overflow-y-auto p-8 max-h-screen">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Console d'Administration</h1>
              <p className="text-slate-500 mt-1">Supervisez les profils, observez la progression et gérez le contenu de FormOne.</p>
            </div>
            <button
              onClick={loadData}
              className="bg-white border border-slate-200 text-slate-700 font-semibold px-4.5 py-2.5 rounded-xl shadow-sm hover:bg-slate-50 transition flex items-center gap-2"
            >
              <svg className={`w-5 h-5 text-slate-500 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.228 9H18.91" />
              </svg>
              <span>Actualiser</span>
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-4.5 rounded-2xl mb-8 flex items-start gap-3">
              <svg className="w-5 h-5 text-red-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <p className="font-bold">Une erreur est survenue</p>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
            </div>
          )}

          {/* SECTION : VUE D'ENSEMBLE */}
          {activeSection === 'overview' && (
            <div className="space-y-8 animate-fade-in">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                  <div className="bg-indigo-50 p-4.5 rounded-2xl text-indigo-600">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Apprenants</p>
                    <p className="text-3xl font-extrabold text-slate-800 mt-1">{loading ? '...' : totalStudents}</p>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                  <div className="bg-yellow-50 p-4.5 rounded-2xl text-yellow-600">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5a2 2 0 10-2 2h2zm-2 4h4M3 21h18" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Cumul de Points</p>
                    <p className="text-3xl font-extrabold text-slate-800 mt-1">{loading ? '...' : totalPoints}</p>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                  <div className="bg-emerald-50 p-4.5 rounded-2xl text-emerald-600">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10a2 2 0 01-2 2h-2a2 2 0 01-2-2zm9-4h2a2 2 0 002-2V9a2 2 0 00-2-2h-2a2 2 0 00-2 2v6a2 2 0 002 2zm0 0v4a2 2 0 002 2h2a2 2 0 002-2v-4a2 2 0 00-2-2h-2a2 2 0 00-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Niveau Moyen</p>
                    <p className="text-3xl font-extrabold text-slate-800 mt-1">{loading ? '...' : avgLevel}</p>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                  <div className="bg-purple-50 p-4.5 rounded-2xl text-purple-600">
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Badges Obtenus</p>
                    <p className="text-3xl font-extrabold text-slate-800 mt-1">{loading ? '...' : totalBadgesEarned}</p>
                  </div>
                </div>
              </div>

              {/* Quick Summary Section */}
              <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
                <h3 className="text-lg font-bold text-slate-900 mb-2">Activités administratives conseillées</h3>
                <p className="text-slate-500 text-sm mb-6">Voici quelques tâches recommandées pour gérer au mieux la plateforme :</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div onClick={() => setActiveSection('users')} className="p-5 rounded-2xl bg-indigo-50/50 border border-indigo-100 hover:shadow-md cursor-pointer transition flex items-start gap-4">
                    <div className="bg-indigo-600 text-white p-2.5 rounded-xl shrink-0">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">Examiner les profils</h4>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">Suivez qui étudie quel cours et qui a terminé, triez et recherchez les apprenants.</p>
                    </div>
                  </div>
                  <div onClick={() => setActiveSection('courses')} className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 hover:shadow-md cursor-pointer transition flex items-start gap-4">
                    <div className="bg-emerald-600 text-white p-2.5 rounded-xl shrink-0">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">Créer des cours</h4>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">Insérez de nouveaux cours directement dans la base de données Supabase.</p>
                    </div>
                  </div>
                  <div onClick={() => setActiveSection('users')} className="p-5 rounded-2xl bg-violet-50/50 border border-violet-100 hover:shadow-md cursor-pointer transition flex items-start gap-4">
                    <div className="bg-violet-600 text-white p-2.5 rounded-xl shrink-0">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">Contrôle et Triche</h4>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">Modifiez les points des apprenants s'ils ont besoin de crédits ou réinitialisez leur progression.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION : APPRENANTS (LISTE DES PROFILS + DETAILS) */}
          {activeSection === 'users' && (
            <div className="space-y-6 animate-fade-in">
              {/* Search Bar & Stats */}
              <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white p-4.5 rounded-2xl border border-slate-100 shadow-sm">
                <div className="relative w-full sm:max-w-md">
                  <svg className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Rechercher par nom ou email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 transition"
                  />
                </div>
                <div className="text-xs text-slate-400 font-semibold uppercase">
                  {filteredUsers.length} apprenant{filteredUsers.length > 1 ? 's' : ''} trouvé{filteredUsers.length > 1 ? 's' : ''}
                </div>
              </div>

              {/* Table */}
              <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                {loading ? (
                  <div className="p-20 text-center flex flex-col items-center">
                    <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-500 text-sm">Chargement des profils...</p>
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="p-20 text-center">
                    <svg className="w-12 h-12 mx-auto text-slate-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                    <p className="text-slate-500 font-medium">Aucun apprenant enregistré.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/80 border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider">
                          <th className="px-6 py-4">Nom</th>
                          <th className="px-6 py-4">Email</th>
                          <th className="px-6 py-4">Rôle</th>
                          <th className="px-6 py-4">Points</th>
                          <th className="px-6 py-4">Niveau</th>
                          <th className="px-6 py-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredUsers.map((user) => (
                          <tr key={user.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-6 py-4.5 font-semibold text-slate-800">{user.name}</td>
                            <td className="px-6 py-4.5 text-slate-500">{user.email}</td>
                            <td className="px-6 py-4.5">
                              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                user.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {user.role === 'admin' ? 'Admin' : 'Étudiant'}
                              </span>
                            </td>
                            <td className="px-6 py-4.5 font-bold text-slate-700">{user.points}</td>
                            <td className="px-6 py-4.5">
                              <span className="bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded text-xs">Lvl {user.level}</span>
                            </td>
                            <td className="px-6 py-4.5">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => setSelectedUser(user)}
                                  className="text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 font-bold px-3 py-1.5 rounded-lg text-xs transition"
                                >
                                  Voir détails
                                </button>
                                <button
                                  onClick={() => handleResetProgress(user)}
                                  className="text-yellow-600 hover:text-yellow-800 bg-yellow-50 hover:bg-yellow-100 font-bold px-3 py-1.5 rounded-lg text-xs transition"
                                  title="Réinitialiser la progression de l'apprenant"
                                >
                                  Réinitialiser
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(user)}
                                  className="text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 font-bold px-3 py-1.5 rounded-lg text-xs transition"
                                  title="Supprimer l'apprenant"
                                >
                                  Supprimer
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION : COURS (LISTE SUPABASE & AJOUT) */}
          {activeSection === 'courses' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex justify-between items-center bg-white p-4.5 rounded-2xl border border-slate-100 shadow-sm">
                <div>
                  <h3 className="font-bold text-slate-800">Gestion des cours dans Supabase</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Ces cours sont publiés dans la table 'courses' de Supabase.</p>
                </div>
                <button
                  onClick={() => setIsCreatingCourse(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2 rounded-xl shadow-sm text-sm transition"
                >
                  Ajouter un cours
                </button>
              </div>

              {isCreatingCourse && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 max-w-xl">
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Nouveau cours Supabase</h3>
                  <form onSubmit={handleCreateCourse} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Titre du cours</label>
                      <input
                        type="text"
                        required
                        value={courseForm.title}
                        onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                        placeholder="Ex: Introduction à CSS Grid"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Description</label>
                      <textarea
                        value={courseForm.description}
                        onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition min-h-[100px]"
                        placeholder="Description du contenu..."
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Instructeur</label>
                        <input
                          type="text"
                          required
                          value={courseForm.instructor}
                          onChange={(e) => setCourseForm({ ...courseForm, instructor: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                          placeholder="Sophie Martin"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Catégorie</label>
                        <input
                          type="text"
                          value={courseForm.category}
                          onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                          placeholder="Développement Web"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nombre de leçons</label>
                      <input
                        type="number"
                        value={courseForm.total_lessons}
                        onChange={(e) => setCourseForm({ ...courseForm, total_lessons: Number(e.target.value) })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                      />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={loading}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-sm text-sm transition"
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCreatingCourse(false)}
                        className="bg-white border border-slate-200 text-slate-600 px-5 py-2.5 rounded-xl text-sm transition hover:bg-slate-50"
                      >
                        Annuler
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Supabase Courses Table */}
              <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
                {loading ? (
                  <div className="p-20 text-center flex flex-col items-center">
                    <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-500 text-sm">Chargement des cours...</p>
                  </div>
                ) : supabaseCourses.length === 0 ? (
                  <div className="p-20 text-center">
                    <p className="text-slate-500 font-medium">Aucun cours trouvé dans Supabase.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/80 border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider">
                          <th className="px-6 py-4">Titre</th>
                          <th className="px-6 py-4">Instructeur</th>
                          <th className="px-6 py-4">Catégorie</th>
                          <th className="px-6 py-4">Leçons</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
                        {supabaseCourses.map((course) => (
                          <tr key={course.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-6 py-4 font-semibold text-slate-800">{course.title}</td>
                            <td className="px-6 py-4">{course.instructor}</td>
                            <td className="px-6 py-4">
                              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-semibold">{course.category || 'Général'}</span>
                            </td>
                            <td className="px-6 py-4 font-bold">{course.total_lessons}</td>
                            <td className="px-6 py-4">
                              <span className="text-xs bg-green-50 text-green-700 font-bold px-2 py-0.5 rounded">
                                {course.status || 'published'}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleEditCourse(course)}
                                className="text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 font-bold px-3 py-1.5 rounded-lg text-xs transition"
                                title="Modifier le cours"
                              >
                                Modifier
                              </button>
                              <button
                                onClick={() => handleDeleteCourse(course)}
                                className="text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 font-bold px-3 py-1.5 rounded-lg text-xs transition"
                                title="Supprimer le cours"
                              >
                                Supprimer
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* USER DETAIL MODAL / DRAWER */}
      {selectedUser && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex justify-end animate-fade-in">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl overflow-y-auto p-8 flex flex-col justify-between border-l border-slate-100 animate-slide-in">
            <div>
              {/* Header */}
              <div className="flex justify-between items-start border-b border-slate-100 pb-5 mb-6">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-2xl font-bold text-slate-900">{selectedUser.name}</h2>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      selectedUser.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {selectedUser.role === 'admin' ? 'Admin' : 'Apprenant'}
                    </span>
                  </div>
                  <p className="text-slate-500 text-sm mt-1">{selectedUser.email}</p>
                </div>
                <button
                  onClick={() => { setSelectedUser(null); setIsEditingUser(false); }}
                  className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Edit Mode Switcher */}
              <div className="mb-6 flex gap-3">
                <button
                  onClick={() => setIsEditingUser(!isEditingUser)}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs transition flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <span>{isEditingUser ? "Afficher les statistiques" : "Modifier points & niveau"}</span>
                </button>
                <button
                  onClick={() => handleResetProgress(selectedUser)}
                  className="bg-yellow-50 hover:bg-yellow-100 text-yellow-700 font-bold px-4 py-2 rounded-xl text-xs transition border border-yellow-100 flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.228 9H18.91" />
                  </svg>
                  <span>Réinitialiser la progression</span>
                </button>
              </div>

              {/* Editing Form */}
              {isEditingUser ? (
                <form onSubmit={handleSaveUserEdit} className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-4 mb-6">
                  <h3 className="font-bold text-slate-800 text-sm">Formulaire de Modification</h3>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Points</label>
                    <input
                      type="number"
                      value={editPoints}
                      onChange={(e) => setEditPoints(Number(e.target.value))}
                      className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 transition bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Niveau</label>
                    <input
                      type="number"
                      value={editLevel}
                      onChange={(e) => setEditLevel(Number(e.target.value))}
                      className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 transition bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Rôle</label>
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as 'student' | 'admin')}
                      className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 transition bg-white"
                    >
                      <option value="student">Étudiant (Student)</option>
                      <option value="admin">Administrateur (Admin)</option>
                    </select>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2 rounded-xl text-xs transition"
                    >
                      Enregistrer les modifications
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingUser(false)}
                      className="bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-xl text-xs transition hover:bg-slate-100"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-6">
                  {/* General Stats summary */}
                  <div className="grid grid-cols-3 gap-4 bg-slate-50 p-4.5 rounded-2xl border border-slate-100 text-center">
                    <div>
                      <p className="text-xs text-slate-400 font-bold uppercase">Points</p>
                      <p className="text-xl font-extrabold text-slate-800 mt-1">{selectedUser.points}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-bold uppercase">Niveau</p>
                      <p className="text-xl font-extrabold text-slate-800 mt-1">{selectedUser.level}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-bold uppercase">Créé le</p>
                      <p className="text-sm font-semibold text-slate-700 mt-1.5 truncate">
                        {new Date(selectedUser.created_at).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                  </div>

                  {/* Course Progress Section */}
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base mb-3.5">Progression des Cours</h3>
                    <div className="space-y-4">
                      {INITIAL_COURSES.map(course => {
                        const progress = getUserCourseProgress(selectedUser, course.id);
                        
                        let statusColor = 'bg-slate-100 text-slate-500';
                        let statusText = 'Non commencé';
                        if (progress === 100) {
                          statusColor = 'bg-green-100 text-green-700 font-bold';
                          statusText = 'Terminé';
                        } else if (progress > 0) {
                          statusColor = 'bg-blue-100 text-blue-700 font-bold';
                          statusText = 'En cours';
                        }

                        return (
                          <div key={course.id} className="bg-white border border-slate-100 p-4 rounded-xl flex items-center justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <h4 className="font-bold text-slate-800 text-sm truncate">{course.title}</h4>
                              <div className="flex items-center gap-3 mt-2">
                                <div className="w-full max-w-[120px] bg-slate-100 h-2 rounded-full overflow-hidden shrink-0">
                                  <div className="bg-indigo-500 h-full rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                                </div>
                                <span className="text-xs font-semibold text-slate-500">{progress}% complété</span>
                              </div>
                            </div>
                            <span className={`text-xs px-2.5 py-1 rounded-full shrink-0 ${statusColor}`}>
                              {statusText}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Badges Earned */}
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base mb-3.5">Badges Obtenus</h3>
                    {selectedUser.badges && selectedUser.badges.length > 0 ? (
                      <div className="grid grid-cols-2 gap-3">
                        {selectedUser.badges.map((badge: Badge) => (
                          <div key={badge.id} className="bg-white border border-slate-100 p-3 rounded-xl flex items-center gap-3">
                            <div className="text-2xl">{badge.icon || '🏆'}</div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 text-xs truncate">{badge.name}</p>
                              <p className="text-[10px] text-slate-400 truncate">{badge.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 text-sm bg-slate-50/50 p-4 rounded-xl text-center border border-dashed border-slate-200">
                        Aucun badge débloqué pour le moment.
                      </p>
                    )}
                  </div>

                  {/* Quiz History details */}
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base mb-3.5">Historique des Quiz</h3>
                    {selectedUser.quizHistory && selectedUser.quizHistory.length > 0 ? (
                      <div className="space-y-2 border border-slate-100 rounded-xl overflow-hidden">
                        {(selectedUser.quizHistory || []).map((qh, idx) => {
                          // Find lesson title
                          let lessonTitle = qh.lessonId;
                          INITIAL_COURSES.forEach(c => c.modules.forEach(m => m.lessons.forEach(l => {
                            if (l.id === qh.lessonId) {
                              lessonTitle = l.title;
                            }
                          })));

                          return (
                            <div key={idx} className="bg-white p-3 flex justify-between items-center gap-4 text-xs hover:bg-slate-50 border-b border-slate-50 last:border-0">
                              <div className="min-w-0">
                                <p className="font-bold text-slate-800 truncate">{lessonTitle}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] text-slate-400">{new Date(qh.date).toLocaleDateString('fr-FR')}</span>
                                  <span className="text-[10px] text-slate-400">•</span>
                                  <span className="text-[10px] uppercase font-bold text-slate-500">{qh.difficulty}</span>
                                </div>
                              </div>
                              <span className={`font-bold px-2 py-0.5 rounded text-[11px] shrink-0 ${
                                qh.score >= 70 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                              }`}>
                                {qh.score}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-slate-400 text-sm bg-slate-50/50 p-4 rounded-xl text-center border border-dashed border-slate-200">
                        Aucun quiz tenté pour le moment.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Section details / Actions */}
            <div className="border-t border-slate-100 pt-6 mt-8 flex justify-between items-center">
              <button
                onClick={() => {
                  setEditPoints(selectedUser.points);
                  setEditLevel(selectedUser.level);
                  setEditRole(selectedUser.role);
                  setIsEditingUser(true);
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4.5 py-2.5 rounded-xl text-sm transition"
              >
                Modifier le profil
              </button>
              <button
                onClick={() => handleDeleteUser(selectedUser)}
                className="bg-red-600 hover:bg-red-700 text-white font-bold px-4.5 py-2.5 rounded-xl text-sm transition shadow-md shadow-red-200"
              >
                Supprimer le compte
              </button>
            </div>
          </div>
        </div>
      )}

      {isEditModalOpen && editingCourse && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 animate-scale-in">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Modifier le cours</h3>
                <p className="text-xs text-slate-500 mt-1">Modifiez les informations et associez des vidéos aux leçons</p>
              </div>
              <button 
                onClick={() => { setIsEditModalOpen(false); setEditingCourse(null); }}
                className="text-slate-400 hover:text-slate-600 transition text-2xl"
              >
                &times;
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveCourseEdit} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {/* General Course Info */}
              <div className="space-y-4">
                <h4 className="font-bold text-sm text-indigo-600 uppercase tracking-wider">Informations Générales</h4>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Titre du cours</label>
                  <input
                    type="text"
                    required
                    value={editingCourse.title}
                    onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Description</label>
                  <textarea
                    value={editingCourse.description || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition min-h-[80px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Instructeur</label>
                    <input
                      type="text"
                      required
                      value={editingCourse.instructor}
                      onChange={(e) => setEditingCourse({ ...editingCourse, instructor: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Catégorie</label>
                    <input
                      type="text"
                      value={editingCourse.category || ''}
                      onChange={(e) => setEditingCourse({ ...editingCourse, category: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition"
                    />
                  </div>
                </div>
              </div>

              <div className="w-full h-px bg-slate-100 my-4"></div>

              {/* Modules & Lessons Video URLs */}
              <div className="space-y-4">
                <h4 className="font-bold text-sm text-indigo-600 uppercase tracking-wider">Leçons & Vidéos YouTube</h4>
                {editingCourse.modules.map((m: any, mIdx: number) => (
                  <div key={m.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-4">
                    <h5 className="font-bold text-slate-800 text-sm">Module {m.module_order} : {m.title}</h5>
                    <div className="space-y-3">
                      {m.lessons.map((l: any, lIdx: number) => (
                        <div key={l.id} className="bg-white p-3 rounded-xl border border-slate-150 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                          <div>
                            <span className="text-xs font-bold text-indigo-500 uppercase">Leçon {l.lesson_order}</span>
                            <p className="font-medium text-slate-800 text-sm line-clamp-1">{l.title}</p>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Lien / ID Vidéo YouTube</label>
                            <input
                              type="text"
                              value={l.video_url || ''}
                              placeholder="ID (ex: bMknfKXIFA8) ou lien complet"
                              onChange={(e) => {
                                const val = e.target.value;
                                const updatedModules = [...editingCourse.modules];
                                updatedModules[mIdx].lessons[lIdx].video_url = val;
                                setEditingCourse({ ...editingCourse, modules: updatedModules });
                              }}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-indigo-500 transition"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Form Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-sm text-sm transition"
                >
                  Enregistrer les modifications
                </button>
                <button
                  type="button"
                  onClick={() => { setIsEditModalOpen(false); setEditingCourse(null); }}
                  className="bg-white border border-slate-200 text-slate-600 px-5 py-2.5 rounded-xl text-sm transition hover:bg-slate-50"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {generationStatus && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center animate-fade-in">
          <div className="bg-white p-8 rounded-3xl max-w-md w-full text-center shadow-2xl border border-slate-100 animate-scale-in">
            <div className="w-16 h-16 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-6"></div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Génération par l'IA</h3>
            <p className="text-slate-500 text-sm leading-relaxed mb-4">{generationStatus}</p>
            <div className="text-xs bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-full inline-block font-semibold">
              Propulsé par Gemini AI
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
