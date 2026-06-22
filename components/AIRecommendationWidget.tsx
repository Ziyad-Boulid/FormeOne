import React, { useState, useEffect } from 'react';
import { Course, UserProfile } from '../types';
import { explainCourseRecommendation } from '../services/geminiService';
import { SparklesIcon, BookOpenIcon } from './Icons';

interface AIRecommendationWidgetProps {
  user: UserProfile;
  courses: Course[];
  onSelectCourse: (course: Course) => void;
}

const AIRecommendationWidget: React.FC<AIRecommendationWidgetProps> = ({
  user,
  courses,
  onSelectCourse,
}) => {
  // Deterministic Step 1: Filter courses to recommend (in progress or not started)
  const recommendations = React.useMemo(() => {
    return courses
      .filter(c => c.progress < 100)
      .sort((a, b) => b.progress - a.progress) // prioritize in-progress first
      .slice(0, 2);
  }, [courses]);

  const [explanations, setExplanations] = useState<Record<string, string>>({});
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});

  const fetchExplanation = async (courseId: string, courseTitle: string) => {
    if (explanations[courseId]) return;
    setLoadingIds(prev => ({ ...prev, [courseId]: true }));
    try {
      const expl = await explainCourseRecommendation(courseTitle, user.level);
      setExplanations(prev => ({ ...prev, [courseId]: expl }));
    } catch (error) {
      console.error(error);
      setExplanations(prev => ({
        ...prev,
        [courseId]: "Ce cours s'aligne parfaitement avec vos objectifs d'apprentissage actuels.",
      }));
    } finally {
      setLoadingIds(prev => ({ ...prev, [courseId]: false }));
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
      <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2 text-lg">
        <BookOpenIcon className="w-5 h-5 text-indigo-500" />
        Recommandations de l'IA
      </h3>
      <p className="text-sm text-slate-500 mb-4">
        Parcours personnalisé basé sur votre niveau (Niveau {user.level}) et votre avancement.
      </p>

      {recommendations.length === 0 ? (
        <div className="text-center py-4 text-slate-400 text-sm">
          Vous avez terminé tous les cours disponibles ! Revenez plus tard pour de nouveaux contenus. 🎓
        </div>
      ) : (
        <div className="space-y-4">
          {recommendations.map(course => {
            const hasExplanation = !!explanations[course.id];
            const isLoading = !!loadingIds[course.id];

            return (
              <div
                key={course.id}
                className="border border-slate-100 rounded-xl p-4 bg-slate-50 hover:bg-slate-100/50 hover:border-slate-200 transition-all flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-bold text-slate-800 text-sm truncate">{course.title}</h4>
                    <span className="bg-indigo-55 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50">
                      {course.progress > 0 ? `${course.progress}% en cours` : 'Suggéré'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">{course.description}</p>
                  
                  {hasExplanation ? (
                    <div className="mt-2 text-xs text-indigo-700 bg-indigo-50/50 border border-indigo-100/50 p-2.5 rounded-lg leading-relaxed flex gap-1.5 items-start">
                      <SparklesIcon className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-indigo-500" />
                      <span>{explanations[course.id]}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => fetchExplanation(course.id, course.title)}
                      disabled={isLoading}
                      className="text-xs text-indigo-600 font-semibold hover:text-indigo-800 flex items-center gap-1 mt-1 transition disabled:opacity-60"
                    >
                      {isLoading ? (
                        <>
                          <div className="w-3 h-3 border border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin" />
                          <span>Analyse de pertinence...</span>
                        </>
                      ) : (
                        <>
                          <SparklesIcon className="w-3 h-3" />
                          <span>Pourquoi ce choix ?</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button
                  onClick={() => onSelectCourse(course)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-4 py-2 rounded-lg transition-all shadow-md shadow-indigo-100 flex-shrink-0"
                >
                  Ouvrir le cours
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AIRecommendationWidget;
