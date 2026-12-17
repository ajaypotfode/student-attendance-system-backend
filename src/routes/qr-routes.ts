// ./qr-routes

import express from 'express'
import { /*classStudentAttendence,*/initializeAttendance, /*closeClass,*/ closeAttendance, generateQrCode, verifyQr } from '../controllers/qrCodeControllers'
import adminMiddlware from '../middleware/adminMiddlware'
const router = express.Router()

router.post('/generate-qr', generateQrCode)

router.use(adminMiddlware)
// router.post('/close-class', closeClass)
router.post('/close-class', closeAttendance)
router.post('/verify-qr', verifyQr)
// router.post('/add-summary', classStudentAttendence)
router.post('/add-summary', initializeAttendance)

export default router