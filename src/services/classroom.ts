import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { db, storage } from '@/lib/firebase'
import { generateJoinCode } from '@/lib/utils'
import type {
  Assignment,
  AssignmentSubmission,
  ClassNote,
  ClassRoom,
  EnrolledStudent,
  Quiz,
  QuizAnswerKey,
  QuizAttempt,
  QuizQuestion,
  UserProfile,
} from '@/types'

// ============================================================================
// CLASSES
// ============================================================================

export async function createClass(params: {
  name: string
  subject: string
  description: string
  professor: UserProfile
}): Promise<ClassRoom> {
  let joinCode = ''
  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateJoinCode(6)
    const existing = await getDoc(doc(db, 'joinCodes', candidate))
    if (!existing.exists()) {
      joinCode = candidate
      break
    }
  }
  if (!joinCode) {
    throw new Error('Could not generate a unique join code. Please try again.')
  }

  const classRef = doc(collection(db, 'classes'))
  const batch = writeBatch(db)
  const classData = {
    name: params.name.trim(),
    subject: params.subject.trim(),
    description: params.description.trim(),
    joinCode,
    professorId: params.professor.uid,
    professorName: params.professor.name,
    createdAt: serverTimestamp(),
  }

  batch.set(classRef, classData)
  batch.set(doc(db, 'joinCodes', joinCode), {
    classId: classRef.id,
    professorId: params.professor.uid,
    createdAt: serverTimestamp(),
  })

  await batch.commit()
  return {
    id: classRef.id,
    ...classData,
    createdAt: new Date(),
  }
}

export async function updateClass(
  classId: string,
  updates: { name: string; subject: string; description: string },
): Promise<void> {
  await updateDoc(doc(db, 'classes', classId), {
    name: updates.name.trim(),
    subject: updates.subject.trim(),
    description: updates.description.trim(),
  })
}

export async function deleteClass(classRoom: ClassRoom): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'classes', classRoom.id))
  batch.delete(doc(db, 'joinCodes', classRoom.joinCode))
  await batch.commit()
}

export async function getProfessorClasses(professorId: string): Promise<ClassRoom[]> {
  const q = query(collection(db, 'classes'), where('professorId', '==', professorId))
  const snap = await getDocs(q)
  const classes = snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ClassRoom, 'id'>),
  }))
  return classes.sort((a, b) => {
    const aTime = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt ? (a.createdAt as Timestamp).toMillis() : 0
    const bTime = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt ? (b.createdAt as Timestamp).toMillis() : 0
    return bTime - aTime
  })
}

export async function joinClassByCode(codeInput: string, student: UserProfile): Promise<ClassRoom> {
  const code = codeInput.trim().toUpperCase()
  if (code.length !== 6) {
    throw new Error('Join code must be 6 characters.')
  }

  const codeSnap = await getDoc(doc(db, 'joinCodes', code))
  if (!codeSnap.exists()) {
    throw new Error('No class found with that join code.')
  }

  const { classId } = codeSnap.data() as { classId: string }
  const enrollmentRef = doc(db, 'classes', classId, 'students', student.uid)
  const existing = await getDoc(enrollmentRef)
  if (existing.exists()) {
    throw new Error('You are already enrolled in this class.')
  }

  const batch = writeBatch(db)
  batch.set(enrollmentRef, {
    uid: student.uid,
    name: student.name,
    email: student.email,
    rollNumber: student.rollNumber ?? '',
    department: student.department,
    photoURL: student.photoURL ?? '',
    joinCode: code,
    joinedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'users', student.uid, 'enrollments', classId), {
    classId,
    joinCode: code,
    joinedAt: serverTimestamp(),
  })
  await batch.commit()

  const classSnap = await getDoc(doc(db, 'classes', classId))
  if (!classSnap.exists()) {
    throw new Error('Class no longer exists.')
  }
  return { id: classSnap.id, ...(classSnap.data() as Omit<ClassRoom, 'id'>) }
}

export async function getStudentClasses(studentId: string): Promise<ClassRoom[]> {
  const enrollSnap = await getDocs(collection(db, 'users', studentId, 'enrollments'))
  if (enrollSnap.empty) return []

  const results = await Promise.all(
    enrollSnap.docs.map(async (d) => {
      try {
        const classSnap = await getDoc(doc(db, 'classes', d.id))
        if (!classSnap.exists()) return null
        return { id: classSnap.id, ...(classSnap.data() as Omit<ClassRoom, 'id'>) }
      } catch {
        return null
      }
    }),
  )

  return results.filter((c): c is ClassRoom => c !== null)
}

