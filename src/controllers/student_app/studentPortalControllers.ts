import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { Types } from 'mongoose'
import ClassModel from '../../models/classModel'
import StudentClassModel from '../../models/studentClassModel'
import UserModel from '../../models/userModel'
import {
    AttendanceStatus,
    calculatePercentage,
    calculateStats,
    getStudentAttendanceRecords,
} from '../../services/attendanceService'
import { isValidObjectId, isValidDate, } from '../../helpers/paramsValidation';
import { toDateString, getTodayDate, formatClassTime, formatDate, qrGenerationTimeWindow, } from '../../helpers/dateHelpers';
import ClassAttendenceModel from '../../models/ClassAttendenceModel'
// import { attendanceTimeWindow} from '../../helpers/dateHelpers'

// Every API here works for ONE student: the logged-in user from req.user.

interface EnrolledClassesParams {
    studentId: Types.ObjectId | string;
    search?: string;
    type?: string;

}

interface EnrolledClassesQuery {
    studentId: Types.ObjectId | string;
    search?: string;
    type?: string;
}



interface EnrolledClass {
    _id: Types.ObjectId
    className: string
    time: string
    status: string
    createdAt?: Date
    trainer: { _id: Types.ObjectId, userName: string, email?: string, image?: string } | null
}


const getClassQuery = async (search?: string, type?: string) => {

    const query: any = {};

    if (search?.trim() !== "") {
        const trainerIds = await UserModel.find({
            userName: { $regex: search, $options: "i" }
        }).distinct("_id")


        query.$or = [
            { className: { $regex: search, $options: "i" } },
            { trainer: { $in: trainerIds } }

        ]
    }
    if (type && type !== "all") query.status = type;

    const classIds = await ClassModel.distinct("_id", query);

    return classIds

}



// Classes the logged-in student is enrolled in, with the trainer populated
const getEnrolledClasses = async ({ studentId, search = "", type }: EnrolledClassesParams) => {

    const query: any = {
        studentId,
    }

    if (search?.trim() !== "" || (type && type !== "all")) {
        const classIds = await getClassQuery(search, type);
        query.classId = { $in: classIds }
    }

    const enrollments = await StudentClassModel.find(query)
        .populate<{ classId: EnrolledClass | null }>({
            path: 'classId',
            select: 'className time status trainer createdAt',
            populate: { path: 'trainer', select: 'userName email image' }
        })
        .lean()

    // Skip enrollments whose class was deleted
    return enrollments
        .map(enrollment => enrollment.classId)
        .filter((classInfo) => classInfo !== null)
}

// ---------- GET /api/student/dashboard ----------
const getStudentDashboard = async (req: Request, res: Response): Promise<Response> => {
    try {
        const studentId = req.user.userId

        const [student, classes] = await Promise.all([
            UserModel.findById(studentId).select('userName image').lean(),
            getEnrolledClasses({ studentId })
        ])

        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found" })
        }

        const records = await getStudentAttendanceRecords(studentId, classes.map(classInfo => classInfo._id))
        const stats = calculateStats(records)
        const today = getTodayDate()

        // The Class model has no weekday field, so every active class counts as a daily class
        const todayClasses = classes
            .filter(classInfo => classInfo.status === 'active')
            .sort((a, b) => a.time.localeCompare(b.time))
            .map(classInfo => {
                const todayRecord = records.find(
                    record => record.classId === String(classInfo._id) && record.date === today
                )
                const attendanceStatus: AttendanceStatus = todayRecord ? todayRecord.attendance : 'pending'

                return {
                    classId: String(classInfo._id),
                    className: classInfo.className,
                    classTime: formatClassTime(classInfo.time),
                    trainerName: classInfo.trainer?.userName ?? null,
                    attendanceStatus
                }
            })

        return res.status(200).json({
            success: true,
            message: "Dashboard fetched successfully",
            data: {
                studentName: student.userName,
                profileImage: student.image || null,
                overallAttendancePercentage: stats.attendancePercentage,
                totalAttendedSessions: stats.present,
                totalSessions: stats.totalClasses,
                classesScheduledToday: todayClasses.length,
                classesAttendedToday: todayClasses.filter(item => item.attendanceStatus === 'present').length,
                // todayClasses
            }
        })
    } catch (error) {
        console.error("Dashboard failed:", error)
        return res.status(500).json({ success: false, message: "Failed to fetch dashboard" })
    }
}


