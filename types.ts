export interface Lesson {
  id: string;
  title: string;
  duration: string;
  completed: boolean;
  content: string; // Markdown or text content
  videoUrl?: string; // Placeholder for YouTube ID
}

export interface Module {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  description: string;
  instructor: string;
  thumbnail: string;
  progress: number;
  totalLessons: number;
  category: string;
  modules: Module[];
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number;
}

export interface Badge {
  id: string;
  name: string;
  icon: string;
  description: string;
  earnedAt?: Date;
}

export interface UserProfile {
  name: string;
  points: number;
  level: number;
  badges: Badge[];
  enrolledCourses: string[]; // Course IDs
}

export interface Comment {
  id: string;
  user: string;
  text: string;
  date: string;
  likes: number;
}