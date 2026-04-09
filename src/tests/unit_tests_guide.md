# Backend Unit Testing with Jest

This document provides professional, production-level unit test cases for the MERN stack application, specifically focusing on the `Jobs` module's "Add Job" functionality.

## 1. Unit Testing the Service Layer

The service layer contains the core business logic. We mock the database models and repositories to test this logic in isolation.

**Suggested File Path:** `src/modules/jobs/services/__tests__/addJob.service.test.ts`

```typescript
import { addJobService } from "../addJob.service";
import { jobRepository } from "../../repository/job.repository";
import { CompanyModel } from "../../../company/models/company.model";
import { Types } from "mongoose";

// Mocking dependencies
jest.mock("../../repository/job.repository");
jest.mock("../../../company/models/company.model");

describe("addJobService", () => {
    const mockUserId = new Types.ObjectId().toString();
    const mockJobData = {
        title: "Software Engineer",
        description: "Develop great apps",
        requirements: ["React", "Node.js"],
        salary: 80000,
        location: "Kochi",
    } as any;

    const mockCompany = {
        _id: new Types.ObjectId(),
        owner: mockUserId,
        isActive: true,
        verificationStatus: "approved"
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("should successfully create a job when an approved company exists", async () => {
        // Arrange
        (CompanyModel.findOne as jest.Mock).mockReturnValue({
            lean: jest.fn().mockResolvedValue(mockCompany)
        });
        (jobRepository.createJob as jest.Mock).mockResolvedValue({ ...mockJobData, _id: "job123", company: mockCompany._id });

        // Act
        const result = await addJobService(mockJobData, mockUserId);

        // Assert
        expect(CompanyModel.findOne).toHaveBeenCalledWith({
            $or: [{ owner: mockUserId }, { recruiters: mockUserId }],
            isActive: true,
            verificationStatus: "approved"
        });
        expect(jobRepository.createJob).toHaveBeenCalledWith(expect.objectContaining({
            company: mockCompany._id,
            postedBy: expect.any(Types.ObjectId)
        }));
        expect(result).toHaveProperty("_id", "job123");
    });

    test("should throw an error if no associated approved company is found", async () => {
        // Arrange
        (CompanyModel.findOne as jest.Mock).mockReturnValue({
            lean: jest.fn().mockResolvedValue(null)
        });

        // Act & Assert
        await expect(addJobService(mockJobData, mockUserId)).rejects.toThrow(
            "No associated approved company found for this recruiter"
        );
        expect(jobRepository.createJob).not.toHaveBeenCalled();
    });

    test("should handle repository errors gracefully", async () => {
        // Arrange
        (CompanyModel.findOne as jest.Mock).mockReturnValue({
            lean: jest.fn().mockResolvedValue(mockCompany)
        });
        (jobRepository.createJob as jest.Mock).mockRejectedValue(new Error("Database failure"));

        // Act & Assert
        await expect(addJobService(mockJobData, mockUserId)).rejects.toThrow("Database failure");
    });
});
```

## 2. Unit Testing the Controller Layer

The controller layer handles the request and response. We mock the service layer to ensure it correctly maps requests to service calls and returns the appropriate HTTP status codes.

**Suggested File Path:** `src/modules/jobs/controller/__tests__/addJob.controller.test.ts`

```typescript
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
        await addJobController(mockReq as Request, mockRes as Response, next);

        // Assert
        expect(addJobService).toHaveBeenCalledWith(mockReq.body, "user123");
        expect(mockRes.status).toHaveBeenCalledWith(201);
        expect(mockRes.json).toHaveBeenCalledWith({
            message: "Job created successfully",
            job: mockJob
        });
    });

    test("should throw 401 CustomError if user is not authenticated", async () => {
        // Arrange
        mockReq.auth = undefined;

        // Act & Assert
        try {
            await addJobController(mockReq as Request, mockRes as Response, next);
        } catch (error) {
            expect(error).toBeInstanceOf(CustomError);
            expect(error.statusCode).toBe(401);
            expect(error.message).toBe("unAuthorized User Not Found");
        }
        
        expect(addJobService).not.toHaveBeenCalled();
    });

    test("should pass service errors to express-async-handler (next)", async () => {
        // Arrange
        const error = new Error("Service failed");
        (addJobService as jest.Mock).mockRejectedValue(error);

        // Act & Assert
        await expect(addJobController(mockReq as Request, mockRes as Response, next)).rejects.toThrow("Service failed");
    });
});
```

---

## Detailed Explanation

### 1. What is being tested?
- **Service Layer (`addJobService`)**: Ensures the logic for linking a job to a company works correctly. Specifically, it checks if the user has an approved company before allowing them to post a job. It also verifies that the data is correctly enriched (adding `company` ID and `postedBy` ID) before being sent to the repository.
- **Controller Layer (`addJobController`)**: Verifies that the HTTP wrapper functions correctly. It checks for user authentication (presence of `req.auth.id`), calls the service with the correct parameters, and sends back the expected HTTP status code (`201 Created`) and JSON payload.

### 2. Why mocking is used here?
Mocking is the cornerstone of **unit testing**. 
- **Isolation**: By mocking `CompanyModel` and `jobRepository`, we isolate the logic of the service. We aren't testing if MongoDB works; we are testing if *our code* handles the data correctly.
- **Speed**: Mocked tests run in milliseconds because they don't involve network calls or database disk I/O.
- **Predictability**: We can force mocks to return specific values (like an "unapproved company" or a "database error") to test how our code handles edge cases without having to set up complex database states.

### 3. What each test case ensures?
- **Success Case**: Confirms the "happy path" where everything works as intended.
- **Edge Case (No Company)**: Ensures that the application doesn't crash but instead provides a meaningful error message when a recruiter tries to post a job without an approved company.
- **Error Case (Unauthorized)**: Prevents security vulnerabilities by ensuring requests without valid authentication tokens are rejected at the controller level.
- **Assertion Usage**:
    - `toHaveBeenCalledWith`: Ensures the right data flow between layers.
    - `toThrow` / `rejects.toThrow`: Verifies robust error handling.
    - `status(201)`: Ensures compliance with RESTful API standards.
