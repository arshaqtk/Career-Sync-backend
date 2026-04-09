import { errorHandler } from "../errorHandler";
import { Request, Response, NextFunction } from "express";
import { CustomError } from "../../shared/utils/customError";

describe("errorHandler Middleware", () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let next: NextFunction;

    beforeEach(() => {
        mockReq = {};
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
        jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        (console.error as jest.Mock).mockRestore();
    });

    test("should handle CustomError and return specified status and message", () => {
        const error = new CustomError("Custom bad request", 400, { detail: "some detail" });
        errorHandler(error, mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(400);
        expect(mockRes.json).toHaveBeenCalledWith({
            success: false,
            message: "Custom bad request",
            details: { detail: "some detail" }
        });
    });

    test("should handle generic Error and return 500", () => {
        const error = new Error("Something went wrong");
        errorHandler(error, mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(500);
        expect(mockRes.json).toHaveBeenCalledWith({
            success: false,
            message: "Internal server error"
        });
    });

    test("should handle non-Error objects and return 500", () => {
        const error = "String error";
        errorHandler(error, mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(500);
        expect(mockRes.json).toHaveBeenCalledWith({
            success: false,
            message: "Internal server error"
        });
    });
});
