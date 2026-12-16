// ./qr-routes

import express from 'express'
<<<<<<< HEAD
import { classStudentAttendence, closeClass, generateQrCode, verifyQr } from '../controllers/qrCodeControllers'
=======
import { /*classStudentAttendence,*/initializeAttendance, /*closeClass,*/ closeAttendance, generateQrCode, verifyQr } from '../controllers/qrCodeControllers'
>>>>>>> master
import adminMiddlware from '../middleware/adminMiddlware'
const router = express.Router()

router.post('/generate-qr', generateQrCode)

router.use(adminMiddlware)
<<<<<<< HEAD
router.post('/close-class', closeClass)
router.post('/verify-qr', verifyQr)
router.post('/add-summary', classStudentAttendence)
=======
// router.post('/close-class', closeClass)
router.post('/close-class', closeAttendance)
router.post('/verify-qr', verifyQr)
// router.post('/add-summary', classStudentAttendence)
router.post('/add-summary', initializeAttendance)
>>>>>>> master

export default router