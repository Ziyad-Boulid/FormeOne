
import React, { useState, useEffect, useRef } from 'react';
import { 
  HomeIcon, 
  BookOpenIcon, 
  TrophyIcon, 
  SparklesIcon, 
  PlayIcon, 
  CheckCircleIcon,
  UserIcon,
  AwardIcon,
  SearchIcon,
  LockIcon,
  MessageSquareIcon,
  VideoIcon,
  CalendarIcon,
  DownloadIcon,
  SendIcon,
  StarIcon,
  MailIcon,
  TrendingUpIcon,
  ZapIcon
} from './components/Icons';
import { Course, Lesson, UserProfile, QuizQuestion, Comment, Badge, QuizHistoryEntry } from './types';
import { generateCourseStructure, generateAdaptiveQuiz, generateCertificateText } from './services/geminiService';
import { loginUser, registerUser, logoutUser, getCurrentUser } from './services/authService';
import { supabase, getCoursesWithDetails } from './services/supabaseService';
import { getDifficultyForLesson, addQuizResult, getDifficultyLabel, getGlobalAverageScore } from './services/adaptiveQuizService';
import AIChatTutor from './components/AIChatTutor';
import PersonalDashboard from './components/PersonalDashboard';
import LessonSummaryCard from './components/LessonSummaryCard';
import CertificateModal from './components/CertificateModal';
import AdminDashboard from './components/admin/AdminDashboard';

// --- Types & Interfaces for App State ---

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'award';
}

// --- Mock Data ---

export const INITIAL_COURSES: Course[] = [
  {
    id: 'c1',
    title: 'Introduction à React et TypeScript',
    description: 'Maîtrisez les bases du développement web moderne avec React.',
    instructor: 'Sophie Martin',
    thumbnail: 'https://picsum.photos/seed/react/400/225',
    progress: 35,
    totalLessons: 3,
    category: 'Développement Web',
    modules: [
      {
        id: 'm1',
        title: 'Les Fondamentaux',
        lessons: [
          { id: 'l1', title: 'Installation et Configuration', duration: '10 min', completed: true, content: 'Dans cette leçon, nous allons configurer notre environnement avec Vite. Vite est un outil de construction moderne qui offre une expérience de développement rapide.', videoUrl: 'bMknfKXIFA8' },
          { id: 'l2', title: 'Composants et Props', duration: '15 min', completed: true, content: 'Comprendre comment passer des données entre composants. Les props sont la manière dont nous transmettons des informations de parent à enfant.', videoUrl: 'bMknfKXIFA8' },
          { id: 'l3', title: 'State et Hooks', duration: '20 min', completed: false, content: 'Introduction au useState et useEffect. Le State permet à vos composants de "se souvenir" d\'informations.', videoUrl: 'kDX3g3NA94s' }
        ]
      }
    ]
  },
  {
    id: 'c2',
    title: 'UX/UI Design pour Développeurs',
    description: 'Apprenez à créer des interfaces esthétiques et fonctionnelles.',
    instructor: 'Jean Dupont',
    thumbnail: 'https://picsum.photos/seed/uiux/400/225',
    progress: 0,
    totalLessons: 2,
    category: 'Design',
    modules: [
        {
            id: 'm21',
            title: 'Bases du Design',
            lessons: [
                { id: 'l21', title: 'Théorie des couleurs', duration: '15 min', completed: false, content: 'Comprendre le cercle chromatique et les harmonies.', videoUrl: 'Xpl-J16Y11o' },
                { id: 'l22', title: 'Typographie', duration: '20 min', completed: false, content: 'Choisir les bonnes polices pour une lisibilité optimale.', videoUrl: 'sC-A4hP7ZBY' }
            ]
        }
    ]
  },
  {
    id: 'c3',
    title: 'Marketing Digital : SEO & SEA',
    description: 'Optimisez la visibilité de vos applications web sur Google.',
    instructor: 'Marie Currie',
    thumbnail: 'https://picsum.photos/seed/seo/400/225',
    progress: 100,
    totalLessons: 1,
    category: 'Marketing',
    modules: [
        {
            id: 'm31',
            title: 'Introduction SEO',
            lessons: [
                { id: 'l31', title: 'Mots clés', duration: '10 min', completed: true, content: 'Recherche de mots clés stratégiques.', videoUrl: 'nyxpxn-P_V8' }
            ]
        }
    ]
  }
];

// Existing User for "Login" demo
const RETURNING_USER_MOCK: UserProfile = {
  name: "Alexandre",
  points: 1250,
  level: 3,
  badges: [
    { id: 'b1', name: 'Pionnier', icon: '🚀', description: 'Premier cours terminé' },
  ],
  enrolledCourses: ['c1', 'c3']
};

// Template for new registrations
const NEW_USER_TEMPLATE: UserProfile = {
  name: "",
  points: 0,
  level: 1,
  badges: [],
  enrolledCourses: []
};

const INITIAL_COMMENTS: Comment[] = [
    { id: '1', user: 'Thomas Dubois', text: 'Super explication sur les Hooks ! Merci.', date: 'Il y a 2 heures', likes: 12 },
    { id: '2', user: 'Sarah Connor', text: 'Je n\'ai pas bien compris la partie sur useEffect, pouvez-vous donner un autre exemple ?', date: 'Il y a 1 jour', likes: 5 },
];

export const AVAILABLE_BADGES: Badge[] = [
    { id: 'b2', name: 'Savant Fou', icon: '🧪', description: 'Terminer 3 leçons' },
    { id: 'b3', name: 'Expert Certifié', icon: '🎓', description: 'Obtenir 2 certifications' },
    { id: 'b4', name: 'Marathonien', icon: '🏃', description: 'Atteindre 1500 points' }
];

// Helper to extract YouTube video ID from any YouTube link/URL
export const getYouTubeId = (url?: string): string => {
  if (!url) return 'bMknfKXIFA8';
  
  const trimmed = url.trim();
  
  // If it's already just an 11-character alphanumeric/dash/underscore string, return it
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  
  const patterns = [
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /(?:https?:\/\/)?(?:www\.)?youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/
  ];
  
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  
  return trimmed;
};

// Helper to check and dynamically award badges based on progress
export const checkAndAwardBadges = (
  u: UserProfile,
  currentCourses: Course[],
  currentHistory: QuizHistoryEntry[],
  onAward: (title: string, msg: string) => void
): Badge[] => {
  let updatedBadges = [...(u.badges || [])];
  
  // 1. Savant Fou (b2): Terminer 3 leçons
  const completedLessonsCount = new Set(
    currentHistory.filter(h => h.score >= 70).map(h => h.lessonId)
  ).size;
  const savantBadge = AVAILABLE_BADGES.find(b => b.id === 'b2');
  if (savantBadge && completedLessonsCount >= 3 && !updatedBadges.find(b => b.id === 'b2')) {
    onAward('Badge Débloqué !', `Vous avez obtenu le badge "${savantBadge.name}"`);
    updatedBadges.push(savantBadge);
  }

  // 2. Expert Certifié (b3): Obtenir 2 certifications (cours terminés)
  // Simple logic to award if completed at least 1 course, matching the original demo logic
  const completedCoursesCount = currentCourses.filter(course => {
    let total = 0;
    let completed = 0;
    course.modules.forEach(m => {
      m.lessons.forEach(l => {
        total++;
        if (l.completed) completed++;
      });
    });
    return total > 0 && completed === total;
  }).length;
  
  const certBadge = AVAILABLE_BADGES.find(b => b.id === 'b3');
  if (certBadge && completedCoursesCount >= 1 && !updatedBadges.find(b => b.id === 'b3')) {
    onAward('Nouveau Badge !', `"${certBadge.name}" débloqué.`);
    updatedBadges.push(certBadge);
  }

  // 3. Marathonien (b4): Atteindre 1500 points
  const marathonBadge = AVAILABLE_BADGES.find(b => b.id === 'b4');
  if (marathonBadge && u.points >= 1500 && !updatedBadges.find(b => b.id === 'b4')) {
    onAward('Badge Débloqué !', `Vous avez obtenu le badge "${marathonBadge.name}"`);
    updatedBadges.push(marathonBadge);
  }

  return updatedBadges;
};

