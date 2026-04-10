import { adminRecruiterListService, getAdminRecruiterDetailService, blockRecruiterByAdminService, unblockRecruiterByAdminService } from "../adminRecruiters.service";
import UserModel from "../../../user/models/user.model";
import { UserRepository } from "../../../user/repository/user.repository";
import { CompanyModel } from "../../../company/models/company.model";
import { sendEmail } from "../../../../shared/email/email.service";
import { CustomError } from "../../../../shared/utils/customError";

jest.mock("../../../user/models/user.model");
jest.mock("../../../user/repository/user.repository");
jest.mock("../../../company/models/company.model");
jest.mock("../../../../shared/email/email.service");

describe("Admin Recruiters Service", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("adminRecruiterListService", () => {
        test("should return a list of recruiters with pagination", async () => {
            const mockRecruiters = [{ _id: "1", name: "Recruiter 1", email: "r1@example.com", isActive: true }];
            (UserModel.aggregate as jest.Mock).mockResolvedValue(mockRecruiters);
            (UserModel.countDocuments as jest.Mock).mockResolvedValue(1);

            const result = await adminRecruiterListService({ page: 1, limit: 10 });

            expect(result.recruiters).toHaveLength(1);
            expect(result.pagination.total).toBe(1);
        });
    });

    describe("getAdminRecruiterDetailService", () => {
        test("should return recruiter details if found", async () => {
            const mockRecruiter = { 
                _id: "1", 
                role: "recruiter",
                populate: jest.fn().mockReturnThis() 
            };
            (UserRepository.findById as jest.Mock).mockReturnValue({
                populate: jest.fn().mockResolvedValue(mockRecruiter)
            });

            const result = await getAdminRecruiterDetailService("1");

            expect(result).toEqual(mockRecruiter);
        });
    });

    describe("blockRecruiterByAdminService", () => {
        test("should block an active recruiter", async () => {
            const mockUser = { _id: "1", name: "R1", email: "r1@example.com", isActive: true, recruiterData: { company: "c1" } };
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockUser);
            (CompanyModel.findById as jest.Mock).mockReturnValue({
                select: jest.fn().mockReturnThis(),
                lean: jest.fn().mockResolvedValue({ name: "Company 1" })
            });

            const result = await blockRecruiterByAdminService({ recruiterId: "1", reason: "Policy" });

            expect(result.success).toBe(true);
            expect(UserRepository.updateById).toHaveBeenCalled();
            expect(sendEmail).toHaveBeenCalled();
        });
    });

    describe("unblockRecruiterByAdminService", () => {
        test("should unblock a blocked recruiter", async () => {
            const mockUser = { _id: "1", name: "R1", email: "r1@example.com", isActive: false, recruiterData: { company: "c1" } };
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockUser);
            (CompanyModel.findById as jest.Mock).mockReturnValue({
                select: jest.fn().mockReturnThis(),
                lean: jest.fn().mockResolvedValue({ name: "Company 1" })
            });

            const result = await unblockRecruiterByAdminService({ recruiterId: "1" });

            expect(result.success).toBe(true);
            expect(UserRepository.updateById).toHaveBeenCalled();
            expect(sendEmail).toHaveBeenCalled();
        });
    });
});
