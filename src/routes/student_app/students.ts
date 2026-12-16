import express from 'express'
import allowRole from '../../middleware/roleMiddlware'
import {
    generateStudentQr,
    getStudentClassAttendance,
    getStudentClassDetails,
    getStudentClasses,
    getStudentDashboard,
    getTodaysClasses
} from '../../controllers/student_app/studentPortalControllers'

const router = express.Router()

router.use(allowRole('student'))

router.get('/dashboard', getStudentDashboard)
router.get('/todays-classes', getTodaysClasses)
router.get('/classes', getStudentClasses)
router.get('/classes/:classId', getStudentClassDetails)
router.get('/classes/:classId/attendance', getStudentClassAttendance)
router.post('/attendance/generate-qr', generateStudentQr)

export default router
