import { authorizeRoles } from "../role.middleware";
import { Request, Response, NextFunction } from "express";

describe("authorizeRoles Middleware", () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let next: NextFunction;

    beforeEach(() => {
        mockReq = {
            auth: undefined
        } as any;
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
    });

    test("should return 403 if req.auth is missing", () => {
        const middleware = authorizeRoles("admin");
        middleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(403);
        expect(mockRes.json).toHaveBeenCalledWith({ message: "Forbidden: You do not have the required role" });
        expect(next).not.toHaveBeenCalled();
    });

    test("should return 403 if user role is not allowed", () => {
        (mockReq as any).auth = { role: "candidate" };
        const middleware = authorizeRoles("admin", "recruiter");
        middleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(403);
        expect(mockRes.json).toHaveBeenCalledWith({ message: "Forbidden: You do not have the required role" });
    });

    test("should call next if user role is allowed", () => {
        (mockReq as any).auth = { role: "recruiter" };
        const middleware = authorizeRoles("admin", "recruiter");
        middleware(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalled();
        expect(mockRes.status).not.toHaveBeenCalled();
    });
});