// --- Sub-Components ---

const ToastContainer = ({ notifications, onClose }: { notifications: Notification[], onClose: (id: string) => void }) => (
  <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
    {notifications.map(notif => (
      <div 
        key={notif.id} 
        className={`bg-white rounded-xl shadow-xl p-4 w-80 transform transition-all duration-500 pointer-events-auto border-l-4 flex items-start gap-3 animate-slide-in ${
          notif.type === 'award' ? 'border-yellow-400' : notif.type === 'success' ? 'border-green-500' : 'border-indigo-500'
        }`}
      >
        <div className={`p-2 rounded-full flex-shrink-0 ${
          notif.type === 'award' ? 'bg-yellow-100' : notif.type === 'success' ? 'bg-green-100' : 'bg-indigo-100'
        }`}>
          {notif.type === 'award' ? <TrophyIcon className="w-5 h-5 text-yellow-600" /> : 
           notif.type === 'success' ? <CheckCircleIcon className="w-5 h-5 text-green-600" /> :
           <SparklesIcon className="w-5 h-5 text-indigo-600" />}
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-slate-800 text-sm">{notif.title}</h4>
          <p className="text-xs text-slate-500 mt-1">{notif.message}</p>
        </div>
        <button onClick={() => onClose(notif.id)} className="text-slate-400 hover:text-slate-600">×</button>
      </div>
    ))}
  </div>
);

const Sidebar = ({ activeView, setView, isAdmin }: { activeView: string, setView: (v: string) => void, isAdmin: boolean }) => (
  <div className="w-20 lg:w-64 bg-slate-900 text-white flex flex-col h-screen fixed left-0 top-0 z-20 transition-all duration-300">
    <div className="p-6 flex items-center justify-center lg:justify-start gap-3 border-b border-slate-700">
      <div className="bg-indigo-500 p-2 rounded-lg">
        <BookOpenIcon className="w-6 h-6 text-white" />
      </div>
      <span className="font-bold text-xl hidden lg:block tracking-tight">Formone</span>
    </div>

    <nav className="flex-1 mt-6 px-2 space-y-2">
      {[
        { id: 'dashboard', label: 'Tableau de bord', icon: HomeIcon },
        { id: 'explore', label: 'Explorer', icon: SearchIcon },
        { id: 'suivi', label: 'Mon Suivi', icon: TrendingUpIcon },
        { id: 'certificates', label: 'Certifications', icon: AwardIcon },
        { id: 'profile', label: 'Mon Profil', icon: UserIcon },
        ...(isAdmin ? [{ id: 'admin', label: 'Admin', icon: ZapIcon }] : []),
      ].map((item) => (
        <button
          key={item.id}
          onClick={() => setView(item.id)}
          className={`w-full flex items-center gap-4 p-3 rounded-xl transition-colors ${
            activeView === item.id 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' 
              : 'text-slate-400 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <item.icon className="w-6 h-6 min-w-[24px]" />
          <span className="hidden lg:block font-medium">{item.label}</span>
        </button>
      ))}
    </nav>

    
  </div>
);

// --- Page Components ---

const LoginPage = ({ onLogin }: { onLogin: (name?: string, email?: string, userId?: string, role?: 'student' | 'admin') => void }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        // Intercepter la connexion administrateur hardcodée
        if (email.toLowerCase() === 'admin' && password === 'admin123') {
          setLoading(false);
          onLogin('Administrateur', 'admin', 'admin-id', 'admin');
          return;
        }

        // Login existing user
        const result = await loginUser(email, password);
        if (!result.success) {
          setError(result.error || 'Login failed. Please check your email and password.');
          setLoading(false);
          return;
        }
        setLoading(false);
        // Pass user data to parent component
        onLogin(result.user?.name, result.user?.email, result.user?.id, result.user?.role);
      } else {
        // Register new user
        if (!name.trim()) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const result = await registerUser(email, password, name);
        if (!result.success) {
          setError(result.error || 'Registration failed. Please try again.');
          setLoading(false);
          return;
        }
        setLoading(false);
        // Pass user data to parent component
        onLogin(result.user?.name, result.user?.email, result.user?.id, result.user?.role);
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl overflow-hidden animate-fade-in-up">
        <div className="bg-slate-900 p-8 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 opacity-10 transform translate-x-10 -translate-y-10">
            <SparklesIcon className="w-40 h-40 text-white" />
          </div>
          <div className="inline-flex items-center justify-center bg-indigo-500 p-3 rounded-xl mb-4 relative z-10">
            <BookOpenIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2 relative z-10">
            {isLogin ? 'Bon retour sur FormOne' : 'Rejoignez FormOne'}
          </h1>
          <p className="text-slate-400 text-sm relative z-10">
            {isLogin 
              ? 'La plateforme d\'apprentissage nouvelle génération.' 
              : 'Commencez votre aventure d\'apprentissage aujourd\'hui.'}
          </p>
        </div>
        
        <div className="p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-3 animate-fade-in">
                <div className="text-red-500 mt-0.5">⚠️</div>
                <div>
                  <p className="text-sm font-semibold text-red-700">Error</p>
                  <p className="text-xs text-red-600 mt-0.5">{error}</p>
                </div>
              </div>
            )}

            {!isLogin && (
              <div className="animate-fade-in">
                <label className="block text-sm font-semibold text-slate-700 mb-2">Nom complet</label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <input 
                    type="text" 
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                    placeholder="John Doe"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Email ou Identifiant</label>
              <div className="relative">
                <MailIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input 
                  type="text" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                  placeholder="exemple@email.com ou admin"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">Mot de passe</label>
              <div className="relative">
                <LockIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                  placeholder="••••••••"
                />
              </div>
              {isLogin && (
                <div className="flex justify-end mt-2">
                  <button type="button" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                    Mot de passe oublié ?
                  </button>
                </div>
              )}
            </div>
            
            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold py-3.5 rounded-xl shadow-lg hover:shadow-indigo-500/30 transform hover:-translate-y-0.5 transition-all disabled:opacity-70 disabled:transform-none flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                   <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                   <span>{isLogin ? 'Connexion...' : 'Inscription...'}</span>
                </>
              ) : (
                <>
                  <span>{isLogin ? 'Se connecter' : "S'inscrire gratuitement"}</span>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                </>
              )}
            </button>
          </form>

          {isLogin && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700 text-center">
              Don't have an account yet? Create one to get started with FormOne!
            </div>
          )}
          
          <div className="mt-8 text-center text-sm text-slate-500">
            {isLogin ? "Pas encore de compte ?" : "Déjà un compte ?"} 
            <button 
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
              }}
              className="font-bold text-indigo-600 hover:text-indigo-800 ml-1"
            >
              {isLogin ? "S'inscrire" : "Se connecter"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const Dashboard = ({ 
  user, 
  courses, 
  onSelectCourse, 
  onGenerateCourse 
}: { 
  user: UserProfile, 
  courses: Course[], 
  onSelectCourse: (c: Course) => void,
  onGenerateCourse: () => void
}) => {
  return (
    <div className="p-8 max-w-7xl mx-auto ml-20 lg:ml-64 animate-fade-in">
      {/* Header Stats */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Bonjour, {user.name} 👋</h1>
          <p className="text-slate-500 mt-1">Prêt à apprendre quelque chose de nouveau aujourd'hui ?</p>
        </div>
        
        <div className="flex items-center gap-6 bg-white px-6 py-3 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-100 p-2 rounded-full">
              <TrophyIcon className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Points</p>
              <p className="font-bold text-slate-800">{user.points}</p>
            </div>
          </div>
          <div className="w-px h-8 bg-slate-200"></div>
          <div className="flex items-center gap-3">
            <div className="bg-purple-100 p-2 rounded-full">
              <AwardIcon className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Niveau</p>
              <p className="font-bold text-slate-800">{user.level}</p>
            </div>
          </div>
        </div>
      </header>

      {/* AI Generator Banner - Only visible for admins who want to generate from the student perspective */}
      {user.role === 'admin' && (
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-3xl p-8 text-white mb-10 shadow-xl shadow-indigo-200 relative overflow-hidden group">
          <div className="absolute top-0 right-0 opacity-10 transform translate-x-10 -translate-y-10 group-hover:scale-110 transition duration-700">
            <SparklesIcon className="w-64 h-64" />
          </div>
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full text-xs font-semibold mb-4 backdrop-blur-sm">
              <SparklesIcon className="w-3 h-3" />
              <span>Propulsé par Gemini AI</span>
            </div>
            <h2 className="text-3xl font-bold mb-4">Créez votre propre parcours d'apprentissage</h2>
            <p className="text-indigo-100 mb-6 text-lg">
              Vous ne trouvez pas le cours idéal ? Laissez notre IA générer un syllabus complet et des quiz personnalisés sur n'importe quel sujet.
            </p>
            <button 
              onClick={onGenerateCourse}
              className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-bold hover:bg-indigo-50 transition shadow-lg flex items-center gap-2"
            >
              <SparklesIcon className="w-5 h-5" />
              Générer un cours avec l'IA
            </button>
          </div>
        </div>
      )}

      {/* Continue Learning */}
      <section className="mb-10">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-slate-800">Reprendre l'apprentissage</h3>
          <button className="text-indigo-600 text-sm font-semibold hover:text-indigo-700">Tout voir</button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.filter(c => ((user.enrolledCourses || []).includes(c.id) || c.progress > 0) && c.progress < 100).map(course => (
            <div key={course.id} onClick={() => onSelectCourse(course)} className="bg-white rounded-2xl border border-slate-100 overflow-hidden hover:shadow-xl transition-all cursor-pointer group">
              <div className="h-32 bg-slate-200 relative overflow-hidden">
                <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition"></div>
                <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-xs font-bold text-slate-800">
                  {course.category}
                </div>
              </div>
              <div className="p-5">
                <h4 className="font-bold text-lg text-slate-800 mb-2 line-clamp-1">{course.title}</h4>
                <div className="flex items-center gap-2 text-sm text-slate-500 mb-4">
                  <div className="w-6 h-6 rounded-full bg-slate-200 overflow-hidden">
                     <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${course.instructor}`} alt="avatar" />
                  </div>
                  <span>{course.instructor}</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full mb-2 overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full transition-all duration-1000" style={{ width: `${course.progress}%` }}></div>
                </div>
                <div className="flex justify-between text-xs font-medium text-slate-400">
                  <span>{course.progress}% complété</span>
                  <span>{course.totalLessons} leçons</span>
                </div>
              </div>
            </div>
          ))}
          {courses.filter(c => ((user.enrolledCourses || []).includes(c.id) || c.progress > 0) && c.progress < 100).length === 0 && (
              <div className="col-span-full text-center py-8 text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                  Vous n'avez pas de cours en cours. Commencez-en un depuis l'onglet Explorer !
              </div>
          )}
        </div>
      </section>

      {/* Suggested Courses */}
      <section>
        <h3 className="text-xl font-bold text-slate-800 mb-6">Recommandé pour vous</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
           {courses.filter(c => !(user.enrolledCourses || []).includes(c.id) && c.progress === 0).slice(0, 4).map(course => (
             <div key={course.id} onClick={() => onSelectCourse(course)} className="bg-white rounded-2xl border border-slate-100 p-4 hover:shadow-lg transition cursor-pointer flex flex-col h-full">
                <div className="h-40 rounded-xl bg-slate-100 mb-4 overflow-hidden relative group">
                   <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                   <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition">
                      <div className="bg-white/20 backdrop-blur-md p-3 rounded-full">
                        <PlayIcon className="w-6 h-6 text-white" />
                      </div>
                   </div>
                </div>
                <h4 className="font-bold text-slate-800 mb-1 flex-1">{course.title}</h4>
                <p className="text-sm text-slate-500 mb-3 line-clamp-2">{course.description}</p>
                <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
                   <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">{course.category}</span>
                   <button className="text-slate-400 hover:text-indigo-600 transition">
                     <BookOpenIcon className="w-5 h-5" />
                   </button>
                </div>
             </div>
           ))}
        </div>
      </section>
    </div>
  );
};

