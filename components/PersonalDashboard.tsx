import React, { useState, useMemo } from 'react';
import { UserProfile, Course, QuizHistoryEntry } from '../types';
import { explainPerformance } from '../services/geminiService';
import { getGlobalAverageScore, analyzePerformance } from '../services/adaptiveQuizService';
import RevisionPlanPanel from './RevisionPlanPanel';
import AIRecommendationWidget from './AIRecommendationWidget';
import {
  TrophyIcon,
  BookOpenIcon,
  AwardIcon,
  SparklesIcon,
  CheckCircleIcon,
  ZapIcon,
  TrendingUpIcon,
} from './Icons';

// ─── Props ───────────────────────────────────────────────────────────────────

interface PersonalDashboardProps {
  user: UserProfile;
  courses: Course[];
  quizHistory: QuizHistoryEntry[];
  onSelectCourse?: (course: Course) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

const PersonalDashboard: React.FC<PersonalDashboardProps> = ({
  user,
  courses,
  quizHistory,
  onSelectCourse,
}) => {
  const [activeTab, setActiveTab] = useState<'progress' | 'revision'>('progress');
  // AI coaching tip — optional enhancement; page works fine without it
  const [coachingTip, setCoachingTip] = useState<string | null>(null);
  const [isLoadingTip, setIsLoadingTip] = useState(false);

  // ── Computed stats (read-only aggregation, no AI) ───────────────────────
  const stats = useMemo(() => {
    let totalLessons = 0;
    let completedLessons = 0;
    let totalMinutes = 0;

    courses.forEach(course => {
      course.modules.forEach(module => {
        module.lessons.forEach(lesson => {
          totalLessons++;
          if (lesson.completed) {
            completedLessons++;
            const match = lesson.duration.match(/\d+/);
            if (match) totalMinutes += parseInt(match[0], 10);
          }
        });
      });
    });

    const completedCourses = courses.filter(c => c.progress === 100).length;
    const inProgressCourses = courses.filter(
      c => c.progress > 0 && c.progress < 100
    ).length;
    const avgScore = getGlobalAverageScore(quizHistory);
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

    return {
      totalLessons,
      completedLessons,
      completedCourses,
      inProgressCourses,
      avgScore,
      totalHours,
    };
  }, [courses, quizHistory]);

  // Deterministic Strengths & Weaknesses (Step 1)
  const performanceAnalysis = useMemo(() => {
    return analyzePerformance(courses, quizHistory);
  }, [courses, quizHistory]);

  // ── AI coaching tip handler ─────────────────────────────────────────────
  const handleGenerateTip = async () => {
    setIsLoadingTip(true);
    try {
      const strengthsTitles = performanceAnalysis.strengths.map(s => s.title);
      const weaknessesTitles = performanceAnalysis.weaknesses.map(w => w.title);
      const explanation = await explainPerformance(user.name, strengthsTitles, weaknessesTitles);
      setCoachingTip(explanation);
    } catch {
      setCoachingTip(
        'Continuez votre excellent travail ! Révisez régulièrement vos notions pour consolider vos compétences.'
      );
    } finally {
      setIsLoadingTip(false);
    }
  };

  // ── Stat card definitions ────────────────────────────────────────────────
  const statCards = [
    {
      label: 'Leçons Complétées',
      value: `${stats.completedLessons}/${stats.totalLessons}`,
      Icon: CheckCircleIcon,
      cardColor: 'bg-green-50 border-green-100',
      iconBg: 'bg-green-100',
      iconColor: 'text-green-600',
    },
    {
      label: 'Score Moyen Quiz',
      value: stats.avgScore > 0 ? `${stats.avgScore}%` : '—',
      Icon: ZapIcon,
      cardColor: 'bg-yellow-50 border-yellow-100',
      iconBg: 'bg-yellow-100',
      iconColor: 'text-yellow-600',
    },
    {
      label: 'Cours Terminés',
      value: String(stats.completedCourses),
      Icon: AwardIcon,
      cardColor: 'bg-purple-50 border-purple-100',
      iconBg: 'bg-purple-100',
      iconColor: 'text-purple-600',
    },
    {
      label: 'Heures Apprises',
      value: `${stats.totalHours}h`,
      Icon: BookOpenIcon,
      cardColor: 'bg-blue-50 border-blue-100',
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
  ];

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="p-8 max-w-7xl mx-auto ml-20 lg:ml-64 animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
          <TrendingUpIcon className="w-8 h-8 text-indigo-500" />
          Mon Suivi Personnel
        </h1>
        <p className="text-slate-500 mt-1">
          Votre progression et performances en un coup d'œil
        </p>
      </div>

      {/* ── Stat Cards ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {statCards.map((card, i) => (
          <div
            key={i}
            className={`bg-white rounded-2xl p-5 border ${card.cardColor} shadow-sm`}
          >
            <div
              className={`w-10 h-10 ${card.iconBg} rounded-xl flex items-center justify-center mb-3`}
            >
              <card.Icon className={`w-5 h-5 ${card.iconColor}`} />
            </div>
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-xs text-slate-500 font-medium mt-1">{card.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs Selector */}
      <div className="flex border-b border-slate-200 mb-8">
        <button
          onClick={() => setActiveTab('progress')}
          className={`py-3 px-6 font-semibold border-b-2 transition ${
            activeTab === 'progress'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Progression & Recommandations
        </button>
        <button
          onClick={() => setActiveTab('revision')}
          className={`py-3 px-6 font-semibold border-b-2 transition flex items-center gap-2 ${
            activeTab === 'revision'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Plan de Révision IA
          {performanceAnalysis.weaknesses.length > 0 && (
            <span className="bg-red-100 text-red-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {performanceAnalysis.weaknesses.length}
            </span>
          )}
        </button>
      </div>

      {/* ── Main Grid ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'progress' ? (
            <>
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-slate-800">Progression par cours</h2>

                {courses.length === 0 ? (
                  <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
                    <BookOpenIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">Aucun cours disponible pour le moment.</p>
                  </div>
                ) : (
                  courses.map(course => {
                    const lessonsDone = course.modules.reduce(
                      (acc, m) => acc + m.lessons.filter(l => l.completed).length,
                      0
                    );
                    const lessonsTotal = course.modules.reduce(
                      (acc, m) => acc + m.lessons.length,
                      0
                    );

                    const statusColor =
                      course.progress === 100
                        ? 'bg-green-100 text-green-700'
                        : course.progress > 0
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-slate-100 text-slate-500';

                    const statusLabel =
                      course.progress === 100
                        ? '✅ Terminé'
                        : course.progress > 0
                        ? '⏳ En cours'
                        : '⭕ Non commencé';

                    const barColor =
                      course.progress === 100 ? 'bg-green-500' : 'bg-indigo-500';

                    return (
                      <div
                        key={course.id}
                        className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm"
                      >
                        <div className="flex items-start gap-4">
                          <img
                            src={course.thumbnail}
                            alt={course.title}
                            className="w-14 h-14 rounded-xl object-cover flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <h3 className="font-bold text-slate-800 truncate">
                                {course.title}
                              </h3>
                              <span
                                className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${statusColor}`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mb-3">
                              {course.instructor} • {lessonsDone}/{lessonsTotal} leçons
                            </p>
                            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                                style={{ width: `${course.progress}%` }}
                              />
                            </div>
                            <p className="text-xs text-slate-400 mt-1.5">
                              {course.progress}% complété
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Course Recommendations Widget */}
              <AIRecommendationWidget user={user} courses={courses} onSelectCourse={onSelectCourse || (() => {})} />
            </>
          ) : (
            <RevisionPlanPanel userName={user.name} courses={courses} quizHistory={quizHistory} />
          )}
        </div>

        {/* ── Right Column ───────────────────────────────────────────────────── */}
        <div className="space-y-6">

          {/* Quiz Performance */}
          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <ZapIcon className="w-5 h-5 text-yellow-500" />
              Performances Quiz
            </h3>

            {quizHistory.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">
                Passez votre premier quiz pour voir vos statistiques ici.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Quiz passés</span>
                  <span className="font-bold text-slate-800">{quizHistory.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Score moyen</span>
                  <span
                    className={`font-bold ${
                      stats.avgScore >= 80
                        ? 'text-green-600'
                        : stats.avgScore >= 50
                        ? 'text-yellow-600'
                        : 'text-red-500'
                    }`}
                  >
                    {stats.avgScore}%
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Niveau adaptatif</span>
                  <span className="font-bold text-sm text-indigo-600">
                    {stats.avgScore >= 80
                      ? '🔴 Difficile'
                      : stats.avgScore >= 50
                      ? '🟡 Moyen'
                      : '🟢 Facile'}
                  </span>
                </div>

                {/* Recent quiz results */}
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-400 uppercase mb-2">
                    Derniers résultats
                  </p>
                  <div className="space-y-1.5">
                    {quizHistory
                      .slice(-5)
                      .reverse()
                      .map((entry, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <span className="text-xs text-slate-500 truncate max-w-[130px]">
                            Leçon {entry.lessonId}
                          </span>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              entry.score >= 80
                                ? 'bg-green-100 text-green-700'
                                : entry.score >= 50
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {Math.round(entry.score)}%
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* AI Coaching Tip — optional enhancement */}
          <div className="bg-gradient-to-br from-indigo-50 to-violet-50 rounded-2xl p-5 border border-indigo-100">
            <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
              <SparklesIcon className="w-5 h-5 text-indigo-500" />
              Coach IA Personnalisé
            </h3>

            {/* Deterministic Strengths & Weaknesses (TopicMastery) */}
            {(performanceAnalysis.strengths.length > 0 || performanceAnalysis.weaknesses.length > 0) && (
              <div className="mb-4 space-y-2 border-b border-indigo-100/60 pb-3">
                {performanceAnalysis.strengths.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Points Forts (Moteur)</span>
                    <div className="flex flex-wrap gap-1">
                      {performanceAnalysis.strengths.map(s => (
                        <span key={s.lessonId} className="text-[10px] bg-green-100 text-green-800 font-semibold px-2 py-0.5 rounded-md">
                          {s.title} ({Math.round(s.score)}%)
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {performanceAnalysis.weaknesses.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Lacunes détectées (Moteur)</span>
                    <div className="flex flex-wrap gap-1">
                      {performanceAnalysis.weaknesses.map(w => (
                        <span key={w.lessonId} className="text-[10px] bg-red-100 text-red-800 font-semibold px-2 py-0.5 rounded-md">
                          {w.title} ({Math.round(w.score)}%)
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {coachingTip ? (
              <p className="text-sm text-slate-700 leading-relaxed mb-3">
                {coachingTip}
              </p>
            ) : (
              <p className="text-sm text-slate-500 mb-4">
                Obtenez un conseil personnalisé basé sur votre progression.
              </p>
            )}
            <button
              onClick={handleGenerateTip}
              disabled={isLoadingTip}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-xl font-semibold text-sm hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {isLoadingTip ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Génération...</span>
                </>
              ) : (
                <>
                  <SparklesIcon className="w-4 h-4" />
                  <span>{coachingTip ? 'Nouveau conseil' : 'Obtenir un conseil'}</span>
                </>
              )}
            </button>
          </div>

          {/* Badges & Gamification */}
          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <TrophyIcon className="w-5 h-5 text-yellow-500" />
              Récompenses
            </h3>

            <div className="flex flex-wrap gap-2 mb-4">
              {user.badges.length > 0 ? (
                user.badges.map(badge => (
                  <div
                    key={badge.id}
                    className="flex items-center gap-1.5 bg-yellow-50 border border-yellow-200 px-3 py-1.5 rounded-full"
                    title={badge.description}
                  >
                    <span>{badge.icon}</span>
                    <span className="text-xs font-semibold text-yellow-800">
                      {badge.name}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-400">
                  Complétez des cours pour débloquer des badges !
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-100">
              {[
                { value: user.points, label: 'Points' },
                { value: `Niv. ${user.level}`, label: 'Niveau' },
                { value: user.badges.length, label: 'Badges' },
              ].map((item, i) => (
                <div key={i} className="text-center">
                  <p className="text-lg font-bold text-slate-800">{item.value}</p>
                  <p className="text-xs text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PersonalDashboard;
