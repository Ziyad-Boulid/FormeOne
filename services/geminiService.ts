import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini
// Note: In a real production app, ensure API_KEY is handled securely.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const MODEL_NAME = 'gemini-2.5-flash';

export const generateCourseStructure = async (topic: string): Promise<any> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Crée une structure de cours complète sur le sujet : "${topic}".
      Le cours doit avoir 3 modules, et chaque module doit avoir 2 à 3 leçons.
      Pour chaque leçon, fournis un titre, une durée estimée (ex: "10 min") et un court résumé de contenu texte.`,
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
                        content: { type: Type.STRING, description: "Résumé détaillé du contenu de la leçon" }
                      }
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