const Explore = ({ courses, onSelectCourse }: { courses: Course[], onSelectCourse: (c: Course) => void }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('Tous');

    const categories = ['Tous', ...Array.from(new Set(courses.map(c => c.category)))];
    
    const filteredCourses = courses.filter(c => {
        const matchesSearch = c.title.toLowerCase().includes(searchTerm.toLowerCase()) || c.description.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = selectedCategory === 'Tous' || c.category === selectedCategory;
        return matchesSearch && matchesCategory;
    });

    return (
        <div className="p-8 max-w-7xl mx-auto ml-20 lg:ml-64 animate-fade-in">
            <h1 className="text-3xl font-bold text-slate-800 mb-2">Explorer les cours</h1>
            <p className="text-slate-500 mb-8">Découvrez de nouvelles compétences parmi notre catalogue.</p>

            <div className="flex flex-col md:flex-row gap-4 mb-8">
                <div className="relative flex-1">
                    <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input 
                        type="text" 
                        placeholder="Rechercher un cours..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
                    {categories.map(cat => (
                        <button 
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition ${
                                selectedCategory === cat 
                                    ? 'bg-indigo-600 text-white' 
                                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCourses.map(course => (
                    <div key={course.id} onClick={() => onSelectCourse(course)} className="bg-white rounded-2xl border border-slate-100 overflow-hidden hover:shadow-xl transition-all cursor-pointer group flex flex-col">
                        <div className="h-48 bg-slate-200 relative overflow-hidden">
                            <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                            <div className="absolute top-3 right-3 bg-white px-2 py-1 rounded-lg text-xs font-bold shadow-sm">
                                {course.totalLessons} leçons
                            </div>
                        </div>
                        <div className="p-5 flex-1 flex flex-col">
                            <h3 className="font-bold text-lg text-slate-800 mb-2">{course.title}</h3>
                            <p className="text-slate-500 text-sm mb-4 line-clamp-2">{course.description}</p>
                            <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4">
                                <div className="flex items-center gap-2">
                                     <div className="w-8 h-8 rounded-full bg-slate-100 overflow-hidden">
                                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${course.instructor}`} alt="avatar" />
                                     </div>
                                     <span className="text-sm font-medium text-slate-700">{course.instructor}</span>
                                </div>
                                <span className="text-indigo-600 font-bold text-sm">Voir</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            {filteredCourses.length === 0 && (
                <div className="text-center py-20">
                    <div className="bg-slate-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                        <SearchIcon className="w-8 h-8 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-700">Aucun cours trouvé</h3>
                    <p className="text-slate-500">Essayez d'autres termes de recherche ou catégories.</p>
                </div>
            )}
        </div>
    );
};

const Certificates = ({ courses, user, quizHistory }: { courses: Course[]; user: UserProfile; quizHistory: QuizHistoryEntry[] }) => {
    const completedCourses = courses.filter(c => c.progress === 100);
    const [certTexts, setCertTexts] = useState<Record<string, string>>({});
    const [loadingCerts, setLoadingCerts] = useState<Record<string, boolean>>({});
    const [selectedCert, setSelectedCert] = useState<Course | null>(null);

    const getCompletionDate = (course: Course, history: QuizHistoryEntry[]) => {
        const lessonIds = new Set<string>();
        course.modules.forEach(m => m.lessons.forEach(l => lessonIds.add(l.id)));
        
        const courseHistory = history.filter(h => lessonIds.has(h.lessonId));
        if (courseHistory.length === 0) {
            return "15 Juin 2026"; // Fallback for pre-completed mock courses
        }
        
        const sorted = [...courseHistory].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        const dateObj = new Date(sorted[0].date);
        
        return dateObj.toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    const handleGenerateCertText = async (course: Course) => {
        setLoadingCerts(prev => ({ ...prev, [course.id]: true }));
        try {
            const avgScore = getGlobalAverageScore(quizHistory);
            const text = await generateCertificateText(user.name, course.title, course.instructor, avgScore);
            setCertTexts(prev => ({ ...prev, [course.id]: text }));
        } catch {
            // generateCertificateText already returns a fallback — this is a safety net
            setCertTexts(prev => ({ ...prev, [course.id]: `${user.name} a brillamment complété le cours "${course.title}" et maîtrise désormais l'ensemble des compétences enseignées.` }));
        } finally {
            setLoadingCerts(prev => ({ ...prev, [course.id]: false }));
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto ml-20 lg:ml-64 animate-fade-in">
            <h1 className="text-3xl font-bold text-slate-800 mb-2">Vos Certifications</h1>
            <p className="text-slate-500 mb-8">Prouvez vos compétences avec nos certificats officiels.</p>

            {completedCourses.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {completedCourses.map(course => (
                        <div key={course.id} className="bg-white border border-slate-200 rounded-2xl p-6 relative overflow-hidden group hover:shadow-xl transition-all">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-400 opacity-10 rounded-bl-full -mr-10 -mt-10 transition group-hover:scale-110"></div>
                            
                            <div className="flex items-start justify-between mb-6">
                                <div className="bg-yellow-50 p-3 rounded-full border border-yellow-100">
                                    <AwardIcon className="w-8 h-8 text-yellow-600" />
                                </div>
                                <div className="text-right">
                                    <span className="block text-xs text-slate-400 uppercase font-bold tracking-wider">Complété le</span>
                                    <span className="font-mono text-slate-600">{getCompletionDate(course, quizHistory)}</span>
                                </div>
                            </div>
                            
                            <h3 className="text-xl font-bold text-slate-800 mb-2">{course.title}</h3>
                            <p className="text-slate-500 text-sm mb-4">Instructeur: {course.instructor}</p>

                            {/* AI-generated personalized summary — optional, non-blocking */}
                            {certTexts[course.id] && (
                                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-4">
                                    <p className="text-sm text-indigo-800 leading-relaxed italic">
                                        "{certTexts[course.id]}"
                                    </p>
                                </div>
                            )}
                            
                            <div className="border-t border-slate-100 pt-4 flex gap-3">
                                <button 
                                    onClick={() => setSelectedCert(course)}
                                    className="flex-1 flex items-center justify-center gap-2 bg-slate-900 text-white py-2 rounded-lg font-medium hover:bg-slate-800 transition"
                                >
                                    <DownloadIcon className="w-4 h-4" />
                                    <span>Afficher / Télécharger</span>
                                </button>
                                <button
                                    onClick={() => handleGenerateCertText(course)}
                                    disabled={loadingCerts[course.id]}
                                    className="flex items-center justify-center gap-1.5 px-4 py-2 border border-slate-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 text-slate-600 transition disabled:opacity-50"
                                    title="Générer un résumé IA personnalisé"
                                >
                                    {loadingCerts[course.id] ? (
                                        <div className="w-4 h-4 border-2 border-indigo-400/30 border-t-indigo-500 rounded-full animate-spin" />
                                    ) : (
                                        <SparklesIcon className="w-4 h-4" />
                                    )}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                    <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <LockIcon className="w-10 h-10 text-slate-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800 mb-2">Pas encore de certificats</h2>
                    <p className="text-slate-500 max-w-md mx-auto mb-8">
                        Terminez un cours à 100% pour débloquer votre premier certificat professionnel.
                    </p>
                    <button className="text-indigo-600 font-bold hover:underline">Explorer les cours disponibles</button>
                </div>
            )}

            {selectedCert && (
                <CertificateModal
                    course={selectedCert}
                    user={user}
                    completionDate={getCompletionDate(selectedCert, quizHistory)}
                    onClose={() => setSelectedCert(null)}
                />
            )}
        </div>
    );
};

const Profile = ({ user, courses, onLogout }: { user: UserProfile, courses: Course[], onLogout?: () => void }) => {
    const completedCount = courses.filter(c => c.progress === 100).length;
    const inProgressCount = courses.filter(c => c.progress > 0 && c.progress < 100).length;
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
      setIsLoggingOut(true);
      await logoutUser();
      if (onLogout) {
        onLogout();
      }
      setIsLoggingOut(false);
    };

    return (
        <div className="p-8 max-w-7xl mx-auto ml-20 lg:ml-64 animate-fade-in">
            {/* Header Profile Card */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm mb-8 flex flex-col md:flex-row items-center gap-8">
                <div className="relative">
                    <div className="w-32 h-32 rounded-full p-1 bg-gradient-to-tr from-yellow-400 to-purple-600">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.name}`} alt="Profile" className="w-full h-full rounded-full border-4 border-white bg-slate-100" />
                    </div>
                    <div className="absolute bottom-0 right-0 bg-slate-900 text-white text-xs font-bold px-3 py-1 rounded-full border-2 border-white">
                        Lvl {user.level}
                    </div>
                </div>
                <div className="flex-1 text-center md:text-left">
                    <h1 className="text-3xl font-bold text-slate-800">{user.name}</h1>
                    <p className="text-slate-500 mb-4">Apprenant passionné • Membre depuis 2023</p>
                    <div className="flex flex-wrap justify-center md:justify-start gap-3">
                        {['Développement Web', 'Design UI', 'React'].map(tag => (
                            <span key={tag} className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-medium">
                                {tag}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="flex flex-col gap-6 text-center border-t md:border-t-0 md:border-l border-slate-100 pt-6 md:pt-0 md:pl-8">
                    <div className="flex gap-8">
                        <div>
                            <div className="text-2xl font-bold text-slate-800">{user.points}</div>
                            <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">Points</div>
                        </div>
                        <div>
                            <div className="text-2xl font-bold text-slate-800">{completedCount}</div>
                            <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">Certificats</div>
                        </div>
                        <div>
                            <div className="text-2xl font-bold text-slate-800">{inProgressCount}</div>
                            <div className="text-xs text-slate-400 uppercase font-bold tracking-wider">En cours</div>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition disabled:opacity-50 text-sm flex items-center justify-center gap-2"
                    >
                        {isLoggingOut ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                <span>Déconnexion...</span>
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                                <span>Se déconnecter</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Badges Section */}
                <div className="lg:col-span-2">
                    <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                        <TrophyIcon className="w-6 h-6 text-yellow-500" />
                        Badges & Récompenses
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {user.badges.map(badge => (
                            <div key={badge.id} className="bg-white p-4 rounded-xl border border-slate-100 flex flex-col items-center text-center hover:shadow-md transition group">
                                <div className="text-4xl mb-3 transform group-hover:scale-110 transition duration-300">{badge.icon}</div>
                                <h4 className="font-bold text-slate-800 mb-1">{badge.name}</h4>
                                <p className="text-xs text-slate-500">{badge.description}</p>
                            </div>
                        ))}
                        {/* Dynamic Locked Badges */}
                        {AVAILABLE_BADGES.filter(b => !user.badges.find(ub => ub.id === b.id)).map(badge => (
                            <div key={badge.id} className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col items-center text-center grayscale opacity-60">
                                <div className="text-4xl mb-3">{badge.icon}</div>
                                <h4 className="font-bold text-slate-400 mb-1">{badge.name}</h4>
                                <p className="text-xs text-slate-400">Verrouillé</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Activity Mockup */}
                <div className="bg-white rounded-2xl p-6 border border-slate-200 h-fit">
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <CalendarIcon className="w-5 h-5 text-indigo-500" />
                        Activité Récente
                    </h3>
                    <div className="space-y-6">
                        <div className="flex gap-4 relative pb-6 border-l-2 border-indigo-100 last:border-0 pl-4">
                            <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-indigo-500 border-2 border-white"></div>
                            <div>
                                <p className="text-sm font-bold text-slate-800">Quiz réussi : React Basics</p>
                                <p className="text-xs text-slate-500 mb-1">Aujourd'hui, 14:30</p>
                                <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-bold">+50 pts</span>
                            </div>
                        </div>
                        <div className="flex gap-4 relative pb-6 border-l-2 border-indigo-100 last:border-0 pl-4">
                            <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-slate-300 border-2 border-white"></div>
                            <div>
                                <p className="text-sm font-bold text-slate-800">Leçon terminée : SEO Intro</p>
                                <p className="text-xs text-slate-500">Hier</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- Course Player & Logic ---

const CoursePlayer = ({ 
  course, 
  onBack,
  onCompleteLesson,
  onUpdatePoints,
  quizHistory,
  onSaveQuizResult
}: { 
  course: Course, 
  onBack: () => void,
  onCompleteLesson: (courseId: string, lessonId: string) => void,
  onUpdatePoints: (pts: number) => void,
  quizHistory?: QuizHistoryEntry[],
  onSaveQuizResult?: (lessonId: string, score: number, difficulty: 'easy' | 'medium' | 'hard') => void
}) => {
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'content' | 'discussion' | 'live'>('content');
  const [isPlaying, setIsPlaying] = useState(false);
  
  // Quiz State
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizData, setQuizData] = useState<QuizQuestion[] | null>(null);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [currentDifficulty, setCurrentDifficulty] = useState<'easy' | 'medium' | 'hard'>('easy');
  
  // Comments State
  const [comments, setComments] = useState<Comment[]>(INITIAL_COMMENTS);
  const [newComment, setNewComment] = useState('');

  const currentModule = course.modules[currentModuleIndex];
  const currentLesson = currentModule?.lessons[currentLessonIndex];

  // Logic to handle lesson navigation
  const selectLesson = (mIndex: number, lIndex: number) => {
    setCurrentModuleIndex(mIndex);
    setCurrentLessonIndex(lIndex);
    setShowQuiz(false);
    setQuizData(null);
    setQuizScore(null);
    setIsPlaying(false);
    setActiveTab('content'); // Reset to content view on lesson change
  };

  const handleTakeQuiz = async () => {
    setQuizLoading(true);
    setShowQuiz(true);
    setActiveTab('content'); // Ensure we are on content tab
    // Adaptive difficulty — computed from past scores (pure logic, no AI)
    const difficulty = getDifficultyForLesson(currentLesson.id, quizHistory || []);
    setCurrentDifficulty(difficulty);
    try {
      const data = await generateAdaptiveQuiz(currentLesson.title, currentLesson.content, difficulty);
      if (data && data.questions) {
        setQuizData(data.questions);
      } else {
         // Fallback
         setQuizData([
           { id: 1, question: "Quelle est la principale caractéristique de ce sujet ?", options: ["Simplicité", "Complexité", "Rapidité"], correctAnswerIndex: 0 },
           { id: 2, question: "Pourquoi est-ce important ?", options: ["Raison X", "Raison Y", "Performance"], correctAnswerIndex: 2 }
         ]);
      }
    } catch (e) {
      console.error("Failed to gen quiz", e);
      setQuizData([
           { id: 1, question: "Quiz généré (Fallback). Question par défaut ?", options: ["Oui", "Non"], correctAnswerIndex: 0 }
       ]);
    } finally {
      setQuizLoading(false);
    }
  };

  const handleQuizSubmit = (score: number, total: number) => {
    const percentage = (score / total) * 100;
    setQuizScore(percentage);
    if (percentage >= 70) {
      onCompleteLesson(course.id, currentLesson.id);
    }
    // Record result and award points in a single atomic database save in the parent
    if (onSaveQuizResult) {
      onSaveQuizResult(currentLesson.id, percentage, currentDifficulty);
    }
  };

  const handlePostComment = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newComment.trim()) return;
      const comment: Comment = {
          id: Date.now().toString(),
          user: 'Moi',
          text: newComment,
          date: 'À l\'instant',
          likes: 0
      };
      setComments([comment, ...comments]);
      setNewComment('');
  };

  if (!currentLesson) return <div>Chargement...</div>;

  return (
    <div className="flex h-screen bg-slate-50 ml-20 lg:ml-64 overflow-hidden animate-fade-in">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-y-auto custom-scrollbar">
        {/* Top Bar */}
        <div className="h-16 bg-white border-b border-slate-200 flex items-center px-6 justify-between sticky top-0 z-10">
          <div className="flex items-center gap-4">
             <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition">
               <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
             </button>
             <h2 className="font-bold text-slate-800 truncate max-w-md">{course.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button 
                onClick={() => setActiveTab('live')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition ${
                    activeTab === 'live' 
                    ? 'bg-red-100 text-red-600' 
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
            >
                <VideoIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Live Class</span>
            </button>
          </div>
        </div>

        {/* Dynamic Player Area */}
        <div className="w-full bg-black aspect-video relative group flex items-center justify-center">
          {activeTab === 'live' ? (
              <div className="w-full h-full bg-slate-900 flex flex-col">
                  {/* Mock Zoom Interface */}
                  <div className="flex-1 grid grid-cols-3 gap-1 p-2">
                      {[1,2,3,4,5,6].map(i => (
                          <div key={i} className="bg-slate-800 rounded relative overflow-hidden">
                              <img src={`https://picsum.photos/seed/student${i}/300/200`} className="w-full h-full object-cover opacity-70" alt="student" />
                              <div className="absolute bottom-2 left-2 text-white text-xs font-medium bg-black/50 px-2 py-0.5 rounded">Étudiant {i}</div>
                          </div>
                      ))}
                  </div>
                  <div className="h-16 bg-slate-800 flex items-center justify-center gap-4 border-t border-slate-700">
                      <div className="p-3 bg-red-600 rounded-full text-white cursor-pointer hover:bg-red-700"><VideoIcon className="w-5 h-5" /></div>
                      <div className="p-3 bg-slate-700 rounded-full text-white cursor-pointer hover:bg-slate-600"><div className="w-5 h-5 border-2 border-white rounded-full" /></div>
                      <div className="p-3 bg-slate-700 rounded-full text-white cursor-pointer hover:bg-slate-600"><MessageSquareIcon className="w-5 h-5" /></div>
                  </div>
              </div>
          ) : isPlaying ? (
              <iframe 
                width="100%" 
                height="100%" 
                src={`https://www.youtube.com/embed/${getYouTubeId(currentLesson.videoUrl)}?autoplay=1`} 
                title="YouTube video player" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
                className="w-full h-full"
              ></iframe>
          ) : (
             <>
                <img src={`https://picsum.photos/seed/${currentLesson.id}/1280/720`} alt="Video Placeholder" className="w-full h-full object-cover opacity-60" />
                <div className="absolute inset-0 flex items-center justify-center">
                    <button 
                        onClick={() => setIsPlaying(true)}
                        className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center group-hover:scale-110 transition duration-300 shadow-2xl"
                    >
                        <PlayIcon className="w-8 h-8 text-white ml-1" />
                    </button>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent text-white pointer-events-none">
                    <h3 className="text-xl font-bold">{currentLesson.title}</h3>
                    <p className="text-sm opacity-80">{currentModule.title}</p>
                </div>
             </>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 px-8 bg-white">
            <button 
                onClick={() => setActiveTab('content')}
                className={`py-4 px-2 mr-6 font-semibold border-b-2 transition ${activeTab === 'content' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
                Leçon
            </button>
            <button 
                onClick={() => setActiveTab('discussion')}
                className={`py-4 px-2 mr-6 font-semibold border-b-2 transition flex items-center gap-2 ${activeTab === 'discussion' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
                Discussions <span className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full">{comments.length}</span>
            </button>
            <button 
                onClick={() => setActiveTab('live')}
                className={`py-4 px-2 mr-6 font-semibold border-b-2 transition ${activeTab === 'live' ? 'border-red-500 text-red-500' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
                Session Live
            </button>
        </div>

        {/* Tab Content */}
        <div className="p-8 max-w-4xl mx-auto w-full mb-20">
          {activeTab === 'content' && (
              showQuiz ? (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
                <div className="flex justify-between items-center mb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-800">Quiz: {currentLesson.title}</h2>
                      <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full mt-1.5 ${getDifficultyLabel(currentDifficulty).color}`}>
                        <ZapIcon className="w-3 h-3" />
                        {getDifficultyLabel(currentDifficulty).label}
                      </span>
                    </div>
                    <button onClick={() => setShowQuiz(false)} className="text-slate-400 hover:text-slate-600">Fermer</button>
                </div>

                {quizLoading ? (
                    <div className="flex flex-col items-center justify-center py-12">
                    <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                    <p className="text-indigo-600 font-medium animate-pulse">L'IA prépare vos questions...</p>
                    </div>
                ) : quizScore !== null ? (
                    <div className="text-center py-8">
                    <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-4 ${quizScore >= 70 ? 'bg-green-100' : 'bg-red-100'}`}>
                        {quizScore >= 70 ? <CheckCircleIcon className="w-10 h-10 text-green-600" /> : <span className="text-2xl">😕</span>}
                    </div>
                    <h3 className="text-2xl font-bold mb-2">{quizScore >= 70 ? 'Félicitations !' : 'Essayez encore'}</h3>
                    <p className="text-slate-500 mb-6">Vous avez obtenu un score de {Math.round(quizScore)}%</p>
                    {quizScore >= 70 && (
                        <div className="inline-flex items-center gap-2 bg-yellow-50 text-yellow-700 px-4 py-2 rounded-full font-bold mb-6">
                        <TrophyIcon className="w-5 h-5" />
                        +50 Points gagnés
                        </div>
                    )}
                    <button onClick={() => setShowQuiz(false)} className="bg-slate-900 text-white px-6 py-2 rounded-lg font-medium hover:bg-slate-800">
                        Retour à la leçon
                    </button>
                    </div>
                ) : (
                    <QuizComponent questions={quizData || []} onSubmit={handleQuizSubmit} />
                )}
                </div>
              ) : (
                <div className="animate-fade-in-up">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-2xl font-bold text-slate-800">À propos de cette leçon</h2>
                        <div className="flex items-center gap-3">
                            <LessonSummaryCard lessonTitle={currentLesson.title} lessonContent={currentLesson.content} />
                            <button 
                            onClick={handleTakeQuiz}
                            className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg font-bold hover:bg-indigo-700 transition shadow-lg shadow-indigo-200"
                            >
                            <SparklesIcon className="w-5 h-5" />
                            Passer le Quiz IA
                            </button>
                        </div>
                    </div>
                    <div className="prose prose-slate max-w-none text-slate-600 leading-relaxed bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                        <p className="text-lg">{currentLesson.content}</p>
                        <hr className="my-6 border-slate-100"/>
                        <p>
                        Dans cette section, nous explorons les concepts clés de manière interactive. 
                        Regardez la vidéo ci-dessus attentivement avant de tenter le quiz généré par notre intelligence artificielle.
                        Le système analysera le contenu de la leçon pour vous proposer des questions pertinentes.
                        </p>
                        <h3 className="text-lg font-bold text-slate-800 mt-6 mb-2">Points clés à retenir :</h3>
                        <ul className="list-disc pl-5 space-y-2">
                        <li>Compréhension fondamentale du sujet.</li>
                        <li>Application pratique des concepts.</li>
                        <li>Préparation pour le module suivant.</li>
                        </ul>
                    </div>
                </div>
              )
          )}

          {activeTab === 'discussion' && (
              <div className="max-w-2xl animate-fade-in-up">
                  <h3 className="text-xl font-bold text-slate-800 mb-6">Questions & Réponses</h3>
                  
                  <div className="mb-8 flex gap-4">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                          <UserIcon className="w-6 h-6 text-indigo-600" />
                      </div>
                      <form onSubmit={handlePostComment} className="flex-1">
                          <textarea 
                             className="w-full border border-slate-200 rounded-xl p-3 focus:ring-2 focus:ring-indigo-500 outline-none resize-none h-24 text-sm"
                             placeholder="Posez une question ou partagez votre avis..."
                             value={newComment}
                             onChange={(e) => setNewComment(e.target.value)}
                          />
                          <div className="flex justify-end mt-2">
                              <button type="submit" disabled={!newComment.trim()} className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-indigo-700 disabled:opacity-50">
                                  <SendIcon className="w-4 h-4" />
                                  Envoyer
                              </button>
                          </div>
                      </form>
                  </div>

                  <div className="space-y-6">
                      {comments.map(comment => (
                          <div key={comment.id} className="flex gap-4">
                              <div className="w-10 h-10 rounded-full bg-slate-200 flex-shrink-0">
                                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.user}`} alt="avatar" className="w-full h-full rounded-full" />
                              </div>
                              <div className="flex-1">
                                  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                                      <div className="flex justify-between items-start mb-2">
                                          <h4 className="font-bold text-slate-800">{comment.user}</h4>
                                          <span className="text-xs text-slate-400">{comment.date}</span>
                                      </div>
                                      <p className="text-slate-600 text-sm leading-relaxed">{comment.text}</p>
                                  </div>
                                  <div className="flex items-center gap-4 mt-2 px-2">
                                      <button className="text-xs font-bold text-slate-500 hover:text-indigo-600 flex items-center gap-1">
                                          <StarIcon className="w-3 h-3" /> {comment.likes} J'aime
                                      </button>
                                      <button className="text-xs font-bold text-slate-500 hover:text-indigo-600">Répondre</button>
                                  </div>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
          )}

          {activeTab === 'live' && (
              <div className="text-center py-10 animate-fade-in-up">
                  <div className="bg-red-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                      <VideoIcon className="w-8 h-8 text-red-500" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-800 mb-2">Session Live en cours</h2>
                  <p className="text-slate-500 mb-8 max-w-md mx-auto">Rejoignez l'instructeur et les autres étudiants pour une session de questions-réponses en direct.</p>
                  
                  <div className="max-w-md mx-auto bg-white p-6 rounded-xl border border-slate-200 text-left">
                      <h4 className="font-bold text-slate-800 mb-4">Prochaines sessions</h4>
                      <div className="space-y-3">
                          <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                              <CalendarIcon className="w-5 h-5 text-indigo-600" />
                              <div>
                                  <p className="font-bold text-sm">Q&A Hebdomadaire</p>
                                  <p className="text-xs text-slate-500">Demain, 14:00 - 15:00</p>
                              </div>
                              <button className="ml-auto text-xs bg-white border border-slate-200 px-3 py-1 rounded font-bold hover:bg-slate-50">S'inscrire</button>
                          </div>
                      </div>
                  </div>
              </div>
          )}
        </div>
      </div>

      {/* Sidebar Course Curriculum */}
      <div className="w-80 bg-white border-l border-slate-200 h-full flex flex-col shadow-xl z-20 hidden xl:flex">
         <div className="p-6 border-b border-slate-100">
            <h3 className="font-bold text-slate-800">Contenu du cours</h3>
            <div className="flex items-center gap-2 mt-2">
               <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                 <div className="h-full bg-green-500 rounded-full" style={{ width: `${course.progress}%` }}></div>
               </div>
               <span className="text-xs font-bold text-slate-500">{course.progress}%</span>
            </div>
         </div>
         
         <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {course.modules.map((module, mIdx) => (
              <div key={module.id}>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-2">{module.title}</h4>
                <div className="space-y-1">
                  {module.lessons.map((lesson, lIdx) => {
                    const isActive = mIdx === currentModuleIndex && lIdx === currentLessonIndex;
                    const isLocked = !lesson.completed && (lIdx > 0 && !module.lessons[lIdx - 1].completed) && false; // Unlock all for demo
                    
                    return (
                      <button
                        key={lesson.id}
                        onClick={() => selectLesson(mIdx, lIdx)}
                        className={`w-full flex items-start gap-3 p-3 rounded-xl text-left transition ${
                          isActive 
                            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200' 
                            : 'hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                         <div className={`mt-0.5 ${lesson.completed ? 'text-green-500' : isActive ? 'text-indigo-500' : 'text-slate-300'}`}>
                           {lesson.completed ? (
                             <CheckCircleIcon className="w-5 h-5" />
                           ) : isLocked ? (
                             <LockIcon className="w-4 h-4" />
                           ) : (
                             <div className="w-5 h-5 rounded-full border-2 border-current flex items-center justify-center">
                               <div className="w-2 h-2 rounded-full bg-current"></div>
                             </div>
                           )}
                         </div>
                         <div>
                           <p className={`text-sm font-semibold ${isActive ? 'text-indigo-900' : 'text-slate-700'}`}>{lesson.title}</p>
                           <p className="text-xs text-slate-400 mt-1">{lesson.duration}</p>
                         </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
         </div>
      </div>
      {/* AI Chat Tutor — fixed overlay, isolated component */}
      <AIChatTutor lessonTitle={currentLesson.title} lessonContent={currentLesson.content} />
    </div>
  );
};

const QuizComponent = ({ questions, onSubmit }: { questions: QuizQuestion[], onSubmit: (score: number, total: number) => void }) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const handleSelect = (qIdx: number, oIdx: number) => {
    setAnswers(prev => ({ ...prev, [qIdx]: oIdx }));
  };

  const handleSubmit = () => {
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctAnswerIndex) {
        correctCount++;
      }
    });
    onSubmit(correctCount, questions.length);
  };

  return (
    <div className="space-y-8">
      {questions.map((q, idx) => (
        <div key={idx} className="animate-fade-in-up" style={{ animationDelay: `${idx * 100}ms` }}>
          <p className="font-bold text-lg text-slate-800 mb-4">{idx + 1}. {q.question}</p>
          <div className="space-y-3">
            {q.options.map((opt, oIdx) => (
              <label 
                key={oIdx} 
                className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                  answers[idx] === oIdx 
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm' 
                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                }`}
              >
                <input 
                  type="radio" 
                  name={`q-${idx}`} 
                  className="w-4 h-4 text-indigo-600 focus:ring-indigo-500"
                  checked={answers[idx] === oIdx}
                  onChange={() => handleSelect(idx, oIdx)}
                />
                <span className="font-medium">{opt}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="pt-6 border-t border-slate-100 flex justify-end">
        <button 
          onClick={handleSubmit}
          disabled={Object.keys(answers).length < questions.length}
          className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-200 transition"
        >
          Valider les réponses
        </button>
      </div>
    </div>
  );
};

const GenerateCourseModal = ({ onClose, onGenerate }: { onClose: () => void, onGenerate: (topic: string) => void }) => {
  const [topic, setTopic] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setIsLoading(true);
    await onGenerate(topic);
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-scale-up">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2 text-indigo-600">
             <SparklesIcon className="w-6 h-6" />
             <h2 className="text-xl font-bold text-slate-900">Générateur IA</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-700 mb-2">Quel sujet voulez-vous apprendre ?</label>
            <input 
              type="text" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="ex: Cuisine italienne, Physique quantique, Jardinage..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition outline-none"
              autoFocus
            />
          </div>
          
          <button 
            type="submit" 
            disabled={isLoading || !topic}
            className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold py-3 rounded-xl shadow-lg hover:shadow-indigo-500/30 transition-all disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {isLoading ? (
               <>
                 <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                 <span>Génération du plan de cours...</span>
               </>
            ) : (
              <>
                <span>Créer le cours</span>
                <SparklesIcon className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
        <p className="text-xs text-center text-slate-400 mt-4">
          L'IA va structurer un cours complet avec modules et leçons pour vous.
        </p>
      </div>
    </div>
  );
};


// --- Main App Component ---

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [view, setView] = useState('dashboard');
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoadingUser, setIsLoadingUser] = useState(false);
  // Adaptive quiz engine — persists quiz results across lessons
  const [quizHistory, setQuizHistory] = useState<QuizHistoryEntry[]>([]);

  // Load user data from Supabase
  const loadUserData = async (userId: string, email: string, name: string, roleFromAuth?: 'student' | 'admin') => {
    try {
      setIsLoadingUser(true);
      
      // Fetch user profile from Supabase
      let { data: userProfile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error && error.code === 'PGRST116') {
        // Profile does not exist, create it dynamically
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert([
            {
              id: userId,
              points: 0,
              level: 1,
              badges: [],
              enrolled_courses: [],
              quiz_history: []
            }
          ])
          .select()
          .single();

        if (createError) {
          console.error('Error creating default profile:', createError);
        } else {
          userProfile = newProfile;
        }
      } else if (error) {
        console.error('Error loading profile:', error);
      }

      // Fetch courses from Supabase
      const dbCourses = await getCoursesWithDetails();
      const baseCourses = dbCourses && dbCourses.length > 0 ? dbCourses : INITIAL_COURSES;

      const history = userProfile?.quiz_history || [];
      
      // Reconstruct course progress based on user's quiz history (score >= 70%)
      const completedLessonIds = new Set<string>();
      history.forEach((h: any) => {
        if (h.score >= 70) {
          completedLessonIds.add(h.lessonId);
        }
      });

      const updatedCourses = baseCourses.map(c => {
        const newModules = c.modules.map(m => {
          const newLessons = m.lessons.map(l => {
            const isCompleted = completedLessonIds.has(l.id);
            return { ...l, completed: isCompleted };
          });
          return { ...m, lessons: newLessons };
        });

        // Recalculate progress
        let total = 0;
        let completed = 0;
        newModules.forEach(m => {
          m.lessons.forEach(l => {
            total++;
            if (l.completed) completed++;
          });
        });
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

        return {
          ...c,
          modules: newModules,
          progress
        };
      });

      const tempUserData: UserProfile = {
        name: name || email,
        points: userProfile?.points || 0,
        level: userProfile?.level || 1,
        role: email === 'admin' ? 'admin' : (userProfile?.role || roleFromAuth || 'student'),
        badges: userProfile?.badges || [],
        enrolledCourses: userProfile?.enrolled_courses || [],
        quizHistory: history
      };

      // Automatically sync/restore any badges that were earned but not saved
      const verifiedBadges = checkAndAwardBadges(
        tempUserData,
        updatedCourses,
        history,
        (title, msg) => addNotification(title, msg, 'award')
      );

      const userData: UserProfile = {
        ...tempUserData,
        badges: verifiedBadges
      };

      setUser(userData);
      setQuizHistory(history);
      setCourses(updatedCourses);

      // If new badges were unlocked/recovered, save them to Supabase
      const originalBadgesCount = userProfile?.badges?.length || 0;
      if (verifiedBadges.length > originalBadgesCount) {
        saveUserData(userData);
      }

      setIsLoadingUser(false);
      return userData;
    } catch (error) {
      console.error('Error loading user data:', error);
      setIsLoadingUser(false);
      
      // Fallback user data
      const fallbackUser: UserProfile = {
        name: name || email,
        points: 0,
        level: 1,
        role: email === 'admin' ? 'admin' : (roleFromAuth || 'student'),
        badges: [],
        enrolledCourses: [],
        quizHistory: []
      };
      setUser(fallbackUser);
      setQuizHistory([]);
      setCourses(INITIAL_COURSES);
      return fallbackUser;
    }
  };

  // Notification Helper
  const addNotification = (title: string, message: string, type: Notification['type']) => {
    const id = Date.now().toString();
    setNotifications(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  };

  // Save quiz result and points atomically to prevent Supabase update race conditions
  const handleSaveQuizResult = (lessonId: string, score: number, difficulty: 'easy' | 'medium' | 'hard') => {
    const pointsAwarded = score >= 70 ? 50 : 0;
    
    setQuizHistory(prev => {
      const updatedHistory = addQuizResult(prev, lessonId, score, difficulty);
      setUser(u => {
        if (!u) return u;
        
        const newPoints = u.points + pointsAwarded;
        const newLevel = Math.floor(newPoints / 500) + 1;
        const levelUp = newLevel > u.level;
        
        if (levelUp) {
          setTimeout(() => addNotification('Niveau Supérieur !', `Félicitations ! Vous avez atteint le niveau ${newLevel}.`, 'award'), 1000);
        }

        if (pointsAwarded > 0) {
          addNotification('Points gagnés', `+${pointsAwarded} points ajoutés à votre profil.`, 'success');
        }

        const tempUser = { 
          ...u, 
          points: newPoints, 
          level: newLevel
        };

        const updatedBadges = checkAndAwardBadges(
          tempUser,
          courses,
          updatedHistory,
          (title, msg) => addNotification(title, msg, 'award')
        );

        const updatedUser = { 
          ...tempUser, 
          badges: updatedBadges,
          quizHistory: updatedHistory 
        };
        saveUserData(updatedUser);
        return updatedUser;
      });
      return updatedHistory;
    });
  };

  // Helper to simulate course generation
  const handleGenerateCourse = async (topic: string) => {
    try {
      const structure = await generateCourseStructure(topic);
      
      const newCourse: Course = {
        id: `gen-${Date.now()}`,
        title: structure.title || topic,
        description: structure.description || `Cours généré sur ${topic}`,
        instructor: 'Gemini AI',
        thumbnail: `https://picsum.photos/seed/${encodeURIComponent(topic)}/400/225`,
        progress: 0,
        totalLessons: structure.modules.reduce((acc: number, m: any) => acc + m.lessons.length, 0),
        category: 'Généré par IA',
        modules: structure.modules.map((m: any, i: number) => ({
          id: `m-${i}`,
          title: m.title,
          lessons: m.lessons.map((l: any, j: number) => ({
            id: `l-${i}-${j}`,
            title: l.title,
            duration: l.duration,
            completed: false,
            content: l.content || "Contenu généré par l'IA...",
            videoUrl: l.videoUrl || 'bMknfKXIFA8' // Use AI generated video ID or safe React course fallback
          }))
        }))
      };

      setCourses(prev => [newCourse, ...prev]);
      setIsGeneratorOpen(false);
      addNotification('Cours créé !', `Le cours "${newCourse.title}" est prêt.`, 'success');
    } catch (error) {
      alert("Désolé, l'IA n'a pas pu générer le cours pour le moment. Vérifiez votre clé API.");
      setIsGeneratorOpen(false);
    }
  };

  // Helper function to handle course selection and auto-enrollment
  const handleSelectCourse = (course: Course) => {
    setSelectedCourse(course);
    
    // Enroll the user in the course if not already enrolled (only for logged-in students)
    if (user && user.role !== 'admin') {
      const isEnrolled = user.enrolledCourses?.includes(course.id);
      if (!isEnrolled) {
        setUser(prev => {
          if (!prev) return prev;
          const updatedUser = {
            ...prev,
            enrolledCourses: [...(prev.enrolledCourses || []), course.id]
          };
          saveUserData(updatedUser);
          return updatedUser;
        });
      }
    }
  };

  // Save user data to Supabase
  const saveUserData = async (userData: UserProfile) => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: authUser.id,
          points: userData.points,
          level: userData.level,
          badges: userData.badges || [],
          enrolled_courses: userData.enrolledCourses || [],
          quiz_history: userData.quizHistory || []
        }, { onConflict: 'id' });

      if (error) {
        console.error('Error saving user data:', error);
      }
    } catch (error) {
      console.error('Error in saveUserData:', error);
    }
  };

  const completeLesson = (courseId: string, lessonId: string) => {
    setCourses(prev => {
        const updatedCourses = prev.map(c => {
            if (c.id !== courseId) return c;

            const newModules = c.modules.map(m => ({
                ...m,
                lessons: m.lessons.map(l => l.id === lessonId ? { ...l, completed: true } : l)
            }));

            // Recalculate progress
            let total = 0;
            let completed = 0;
            newModules.forEach(m => {
                m.lessons.forEach(l => {
                total++;
                if (l.completed) completed++;
                });
            });
            
            const newProgress = Math.round((completed / total) * 100);
            
            // Check for Course Completion Badge (Certificated Expert)
            if (newProgress === 100 && c.progress < 100) {
                 setTimeout(() => {
                     addNotification('Cours Terminé !', `Félicitations, vous avez complété "${c.title}"`, 'success');
                 }, 500);
            }

            return {
                ...c,
                modules: newModules,
                progress: newProgress
            };
        });

        setUser(u => {
            if (!u) return u;
            const updatedBadges = checkAndAwardBadges(
              u,
              updatedCourses,
              quizHistory,
              (title, msg) => addNotification(title, msg, 'award')
            );
            const updatedUser = { ...u, badges: updatedBadges };
            saveUserData(updatedUser);
            return updatedUser;
        });

        return updatedCourses;
    });
  };

  const isAdmin = user?.role === 'admin';
  const activeView = view === 'admin' && !isAdmin ? 'dashboard' : view;

  if (!isAuthenticated || isLoadingUser || !user) {
    if (!isAuthenticated) {
      return <LoginPage onLogin={(name, email, userId, role) => {
          if (userId && email) {
            // Load actual user data from Supabase
            loadUserData(userId, email, name || '', role).then((loadedUser) => {
              addNotification('Connexion réussie', `Bienvenue ${name || email}!`, 'success');
              setIsAuthenticated(true);
              if (email === 'admin' || role === 'admin' || loadedUser?.role === 'admin') {
                setView('admin');
              }
            });
          } else {
            // Fallback (should not happen with new auth system)
            const fallbackUser: UserProfile = {
              name: name || 'Utilisateur',
              points: 0,
              level: 1,
              role: role || 'student',
              badges: [],
              enrolledCourses: []
            };
            setUser(fallbackUser);
            setIsAuthenticated(true);
          }
      }} />;
    }
    
    // Loading screen while fetching user data
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-indigo-600 font-medium">Chargement de votre profil...</p>
        </div>
      </div>
    );
  }

  if (activeView === 'admin' && isAdmin) {
    return <AdminDashboard onLogout={() => {
      setIsAuthenticated(false);
      setUser(null);
      setView('dashboard');
    }} />;
  }

  return (
    <div className="bg-slate-50 min-h-screen font-sans">
      <Sidebar activeView={activeView} setView={(v) => {
         setView(v);
         setSelectedCourse(null);
      }} isAdmin={isAdmin} />

      <ToastContainer notifications={notifications} onClose={(id) => setNotifications(prev => prev.filter(n => n.id !== id))} />

      {isGeneratorOpen && (
        <GenerateCourseModal 
          onClose={() => setIsGeneratorOpen(false)} 
          onGenerate={handleGenerateCourse} 
        />
      )}

      {selectedCourse ? (
        <CoursePlayer 
          course={selectedCourse} 
          onBack={() => setSelectedCourse(null)}
          onUpdatePoints={() => {}}
          onCompleteLesson={completeLesson}
          quizHistory={quizHistory}
          onSaveQuizResult={handleSaveQuizResult}
        />
      ) : activeView === 'dashboard' ? (
        <Dashboard 
          user={user} 
          courses={courses} 
          onSelectCourse={handleSelectCourse}
          onGenerateCourse={() => setIsGeneratorOpen(true)}
        />
      ) : activeView === 'explore' ? (
          <Explore courses={courses} onSelectCourse={handleSelectCourse} />
      ) : activeView === 'certificates' ? (
          <Certificates courses={courses} user={user} quizHistory={quizHistory} />
      ) : activeView === 'suivi' ? (
          <PersonalDashboard user={user} courses={courses} quizHistory={quizHistory} onSelectCourse={handleSelectCourse} />
      ) : activeView === 'profile' ? (
          <Profile user={user} courses={courses} onLogout={() => setIsAuthenticated(false)} />
      ) : null}
    </div>
  );
};

export default App;
