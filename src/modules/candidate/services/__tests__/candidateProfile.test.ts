import { addCandidateEducationeService, updateCandidateEducationService } from "../candidateEducation.service";
import { addCandidateExperienceService, updateCandidateProfileExperienceService } from "../candidateExperience.service";
import { UserRepository } from "../../../user/repository/user.repository";

jest.mock("../../../user/repository/user.repository");

describe("Candidate Profile Services", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("candidateEducation.service", () => {
        const userId = "user123";
        const education = {
            school: "Test University",
            standard: "Undergraduate",
            startDate: new Date(),
            endDate: new Date()
        };

        test("addCandidateEducationeService should call UserRepository.updateNestedArray", async () => {
            await addCandidateEducationeService(userId, education as any);
            expect(UserRepository.updateNestedArray).toHaveBeenCalledWith(userId, "candidateData.education", education);
        });

        test("updateCandidateEducationService should call UserRepository.updateEducation with formatted updates", async () => {
            const educationId = "edu123";
            await updateCandidateEducationService({ userId, educationId, education: education as any });
            
            expect(UserRepository.updateEducation).toHaveBeenCalledWith(
                userId,
                educationId,
                expect.objectContaining({
                    "candidateData.education.$.school": "Test University",
                    "candidateData.education.$.standard": "Undergraduate"
                })
            );
        });
    });

    describe("candidateExperience.service", () => {
        const userId = "user123";
        const experience = {
            company: "Test Corp",
            role: "Developer",
            startDate: new Date(),
            endDate: new Date()
        };

        test("addCandidateExperienceService should call UserRepository.updateNestedArray", async () => {
            await addCandidateExperienceService(userId, experience as any);
            expect(UserRepository.updateNestedArray).toHaveBeenCalledWith(userId, "candidateData.experience", experience);
        });

        test("updateCandidateProfileExperienceService should call UserRepository.updateExperience with formatted updates", async () => {
            const experienceId = "exp123";
            await updateCandidateProfileExperienceService({ userId, experienceId, experience: experience as any });

            expect(UserRepository.updateExperience).toHaveBeenCalledWith(
                userId,
                experienceId,
                expect.objectContaining({
                    "candidateData.experience.$.company": "Test Corp",
                    "candidateData.experience.$.role": "Developer"
                })
            );
        });
    });
});
