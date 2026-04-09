import { jobRepository } from "../../repository/job.repository";
import { Types } from "mongoose";
import { updateJobService } from "../updateJob.service";

jest.mock("../../repository/job.repository");

describe("updateJobService", () => {
    const mockUserId = new Types.ObjectId().toString();
    const mockJobId = "job123";

    const mockJobData = {
        title: "Software Engineer",
        salary: 80000,
    }

    const mockJob = {
        _id: mockJobId,
        postedBy: mockUserId
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    // SUCCESS CASE
    test("should update job successfully", async () => {
        (jobRepository.findOneByQuery as jest.Mock).mockResolvedValue(mockJob);
        (jobRepository.updateById as jest.Mock).mockResolvedValue({
            ...mockJob,
            ...mockJobData
        });

        const result = await updateJobService({
            data: mockJobData,
            employerId: mockUserId,
            jobId: mockJobId
        });

        expect(jobRepository.findOneByQuery).toHaveBeenCalledWith({
            _id: mockJobId,
            postedBy: mockUserId
        });

        expect(jobRepository.updateById).toHaveBeenCalledWith(
            mockJobId,
            { $set: mockJobData }
        );

        expect(result).toHaveProperty("_id", mockJobId);
    });

    //  JOB NOT FOUND
    test("should throw error if job not found", async () => {
        (jobRepository.findOneByQuery as jest.Mock).mockResolvedValue(null);

        await expect(
            updateJobService({
                data: mockJobData,
                employerId: mockUserId,
                jobId: mockJobId
            })
        ).rejects.toThrow("Job not found or you are not allowed to update this job");

        expect(jobRepository.updateById).not.toHaveBeenCalled();
    });

    // EMPTY DATA
    test("should throw error if update data is empty", async () => {
        (jobRepository.findOneByQuery as jest.Mock).mockResolvedValue(mockJob);

        await expect(
            updateJobService({
                data: {},
                employerId: mockUserId,
                jobId: mockJobId
            })
        ).rejects.toThrow("No update data provided");

        expect(jobRepository.updateById).not.toHaveBeenCalled();
    });

    // DB ERROR
    test("should handle repository errors", async () => {
        (jobRepository.findOneByQuery as jest.Mock).mockResolvedValue(mockJob);
        (jobRepository.updateById as jest.Mock).mockRejectedValue(new Error("DB error"));

        await expect(
            updateJobService({
                data: mockJobData,
                employerId: mockUserId,
                jobId: mockJobId
            })
        ).rejects.toThrow("DB error");
    });
});