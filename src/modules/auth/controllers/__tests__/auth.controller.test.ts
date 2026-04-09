import { AuthController } from "../auth.controller";
import { Authservice } from "../../services/auth.service";
import { Request, Response } from "express";
import { CustomError } from "../../../../shared/utils/customError";

// Mock the service
jest.mock("../../services/auth.service");

describe("AuthController", () => {
    let mockReq: Partial<any>;
    let mockRes: Partial<Response>;
    let next: jest.Mock;

    beforeEach(() => {
        mockReq = {
            body: {},
            cookies: {},
            user: {}
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
            cookie: jest.fn(),
            clearCookie: jest.fn(),
            redirect: jest.fn()
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    describe("register", () => {
        test("should register a user and return 201 status", async () => {
            // Arrange
            const mockResult = { email: "test@example.com", message: "Registerd Succesffully" };
            (Authservice.register as jest.Mock).mockResolvedValue(mockResult);
            mockReq.body = { email: "test@example.com", name: "Test" };

            // Act
            await AuthController.register(mockReq as any, mockRes as any, next);

            // Assert
            expect(Authservice.register).toHaveBeenCalledWith(mockReq.body);
            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.json).toHaveBeenCalledWith(mockResult);
        });
    });

    describe("login", () => {
        test("should set cookies and return 200 on successful login", async () => {
            // Arrange
            const mockResult = {
                success: true,
                accessToken: "access-token",
                refreshToken: "refresh-token",
                message: "Logged in successfully",
                id: "user123",
                role: "candidate",
                status: "VERIFIED",
                email: "test@example.com",
                isVerified: true
            };
            (Authservice.login as jest.Mock).mockResolvedValue(mockResult);
            mockReq.body = { email: "test@example.com", password: "password" };

            // Act
            await AuthController.login(mockReq as any, mockRes as any, next);

            // Assert
            expect(Authservice.login).toHaveBeenCalledWith(mockReq.body);
            expect(mockRes.cookie).toHaveBeenCalledTimes(2);
            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
                success: true,
                message: "Logged in successfully",
                user: expect.objectContaining({ id: "user123", role: "candidate" })
            }));
        });

        test("should return 200 with success: false for unverified users", async () => {
            // Arrange
            const mockResult = {
                success: false,
                status: "NOT_VERIFIED",
                isVerified: false,
                message: "OTP sent",
                email: "test@example.com"
            };
            (Authservice.login as jest.Mock).mockResolvedValue(mockResult);

            // Act
            await AuthController.login(mockReq as any, mockRes as any, next);

            // Assert
            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
                success: false,
                message: "OTP sent"
            }));
            expect(mockRes.cookie).not.toHaveBeenCalled();
        });
    });

    describe("logout", () => {
        test("should clear cookies and return 204", async () => {
            // Act
            await AuthController.logout(mockReq as any, mockRes as any, next);

            // Assert
            expect(mockRes.clearCookie).toHaveBeenCalledTimes(2);
            expect(mockRes.status).toHaveBeenCalledWith(204);
        });
    });

    describe("refreshTokens", () => {
        test("should successfully refresh tokens", async () => {
            // Arrange
            mockReq.cookies = { refreshToken: "valid-refresh-token" };
            (Authservice.refreshTokens as jest.Mock).mockResolvedValue("new-access-token");

            // Act
            await AuthController.refreshTokens(mockReq as any, mockRes as any, next);

            // Assert
            expect(Authservice.refreshTokens).toHaveBeenCalledWith("valid-refresh-token");
            expect(mockRes.cookie).toHaveBeenCalledWith("accessToken", "new-access-token", expect.anything());
            expect(mockRes.status).toHaveBeenCalledWith(200);
        });

        test("should call next with CustomError if no refresh token in cookies", async () => {
            // Arrange
            mockReq.cookies = {};

            // Act
            await AuthController.refreshTokens(mockReq as any, mockRes as any, next);

            // Assert
            expect(next).toHaveBeenCalledWith(expect.any(CustomError));
            const error = next.mock.calls[0][0];
            expect(error.statusCode).toBe(404);
        });
    });
});
