import { CustomError } from "../../../shared/utils/customError";
import { UserRepository } from "../../user/repository/user.repository";
import { getResumeDownloadUrl } from "../../../shared/utils/getResumeDownloadUrl";
import { uploadResume } from "./resumeUploadS3.service";
import { deleteFromS3 } from "../../../shared/utils/deleteFromS3";
import UserModel from "../../user/models/user.model";
import { candidateSkillService } from "./candidateSkill.service";
import { addCandidateExperienceService } from "./candidateExperience.service";
import { addCandidateEducationeService } from "./candidateEducation.service";
import { UserService } from "../../user/services/user.service";
import { ParsedResume } from "../types/resume.types";



export const getUserByIdService = async (userId: string) => {
  return UserModel
    .findById(userId)
    .select("candidateData.isProfileInitialized");
};




export const getResumeService = async ({ userId, mode }: { userId: string, mode: "download" | "view" }) => {
  const user = await UserRepository.findById(userId)
  const resumeKey = user?.candidateData?.resume?.key
  if (!resumeKey) {
    throw new CustomError("Resume is not exist")
  }
  const url = await getResumeDownloadUrl(resumeKey, mode);

  return url
}

export const deleteResumeService=async({userId}:{userId:string})=>{
  await UserRepository.removeFieldById(userId,{"candidateData.resume": 1})
}



export const updateResumeService = async (
  userId: string,
  file: Express.Multer.File,
  parsed: ParsedResume
) => {

  if (!file.buffer || file.buffer.length === 0) {
    throw new Error("Uploaded file is empty");
  }
  const { key } = await uploadResume(file, userId);

  const updateResume = await UserRepository.updateById(userId, {
    "candidateData.resume.key": key,
    "candidateData.resume.originalName": file.originalname,
    "candidateData.resume.uploadedAt": new Date(),
    "candidateData.resumeData": parsed,
  });
  return updateResume
};


export const initializeProfileFromResumeService = async (
  userId: string,
  file: Express.Multer.File,
  parsed: ParsedResume
) => {
  const { key } = await uploadResume(file, userId);

  // Group core profile updates in one atomic operation
  const coreUpdate = {
    "candidateData.resume.key": key,
    "candidateData.resume.originalName": file.originalname,
    "candidateData.resume.uploadedAt": new Date(),
    "candidateData.resumeData": parsed,
    "candidateData.isProfileInitialized": true,
    "candidateData.about": parsed.summary || "",
  };

  // Perform core update first to establish the profile state
  const updatedUser = await UserModel.findByIdAndUpdate(userId, { $set: coreUpdate }, { new: true });

  // Then perform auxiliary updates in parallel (skills, experience, education)
  await Promise.allSettled([
    // skills
    parsed?.skills?.length
      ? candidateSkillService(userId, parsed.skills)
      : Promise.resolve(null),

    // experience
    parsed?.experience?.length
      ? Promise.all(parsed.experience.map(exp => addCandidateExperienceService(userId, exp as any)))
      : Promise.resolve(null),

    // education
    parsed?.education?.length
      ? Promise.all(parsed.education.map(edu => addCandidateEducationeService(userId, edu as any)))
      : Promise.resolve(null),
  ]);

  // Return the updated user document (fetch again to get the latest state with nested arrays)
  return UserModel.findById(userId);
};