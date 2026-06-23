import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini
// Note: In a real production app, ensure API_KEY is handled securely.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const MODEL_NAME = 'gemini-2.5-flash';

export const generateCourseStructure = async (topic: string, lessonCount?: number): Promise<any> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Crée une structure de cours complète sur le sujet : "${topic}".
      Le cours doit comporter 3 modules. En tout, le cours doit contenir exactement ${lessonCount || 6} leçons réparties de manière équilibrée sur ces 3 modules.
      Pour chaque leçon, fournis un titre, une durée estimée (ex: "10 min"), un court résumé de contenu texte (content), et un identifiant de vidéo YouTube éducative de 11 caractères (videoUrl) qui correspond de près au sujet (ex: 'bMknfKXIFA8' pour React, 'rfscVS0vtbw' pour Python, 'OXGznpKZ_sA' pour CSS, 'sByzHoiYFX0' pour le design, etc.). N'utilise que de vrais identifiants de tutoriels éducatifs populaires et libres d'intégration.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Titre accrocheur du cours" },
            description: { type: Type.STRING, description: "Description courte du cours" },
            modules: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  lessons: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        duration: { type: Type.STRING },
                        content: { type: Type.STRING, description: "Résumé détaillé du contenu de la leçon" },
                        videoUrl: { type: Type.STRING, description: "ID YouTube de 11 caractères pour une vidéo éducative pertinente" }
                      },
                      required: ["title", "duration", "content", "videoUrl"]
                    }
                  }
                }
              }
            }
          }
        }
      }
    });
    
    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Erreur lors de la génération du cours:", error);
    throw error;
  }
};

export const generateQuizForLesson = async (lessonTitle: string, context: string): Promise<any> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Génère un quiz de 3 questions à choix multiple pour une leçon intitulée "${lessonTitle}". 
      Contexte de la leçon: "${context}".`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctAnswerIndex: { type: Type.INTEGER, description: "Index 0-based de la bonne réponse" }
                }
              }
            }
          }
        }
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Erreur lors de la génération du quiz:", error);
    throw error;
  }
};

// ─── NEW AI FEATURE FUNCTIONS ────────────────────────────────────────────────
// All calls are isolated here. UI components call these functions only.
// Every function has a try/catch with a safe fallback — the app never crashes.

/**
 * Generates a quiz whose difficulty is adapted based on past performance.
 * Difficulty is determined externally by adaptiveQuizService.ts (pure logic).
 */
export const generateAdaptiveQuiz = async (
  lessonTitle: string,
  context: string,
  difficulty: 'easy' | 'medium' | 'hard'
): Promise<any> => {
  const instructions = {
    easy:   'Questions simples et directes pour vérifier la compréhension de base. Évitez les pièges.',
    medium: 'Questions de niveau intermédiaire. Les options incorrectes doivent être plausibles.',
    hard:   'Questions avancées et nuancées. Requiert une compréhension approfondie et une capacité d\'analyse critique.',
  };

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Génère un quiz de 3 questions à choix multiple pour la leçon "${lessonTitle}".
Contexte: "${context}".
Niveau de difficulté: ${difficulty.toUpperCase()}. ${instructions[difficulty]}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctAnswerIndex: { type: Type.INTEGER }
                }
              }
            }
          }
        }
      }
    });
    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Erreur quiz adaptatif:", error);
    throw error;
  }
};

/**
 * AI Chat Tutor — answers learner questions scoped to the current lesson.
 * History is passed as a flat array; last 6 messages are used for context.
 * Returns a safe fallback string on any API error (never throws).
 */
export const chatWithTutor = async (
  lessonTitle: string,
  lessonContent: string,
  history: { role: 'user' | 'model'; text: string }[],
  userMessage: string
): Promise<string> => {
  try {
    const historyText = history
      .slice(-6)
      .map(m => `${m.role === 'user' ? 'Étudiant' : 'Tuteur IA'}: ${m.text}`)
      .join('\n');

    const prompt = `Tu es un tuteur IA expert, bienveillant et pédagogue. Tu réponds UNIQUEMENT aux questions liées au contenu de la leçon suivante. Réponds en français, de manière concise (2-4 phrases).

Leçon : "${lessonTitle}"
Contenu : "${lessonContent}"
${historyText ? `\nHistorique récent:\n${historyText}` : ''}

Étudiant: ${userMessage}
Tuteur IA:`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
    });
    return response.text?.trim() || "Je n'ai pas pu générer une réponse. Veuillez réessayer.";
  } catch (error) {
    console.error("Erreur tuteur IA:", error);
    return "Je rencontre un problème technique. Veuillez réessayer dans un moment.";
  }
};

/**
 * Generates a personalized certificate summary paragraph.
 * Returns a generic fallback if the API fails — certificate page never breaks.
 */
export const generateCertificateText = async (
  userName: string,
  courseTitle: string,
  instructor: string,
  quizAvg: number
): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Génère 2-3 phrases personnalisées pour le certificat de complétion de ${userName} pour le cours "${courseTitle}" enseigné par ${instructor}. Score moyen aux quiz : ${quizAvg}%. Le texte doit être professionnel, valorisant et motivant. Réponds uniquement avec le texte du certificat, sans titre ni formatage.`,
    });
    return (
      response.text?.trim() ||
      `${userName} a brillamment complété le cours "${courseTitle}" et maîtrise désormais l'ensemble des compétences enseignées par ${instructor}.`
    );
  } catch (error) {
    console.error("Erreur certificat IA:", error);
    return `${userName} a brillamment complété le cours "${courseTitle}" et maîtrise désormais l'ensemble des compétences enseignées par ${instructor}.`;
  }
};

