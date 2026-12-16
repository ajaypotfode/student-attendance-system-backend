import { Response } from "express";

export const setToken = (response: Response, token: string) => {
    response.cookie("attendencetoken", token, {
        httpOnly: true,
        secure: true,
        // sameSite: 'strict',
        sameSite: 'none',
<<<<<<< HEAD
        maxAge: 1000 * 60 * 60 * 24,
=======
        maxAge: 1000 * 60 * 60 * 24 * 4,
>>>>>>> master
        path: '/'
    })
}