export async function syncStudentEnrollmentProfiles(student: UserProfile): Promise<void> {
  const enrollSnap = await getDocs(collection(db, 'users', student.uid, 'enrollments'))
  await Promise.all(
    enrollSnap.docs.map((d) =>
      updateDoc(doc(db, 'classes', d.id, 'students', student.uid), {
        name: student.name,
        rollNumber: student.rollNumber ?? '',
        department: student.department,
        photoURL: student.photoURL ?? '',
      }).catch(() => undefined),
    ),
  )
}

export async function getClassStudents(classId: string): Promise<EnrolledStudent[]> {
  const snap = await getDocs(collection(db, 'classes', classId, 'students'))
  return snap.docs.map((d) => ({
    uid: d.id,
    ...(d.data() as Omit<EnrolledStudent, 'uid'>),
  }))
}

// ============================================================================
// NOTES
// ============================================================================

export async function getClassNotes(classId: string): Promise<ClassNote[]> {
  const q = query(collection(db, 'classes', classId, 'notes'), orderBy('uploadedAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassNote, 'id'>) }))
}

export async function uploadClassNote(params: {
  classId: string
  title: string
  description: string
  file: File
  uploadedBy: string
}): Promise<ClassNote> {
  const noteRef = doc(collection(db, 'classes', params.classId, 'notes'))
  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `classes/${params.classId}/notes/${noteRef.id}_${safeName}`
  const storageRef = ref(storage, filePath)
  await uploadBytes(storageRef, params.file)
  const fileUrl = await getDownloadURL(storageRef)

  const noteData = {
    title: params.title.trim(),
    description: params.description.trim(),
    fileUrl,
    fileName: params.file.name,
    filePath,
    fileSize: params.file.size,
    fileType: params.file.type,
    uploadedBy: params.uploadedBy,
    uploadedAt: serverTimestamp(),
  }

  await setDoc(noteRef, noteData)
  return { id: noteRef.id, ...noteData, uploadedAt: new Date() }
}

export async function updateClassNote(params: {
  classId: string
  noteId: string
  title: string
  description: string
  newFile?: File | null
  oldFilePath?: string
}): Promise<void> {
  const updates: Record<string, unknown> = {
    title: params.title.trim(),
    description: params.description.trim(),
  }

  if (params.newFile) {
    const safeName = params.newFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const newPath = `classes/${params.classId}/notes/${params.noteId}_${safeName}`
    const storageRef = ref(storage, newPath)
    await uploadBytes(storageRef, params.newFile)
    updates.fileUrl = await getDownloadURL(storageRef)
    updates.fileName = params.newFile.name
    updates.filePath = newPath
    updates.fileSize = params.newFile.size
    updates.fileType = params.newFile.type

    if (params.oldFilePath) {
      await deleteObject(ref(storage, params.oldFilePath)).catch(() => undefined)
    }
  }

  await updateDoc(doc(db, 'classes', params.classId, 'notes', params.noteId), updates)
}

export async function deleteClassNote(classId: string, note: ClassNote): Promise<void> {
  await deleteDoc(doc(db, 'classes', classId, 'notes', note.id))
  if (note.filePath) {
    await deleteObject(ref(storage, note.filePath)).catch(() => undefined)
  }
}

// ============================================================================
// ASSIGNMENTS & SUBMISSIONS
// ============================================================================

export async function getClassAssignments(classId: string): Promise<Assignment[]> {
  const q = query(collection(db, 'classes', classId, 'assignments'), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }))
}

