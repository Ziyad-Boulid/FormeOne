import React, { useState } from 'react';
import { Course, QuizHistoryEntry } from '../types';
import { getRevisionPriorities, RevisionPriorityItem } from '../services/adaptiveQuizService';
import { formatRevisionPlanCalendar } from '../services/geminiService';
import { SparklesIcon, ZapIcon, CheckIcon } from './Icons';

interface RevisionPlanPanelProps {
  userName: string;
  courses: Course[];
  quizHistory: QuizHistoryEntry[];
}

const RevisionPlanPanel: React.FC<RevisionPlanPanelProps> = ({
  userName,
  courses,
  quizHistory,
}) => {
  // Get deterministic priorities
  const priorities = getRevisionPriorities(courses, quizHistory);
  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>({});
  const [calendarPlan, setCalendarPlan] = useState<string | null>(null);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState(false);

  const handleToggleComplete = (lessonId: string) => {
    setCompletedLessons(prev => ({
      ...prev,
      [lessonId]: !prev[lessonId],
    }));
  };

  const handleGenerateCalendar = async () => {
    setIsLoadingCalendar(true);
    try {
      // Map deterministic priorities to a format the AI can schedule
      const AIInput = priorities.slice(0, 5).map(p => ({
        lessonTitle: p.lessonTitle,
        priority: p.priority,
        reason: p.reason,
      }));
      
      const plan = await formatRevisionPlanCalendar(userName, AIInput);
      setCalendarPlan(plan);
    } catch (error) {
      console.error(error);
      setCalendarPlan("Erreur lors de la génération de votre calendrier. Veuillez réessayer.");
    } finally {
      setIsLoadingCalendar(false);
    }
  };

  const getPriorityStyle = (priority: 'HAUTE' | 'MOYENNE' | 'BASSE') => {
    switch (priority) {
      case 'HAUTE':
        return 'bg-red-50 border-red-200 text-red-700';
      case 'MOYENNE':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'BASSE':
        return 'bg-green-50 border-green-200 text-green-700';
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2 text-lg">
          <ZapIcon className="w-5 h-5 text-indigo-500" />
          Plan de Révision Hybride
        </h3>
        <p className="text-sm text-slate-500 mb-4">
          Le moteur d'apprentissage identifie vos lacunes réelles. L'IA les organise ensuite dans un calendrier optimal.
        </p>

        {priorities.length === 0 ? (
          <div className="text-center py-6 text-slate-400 text-sm">
            Aucune leçon à réviser actuellement. Vos scores sont excellents ! 🎉
          </div>
        ) : (
          <div className="space-y-3">
            {priorities.map((item) => {
              const isDone = !!completedLessons[item.lessonId];
              return (
                <div
                  key={item.lessonId}
                  className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                    isDone ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-white border-slate-100 hover:shadow-md'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => handleToggleComplete(item.lessonId)}
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${
                        isDone
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'border-slate-300 hover:border-indigo-500'
                      }`}
                    >
                      {isDone && <CheckIcon className="w-4 h-4" />}
                    </button>
                    <div className="min-w-0">
                      <p className={`font-semibold text-sm text-slate-800 ${isDone ? 'line-through text-slate-400' : ''}`}>
                        {item.lessonTitle}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {item.courseTitle} • {item.reason}
                      </p>
                    </div>
                  </div>

                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border flex-shrink-0 ${getPriorityStyle(item.priority)}`}>
                    {item.priority}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {priorities.length > 0 && (
        <div className="bg-gradient-to-br from-indigo-900 to-violet-950 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="font-bold text-lg mb-2 flex items-center gap-2">
              <SparklesIcon className="w-5 h-5 text-indigo-300 animate-pulse" />
              Calendrier Hebdomadaire par l'IA
            </h3>
            <p className="text-indigo-200 text-sm mb-4 leading-relaxed">
              L'IA va planifier des créneaux horaires d'étude pour vos leçons prioritaires ci-dessus.
            </p>

            {calendarPlan ? (
              <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/10 text-sm leading-relaxed whitespace-pre-line text-indigo-50 animate-fade-in">
                {calendarPlan}
              </div>
            ) : (
              <button
                onClick={handleGenerateCalendar}
                disabled={isLoadingCalendar}
                className="bg-white text-indigo-950 font-bold px-5 py-3 rounded-xl hover:bg-indigo-50 transition flex items-center gap-2 shadow-lg disabled:opacity-75"
              >
                {isLoadingCalendar ? (
                  <>
                    <div className="w-4 h-4 border-2 border-indigo-950/30 border-t-indigo-950 rounded-full animate-spin" />
                    <span>Calcul du planning...</span>
                  </>
                ) : (
                  <>
                    <SparklesIcon className="w-4 h-4 text-indigo-600" />
                    <span>Générer mon calendrier IA</span>
                  </>
                )}
              </button>
            )}
          </div>
          <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 w-48 h-48 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
        </div>
      )}
    </div>
  );
};

export default RevisionPlanPanel;
