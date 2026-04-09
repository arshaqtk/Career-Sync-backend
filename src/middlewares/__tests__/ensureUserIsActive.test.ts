import { ensureUserIsActive } from "../ensureUserIsActive.middleware";
import { Request, Response, NextFunction } from "express";
import { UserRepository } from "../../modules/user/repository/user.repository";
import { CustomError } from "../../shared/utils/customError";

jest.mock("../../modules/user/repository/user.repository");

describe("ensureUserIsActive Middleware", () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let next: NextFunction;

    beforeEach(() => {
        mockReq = {
            auth: { id: "user123" } as any
        };
        mockRes = {};
        next = jest.fn();
        jest.clearAllMocks();
    });

    test("should call next with error if no user id in req.auth", async () => {
        mockReq.auth = undefined;
        await ensureUserIsActive(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalledWith(expect.any(CustomError));
        expect((next as jest.Mock).mock.calls[0][0].statusCode).toBe(401);
    });

    test("should call next with error if user not found in DB", async () => {
        (UserRepository.findById as jest.Mock).mockResolvedValue(null);
        await ensureUserIsActive(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalledWith(expect.any(CustomError));
        expect((next as jest.Mock).mock.calls[0][0].message).toBe("User not found");
    });

    test("should call next with error if user is inactive", async () => {
        (UserRepository.findById as jest.Mock).mockResolvedValue({ isActive: false, blockReason: "Spam" });
        await ensureUserIsActive(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalledWith(expect.any(CustomError));
        expect((next as jest.Mock).mock.calls[0][0].statusCode).toBe(403);
        expect((next as jest.Mock).mock.calls[0][0].message).toContain("Spam");
    });

    test("should call next if user is active", async () => {
        (UserRepository.findById as jest.Mock).mockResolvedValue({ isActive: true });
        await ensureUserIsActive(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalledWith(expect.anything());
    });
});
