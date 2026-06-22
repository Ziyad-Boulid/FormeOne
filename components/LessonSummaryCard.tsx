import React, { useState } from 'react';
import { generateLessonSummary } from '../services/geminiService';
import { SparklesIcon, XIcon } from './Icons';

interface LessonSummaryCardProps {
  lessonTitle: string;
  lessonContent: string;
}

const LessonSummaryCard: React.FC<LessonSummaryCardProps> = ({
  lessonTitle,
  lessonContent,
}) => {
  const [summary, setSummary] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const handleFetchSummary = async () => {
    setIsOpen(true);
    if (summary) return;
    setIsLoading(true);
    try {
      const res = await generateLessonSummary(lessonTitle, lessonContent);
      setSummary(res);
    } catch (error) {
      console.error(error);
      setSummary("Désolé, impossible de charger le résumé pour le moment.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block">
      <button
        onClick={handleFetchSummary}
        className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 text-indigo-700 px-5 py-2 rounded-lg font-bold hover:bg-indigo-100 transition shadow-sm"
      >
        <SparklesIcon className="w-5 h-5 text-indigo-600" />
        Résumé Rapide IA
      </button>

      {isOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 relative overflow-hidden animate-zoom-in">
            {/* Background elements */}
            <div className="absolute -right-10 -top-10 w-28 h-28 rounded-full bg-indigo-500/10 blur-xl pointer-events-none" />
            <div className="absolute -left-10 -bottom-10 w-28 h-28 rounded-full bg-violet-500/10 blur-xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                <h3 className="font-bold text-slate-800 flex items-center gap-2 text-md">
                  <SparklesIcon className="w-5 h-5 text-indigo-500" />
                  Résumé IA : {lessonTitle}
                </h3>
                <button
                  onClick={handleClose}
                  className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-3" />
                  <p className="text-sm text-indigo-600 font-semibold animate-pulse">
                    Simplification de la leçon...
                  </p>
                </div>
              ) : (
                <div className="prose prose-indigo max-w-none text-slate-650 leading-relaxed text-sm whitespace-pre-line bg-slate-50 p-4 rounded-xl border border-slate-100 mb-2">
                  {summary}
                </div>
              )}

              <p className="text-[10px] text-slate-400 text-center mt-3">
                Ce résumé est automatiquement généré à des fins de révision rapide.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LessonSummaryCard;
