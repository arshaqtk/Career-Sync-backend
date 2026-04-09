import { addJobController } from "../addJob.controller";
import { addJobService } from "../../services/addJob.service";
import { Request, Response } from "express";
import { CustomError } from "../../../../shared/utils/customError";

// Mock the service
jest.mock("../../services/addJob.service");

describe("addJobController", () => {
    let mockReq: Partial<any>;
    let mockRes: Partial<Response>;
    let next: jest.Mock;

    beforeEach(() => {
        mockReq = {
            auth: { id: "user123" },
            body: { title: "Software Engineer" }
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    test("should return 201 and the created job on success", async () => {
        // Arrange
        const mockJob = { _id: "job123", title: "Software Engineer" };
        (addJobService as jest.Mock).mockResolvedValue(mockJob);

        // Act
        await addJobController(mockReq as any, mockRes as any, next);

        // Assert
        expect(addJobService).toHaveBeenCalledWith(mockReq.body, "user123");
        expect(mockRes.status).toHaveBeenCalledWith(201);
        expect(mockRes.json).toHaveBeenCalledWith({
            message: "Job created successfully",
            job: mockJob
        });
    });

    test("should call next with 401 CustomError if user is not authenticated", async () => {
        // Arrange
        mockReq.auth = undefined;

        // Act
        await addJobController(mockReq as any, mockRes as any, next);

        // Assert
        expect(next).toHaveBeenCalledWith(expect.any(CustomError));
        const error = next.mock.calls[0][0];
        expect(error.statusCode).toBe(401);
        expect(error.message).toBe("unAuthorized User Not Found");
        
        expect(addJobService).not.toHaveBeenCalled();
    });

    test("should pass service errors to express-async-handler (next)", async () => {
        // Arrange
        const error = new Error("Service failed");
        (addJobService as jest.Mock).mockRejectedValue(error);

        // Act
        await addJobController(mockReq as any, mockRes as any, next);

        // Assert
        expect(next).toHaveBeenCalledWith(error);
    });
});