export async function createAssignment(params: {
  classId: string
  title: string
  description: string
  dueDate: Date
  maxMarks: number
  attachment?: File | null
  createdBy: string
}): Promise<Assignment> {
  const assignmentRef = doc(collection(db, 'classes', params.classId, 'assignments'))
  let attachmentUrl = ''
  let attachmentName = ''
  let attachmentPath = ''

  if (params.attachment) {
    const safeName = params.attachment.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    attachmentPath = `classes/${params.classId}/assignments/${assignmentRef.id}/${safeName}`
    const storageRef = ref(storage, attachmentPath)
    await uploadBytes(storageRef, params.attachment)
    attachmentUrl = await getDownloadURL(storageRef)
    attachmentName = params.attachment.name
  }

  const data = {
    title: params.title.trim(),
    description: params.description.trim(),
    dueDate: Timestamp.fromDate(params.dueDate),
    maxMarks: params.maxMarks,
    attachmentUrl,
    attachmentName,
    attachmentPath,
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
  }

  await setDoc(assignmentRef, data)
  return { id: assignmentRef.id, ...data, createdAt: new Date() }
}

export async function deleteAssignment(classId: string, assignment: Assignment): Promise<void> {
  await deleteDoc(doc(db, 'classes', classId, 'assignments', assignment.id))
  if (assignment.attachmentPath) {
    await deleteObject(ref(storage, assignment.attachmentPath)).catch(() => undefined)
  }
}

export async function getStudentSubmission(
  classId: string,
  assignmentId: string,
  studentId: string,
): Promise<AssignmentSubmission | null> {
  const snap = await getDoc(
    doc(db, 'classes', classId, 'assignments', assignmentId, 'submissions', studentId),
  )
  if (!snap.exists()) return null
  return { id: snap.id, ...(snap.data() as Omit<AssignmentSubmission, 'id'>) }
}

export async function getAssignmentSubmissions(
  classId: string,
  assignmentId: string,
): Promise<AssignmentSubmission[]> {
  const snap = await getDocs(
    collection(db, 'classes', classId, 'assignments', assignmentId, 'submissions'),
  )
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AssignmentSubmission, 'id'>) }))
}

export async function submitAssignment(params: {
  classId: string
  assignmentId: string
  student: UserProfile
  text: string
  file?: File | null
  existingFileUrl?: string
  existingFileName?: string
  existingFilePath?: string
}): Promise<AssignmentSubmission> {
  let fileUrl = params.existingFileUrl ?? ''
  let fileName = params.existingFileName ?? ''
  let filePath = params.existingFilePath ?? ''

  if (params.file) {
    const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    filePath = `classes/${params.classId}/submissions/${params.assignmentId}/${params.student.uid}/${safeName}`
    const storageRef = ref(storage, filePath)
    await uploadBytes(storageRef, params.file)
    fileUrl = await getDownloadURL(storageRef)
    fileName = params.file.name
  }

  const subData = {
    studentId: params.student.uid,
    studentName: params.student.name,
    studentEmail: params.student.email,
    rollNumber: params.student.rollNumber ?? '',
    text: params.text.trim(),
    fileUrl,
    fileName,
    filePath,
    marks: null,
    feedback: '',
    submittedAt: serverTimestamp(),
  }

  await setDoc(
    doc(
      db,
      'classes',
      params.classId,
      'assignments',
      params.assignmentId,
      'submissions',
      params.student.uid,
    ),
    subData,
  )

  return { id: params.student.uid, ...subData, submittedAt: new Date() }
}

export async function gradeAssignmentSubmission(params: {
  classId: string
  assignmentId: string
  studentId: string
  marks: number
  feedback: string
}): Promise<void> {
  await updateDoc(
    doc(
      db,
      'classes',
      params.classId,
      'assignments',
      params.assignmentId,
      'submissions',
      params.studentId,
    ),
    {
      marks: params.marks,
      feedback: params.feedback.trim(),
      gradedAt: serverTimestamp(),
    },
  )
}

// ============================================================================
// QUIZZES & ATTEMPTS (Answer keys stored in protected subcollection)
// ============================================================================

export async function getClassQuizzes(classId: string): Promise<Quiz[]> {
  const q = query(collection(db, 'classes', classId, 'quizzes'), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }))
}

