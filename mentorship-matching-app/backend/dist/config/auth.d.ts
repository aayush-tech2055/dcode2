import { Application } from 'express';
export declare const configureAuth: (app: Application) => void;
export declare const generateToken: (userId: string) => string;
export declare const verifyToken: (token: string) => {
    userId: string;
};
//# sourceMappingURL=auth.d.ts.map