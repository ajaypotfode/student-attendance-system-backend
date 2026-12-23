import { Types } from "mongoose";
import jwt from 'jsonwebtoken';

interface TokenPayload {
    userId: Types.ObjectId,
    role: string,
    status: string,
    userName: string,
    image: string
}

export const generateToken = async (user: TokenPayload) => {

    const token = jwt.sign(user,
        process.env.JWT_SECRETE || "",
        {
            expiresIn: '1d'
        });

    const refreshToken = jwt.sign(user,
        process.env.JWT_REFRESH_SECRETE || "",
        {
            expiresIn: '7d'
        });


    return { token, refreshToken }


}