const getTodaysClasses = async (req: Request, res: Response): Promise<Response> => {
    try {
        const studentId = req.user.userId

        const classes = await getEnrolledClasses({ studentId })


        const records = await getStudentAttendanceRecords(studentId, classes.map(classInfo => classInfo._id))
        const today = getTodayDate()


        const todayClasses = classes
            .filter(classInfo => classInfo.status === 'active')
            .sort((a, b) => a.time.localeCompare(b.time))
            .map(classInfo => {
                const todayRecord = records.find(
                    record => record.classId === String(classInfo._id) && record.date === today
                )
                const attendanceStatus: AttendanceStatus = todayRecord ? todayRecord.attendance : 'pending'

                return {
                    classId: String(classInfo._id),
                    className: classInfo.className,
                    classTime: formatClassTime(classInfo.time),
                    trainerName: classInfo.trainer?.userName ?? null,
                    attendanceStatus
                }
            })

        return res.status(200).json({ success: true, message: "Pending Classes fetched successfully", classes: todayClasses })
    } catch (error) {
        console.error("Get classes failed:", error)
        return res.status(500).json({ success: false, message: "Failed to fetch classes" })
    }
}



// ---------- GET /api/student/classes ----------
const getStudentClasses = async (req: Request, res: Response): Promise<Response> => {
    try {
        const studentId = req.user.userId
        const search = req.query.search ? String(req.query.search) : "";
        const type = req.query.type ? String(req.query.type) : "all";

        const classes = await getEnrolledClasses({ studentId, search, type })
        const records = await getStudentAttendanceRecords(studentId, classes.map(classInfo => classInfo._id))

        const totalClasses = await StudentClassModel.countDocuments({ studentId });

        const data = classes.map(classInfo => {
            const stats = calculateStats(records.filter(record => record.classId === String(classInfo._id)))

            return {
                classId: String(classInfo._id),
                className: classInfo.className,
                classRoom: null, // not in the Class model
                trainerName: classInfo.trainer?.userName ?? null,
                classDate: classInfo.createdAt ? formatDate(toDateString(classInfo.createdAt)) : null, // date the class was created
                classTime: formatClassTime(classInfo.time),
                attended: stats.present,
                absent: stats.absent,
                totalClasses: stats.totalClasses,
                attendancePercentage: stats.attendancePercentage,
                status: classInfo.status
            }
        })

        return res.status(200).json({ success: true, message: "Classes fetched successfully", data, totalClasses })
    } catch (error) {
        console.error("Get classes failed:", error)
        return res.status(500).json({ success: false, message: "Failed to fetch classes" })
    }
}

// Checks the classId and that the logged-in student is enrolled. Sends the error response itself.
const findEnrolledClass = async (req: Request, res: Response): Promise<EnrolledClass | null> => {
    const { classId } = req.params

    if (!isValidObjectId(classId)) {
        res.status(400).json({ success: false, message: "Invalid classId" })
        return null
    }

    const classes = await getEnrolledClasses({ studentId: req.user.userId })
    const classInfo = classes.find(item => String(item._id) === classId)

    if (!classInfo) {
        const classExists = await ClassModel.exists({ _id: classId })
        res.status(classExists ? 403 : 404).json({
            success: false,
            message: classExists ? "You are not enrolled in this class" : "Class not found"
        })
        return null
    }

    return classInfo
}

// ---------- GET /api/student/classes/:classId ----------
const getStudentClassDetails = async (req: Request, res: Response): Promise<Response | void> => {
    try {
        const classInfo = await findEnrolledClass(req, res)
        if (!classInfo) return

        const records = await getStudentAttendanceRecords(req.user.userId, [classInfo._id])
        const stats = calculateStats(records)

        return res.status(200).json({
            success: true,
            message: "Class details fetched successfully",
            data: {
                classId: String(classInfo._id),
                className: classInfo.className,
                classTime: formatClassTime(classInfo.time),
                classRoom: null, // not in the Class model
                status: classInfo.status,
                trainer: classInfo.trainer
                    ? {
                        trainerId: String(classInfo.trainer._id),
                        name: classInfo.trainer.userName,
                        email: classInfo.trainer.email ?? null,
                        image: classInfo.trainer.image || null
                    }
                    : null,
                totalSessions: stats.totalClasses,
                attendedSessions: stats.present,
                absentSessions: stats.absent,
                attendancePercentage: stats.attendancePercentage,
                attendanceHistory: records.map(record => ({
                    date: formatDate(record.date),
                    time: record.time,
                    attendance: record.attendance
                }))
            }
        })
    } catch (error) {
        console.error("Get class details failed:", error)
        return res.status(500).json({ success: false, message: "Failed to fetch class details" })
    }
}

