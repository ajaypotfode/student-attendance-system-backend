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

import { rateLimit } from 'express-rate-limit';

const qrGenerationLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 5,
    message: {
        success: false,
        message: "To many request, try after Some Time!!"
    },
    statusCode: 429
});

const router = express.Router()

router.use(allowRole('student'))

router.get('/dashboard', getStudentDashboard)
router.get('/todays-classes', getTodaysClasses)
router.get('/classes', getStudentClasses)
router.get('/classes/:classId', getStudentClassDetails)
router.get('/classes/:classId/attendance', getStudentClassAttendance)
router.post('/attendance/generate-qr', qrGenerationLimiter, generateStudentQr)

export default router
