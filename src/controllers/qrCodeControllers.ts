import { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
<<<<<<< HEAD
import { format, formatDate } from 'date-fns'
=======
>>>>>>> master
// import StudentModel from '../models/studentClassModel'
import SummaryModel from '../models/AttendenceSummaryModel'
// import connectDatabse from '../utils/db'
import StudentClassModel from '../models/studentClassModel'
import ClassAttendenceModel from '../models/ClassAttendenceModel'
import { Types } from 'mongoose'
<<<<<<< HEAD
=======
// import { runTransaction } from '../helpers/transaction'
import { addAttendanceEntries, AttendanceError, calculatePercentage, } from '../services/attendanceService'
import { getTodayDate, formatClassTime, formatDate, getCurrentTime, } from '../helpers/dateHelpers';

import { isValidObjectId } from '../helpers/paramsValidation';
import { runInTransaction } from "../helpers/transaction";
import UserModel from '../models/userModel'
import ClassModel from '../models/classModel'
import { attendanceTimeWindow } from '../helpers/dateHelpers'
>>>>>>> master

const generateQrCode = async (req: Request, res: Response): Promise<Response> => {

    const studentId = req.user?.userId
    const { classId } = req.body
    const QR_SECRETE = process.env.QR_SECRETE || ""

    if (!studentId) {
        return res.status(200).json({ message: "missing StudentId" })
    }


    const qrdata = {
        studentId,
        classId,
        timeStamp: Date.now
    }

    const qrtoken = jwt.sign(qrdata, QR_SECRETE, { expiresIn: '1h' })


    try {
        const classAttendence = await StudentClassModel.findOne({ studentId, classId })
            .populate({
                path: 'classId',
                select: 'className time trainer',
                populate: {
                    path: 'trainer',
                    select: 'userName'
                }
            })

        if (!classAttendence) {
            return res.status(200).json({ message: "Student Not Found!!", success: false })
        }

        return res.status(200).json({ message: "Qr Genereated For Class!!", success: true, result: classAttendence, qrtoken })
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Something went wrong"
        return res.status(500).json({ message: "failed To fetch ClassAttendence!!", success: false, error: errorMessage })
    }
    // return res.json({ message: "Qr Genereated For Class", qrtoken })
}




<<<<<<< HEAD
const verifyQr = async (req: Request, res: Response): Promise<Response | void> => {
    const { qrdata, classId } = req.body
    // const studentId = req.user?.userId
    const QR_SECRETE = process.env.QR_SECRETE || ""
    const currentdate = format(new Date(), "yyyy-MM-dd")

    try {
        //   console.log("is qr :", qrdata);
        const decode = jwt.verify(qrdata, QR_SECRETE) as { classId: Types.ObjectId, studentId: Types.ObjectId }

        if (decode.classId.toString() !== classId) {
            return res.json({ message: "Student Not Having This Class!", success: false })
        }

        const qrScanned = await SummaryModel.findOne(
            {
                classId: decode.classId,
                studentId: decode.studentId,
                summary: { $elemMatch: { date: currentdate, present: true } } //$elemMatch Is Used To Match Element from Array
            },

        )

        if (qrScanned) {
            return res.json({ message: "Student Already Scanned Qr!", success: false })
        }


        await SummaryModel.findOneAndUpdate(
            { classId: decode.classId, studentId: decode.studentId },
            { $set: { 'summary.$[summ].present': true } },
            {
                arrayFilters: [
                    { 'summ.date': currentdate, 'summ.present': false }
                ],
                new: true
            }
        )

        const studentsdata = await StudentClassModel.findOneAndUpdate(
            { studentId: decode.studentId, classId: decode.classId },
            { $inc: { attendence: 1, absence: -1 } },
            { new: true }
        ).populate('studentId', 'username email contactNo role image')
            .populate('classId', 'className time')

        if (!studentsdata) {
            return res.status(404).json({ message: "Student Data Not Found!!", success: false })
        }

        // const totalStudents = await StudentClassModel.countDocuments({ classId: decode.classId })

        const todaysAttendence = await ClassAttendenceModel.findOneAndUpdate(
            { classId: decode.classId, date: currentdate },
            { $inc: { attendence: 1, absent: -1 } },
            { new: true }
        ).select('date absent attendence totalStudents')

        // const updateAttendence = await ClassAttendenceModel.findOneAndUpdate

        return res.json({ message: "Attendence Applied Success!!", success: true, students: studentsdata, attendence: todaysAttendence })

    } catch (error) {
        return res.json({ message: "Qr Expired", success: false, result: {} })
    }
}


const classStudentAttendence = async (req: Request, res: Response): Promise<Response | void> => {
    const { classId } = req.body
    // const userRole = req.user.role
    const currentdate = new Date();
    const formatdate = format(currentdate, "yyyy-MM-dd")
    try {

        // if (userRole !== 'admin') {
        //     return res.status(401).json({ message: "Admin Access Only!!", success: false })
        // }

        const todaysAttandence = await ClassAttendenceModel.findOne({ classId, date: formatdate })

        if (todaysAttandence?.toObject().isOpen === false) {
            return res.status(404).json({ success: false, message: "Class Closed For Today" });
        }

        const allStudents = await StudentClassModel.find({ classId: classId }).select('studentId').lean()

        if (allStudents.length === 0) {
            return res.status(404).json({ success: false, message: "No students found for this class" });
        }

        const studentIds = allStudents.map(student => student.studentId)

        const existingSummaries = await SummaryModel.find({
            classId,
            studentId: { $in: studentIds },
            'summary.date': formatdate
        }).select('studentId');

        // this is use to get all Students Ids
        const existingStudents = new Set(existingSummaries.map(summary => summary.studentId.toString()));

        // this is use to prevent duplicate data entry
        const newStudentIds = studentIds.filter(id => !existingStudents.has(id.toString()))


        if (!newStudentIds.length) {
            return res.json({ message: "Already Updated initial Students Summary", success: false })
        }

        const studentSummary = {
            date: formatdate,
            time: format(currentdate, "hh:mm a"),
            present: false,
        }

        // bulk update
        await SummaryModel.bulkWrite(
            newStudentIds.map((studentId) => ({
                updateOne: {
                    filter: { classId, studentId },
                    update: { $push: { summary: studentSummary } },
                    upsert: true
                }
            }))
        );


        await StudentClassModel.updateMany(
            { classId, studentId: { $in: newStudentIds } },
            { $inc: { totalClass: 1, absence: 1 } }
        )


        if (!todaysAttandence) {

            const attendenceData = new ClassAttendenceModel({
                classId,
                totalStudents: allStudents.length,
                date: formatdate,
                absent: allStudents.length,
                isOpen: true
            })

            await attendenceData.save()
        }

        return res.json({ message: "student Attendence Updated", success: true })

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Somethimg Went Wrong"
        return res.json({ message: "failed To Updated Attendence", success: false, error: errorMessage })
=======
// const verifyQr = async (req: Request, res: Response) => {
//     const { qrdata, classId } = req.body
//     // const studentId = req.user?.userId
//     const QR_SECRETE = process.env.QR_SECRETE || ""
//     const currentdate = format(new Date(), "yyyy-MM-dd")

//     try {
//         //   console.log("is qr :", qrdata);
//         const decode = jwt.verify(qrdata, QR_SECRETE) as { classId: Types.ObjectId, studentId: Types.ObjectId }

//         if (decode.classId.toString() !== classId) {
//             return res.json({ message: "Student Not Having This Class!", success: false })
//         }

//         const qrScanned = await SummaryModel.findOne(
//             {
//                 classId: decode.classId,
//                 studentId: decode.studentId,
//                 summary: { $elemMatch: { date: currentdate, present: true } } //$elemMatch Is Used To Match Element from Array
//             },

//         )

//         if (qrScanned) {
//             return res.json({ message: "Student Already Scanned Qr!", success: false })
//         }


//         // this is to handle db qery failed (if one of them failed then it exicutes the catch block)
//         const result = await runTransaction(async (session) => {

//             await SummaryModel.findOneAndUpdate(
//                 { classId: decode.classId, studentId: decode.studentId },
//                 { $set: { 'summary.$[summ].present': true } },
//                 {
//                     arrayFilters: [
//                         { 'summ.date': currentdate, 'summ.present': false }
//                     ],
//                     new: true, session
//                 },

//             )

//             const studentsdata = await StudentClassModel.findOneAndUpdate(
//                 { studentId: decode.studentId, classId: decode.classId },
//                 { $inc: { attendence: 1, absence: -1 } },
//                 { new: true, session }
//             ).populate('studentId', 'username email contactNo role image')
//                 .populate('classId', 'className time')

//             if (!studentsdata) {
//                 return res.status(404).json({ message: "Student Data Not Found!!", success: false })
//             }

//             // const totalStudents = await StudentClassModel.countDocuments({ classId: decode.classId })

//             const todaysAttendence = await ClassAttendenceModel.findOneAndUpdate(
//                 { classId: decode.classId, date: currentdate },
//                 { $inc: { attendence: 1, absent: -1 } },
//                 { new: true, session }
//             ).select('date absent attendence totalStudents')


//             console.log("todays Attendance :",todaysAttendence);

//             return {
//                 studentsdata,
//                 todaysAttendence
//             }
//             // const updateAttendence = await ClassAttendenceModel.findOneAndUpdate
//         });

//         console.log("result of verify qr is :", result);


//         return res.json({ message: "Attendence Applied Success!!", success: true, students: result.studentsdata, attendence: result.todaysAttendence })
//     } catch (error) {
//         console.log("error is :", error);

//         return res.json({ message: "Qr Expired", success: false, result: {} })
//     }
// }


const verifyQr = async (req: Request, res: Response) => {
    try {
        const { qrData, classId } = req.body ?? {}

        if (typeof qrData !== 'string' || !qrData) {
            return res.status(400).json({ success: false, message: "qrData is required" })
        }
        if (!isValidObjectId(classId)) {
            return res.status(400).json({ success: false, message: "Valid classId is required" })
        }

        // 1. Verify and decode the student's QR
        let payload: { studentId?: string, classId?: string }
        try {
            payload = jwt.verify(qrData, process.env.QR_SECRETE!) as { studentId?: string, classId?: string }
        } catch (error) {
            const message = error instanceof jwt.TokenExpiredError ? "QR code has expired" : "Invalid QR code"
            return res.status(400).json({ success: false, message })
        }

        const studentId = payload.studentId
        if (!isValidObjectId(studentId) || !isValidObjectId(payload.classId)) {
            return res.status(400).json({ success: false, message: "Invalid QR code" })
        }

        // 2. The QR must be for the class the admin selected
        if (payload.classId !== classId) {
            return res.status(400).json({ success: false, message: "This QR code is for a different class" })
        }

        // 3. The student must exist
        const student = await UserModel.findOne({ _id: studentId, role: 'student' }).select('userName image').lean()
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found" })
        }

        const today = getTodayDate()
        const time = getCurrentTime()

        // 4. All checks and writes in one transaction: the student entry, the student counters
        //    and the class counters are saved together, or not at all
        const updated = await runInTransaction(async (session) => {
            // Queries inside a transaction run one after another (MongoDB doesn't allow parallel ones)
            const enrollment = await StudentClassModel.findOne({ studentId, classId }).select('_id').session(session).lean()

            const attendance = await ClassAttendenceModel.findOne({ classId, date: today }).session(session).lean();

            // if (!enrollment) {
            //     return res.status(403).json({ success: false, message: "Student is not enrolled in this class" });
            // }
            // if (!attendance) {
            //     return res.status(404).json({ success: false, message: "Attendance has not been initialized for this class" });
            // }

            // if (!attendance.isOpen) {
            //     return res.status(403).json({ success: false, message: "Attendance session is closed" });
            // }

            if (!enrollment) throw new AttendanceError(403, "Student is not enrolled in this class")
            if (!attendance) throw new AttendanceError(404, "Attendance has not been initialized for this class")
            if (!attendance.isOpen) throw new AttendanceError(403, "Attendance session is closed")



            // Mark present (only once per day)
            const added = await addAttendanceEntries(classId, [studentId], { date: today, time, present: true }, session)

            if (added === 0) {
                // Today's entry already exists. It may be a "not present" entry created by the older
                // /v1/qr/add-summary flow; if so, switch it to present. Otherwise the student is already marked.
                const switched = await SummaryModel.updateOne(
                    { classId, studentId, summary: { $elemMatch: { date: today, present: false } } },
                    { $set: { 'summary.$.present': true } },
                    { session }
                )

                if (switched.modifiedCount === 0) {
                    // return res.status(403).json({ success: false, message: "Attendance session is closed" });
                    throw new AttendanceError(403, "Student attendance is already marked")
                }

                // That older flow already counted this session as an absence
                await StudentClassModel.updateOne(
                    { _id: enrollment._id },
                    { $inc: { attendence: 1, absence: -1 } },
                    { session }
                )
            }

            // Update the class counters
            return ClassAttendenceModel.findByIdAndUpdate(
                attendance._id,
                { $inc: { attendence: 1, absent: -1 } },
                { new: true, session }
            ).lean()
        })

        return res.status(200).json({
            success: true,
            message: "Attendance marked successfully",
            data: {
                studentId,
                studentName: student.userName,
                image: student.image || null,
                classId,
                date: formatDate(today),
                time,
                attendance: 'present',
                classAttendance: {
                    totalStudents: updated?.totalStudents ?? 0,
                    present: updated?.attendence ?? 0,
                    absent: updated?.absent ?? 0
                }
            }
        })
    } catch (error) {
        if (error instanceof AttendanceError) {
            return res.status(error.status).json({ success: false, message: error.message })
        }
        console.error("Scan attendance failed:", error)
        return res.status(500).json({ success: false, message: "Failed to mark attendance" })
    }
}

// const classStudentAttendence = async (req: Request, res: Response): Promise<Response | void> => {
//     const { classId } = req.body
//     // const userRole = req.user.role
//     const currentdate = new Date();
//     const formatdate = format(currentdate, "yyyy-MM-dd")
//     try {

//         // if (userRole !== 'admin') {
//         //     return res.status(401).json({ message: "Admin Access Only!!", success: false })
//         // }

//         const todaysAttandence = await ClassAttendenceModel.findOne({ classId, date: formatdate })

//         if (todaysAttandence?.toObject().isOpen === false) {
//             return res.status(404).json({ success: false, message: "Class Closed For Today" });
//         }

//         const allStudents = await StudentClassModel.find({ classId: classId }).select('studentId').lean()

//         if (allStudents.length === 0) {
//             return res.status(404).json({ success: false, message: "No students found for this class" });
//         }

//         const studentIds = allStudents.map(student => student.studentId)

//         const existingSummaries = await SummaryModel.find({
//             classId,
//             studentId: { $in: studentIds },
//             'summary.date': formatdate
//         }).select('studentId');

//         // this is use to get all Students Ids
//         const existingStudents = new Set(existingSummaries.map(summary => summary.studentId.toString()));

//         // this is use to prevent duplicate data entry
//         const newStudentIds = studentIds.filter(id => !existingStudents.has(id.toString()))


//         if (!newStudentIds.length) {
//             return res.json({ message: "Already Updated initial Students Summary", success: false })
//         }

//         const studentSummary = {
//             date: formatdate,
//             time: format(currentdate, "hh:mm a"),
//             present: false,
//         }

//         // bulk update
//         await SummaryModel.bulkWrite(
//             newStudentIds.map((studentId) => ({
//                 updateOne: {
//                     filter: { classId, studentId },
//                     update: { $push: { summary: studentSummary } },
//                     upsert: true
//                 }
//             }))
//         );


//         await StudentClassModel.updateMany(
//             { classId, studentId: { $in: newStudentIds } },
//             { $inc: { totalClass: 1, absence: 1 } }
//         )


//         if (!todaysAttandence) {

//             const attendenceData = new ClassAttendenceModel({
//                 classId,
//                 totalStudents: allStudents.length,
//                 date: formatdate,
//                 absent: allStudents.length,
//                 isOpen: true
//             })

//             await attendenceData.save()
//         }

//         return res.json({ message: "student Attendence Updated", success: true })

//     } catch (error) {
//         const errorMessage = error instanceof Error ? error.message : "Somethimg Went Wrong"
//         return res.json({ message: "failed To Updated Attendence", success: false, error: errorMessage })
//     }
// }


const initializeAttendance = async (req: Request, res: Response): Promise<Response> => {
    try {
        const { classId } = req.body ?? {}

        if (!isValidObjectId(classId)) {
            return res.status(400).json({ success: false, message: "Valid classId is required" })
        }

        const classInfo = await ClassModel.findById(classId).select('className status time').lean()
        if (!classInfo) {
            return res.status(404).json({ success: false, message: "Class not found" })
        }
        if (classInfo.status !== 'active') {
            return res.status(400).json({ success: false, message: "Attendance can only be taken for active classes" })
        }

        if (!attendanceTimeWindow(classInfo.time)) {
            return res.status(400).json({ success: false, message: `Currently you can't initialize Attendance` })
        }

        const today = getTodayDate()
        const existing = await ClassAttendenceModel.findOne({ classId, date: today }).lean()

        // One record per class per day: return the existing one instead of creating a duplicate
        if (existing) {
            if (!existing.isOpen) {
                return res.status(409).json({ success: false, message: "Attendance for today is already closed" })
            }

            return res.status(200).json({
                success: true,
                message: "Attendance is already initialized for today",
                data: {
                    classId,
                    className: classInfo.className,
                    date: formatDate(today),
                    totalStudents: existing.totalStudents,
                    present: existing.attendence,
                    absent: existing.absent,
                    isOpen: existing.isOpen
                }
            })
        }

        const totalStudents = await StudentClassModel.countDocuments({ classId })

        const attendance = await ClassAttendenceModel.create({
            classId,
            date: today,
            totalStudents,
            attendence: 0,
            absent: totalStudents,
            isOpen: true
        })

        return res.status(201).json({
            success: true,
            message: "Attendance initialized successfully",
            data: {
                classId,
                className: classInfo.className,
                date: formatDate(today),
                totalStudents: attendance.totalStudents,
                present: attendance.attendence,
                absent: attendance.absent,
                isOpen: attendance.isOpen
            }
        })
    } catch (error) {
        console.error("Initialize attendance failed:", error)
        return res.status(500).json({ success: false, message: "Failed to initialize attendance" })
>>>>>>> master
    }
}


<<<<<<< HEAD

const closeClass = async (req: Request, res: Response): Promise<Response | void> => {
    const { classId } = req.body
    const formatdate = format(new Date(), "yyyy-MM-dd")
    try {

        const classAttendence = await ClassAttendenceModel.findOneAndUpdate(
            { classId, date: formatdate },
            { isOpen: false }

        ).populate('classId', 'className time isOpen')

        return res.json({ message: "Class Closed", success: true, result: classAttendence })

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Somethimg Went Wrong"
        return res.json({ message: "failed To Close Class", success: false, error: errorMessage })
=======
// const closeClass = async (req: Request, res: Response): Promise<Response | void> => {
//     const { classId } = req.body
//     const formatdate = format(new Date(), "yyyy-MM-dd")
//     try {

//         const classAttendence = await ClassAttendenceModel.findOneAndUpdate(
//             { classId, date: formatdate },
//             { isOpen: false }

//         ).populate('classId', 'className time isOpen')

//         return res.json({ message: "Class Closed", success: true, result: classAttendence })

//     } catch (error) {
//         const errorMessage = error instanceof Error ? error.message : "Somethimg Went Wrong"
//         return res.json({ message: "failed To Close Class", success: false, error: errorMessage })
//     }
// }

const closeAttendance = async (req: Request, res: Response): Promise<Response> => {
    try {
        const { classId } = req.params

        if (!isValidObjectId(classId)) {
            return res.status(400).json({ success: false, message: "Invalid classId" })
        }

        const today = getTodayDate()

        // Closing, adding absent entries and saving the final counts happen in one transaction.
        // A scan arriving at the same moment is either counted before the close or rejected after it.
        const { totalStudents, present, absent, markedAbsent } = await runInTransaction(async (session) => {
            const attendance = await ClassAttendenceModel.findOne({ classId, date: today }).session(session)

            if (!attendance) throw new AttendanceError(404, "Attendance has not been initialized for this class")
            if (!attendance.isOpen) throw new AttendanceError(409, "Attendance session is already closed")

            const enrollments = await StudentClassModel.find({ classId }).select('studentId').session(session).lean()
            const studentIds = enrollments.map(enrollment => enrollment.studentId)

            // Students who never scanned get an absent entry for today
            const markedAbsent = await addAttendanceEntries(
                classId, studentIds, { date: today, time: getCurrentTime(), present: false }, session
            )

            // Final counts, recalculated from the attendance entries
            const present = studentIds.length === 0 ? 0 : await SummaryModel.countDocuments({
                classId,
                studentId: { $in: studentIds },
                summary: { $elemMatch: { date: today, present: true } }
            }).session(session)

            const totalStudents = studentIds.length
            const absent = totalStudents - present

            await ClassAttendenceModel.updateOne(
                { _id: attendance._id },
                { $set: { isOpen: false, totalStudents, attendence: present, absent } },
                { session }
            )

            return { totalStudents, present, absent, markedAbsent }
        })

        return res.status(200).json({
            success: true,
            message: "Attendance closed successfully",
            data: {
                classId,
                date: formatDate(today),
                totalStudents,
                present,
                absent,
                newlyMarkedAbsent: markedAbsent,
                attendancePercentage: calculatePercentage(present, totalStudents),
                isOpen: false
            }
        })
    } catch (error) {
        if (error instanceof AttendanceError) {
            return res.status(error.status).json({ success: false, message: error.message })
        }
        console.error("Close attendance failed:", error)
        return res.status(500).json({ success: false, message: "Failed to close attendance" })
>>>>>>> master
    }
}




<<<<<<< HEAD
export { generateQrCode, verifyQr, classStudentAttendence, closeClass }
=======
export { generateQrCode, verifyQr, /*classStudentAttendence*/initializeAttendance, closeAttendance /*closeClass*/ }
>>>>>>> master
