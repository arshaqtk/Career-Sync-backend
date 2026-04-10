import { adminCandidateListService, getAdminCandidateDetailService, blockCandidateByAdminService, unblockCandidateByAdminService } from "../adminCandidates.service";
import UserModel from "../../../user/models/user.model";
import { UserRepository } from "../../../user/repository/user.repository";
import { sendEmail } from "../../../../shared/email/email.service";
import { CustomError } from "../../../../shared/utils/customError";

jest.mock("../../../user/models/user.model");
jest.mock("../../../user/repository/user.repository");
jest.mock("../../../../shared/email/email.service");

describe("Admin Candidates Service", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("adminCandidateListService", () => {
        test("should return a list of candidates with pagination", async () => {
            const mockCandidates = [{ _id: "1", name: "John", email: "john@example.com", isActive: true }];
            (UserModel.aggregate as jest.Mock).mockResolvedValue(mockCandidates);
            (UserRepository.countByQuery as jest.Mock).mockResolvedValue(1);

            const result = await adminCandidateListService({ page: 1, limit: 10 });

            expect(result.candidates).toEqual(mockCandidates);
            expect(result.pagination.total).toBe(1);
            expect(UserModel.aggregate).toHaveBeenCalled();
        });
    });

    describe("getAdminCandidateDetailService", () => {
        test("should return candidate details if found", async () => {
            const mockCandidate = { _id: "1", name: "John", role: "candidate" };
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockCandidate);

            const result = await getAdminCandidateDetailService("1");

            expect(result).toEqual(mockCandidate);
        });

        test("should throw 404 if candidate not found", async () => {
            (UserRepository.findById as jest.Mock).mockResolvedValue(null);

            await expect(getAdminCandidateDetailService("1")).rejects.toThrow(new CustomError("Candidate not found", 404));
        });
    });

    describe("blockCandidateByAdminService", () => {
        test("should block an active candidate and send email", async () => {
            const mockUser = { _id: "1", name: "John", email: "john@example.com", isActive: true };
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockUser);
            (UserRepository.updateById as jest.Mock).mockResolvedValue({});
            (sendEmail as jest.Mock).mockResolvedValue({});

            const result = await blockCandidateByAdminService({ candidateId: "1", reason: "Spam" });

            expect(result.success).toBe(true);
            expect(UserRepository.updateById).toHaveBeenCalledWith("1", expect.objectContaining({ isActive: false }));
            expect(sendEmail).toHaveBeenCalled();
        });

        test("should throw 400 if user already blocked", async () => {
            const mockUser = { _id: "1", name: "John", email: "john@example.com", isActive: false };
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockUser);

            await expect(blockCandidateByAdminService({ candidateId: "1", reason: "Spam" })).rejects.toThrow(new CustomError("User already blocked", 400));
        });
    });

    describe("unblockCandidateByAdminService", () => {
        test("should unblock a blocked candidate and send email", async () => {
            const mockUser = { _id: "1", name: "John", email: "john@example.com", isActive: false };
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockUser);
            (UserRepository.updateById as jest.Mock).mockResolvedValue({});
            (sendEmail as jest.Mock).mockResolvedValue({});

            const result = await unblockCandidateByAdminService({ candidateId: "1" });

            expect(result.success).toBe(true);
            expect(UserRepository.updateById).toHaveBeenCalledWith("1", expect.objectContaining({ isActive: true }));
            expect(sendEmail).toHaveBeenCalled();
        });
    });
});