const getStudentClassAttendance = async (req: Request, res: Response): Promise<Response | void> => {
    try {
        const { startDate, endDate, status } = req.query

        if (startDate !== undefined && !isValidDate(startDate)) {
            return res.status(400).json({ success: false, message: "startDate must be in yyyy-MM-dd format" })
        }
        if (endDate !== undefined && !isValidDate(endDate)) {
            return res.status(400).json({ success: false, message: "endDate must be in yyyy-MM-dd format" })
        }
        if (isValidDate(startDate) && isValidDate(endDate) && startDate > endDate) {
            return res.status(400).json({ success: false, message: "startDate cannot be after endDate" })
        }
        if (status !== undefined && status !== 'present' && status !== 'absent' && status !== 'pending') {
            return res.status(400).json({ success: false, message: "status must be present, absent or pending" })
        }

        const classInfo = await findEnrolledClass(req, res);
        if (!classInfo) return;

        let records = await getStudentAttendanceRecords(req.user.userId, [classInfo._id])
        // Stats cover the date range; the status filter only narrows the history list
        const stats = calculateStats(records)
        if (isValidDate(startDate)) records = records.filter(record => record.date >= startDate)
        if (isValidDate(endDate)) records = records.filter(record => record.date <= endDate)

        const history = status ? records.filter(record => record.attendance === status) : records

        return res.status(200).json({
            success: true,
            message: "Class attendance fetched successfully",
            data: {
                classId: String(classInfo._id),
                studentId: String(req.user.userId),
                className: classInfo.className,
                batchName: "CSEB-1",// meaning of this Coumputer sceince Evening batch (CSB-2020 or mention like this with year)
                trainerName: classInfo.trainer?.userName,
                ...stats,
            },
            attendance: history.map(record => ({
                date: formatDate(record.date),
                time: record.time,
                attendance: record.attendance
            }))
        })
    } catch (error) {
        console.error("Get class attendance failed:", error)
        return res.status(500).json({ success: false, message: "Failed to fetch class attendance" })
    }
}


const generateStudentQr = async (req: Request, res: Response): Promise<Response> => {
    try {
        const studentId = req.user.userId
        const { classId } = req.body ?? {}

        if (!isValidObjectId(classId)) {
            return res.status(400).json({ success: false, message: "Valid classId is required" })
        }

        const classInfo = await ClassModel.findById(classId).select('status time').lean()
        if (!classInfo) {
            return res.status(404).json({ success: false, message: "Class not found" })
        }

        const today = getTodayDate()

        const classAttendanceInfo = await ClassAttendenceModel.findOne({ classId, date: today }).lean();

        if (!classAttendanceInfo) {
            return res.status(400).json({ success: false, message: "Qr Code Not Available Yet!" })
        }

        if (!classAttendanceInfo?.isOpen) {
            return res.status(400).json({ success: false, message: "class Closed For Today" })
        }

        if (!qrGenerationTimeWindow(classAttendanceInfo.createdAt!)) {
            return res.status(400).json({ success: false, message: "QR generation time has expired!" })
        }

        const enrolled = await StudentClassModel.findOne({ studentId, classId })
            .populate({
                path: 'classId',
                select: 'className time trainer',
                populate: {
                    path: 'trainer',
                    select: 'userName'
                }
            }).lean();
        if (!enrolled) {
            return res.status(403).json({ success: false, message: "You are not enrolled in this class" })
        }


        // Signed token: the admin scanner sends it back and the server verifies the signature
        const qrData = jwt.sign(
            { studentId: String(studentId), classId, type: 'student_attendance' },
            process.env.QR_SECRETE!,
            { expiresIn: 10 * 60 }
        )


        return res.status(200).json({
            success: true,
            message: "QR generated successfully",
            qrtoken: qrData,
            result: enrolled

        })
    } catch (error) {
        console.error("QR generation failed:", error)
        return res.status(500).json({ success: false, message: "Failed to generate QR" })
    }
}

export {
    getStudentDashboard,
    getTodaysClasses,
    getStudentClasses,
    getStudentClassDetails,
    getStudentClassAttendance,
    generateStudentQr
}
