import mongoose, { ClientSession, Types } from 'mongoose'
import ClassAttendenceModel from '../models/ClassAttendenceModel'
import StudentClassModel from '../models/studentClassModel'
import SummaryModel from '../models/AttendenceSummaryModel'
import {getTodayDate,} from '../helpers/dateHelpers';


export type AttendanceStatus = 'present' | 'absent' | 'pending'


export const calculatePercentage = (present: number, total: number): number => {
    return total === 0 ? 0 : Math.round((present / total) * 100);
}

export interface AttendanceRecord {
    classId: string
    date: string
    time: string
    attendance: AttendanceStatus
}

export const getStudentAttendanceRecords = async (
    studentId: Types.ObjectId | string,
    classIds: (Types.ObjectId | string)[]
): Promise<AttendanceRecord[]> => {
    if (classIds.length === 0) return []

    const today = getTodayDate()

    const [summaries, openSessionsToday] = await Promise.all([
        SummaryModel.find({ studentId, classId: { $in: classIds } }).lean(),
        ClassAttendenceModel.find({ classId: { $in: classIds }, date: today, isOpen: true }).select('classId').lean()
    ])
    
    const openClassIds = openSessionsToday.map(session => String(session.classId))

    const records: AttendanceRecord[] = []

    for (const doc of summaries) {
        for (const entry of doc.summary) {
            console.log("summary  :",entry);
            let attendance: AttendanceStatus = entry.present ? 'present' : 'absent'

            if (!entry.present && entry.date === today && openClassIds.includes(String(doc.classId))) {
                attendance = 'pending'
            }

            records.push({ classId: String(doc.classId), date: entry.date, time: entry.time, attendance })
        }
    }
    return records.sort((a, b) => b.date.localeCompare(a.date))
}

// Pending entries are not counted until the session closes
export const calculateStats = (records: AttendanceRecord[]) => {
    const present = records.filter(record => record.attendance === 'present').length
    const absent = records.filter(record => record.attendance === 'absent').length
    const totalClasses = present + absent

    return {
        totalClasses,
        present,
        absent,
        attendancePercentage: calculatePercentage(present, totalClasses)
    }
}


interface EnrolledStudent {
    _id: Types.ObjectId
    userName: string
    email: string
    image?: string
}

/*
 * Every enrolled student of a class with their status for one date.
 * Students without an entry for that date are "absent" (not scanned yet, or the session is closed).
 */
export const getStudentsAttendanceForDay = async (classId: string, date: string) => {
    const [enrollments, summaries] = await Promise.all([
        StudentClassModel.find({ classId })
            .populate<{ studentId: EnrolledStudent | null }>('studentId', 'userName email image')
            .lean(),
        // $elemMatch in the projection returns only that day's entry
        SummaryModel.find({ classId, 'summary.date': date }, { studentId: 1, summary: { $elemMatch: { date } } }).lean()
    ])

    const students = []

    for (const enrollment of enrollments) {
        const student = enrollment.studentId
        if (!student) continue // user was deleted

        const doc = summaries.find(summary => String(summary.studentId) === String(student._id))
        const entry = doc?.summary[0]
        const isPresent = entry?.present === true

        students.push({
            studentId: String(student._id),
            studentName: student.userName,
            email: student.email,
            image: student.image || null,
            attendanceStatus: isPresent ? 'present' : 'absent',
            attendanceTime: isPresent ? entry!.time : null
        })
    }

    return students.sort((a, b) => a.studentName.localeCompare(b.studentName))
}


// Error with an HTTP status, thrown inside a transaction to cancel it and send that response
export class AttendanceError extends Error {
    status: number

    constructor(status: number, message: string) {
        super(message)
        this.status = status
    }
}



export const addAttendanceEntries = async (
    classId: string,
    studentIds: (Types.ObjectId | string)[],
    entry: { date: string, time: string, present: boolean },
    session: ClientSession
): Promise<number> => {
    if (studentIds.length === 0) return 0

    // Skip students who already have an entry for this date
    const studentsWithEntry = await SummaryModel.find({
        classId,
        studentId: { $in: studentIds },
        'summary.date': entry.date
    }).distinct('studentId').session(session)

    const alreadyDone = studentsWithEntry.map(id => String(id))
    const newStudentIds = studentIds.filter(id => !alreadyDone.includes(String(id)))

    if (newStudentIds.length === 0) return 0

    //  Make sure each student has a summary document (upsert never creates a second one here)
    await SummaryModel.bulkWrite(newStudentIds.map(studentId => ({
        updateOne: {
            filter: { classId, studentId },
            update: { $setOnInsert: { summary: [] } },
            upsert: true
        }
    })), { session })

    //  Push the entry only if that date is still missing (safe if the same QR is scanned twice at once)
    const result = await SummaryModel.bulkWrite(newStudentIds.map(studentId => ({
        updateOne: {
            filter: { classId, studentId, 'summary.date': { $ne: entry.date } },
            update: { $push: { summary: entry } }
        }
    })), { session })

    if (result.modifiedCount === 0) return 0

    //  Update the student counters
    await StudentClassModel.updateMany(
        { classId, studentId: { $in: newStudentIds } },
        { $inc: entry.present ? { totalClass: 1, attendence: 1 } : { totalClass: 1, absence: 1 } },
        { session }
    )

    return result.modifiedCount
}
