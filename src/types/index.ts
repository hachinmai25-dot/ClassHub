import type { Timestamp } from 'firebase/firestore'

export type UserRole = 'student' | 'professor'

export interface UserProfile {
  uid: string
  name: string
  email: string
  role: UserRole
  rollNumber?: string
  department: string
  photoURL?: string
  createdAt?: Timestamp | Date | string
}

export interface ClassRoom {
  id: string
  name: string
  subject: string
  description: string
  joinCode: string
  professorId: string
  professorName?: string
  createdAt?: Timestamp | Date | string
}

export interface EnrolledStudent {
  uid: string
  name: string
  email: string
  rollNumber: string
  department: string
  photoURL?: string
  joinCode: string
  joinedAt?: Timestamp | Date | string
}

export interface ClassNote {
  id: string
  title: string
  description: string
  fileUrl: string
  fileName: string
  filePath: string
  fileSize?: number
  fileType?: string
  uploadedBy: string
  uploadedAt?: Timestamp | Date | string
}

export interface Assignment {
  id: string
  title: string
  description: string
  dueDate: Timestamp | Date | string
  maxMarks: number
  attachmentUrl?: string
  attachmentName?: string
  attachmentPath?: string
  createdBy: string
  createdAt?: Timestamp | Date | string
}

export interface AssignmentSubmission {
  id: string
  studentId: string
  studentName: string
  studentEmail: string
  rollNumber?: string
  fileUrl?: string
  fileName?: string
  filePath?: string
  text?: string
  marks?: number | null
  feedback?: string
  submittedAt?: Timestamp | Date | string
  gradedAt?: Timestamp | Date | string
}

export interface QuizQuestion {
  id: string
  prompt: string
  options: [string, string, string, string]
  marks: number
}

export interface Quiz {
  id: string
  title: string
  description?: string
  timeLimit: number // in minutes
  startTime: Timestamp | Date | string
  endTime: Timestamp | Date | string
  totalMarks: number
  questions: QuizQuestion[]
  createdBy: string
  createdAt?: Timestamp | Date | string
}

export interface QuizAnswerKey {
  answers: Record<string, number>
  updatedAt?: Timestamp | Date | string
}

export interface QuizAttempt {
  id: string
  studentId: string
  studentName: string
  studentEmail: string
  rollNumber?: string
  answers: Record<string, number>
  score: number | null
  maxScore: number
  submittedAt?: Timestamp | Date | string
}