export async function createQuiz(params: {
  classId: string
  title: string
  description: string
  timeLimit: number
  startTime: Date
  endTime: Date
  questions: Array<QuizQuestion & { correctIndex: number }>
  createdBy: string
}): Promise<Quiz> {
  const quizRef = doc(collection(db, 'classes', params.classId, 'quizzes'))
  const publicQuestions: QuizQuestion[] = params.questions.map((q) => ({
    id: q.id,
    prompt: q.prompt.trim(),
    options: q.options.map((o) => o.trim()) as [string, string, string, string],
    marks: q.marks,
  }))
  const totalMarks = publicQuestions.reduce((acc, q) => acc + q.marks, 0)

  const answerMap: Record<string, number> = {}
  for (const q of params.questions) {
    answerMap[q.id] = q.correctIndex
  }

  const batch = writeBatch(db)
  const quizData = {
    title: params.title.trim(),
    description: params.description.trim(),
    timeLimit: params.timeLimit,
    startTime: Timestamp.fromDate(params.startTime),
    endTime: Timestamp.fromDate(params.endTime),
    totalMarks,
    questions: publicQuestions,
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
  }

  batch.set(quizRef, quizData)
  batch.set(doc(db, 'classes', params.classId, 'quizzes', quizRef.id, 'answerKeys', 'key'), {
    answers: answerMap,
    updatedAt: serverTimestamp(),
  })

  await batch.commit()
  return { id: quizRef.id, ...quizData, createdAt: new Date() }
}

export async function deleteQuiz(classId: string, quizId: string): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'classes', classId, 'quizzes', quizId, 'answerKeys', 'key'))
  batch.delete(doc(db, 'classes', classId, 'quizzes', quizId))
  await batch.commit()
}

export async function getQuizAttempt(
  classId: string,
  quizId: string,
  studentId: string,
): Promise<QuizAttempt | null> {
  const snap = await getDoc(
    doc(db, 'classes', classId, 'quizzes', quizId, 'attempts', studentId),
  )
  if (!snap.exists()) return null
  return { id: snap.id, ...(snap.data() as Omit<QuizAttempt, 'id'>) }
}

export async function getQuizAttempts(classId: string, quizId: string): Promise<QuizAttempt[]> {
  const snap = await getDocs(collection(db, 'classes', classId, 'quizzes', quizId, 'attempts'))
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }))
}

export async function getQuizAnswerKey(
  classId: string,
  quizId: string,
): Promise<QuizAnswerKey | null> {
  const snap = await getDoc(
    doc(db, 'classes', classId, 'quizzes', quizId, 'answerKeys', 'key'),
  )
  if (!snap.exists()) return null
  return snap.data() as QuizAnswerKey
}

export async function submitQuizAttempt(params: {
  classId: string
  quiz: Quiz
  student: UserProfile
  answers: Record<string, number>
}): Promise<{ attempt: QuizAttempt; answerKey: QuizAnswerKey }> {
  const attemptRef = doc(
    db,
    'classes',
    params.classId,
    'quizzes',
    params.quiz.id,
    'attempts',
    params.student.uid,
  )

  // Step 1: Persist the student's submitted answers first (locked by rules, one attempt only).
  // Answer key is unreadable until attempts/{uid} exists.
  await setDoc(attemptRef, {
    studentId: params.student.uid,
    studentName: params.student.name,
    studentEmail: params.student.email,
    rollNumber: params.student.rollNumber ?? '',
    answers: params.answers,
    score: null,
    maxScore: params.quiz.totalMarks,
    submittedAt: serverTimestamp(),
  })

  // Step 2: Now that attempts/{uid} exists, Firestore rules allow reading answerKeys/key to auto-grade.
  const keySnap = await getDoc(
    doc(db, 'classes', params.classId, 'quizzes', params.quiz.id, 'answerKeys', 'key'),
  )
  const answerKey = (keySnap.exists() ? keySnap.data() : { answers: {} }) as QuizAnswerKey

  let score = 0
  for (const question of params.quiz.questions) {
    if (params.answers[question.id] === answerKey.answers[question.id]) {
      score += question.marks
    }
  }

  // Step 3: Store the computed score once while score is still null.
  await updateDoc(attemptRef, { score })

  return {
    attempt: {
      id: params.student.uid,
      studentId: params.student.uid,
      studentName: params.student.name,
      studentEmail: params.student.email,
      rollNumber: params.student.rollNumber ?? '',
      answers: params.answers,
      score,
      maxScore: params.quiz.totalMarks,
      submittedAt: new Date(),
    },
    answerKey,
  }
}

// ============================================================================
// PROFILE PHOTO UPLOAD
// ============================================================================

export async function uploadProfilePhoto(uid: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop() || 'jpg'
  const storageRef = ref(storage, `avatars/${uid}/profile.${ext}`)
  await uploadBytes(storageRef, file)
  return getDownloadURL(storageRef)
}
