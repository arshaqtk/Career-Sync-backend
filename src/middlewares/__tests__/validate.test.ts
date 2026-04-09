import { validate } from "../validate.middleware";
import { Request, Response, NextFunction } from "express";
import { z } from "zod";

describe("validate Middleware", () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let next: NextFunction;

    const schema = z.object({
        name: z.string().min(3),
        email: z.string().email()
    });

    beforeEach(() => {
        mockReq = {
            body: {}
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
    });

    test("should return 400 if validation fails", () => {
        mockReq.body = { name: "Ab", email: "invalid-email" };
        const middleware = validate(schema);
        middleware(mockReq as Request, mockRes as Response, next);

        expect(mockRes.status).toHaveBeenCalledWith(400);
        expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({
            success: false,
            message: "Validation failed",
            errors: expect.any(Array)
        }));
        expect(next).not.toHaveBeenCalled();
    });

    test("should call next and update req.body if validation succeeds", () => {
        mockReq.body = { name: "Test User", email: "test@example.com", extra: "field" };
        const middleware = validate(schema);
        middleware(mockReq as Request, mockRes as Response, next);

        expect(next).toHaveBeenCalled();
        expect(mockReq.body).toEqual({ name: "Test User", email: "test@example.com" });
    });
});
