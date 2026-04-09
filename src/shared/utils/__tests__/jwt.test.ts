import { generateAccessToken, generateTokens, verifyAccessToken, verifyRefreshToken } from "../jwt";
import jwt from "jsonwebtoken";

jest.mock("jsonwebtoken");
jest.mock("../../../config/env", () => ({
    ENV: {
        ACCESS_JWT_SECRET: "test-secret",
        REFRESH_JWT_SECRET: "refresh-secret",
    }
}));

describe("JWT Utility", () => {
    const mockPayload = { id: "user123", email: "test@example.com", role: "candidate" };
    const mockAccessToken = "mock.access.token";
    const mockRefreshToken = "mock.refresh.token";

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("generateAccessToken", () => {
        test("should return a signed access token", () => {
            (jwt.sign as jest.Mock).mockReturnValue(mockAccessToken);
            const token = generateAccessToken(mockPayload);
            expect(token).toBe(mockAccessToken);
            expect(jwt.sign).toHaveBeenCalledWith(mockPayload, "test-secret", { expiresIn: "15m" });
        });
    });

    describe("generateTokens", () => {
        test("should return both access and refresh tokens", () => {
            (jwt.sign as jest.Mock)
                .mockReturnValueOnce(mockAccessToken)
                .mockReturnValueOnce(mockRefreshToken);
            
            const tokens = generateTokens(mockPayload);
            
            expect(tokens).toEqual({
                accessToken: mockAccessToken,
                refreshToken: mockRefreshToken
            });
        });
    });

    describe("verifyAccessToken", () => {
        test("should return decoded payload if token is valid", async () => {
            (jwt.verify as jest.Mock).mockImplementation((token, secret, callback) => {
                callback(null, mockPayload);
            });
            (jwt.sign as jest.Mock).mockReturnValue("new.access.token");

            const result = await verifyAccessToken(mockAccessToken);
            expect(result).toBe("new.access.token");
        });

        test("should throw error if token is invalid", async () => {
            (jwt.verify as jest.Mock).mockImplementation((token, secret, callback) => {
                callback(new Error("Invalid token"), null);
            });
            await expect(verifyAccessToken("bad-token")).rejects.toThrow("Invalid or expired session");
        });
    });

    describe("verifyRefreshToken", () => {
        test("should return a new access token if refresh token is valid", async () => {
            (jwt.verify as jest.Mock).mockImplementation((token, secret, callback) => {
                callback(null, mockPayload);
            });
            (jwt.sign as jest.Mock).mockReturnValue("new.access.token");
            
            const newToken = await verifyRefreshToken(mockRefreshToken);
            
            expect(newToken).toBe("new.access.token");
        });

        test("should throw error if refresh token is expired/invalid", async () => {
            (jwt.verify as jest.Mock).mockImplementation((token, secret, callback) => {
                callback(new Error("Expired"), null);
            });
            await expect(verifyRefreshToken(mockRefreshToken)).rejects.toThrow("Invalid or expired session");
        });
    });
});
