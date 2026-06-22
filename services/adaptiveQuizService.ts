import { QuizHistoryEntry } from '../types';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

/**
 * Deterministically computes quiz difficulty based on past scores for a lesson.
 * No AI involved — pure math. Called BEFORE the Gemini quiz generation.
 *
 * Rules:
 *   - No history → easy
 *   - Avg score < 50%  → easy   (needs more basic reinforcement)
 *   - Avg score 50–79% → medium (intermediate challenge)
 *   - Avg score ≥ 80%  → hard   (push further)
 */
export const getDifficultyForLesson = (
  lessonId: string,
  history: QuizHistoryEntry[]
): QuizDifficulty => {
  const lessonHistory = history.filter(h => h.lessonId === lessonId);
  if (lessonHistory.length === 0) return 'easy';
  const avgScore =
    lessonHistory.reduce((sum, h) => sum + h.score, 0) / lessonHistory.length;
  if (avgScore >= 80) return 'hard';
  if (avgScore >= 50) return 'medium';
  return 'easy';
};

/**
 * Immutable helper — returns a new history array with the new result appended.
 * Does NOT mutate the original array.
 */
export const addQuizResult = (
  history: QuizHistoryEntry[],
  lessonId: string,
  score: number,
  difficulty: QuizDifficulty
): QuizHistoryEntry[] => {
  const entry: QuizHistoryEntry = {
    lessonId,
    score,
    difficulty,
    date: new Date().toISOString(),
  };
  return [...history, entry];
};

/**
 * Returns the global average quiz score across ALL lessons.
 * Returns 0 if no history yet.
 */
export const getGlobalAverageScore = (history: QuizHistoryEntry[]): number => {
  if (history.length === 0) return 0;
  return Math.round(
    history.reduce((sum, h) => sum + h.score, 0) / history.length
  );
};

/**
 * Returns a human-readable label and a Tailwind CSS class pair for a difficulty.
 */
export const getDifficultyLabel = (
  difficulty: QuizDifficulty
): { label: string; color: string } => {
  switch (difficulty) {
    case 'easy':
      return { label: 'Facile',    color: 'bg-green-100 text-green-700' };
    case 'medium':
      return { label: 'Moyen',     color: 'bg-yellow-100 text-yellow-700' };
    case 'hard':
      return { label: 'Difficile', color: 'bg-red-100 text-red-700' };
  }
};

export interface AnalysisResult {
  strengths: { lessonId: string; title: string; score: number }[];
  weaknesses: { lessonId: string; title: string; score: number }[];
}

/**
 * Deterministically analyzes student quiz performance.
 * Strengths are quiz scores >= 80%, weaknesses are quiz scores < 70%.
 */
export function analyzePerformance(
  courses: any[],
  quizHistory: QuizHistoryEntry[]
): AnalysisResult {
  const latestScores: Record<string, number> = {};
  
  quizHistory.forEach(entry => {
    latestScores[entry.lessonId] = entry.score;
  });

  const strengths: { lessonId: string; title: string; score: number }[] = [];
  const weaknesses: { lessonId: string; title: string; score: number }[] = [];

  courses.forEach(course => {
    course.modules.forEach((module: any) => {
      module.lessons.forEach((lesson: any) => {
        const score = latestScores[lesson.id];
        if (score !== undefined) {
          if (score >= 80) {
            strengths.push({ lessonId: lesson.id, title: lesson.title, score });
          } else if (score < 70) {
            weaknesses.push({ lessonId: lesson.id, title: lesson.title, score });
          }
        }
      });
    });
  });

  return { strengths, weaknesses };
}

export interface RevisionPriorityItem {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  priority: 'HAUTE' | 'MOYENNE' | 'BASSE';
  reason: string;
}

/**
 * Identifies lessons that need revision based on performance and completion.
 */
export function getRevisionPriorities(
  courses: any[],
  quizHistory: QuizHistoryEntry[]
): RevisionPriorityItem[] {
  const latestScores: Record<string, number> = {};
  quizHistory.forEach(entry => {
    latestScores[entry.lessonId] = entry.score;
  });

  const priorities: RevisionPriorityItem[] = [];

  courses.forEach(course => {
    course.modules.forEach((module: any) => {
      module.lessons.forEach((lesson: any) => {
        const score = latestScores[lesson.id];
        
        if (score !== undefined) {
          if (score < 70) {
            priorities.push({
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              courseTitle: course.title,
              priority: 'HAUTE',
              reason: `Dernier score faible (${Math.round(score)}%)`
            });
          } else if (score < 80) {
            priorities.push({
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              courseTitle: course.title,
              priority: 'MOYENNE',
              reason: `À consolider (${Math.round(score)}%)`
            });
          } else {
            priorities.push({
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              courseTitle: course.title,
              priority: 'BASSE',
              reason: `Maîtrisé (${Math.round(score)}%)`
            });
          }
        } else if (lesson.completed) {
          priorities.push({
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            courseTitle: course.title,
            priority: 'MOYENNE',
            reason: 'Complété (aucun quiz passé)'
          });
        }
      });
    });
  });

  const priorityWeight = { HAUTE: 3, MOYENNE: 2, BASSE: 1 };
  return priorities.sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);
}
