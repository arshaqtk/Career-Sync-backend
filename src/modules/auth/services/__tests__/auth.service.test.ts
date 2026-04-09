import { Authservice } from "../auth.service";
import { UserRepository } from "../../../user/repository/user.repository";
import bcrypt from "bcryptjs";
import * as jwtUtils from "../../../../shared/utils/jwt";
import * as otpGenerator from "../../../../shared/utils/generateOtp";
import * as emailService from "../email.service";
import * as otpService from "../otp.service";
import { CustomError } from "../../../../shared/utils/customError";

// Mocking dependencies
jest.mock("../../../user/repository/user.repository");
jest.mock("bcryptjs");
jest.mock("../../../../shared/utils/jwt");
jest.mock("../../../../shared/utils/generateOtp");
jest.mock("../email.service");
jest.mock("../otp.service");

describe("AuthService", () => {
    const mockRegisterData = {
        name: "John Doe",
        email: "john@example.com",
        password: "password123",
        confirmPassword: "password123",
        role: "candidate" as any,
        field: "Software"
    };

    const mockLoginData = {
        email: "john@example.com",
        password: "password123"
    };

    const mockUser = {
        _id: "user123",
        name: "John Doe",
        email: "john@example.com",
        password: "hashedPassword123",
        role: "candidate",
        authProvider: "local",
        isVerified: true,
        isActive: true,
        isProfileComplete: true
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("register", () => {
        test("should successfully register a new user", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockResolvedValue(null);
            (bcrypt.hash as jest.Mock).mockResolvedValue("hashedPassword123");
            (otpGenerator.generateOtp as jest.Mock).mockReturnValue("123456");

           
            const result = await Authservice.register(mockRegisterData);

          
            expect(UserRepository.createUser).toHaveBeenCalled();
            expect(otpService.saveRegisterOtp).toHaveBeenCalledWith(mockRegisterData.email, "123456");
            expect(emailService.sendRegisterOtpEmail).toHaveBeenCalledWith(mockRegisterData.email, "123456");
            expect(result).toHaveProperty("message", "Registerd Succesffully");
        });

        test("should throw CustomError if user already exists", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockResolvedValue(mockUser);

            
            await expect(Authservice.register(mockRegisterData)).rejects.toThrow(
                new CustomError("User already exists", 400)
            );
        });

        test("should throw CustomError if passwords don't match", async () => {
            
            const invalidData = { ...mockRegisterData, confirmPassword: "wrong" };

            
            await expect(Authservice.register(invalidData)).rejects.toThrow(
                "Password and Confirm password Doesn't Match"
            );
        });
    });

    describe("login", () => {
        test("should successfully login a verified and active user", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockReturnValue({
                select: jest.fn().mockResolvedValue(mockUser)
            });
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            (jwtUtils.generateTokens as jest.Mock).mockReturnValue({
                accessToken: "access",
                refreshToken: "refresh"
            });

           
            const result = await Authservice.login(mockLoginData);

          
            expect(result.success).toBe(true);
            expect(result).toHaveProperty("accessToken", "access");
            expect(UserRepository.updateById).toHaveBeenCalled();
        });

        test("should throw CustomError for invalid email", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockReturnValue({
                select: jest.fn().mockResolvedValue(null)
            });

            
            await expect(Authservice.login(mockLoginData)).rejects.toThrow("Invalid credentials");
        });

        test("should throw CustomError for wrong password", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockReturnValue({
                select: jest.fn().mockResolvedValue(mockUser)
            });
            (bcrypt.compare as jest.Mock).mockResolvedValue(false);

            
            await expect(Authservice.login(mockLoginData)).rejects.toThrow("Invalid credentials");
        });

        test("should handle unverified user by sending new OTP", async () => {
            
            const unverifiedUser = { ...mockUser, isVerified: false };
            (UserRepository.findByEmail as jest.Mock).mockReturnValue({
                select: jest.fn().mockResolvedValue(unverifiedUser)
            });
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);
            (otpGenerator.generateOtp as jest.Mock).mockReturnValue("654321");

           
            const result = await Authservice.login(mockLoginData);

          
            expect(result.success).toBe(false);
            expect(result.status).toBe("NOT_VERIFIED");
            expect(otpService.saveRegisterOtp).toHaveBeenCalledWith(unverifiedUser.email, "654321");
        });

        test("should throw 403 CustomError if account is blocked", async () => {
            
            const blockedUser = { ...mockUser, isActive: false, blockReason: "Spam" };
            (UserRepository.findByEmail as jest.Mock).mockReturnValue({
                select: jest.fn().mockResolvedValue(blockedUser)
            });
            (bcrypt.compare as jest.Mock).mockResolvedValue(true);

            
            await expect(Authservice.login(mockLoginData)).rejects.toThrow(/account has been blocked/);
        });
    });

    describe("resendRegisterOtp", () => {
        test("should resend OTP successully", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockResolvedValue({ ...mockUser, isVerified: false });
            (otpGenerator.generateOtp as jest.Mock).mockReturnValue("111222");

           
            const result = await Authservice.resendRegisterOtp(mockUser.email);

          
            expect(result.success).toBe(true);
            expect(emailService.sendRegisterOtpEmail).toHaveBeenCalledWith(mockUser.email, "111222");
        });

        test("should throw error if user is already verified", async () => {
            
            (UserRepository.findByEmail as jest.Mock).mockResolvedValue(mockUser);

            
            await expect(Authservice.resendRegisterOtp(mockUser.email)).rejects.toThrow("User already verified");
        });
    });
});
