import expressAsyncHandler from "express-async-handler";
import { CustomError } from "../../../shared/utils/customError";
import { Request, Response } from "express";
import { addCandidateEducationeService,deleteCandidateEducationService,updateCandidateEducationService } from "../services/candidateEducation.service";

export const addCandidateEducationController=expressAsyncHandler(async (req: Request, res: Response) => {
    const userId = req.auth?.id as string;
    if (!userId) {
      throw new CustomError("unAuthorized User Not Found", 401);
    }
    const {education}=req.body
    const addedEducation = await addCandidateEducationeService(userId,education)
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: addedEducation,
    });
  })


  export const updateCandidateEducationController=expressAsyncHandler(async(req:Request,res:Response)=>{
  
    const userId=req.auth?.id as string
    if(!userId){
       throw new CustomError("unAuthorized User Not Found", 401);
    }

    const educationId=req.params.id
    const {education}=req.body
    const updatedEducation=await updateCandidateEducationService({userId,educationId:String(educationId),education})
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: updatedEducation,
    });
  })

  export const deleteCandidateEducationController=expressAsyncHandler(async(req:Request,res:Response)=>{
    const userId=req.auth?.id as string
    if(!userId){
       throw new CustomError("unAuthorized User Not Found", 401);
    }
    const educationId=req.params.id
    const deletedEducation=await deleteCandidateEducationService(userId,String(educationId))
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: deletedEducation,
    });
  })