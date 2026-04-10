import { CompanyService } from "../company.service";
import { CompanyModel } from "../../models/company.model";
import { UserRepository } from "../../../../modules/user/repository/user.repository";
import { CustomError } from "../../../../shared/utils/customError";
import { JobModel } from "../../../jobs/models/job.model";
import { Types } from "mongoose";

jest.mock("../../models/company.model");
jest.mock("../../../../modules/user/repository/user.repository");
jest.mock("../../../jobs/models/job.model");

describe("Company Service", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("createCompany", () => {
        const recruiterId = new Types.ObjectId().toString();
        const data = { name: "Test Corp", industry: "Tech" };

        test("should throw error if recruiter not found", async () => {
            (UserRepository.findById as jest.Mock).mockResolvedValue(null);
            await expect(CompanyService.createCompany(recruiterId, data)).rejects.toThrow(new CustomError("Recruiter not found", 404));
        });

        test("should throw error if user is not a recruiter", async () => {
            (UserRepository.findById as jest.Mock).mockResolvedValue({ role: "candidate" });
            await expect(CompanyService.createCompany(recruiterId, data)).rejects.toThrow(new CustomError("Only recruiters can create a company", 403));
        });

        test("should throw error if recruiter is already linked to a company", async () => {
            (UserRepository.findById as jest.Mock).mockResolvedValue({ 
                role: "recruiter", 
                recruiterData: { company: new Types.ObjectId() } 
            });
            await expect(CompanyService.createCompany(recruiterId, data)).rejects.toThrow(new CustomError("Recruiter already linked to a company", 400));
        });

        test("should throw error if company name already exists", async () => {
            (UserRepository.findById as jest.Mock).mockResolvedValue({ role: "recruiter" });
            (CompanyModel.findOne as jest.Mock).mockResolvedValue({ name: "Test Corp" });
            
            await expect(CompanyService.createCompany(recruiterId, data)).rejects.toThrow(new CustomError("Company with this name already exists", 400));
        });

        test("should successfully create a company and link it to recruiter", async () => {
            (UserRepository.findById as jest.Mock).mockResolvedValue({ role: "recruiter" });
            (CompanyModel.findOne as jest.Mock).mockResolvedValue(null);
            
            const mockCompany = { _id: new Types.ObjectId(), name: "Test Corp" };
            (CompanyModel.create as jest.Mock).mockResolvedValue(mockCompany);

            const result = await CompanyService.createCompany(recruiterId, data);
            
            expect(result).toEqual(mockCompany);
            expect(CompanyModel.create).toHaveBeenCalledWith(expect.objectContaining({
                name: "Test Corp",
                verificationStatus: "pending",
                isActive: true
            }));
            expect(UserRepository.updateById).toHaveBeenCalledWith(recruiterId, expect.objectContaining({
                "recruiterData.companyApprovalStatus": "approved"
            }));
        });
    });

    describe("getCompanyById", () => {
        test("should return company with populated fields", async () => {
            const companyId = new Types.ObjectId().toString();
            const mockCompany = { _id: companyId, name: "Test Corp" };

            (CompanyModel.findById as jest.Mock).mockReturnValue({
                populate: jest.fn().mockReturnValue({
                    populate: jest.fn().mockReturnValue({
                        populate: jest.fn().mockResolvedValue(mockCompany)
                    })
                })
            });

            const result = await CompanyService.getCompanyById(companyId);
            expect(result).toEqual(mockCompany);
            expect(CompanyModel.findById).toHaveBeenCalledWith(companyId);
        });

        test("should throw error if company not found", async () => {
            const companyId = new Types.ObjectId().toString();
            (CompanyModel.findById as jest.Mock).mockReturnValue({
                populate: jest.fn().mockReturnValue({
                    populate: jest.fn().mockReturnValue({
                        populate: jest.fn().mockResolvedValue(null)
                    })
                })
            });

            await expect(CompanyService.getCompanyById(companyId)).rejects.toThrow(new CustomError("Company not found", 404));
        });
    });

    describe("updateCompany", () => {
        const recruiterId = new Types.ObjectId().toString();
        const companyId = new Types.ObjectId().toString();
        const mockCompany = {
            _id: companyId,
            owner: new Types.ObjectId(recruiterId),
            save: jest.fn().mockResolvedValue(true)
        };

        test("should throw error if not owner", async () => {
            (CompanyModel.findById as jest.Mock).mockResolvedValue({ ...mockCompany, owner: new Types.ObjectId() });
            await expect(CompanyService.updateCompany(recruiterId, companyId, {})).rejects.toThrow(new CustomError("Only the owner can update the company profile", 403));
        });

        test("should successfully update company bypassing restricted fields", async () => {
            (CompanyModel.findById as jest.Mock).mockResolvedValue(mockCompany);
            
            const updates = { name: "New Name", verificationStatus: "approved" as any };
            const result = await CompanyService.updateCompany(recruiterId, companyId, updates);
            
            expect(result.name).toBe("New Name");
            expect(mockCompany.save).toHaveBeenCalled();
            expect(updates).not.toHaveProperty("verificationStatus"); // ensure restricted fields are excluded
        });
    });

    describe("blockCompany", () => {
        test("should block the company correctly", async () => {
            const companyId = new Types.ObjectId().toString();
            const mockCompany = { _id: companyId, save: jest.fn().mockResolvedValue(true) } as any;
            (CompanyModel.findById as jest.Mock).mockResolvedValue(mockCompany);

            const result = await CompanyService.blockCompany(companyId, "Spam");
            
            expect(result.isActive).toBe(false);
            expect(result.blockReason).toBe("Spam");
            expect(mockCompany.save).toHaveBeenCalled();
        });
    });

    describe("joinCompany", () => {
        test("should throw error if recruiter already pending", async () => {
            const recruiterId = new Types.ObjectId().toString();
            const companyId = new Types.ObjectId().toString();
            const mockCompany = { _id: companyId, recruiters: [], pendingRecruiters: [new Types.ObjectId(recruiterId)] };
            (CompanyModel.findById as jest.Mock).mockResolvedValue(mockCompany);

            await expect(CompanyService.joinCompany(recruiterId, companyId)).rejects.toThrow(new CustomError("You have already joined or requested to join this company", 400));
        });

        test("should add recruiter to pending list and update user", async () => {
            const recruiterId = new Types.ObjectId().toString();
            const companyId = new Types.ObjectId().toString();
            const mockCompany = { _id: companyId, recruiters: [], pendingRecruiters: [], save: jest.fn().mockResolvedValue(true) };
            (CompanyModel.findById as jest.Mock).mockResolvedValue(mockCompany);

            await CompanyService.joinCompany(recruiterId, companyId);
            expect(mockCompany.pendingRecruiters).toHaveLength(1);
            expect(mockCompany.save).toHaveBeenCalled();
            expect(UserRepository.updateById).toHaveBeenCalledWith(recruiterId, expect.objectContaining({
                "recruiterData.companyApprovalStatus": "pending"
            }));
        });
    });
});
