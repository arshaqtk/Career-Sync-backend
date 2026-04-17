import expressAsyncHandler from "express-async-handler";
import { CustomError } from "../../../shared/utils/customError";
import { Request, Response } from "express";
import { addCandidateExperienceService, deleteCandidateExperienceService, updateCandidateProfileExperienceService } from "../services/candidateExperience.service";

export const addCandidateProfileExperienceController=expressAsyncHandler(async (req: Request, res: Response) => {
    const userId = req.auth?.id as string;
    if (!userId) {
      throw new CustomError("unAuthorized User Not Found", 401);
    }
    const {experience}=req.body
    const addedExperince = await addCandidateExperienceService(userId,experience)
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: addedExperince,
    });
  })


  export const updateCandidateProfileExperienceController=expressAsyncHandler(async(req:Request,res:Response)=>{
  
    const userId=req.auth?.id as string
    if(!userId){
       throw new CustomError("unAuthorized User Not Found", 401);
    }

    const experienceId=req.params.id as string
    const {experience}=req.body
    const updatedExperience=await updateCandidateProfileExperienceService({userId,experienceId,experience})
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: updatedExperience,
    });
  })

  export const deleteCandidateExperienceController=expressAsyncHandler(async(req:Request,res:Response)=>{
    const userId=req.auth?.id as string
    if(!userId){
       throw new CustomError("unAuthorized User Not Found", 401);
    }
    const experienceId=req.params.id
    const deletedExperience=await deleteCandidateExperienceService(userId,String(experienceId))
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: deletedExperience,
    });
  })