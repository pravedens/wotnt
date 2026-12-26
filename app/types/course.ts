export interface CourseLessonVideo {
  platform: 'rutube'
  url: string | null
  can_view: boolean
  message: string | null
}

export interface CourseLesson {
  id: number;
  title: string;
  position: number;
  has_test: boolean;
  has_essay: boolean;
  teachers?: { id: number; name: string; avatar_url: string | null }[];
  hook?: string | null;
  content?: string | null;
  practice?: string | null;
  scriptures?: LessonScripture[];
  video?: CourseLessonVideo | null;
  test?: Test | null;
  is_completed: boolean;
  is_available: boolean;
}

export interface LessonScripture {
  id: number;
  book_id: number;
  book_name: string;
  chapter_id: number;
  verse_id: number;
  verse_to_id: number | null;
  reference: string | null;
  text: string | null;
  position: number;
}

export interface CourseTopic {
  id: number;
  title: string;
  position: number;
  lessons?: CourseLesson[];
}

export interface Course {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  status: string;
  topics_count: number;
  enrollment_status: "pending" | "approved" | "rejected" | "completed" | null;
  topics?: CourseTopic[];
}

export interface Test {
  id: number;
  type: "single" | "multiple" | "text";
  pass_score: number;
  questions?: TestQuestion[];
}

export interface TestQuestion {
  id: number;
  question: string;
  position: number;
  answers: { id: number; answer: string }[];
}
