import { requireauthMiddleware } from "../requireAuth.middleware";
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import redis from "../../config/redis";
import UserModel from "../../modules/user/models/user.model";

jest.mock("jsonwebtoken");
jest.mock("../../config/redis");
jest.mock("../../modules/user/models/user.model");
jest.mock("../../config/env", () => ({
    ENV: {
        ACCESS_JWT_SECRET: "test-secret"
    }
}));

describe("requireauthMiddleware", () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let next: NextFunction;

    beforeEach(() => {
        mockReq = {
            cookies: {},
            originalUrl: "/test-route"
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    test("should return 401 if no accessToken in cookies", async () => {
        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ message: "Access Denied" });
        expect(next).not.toHaveBeenCalled();
    });

    test("should return 401 if token verification fails", async () => {
        mockReq.cookies!.accessToken = "invalid-token";
        (jwt.verify as jest.Mock).mockImplementation(() => {
            throw new Error("Invalid token");
        });

        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ message: "Invalid token" });
    });

    test("should return 401 if user not found", async () => {
        mockReq.cookies!.accessToken = "valid-token";
        (jwt.verify as jest.Mock).mockReturnValue({ id: "user123", email: "test@example.com", role: "candidate" });
        (redis.get as jest.Mock).mockResolvedValue(null);
        (UserModel.findById as jest.Mock).mockReturnValue({
            select: jest.fn().mockResolvedValue(null)
        });

        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(401);
        expect(mockRes.json).toHaveBeenCalledWith({ message: "User not found" });
    });

    test("should return 403 if user is inactive", async () => {
        mockReq.cookies!.accessToken = "valid-token";
        const mockDecoded = { id: "user123", email: "test@example.com", role: "candidate" };
        (jwt.verify as jest.Mock).mockReturnValue(mockDecoded);
        const mockUserData = { id: "user123", role: "candidate", isActive: false, blockReason: "Spam" };
        (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockUserData));

        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(403);
        expect(mockRes.json).toHaveBeenCalledWith({
            message: "Your account has been blocked. Reason: Spam"
        });
    });

    test("should return 403 if pending recruiter accesses disallowed route", async () => {
        mockReq.cookies!.accessToken = "valid-token";
        mockReq.originalUrl = "/jobs/post";
        const mockDecoded = { id: "user123", role: "recruiter" };
        (jwt.verify as jest.Mock).mockReturnValue(mockDecoded);
        const mockUserData = {
            id: "user123",
            role: "recruiter",
            isActive: true,
            recruiterData: { companyApprovalStatus: "pending", company: "company123" }
        };
        (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockUserData));

        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(403);
        expect(mockRes.json).toHaveBeenCalledWith({
            message: "Your joining request is pending approval from the company owner.",
            status: "PENDING_APPROVAL"
        });
    });

    test("should allow pending recruiter to access allowed routes", async () => {
        mockReq.cookies!.accessToken = "valid-token";
        mockReq.originalUrl = "/onboarding";
        const mockDecoded = { id: "user123", role: "recruiter" };
        (jwt.verify as jest.Mock).mockReturnValue(mockDecoded);
        const mockUserData = {
            id: "user123",
            role: "recruiter",
            isActive: true,
            recruiterData: { companyApprovalStatus: "pending", company: "company123" }
        };
        (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockUserData));

        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalled();
        expect((mockReq as any).auth).toBeDefined();
    });

    test("should succeed if token is valid and user is active", async () => {
        mockReq.cookies!.accessToken = "valid-token";
        const mockDecoded = { id: "user123", email: "test@example.com", role: "candidate" };
        (jwt.verify as jest.Mock).mockReturnValue(mockDecoded);
        const mockUserData = { id: "user123", role: "candidate", isActive: true };
        (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockUserData));

        await requireauthMiddleware(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalled();
        expect((mockReq as any).auth).toEqual({
            id: "user123",
            role: "candidate",
            email: undefined
        });
    });
});
