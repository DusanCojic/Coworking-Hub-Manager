import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = 'MnogoTajniKljucZaJWT';

export const authMiddleware = (req: any, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer '))
        return res.status(401).json({ message: "Nedostaje JWT token." });

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } 
    catch (error) {
        return res.status(401).json({ message: "Nevalidan token." });
    }
};

export const adminOnly = (req: any, res: Response, next: NextFunction) => {
    if (req.user && req.user.role === 'admin')
        next();
    else
        res.status(403).json({ message: "Pristup dozvoljen samo administratorima." });
};

export const managerOnly = (req: any, res: Response, next: NextFunction) => {
    if (req.user && req.user.role === 'manager')
        next();
    else
        res.status(403).json({ message: "Pristup dozvoljen samo menadzeru." });  
};

export const optionalAuth = (req: any, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            req.user = decoded;
        } catch {}
    }
    next();
};