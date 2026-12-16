import { Request, Response, NextFunction } from 'express'

// Use after verifyToken. Lets the request through only for an active user with the given role.
const allowRole = (role: string) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: "User not authenticated" })
        }

        if (req.user.role !== role || req.user.status !== 'active') {
            return res.status(403).json({ success: false, message: "Access denied" })
        }

        next()
    }
}

export default allowRole
