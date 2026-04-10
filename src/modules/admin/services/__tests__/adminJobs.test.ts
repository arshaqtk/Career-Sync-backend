import { adminJobListService, getAdminJobDetailService, blockJobByAdminService, unblockJobByAdminService } from "../adminJobs.service";
import { JobModel } from "../../../jobs/models/job.model";
import { UserRepository } from "../../../user/repository/user.repository";
import { sendEmail } from "../../../../shared/email/email.service";
import { CompanyModel } from "../../../company/models/company.model";
import { createNotificationService } from "../../../notification/services/createNotification.service";
import { CustomError } from "../../../../shared/utils/customError";

jest.mock("../../../jobs/models/job.model");
jest.mock("../../../user/repository/user.repository");
jest.mock("../../../../shared/email/email.service");
jest.mock("../../../company/models/company.model");
jest.mock("../../../notification/services/createNotification.service");
jest.mock("../../../../server", () => ({ io: {} }));

describe("Admin Jobs Service", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("adminJobListService", () => {
        test("should return a list of jobs with pagination", async () => {
            const mockJobs = [{ _id: "1", title: "Dev" }];
            (JobModel.aggregate as jest.Mock).mockResolvedValue(mockJobs);
            (JobModel.countDocuments as jest.Mock).mockResolvedValue(1);

            const result = await adminJobListService({ page: 1, limit: 10 });

            expect(result.jobs).toEqual(mockJobs);
            expect(result.pagination.total).toBe(1);
        });
    });

    describe("getAdminJobDetailService", () => {
        test("should return job details if found", async () => {
            const mockJob = { _id: "1", title: "Dev" };
            (JobModel.aggregate as jest.Mock).mockResolvedValue([mockJob]);

            const result = await getAdminJobDetailService("507f1f77bcf86cd799439011");

            expect(result).toEqual(mockJob);
        });

        test("should throw 404 if job not found", async () => {
            (JobModel.aggregate as jest.Mock).mockResolvedValue([]);

            await expect(getAdminJobDetailService("507f1f77bcf86cd799439011")).rejects.toThrow(new CustomError("Job not found", 404));
        });
    });

    describe("blockJobByAdminService", () => {
        test("should block a job and send email/notification", async () => {
            const mockJob = { _id: "1", title: "Dev", status: "open", postedBy: "user1" };
            (JobModel.findById as jest.Mock).mockResolvedValue(mockJob);
            (UserRepository.findById as jest.Mock).mockReturnValue({
                select: jest.fn().mockResolvedValue({ _id: "user1", name: "Recruiter Name", email: "r@e.com", recruiterData: { company: "c1" } })
            });
            (CompanyModel.findById as jest.Mock).mockReturnValue({
                select: jest.fn().mockReturnThis(),
                lean: jest.fn().mockResolvedValue({ name: "Company Name" })
            });

            const result = await blockJobByAdminService({ jobId: "1", reason: "Spam", adminId: "admin1" });

            expect(result.success).toBe(true);
            expect(JobModel.updateOne).toHaveBeenCalledWith({ _id: "1" },
                expect.objectContaining({
                    status: "paused"
                })
            )
            expect(sendEmail).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: "r@e.com",
                    subject: "Your Job Dev Has Been Blocked"
                })
            );
            expect(createNotificationService).toHaveBeenCalledWith(
                expect.anything(),
                expect.objectContaining({
                    recipientId: "user1",
                    type: "JOB_BLOCKED",
                    title: "Your Job Dev has been blocked by admin",
                })
            );
        });
    });

    describe("unblockJobByAdminService", () => {
        test("should unblock a job", async () => {
            const mockJob = { 
                _id: "1", 
                title: "Dev", 
                status: "paused", 
                postedBy: "user1",
                save: jest.fn().mockResolvedValue({}) 
            };
            (JobModel.findById as jest.Mock).mockResolvedValue(mockJob);
            (UserRepository.findById as jest.Mock).mockReturnValue({
                select: jest.fn().mockReturnThis(),
                lean: jest.fn().mockResolvedValue({ _id: "user1", name: "Recruiter Name", email: "r@e.com", recruiterData: { company: "c1" } })
            });
            (CompanyModel.findById as jest.Mock).mockReturnValue({
                select: jest.fn().mockReturnThis(),
                lean: jest.fn().mockResolvedValue({ name: "Company Name" })
            });

            const result = await unblockJobByAdminService({ jobId: "1", adminId: "admin1" });

            expect(result.success).toBe(true);
            expect(mockJob.save).toHaveBeenCalled();
            expect(mockJob.status).toBe("open");
        });
    });


    test("should throw error if job not found", async () => {
        (JobModel.findById as jest.Mock).mockResolvedValue(null);

        await expect(
            blockJobByAdminService({ jobId: "507f1f77bcf86cd799439011", reason: "Spam", adminId: "admin1" })
        ).rejects.toThrow();
    });

    test("should not block already blocked job", async () => {
        (JobModel.findById as jest.Mock).mockResolvedValue({
            status: "paused"
        });

        await expect(
            blockJobByAdminService({ jobId: "507f1f77bcf86cd799439011", reason: "Spam", adminId: "admin1" })
        ).rejects.toThrow("Job already blocked");
    });
});
