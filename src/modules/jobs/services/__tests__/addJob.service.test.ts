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
