import { Response, Request } from 'express'
import UserModel from '../models/userModel'
import { compare } from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { setToken } from '../utils/setToken'
import ClassAttendenceModel from '../models/ClassAttendenceModel'
import { indianTime } from '../helpers/dateHelpers'
import { generateToken } from '../services/authService'
import { Types } from 'mongoose'

const loginUser = async (req: Request, res: Response): Promise<Response> => {
    try {
        const { password, email } = req.body
        const user = await UserModel.findOne({ email })

        if (!user) {
            return res.status(404).json({ message: "Invalid Email!!", success: false })
        }

        const isVerifiedPassword = await compare(password, user.password)

        if (!isVerifiedPassword) {
            return res.status(404).json({ message: "Invalid Password!!", success: false })
        }


        // this is use to handle user Access
        if (user.status === 'block') {
            return res.status(404).json({ message: "Your Are Blocked By Organaztion!!", success: false })
        }

        // const SECRETE_KEY = process.env.JWT_SECRETE || ""

        // const token = jwt.sign({
        //     userId: user._id,
        //     role: user.role,
        //     status: user.status,
        //     image: user.image,
        //     userName: user.userName
        // },
        //     SECRETE_KEY,
        //     {
        //         expiresIn: '4d'
        //     })

        const { token, refreshToken } = await generateToken({
            userId: user._id,
            role: user.role,
            status: user.status,
            image: user.image,
            userName: user.userName
        })

        const result = user.toObject()
        result.password = ""

        // this function Is Used To Set Token On Cookies For frontend Use
        setToken(res, token)

        return res.status(200).json({ message: "User Loged In Successsfully!!", success: true, result: result, token, refreshToken })

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Something Went Wrong"
        return res.status(500).json({ message: "User login failed!!", success: false, error: errorMessage })
    }
}


const refreshToken = async (req: Request, res: Response): Promise<Response> => {
    // const { token } = req.body
    const { refresh_token } = req.body;

    if (!refresh_token) {
        return res.status(401).json({ message: "refresh token Required!" });
    }

    try {
        const verifiedToken = jwt.verify(refresh_token, process.env.JWT_REFRESH_SECRETE || "") as {
            userId: Types.ObjectId,
            role: string,
            status: string,
            userName: string,
            image: string
        };

        if (!verifiedToken) {
            return res.status(401).json({ message: "Invalid Token!!", success: false });
        }

        const { token, refreshToken } = await generateToken({
            userId: verifiedToken.userId,
            role: verifiedToken.role,
            status: verifiedToken.status,
            image: verifiedToken.image,
            userName: verifiedToken.userName
        })

        return res.status(200).json({ message: "", success: true, token, refreshToken });

    } catch (error) {
        return res.status(500).json({ message: "Invalid or expired token", success: false });
    }
}


const getUserStatus = async (req: Request, res: Response): Promise<Response> => {
    const user = req.user;
    return res.status(200).json({ message: "get User Status Success!!", success: true, result: user })
}


const logOutUser = (req: Request, res: Response) => {
    res.clearCookie("attendencetoken", {
        httpOnly: true,
        secure: true,
        // sameSite: 'strict',
        sameSite: 'none',
        path: '/'
    })
    return res.status(200).json({ message: "User Log Out Successsfully!!", success: true })
}


const getData = async (req: Request) => {
    // try {
    const { classId } = req.body
    const classAttendanceInfo = await ClassAttendenceModel.findOne({ classId: classId, })

    // console.log("class Attendance Info :",indianTime(classAttendanceInfo?.createdAt!));
}


export { loginUser, logOutUser, refreshToken, getUserStatus, getData }
