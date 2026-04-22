import expressAsyncHandler from "express-async-handler"
import { Request, Response } from "express"
import { blockUserService, unblockUserService } from "../services/chat.service"

export const blockUser=expressAsyncHandler(async(req:Request,res:Response)=>{
    const {conversationId}=req.params
    const {targetUserId} = req.body
    const userId=req.auth?.id as string
    const result=await blockUserService({conversationId,userId,targetUserId})
    res.status(200).json({success:true,data:result})
})

export const unblockUser=expressAsyncHandler(async(req:Request,res:Response)=>{
    const {conversationId}=req.params
    const {targetUserId} = req.body
    const  userId=req.auth?.id as string
    const result=await unblockUserService({conversationId,userId,targetUserId})
    res.status(200).json({success:true,data:result})
})