/**
 * Generates a personalised AI coaching tip based on the learner's stats.
 * Optional feature — returns a safe fallback on any API error (never throws).
 */
export const generateProgressCoaching = async (
  userName: string,
  stats: { completedLessons: number; avgScore: number; coursesInProgress: number }
): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Tu es un coach d'apprentissage personnel. Génère un message de coaching motivant et personnalisé (3-4 phrases) pour ${userName} basé sur ces statistiques : ${stats.completedLessons} leçons complétées, score moyen aux quiz de ${stats.avgScore}%, ${stats.coursesInProgress} cours en cours. Inclus un conseil concret et actionnable. Réponds en français.`,
    });
    return (
      response.text?.trim() ||
      `Excellente progression ${userName} ! Continuez sur cette lancée et vous atteindrez vos objectifs.`
    );
  } catch (error) {
    console.error("Erreur coaching IA:", error);
    return `Excellente progression ${userName} ! Continuez sur cette lancée et vous atteindrez vos objectifs.`;
  }
};

/**
 * Generates a simplified summary of a lesson based on its content.
 * Highlight core concepts and key takeaways in bullet points.
 */
export const generateLessonSummary = async (
  lessonTitle: string,
  lessonContent: string
): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Génère un résumé court et simplifié (3-4 puces) pour la leçon "${lessonTitle}".
Contenu de la leçon : "${lessonContent}"
Focalise sur les notions essentielles et utilise un ton clair et direct. Réponds uniquement avec les puces en français, sans introduction ni conclusion.`,
    });
    return response.text?.trim() || "Aucun résumé disponible pour le moment.";
  } catch (error) {
    console.error("Erreur résumé de cours:", error);
    return "Désolé, nous n'avons pas pu générer le résumé. Veuillez réessayer.";
  }
};

/**
 * AI Explainer for user strengths and weaknesses identified by the engine.
 */
export const explainPerformance = async (
  userName: string,
  strengths: string[],
  weaknesses: string[]
): Promise<string> => {
  try {
    const strengthsText = strengths.length > 0 ? strengths.join(", ") : "Aucun thème identifié pour le moment";
    const weaknessesText = weaknesses.length > 0 ? weaknesses.join(", ") : "Aucune lacune majeure détectée";
    
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Tu es un tuteur pédagogique personnel. Explique de manière encourageante et constructive les résultats de l'apprenant ${userName}.
Points forts détectés par le système (scores élevés aux quiz) : ${strengthsText}
Points faibles détectés par le système (scores faibles aux quiz) : ${weaknessesText}

Explique pourquoi la maîtrise des points forts est utile et propose une stratégie constructive pour surmonter les points faibles. Fais court (3-4 phrases en français).`,
    });
    return response.text?.trim() || "Continuez à travailler régulièrement pour voir votre analyse de performance.";
  } catch (error) {
    console.error("Erreur explication performances:", error);
    return "L'IA n'est pas disponible pour le moment pour analyser vos performances.";
  }
};

/**
 * Formats a list of priority review topics into a structured weekly schedule.
 */
export const formatRevisionPlanCalendar = async (
  userName: string,
  priorities: { lessonTitle: string; priority: string; reason: string }[]
): Promise<string> => {
  try {
    if (priorities.length === 0) {
      return "Vous n'avez aucun cours à réviser pour le moment ! Félicitations.";
    }

    const priorityList = priorities
      .map(p => `- ${p.lessonTitle} (Priorité: ${p.priority}, Raison: ${p.reason})`)
      .join("\n");

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Voici la liste des leçons à réviser en priorité pour ${userName}, générée de manière déterministe :
${priorityList}

Organise uniquement ces leçons sous forme d'un calendrier de révision hebdomadaire simple (ex: Lundi, Mercredi, Vendredi).
Ne crée aucune nouvelle leçon ou sujet en dehors de ceux fournis.
Propose des actions concrètes (ex: relire le résumé, refaire le quiz). Réponds en français de manière concise.`,
    });
    return response.text?.trim() || "Plan de révision hebdomadaire non disponible.";
  } catch (error) {
    console.error("Erreur calendrier de révision:", error);
    return "Impossible de générer le calendrier de révision pour le moment.";
  }
};

/**
 * Generates an explanation for a deterministic course recommendation.
 */
export const explainCourseRecommendation = async (
  courseTitle: string,
  userLevel: number
): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Génère une explication de 1 à 2 phrases pour recommander le cours "${courseTitle}" à un utilisateur de niveau ${userLevel}. Explique pourquoi ce cours s'intègre parfaitement dans son parcours et comment il peut l'aider à monter en compétences. Réponds en français.`,
    });
    return response.text?.trim() || "Ce cours correspond à votre niveau et vous aidera à progresser dans votre parcours.";
  } catch (error) {
    console.error("Erreur recommandation de cours:", error);
    return "Ce cours correspond à votre profil d'apprentissage actuel.";
  }
};
