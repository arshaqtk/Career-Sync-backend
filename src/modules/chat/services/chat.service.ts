import { QueryFilter, Types } from "mongoose"
import { ConversationModel } from "../models/conversation.model"
import { MessageModel } from "../models/message.model"
import { IMessage, MessagePayload } from "../types/message.type"
import { CustomError } from "../../../shared/utils/customError"

export const createConversation=async({user1,user2}:{user1:string,user2:string})=>{
  if(!user1||!user2){
    throw new CustomError("ID NOT FOUND")
  }

     const user1Id = new Types.ObjectId(user1)
  const user2Id = new Types.ObjectId(user2)
    const conversation=await ConversationModel.findOne({
        participants:{$all:[user1Id,user2Id]}
    })
    if(conversation) return conversation

    const newConversation=await ConversationModel.create({participants:[user1Id,user2Id]})

    return newConversation
}

export const blockUserService = async ({ conversationId, userId, targetUserId }: { conversationId: string; userId: string; targetUserId: string }) => {
  const conversation = await ConversationModel.findById(conversationId);

  if (!conversation) {
    throw new CustomError("Conversation not found", 404);
  }

  // Check requester is participant
  const isParticipant = conversation.participants.some(
    (id) => id.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new CustomError("User not part of this conversation", 403);
  }

  // Check target is also in conversation
  const isTargetParticipant = conversation.participants.some(
    (id) => id.toString() === targetUserId.toString()
  );

  if (!isTargetParticipant) {
    throw new CustomError("Target user not in conversation", 400);
  }

  if (conversation.blockedBy.has(userId)) {
    throw new CustomError("You have already blocked this user", 400);
  }

  conversation.blockedBy.set(userId, new Types.ObjectId(targetUserId));
  await conversation.save();

  return { success: true };
};

export const unblockUserService = async ({ conversationId, userId, targetUserId }: { conversationId: string; userId: string; targetUserId: string }) => {
  const conversation = await ConversationModel.findById(conversationId);

  if (!conversation) {
    throw new CustomError("Conversation not found", 404);
  }

  // Check requester is participant
  const isParticipant = conversation.participants.some(
    (id) => id.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new CustomError("User not part of this conversation", 403);
  }

  // Check target is also in conversation
  const isTargetParticipant = conversation.participants.some(
    (id) => id.toString() === targetUserId.toString()
  );

  if (!isTargetParticipant) {
    throw new CustomError("Target user not in conversation", 400);
  }

  // Check requester had blocked
  if (!conversation.blockedBy.has(userId.toString())) {
    throw new CustomError("You have not blocked this user", 400);
  }

  // Unblock
  conversation.blockedBy.delete(userId.toString());
  await conversation.save();

  return { success: true };
};

export const sendMessage=async({content,conversationId,receiverId,senderId}:MessagePayload)=>{
    const conversation = await ConversationModel.findById(conversationId)

     if (!conversation) {
    throw new Error("Conversation not found")
  }
  if(!receiverId){
    throw new Error("RecieverId not found")
  }

   const senderObjectId = new Types.ObjectId(senderId)
  const receiverObjectId = new Types.ObjectId(receiverId)

   const isParticipant = conversation.participants.some(
    (id) => id.equals(senderObjectId)
  )

  if (!isParticipant) {
    throw new Error("User not part of this conversation")
  }

  // Check if conversation is blocked
  const isBlocked = conversation.blockedBy.size > 0;
  if (isBlocked) {
    throw new CustomError("Cannot send message. This conversation is blocked.", 403);
  }

    const message=await MessageModel.create({conversationId,senderId:senderObjectId,receiverId:receiverObjectId,content})

    await ConversationModel.findByIdAndUpdate(conversationId, {
    lastMessage: content,
    lastMessageAt: new Date(),
  })

  // try{
  //   await createNotificationService({
  //    recipientId: receiverObjectId,
  //    senderId: senderObjectId,
    
  //    type: "NEW_CHAT_MESSAGE",
    
  //    title: "New message received",
    
  //    message: content
  //      ? content
  //      : "You have received a new chat message.",
    
  //    entityType:"chat",
  //    entityId: conversationId, 
  //   });
  // }catch(e){
  //   console.log("notification error",e)
  //   throw new CustomError("Failed to send notification")
  // }
  return message
}

export const getConvesationListService=async({userId,query}:{userId:string,query: {
  page: number
  limit: number
  search?: string 
}})=>{

const { page, limit,search } = query
const skip = (page - 1) * limit

  const userObjectId = new Types.ObjectId(userId)

  const conversations=await ConversationModel.aggregate([

   { $match:{participants:userObjectId}},

   {$sort:{lastMessageAt:-1}},

   { $skip: skip },
      { $limit: limit },

{
  $lookup:{
    from:"users",
    localField:"participants",
    foreignField:"_id",
    as:"participantsData"
  },
},

{$addFields:{
  receiver:{
    $arrayElemAt:[{
      $filter:{
        input:"$participantsData",
        as:"user",
        cond:{$ne:["$$user._id",userObjectId]},
      }
    },0,]
  }
}},

{
  $project:{
    lastMessage:1,
    lastMessageAt:1,
    blockedBy: 1,
    receiver:{
      _id:1,
      name:1,
      email:1,
      profilePictureUrl: "$receiver.profilePicture.url"
    }
  }
}

])

return conversations
}

export const getMessagesService=async({conversationId,userId,}:
  {conversationId:string,userId:string})=>{

  const conversation = await ConversationModel.findById(conversationId);

  if (!conversation) {
    throw new CustomError("Conversation not found", 404);
  }

  const isParticipant = conversation.participants.some(
    (id) => id.toString() === userId.toString()
  );

  if (!isParticipant) {
    console.error(`User ${userId} attempted to access conversation ${conversationId} but is not a participant. Participants:`, conversation.participants);
    throw new CustomError("unAuthorized User Not Found", 403);
  }
  // const limit=20
  // const page=1
  // const skip=limit*page
 
  const clearedAt = conversation.clearedAt.get(userId);
const query: QueryFilter<IMessage> = { conversationId };

if (clearedAt) { 
  query.createdAt = { $gt: clearedAt };
}

const messages = await MessageModel
  .find(query)
  .sort({ createdAt: 1 })
  .lean();

  return messages 
}

export const clearMessageService=async({conversationId,userId}:{conversationId:string,userId:string})=>{
  const conversation = await ConversationModel.findById(conversationId);

  if (!conversation) {
    throw new CustomError("Conversation not found", 404);
  }

  const isParticipant = conversation.participants.some(
    (id) => id.toString() === userId.toString()
  );

  if (!isParticipant) {
    throw new CustomError("Unauthorized", 403);
  }

  // const clearMessage= await MessageModel.deleteMany({conversationId:conversationId})

  // const clearLastMessage = await ConversationModel.findByIdAndUpdate({_id:conversationId },{ lastMessage: "" },{ new: true });

  await ConversationModel.updateOne({ _id: conversationId },{ $set: {[`clearedAt.${userId}`]: new Date()}});
    return { success: true };
}

export const deleteConversationService = async ({
  conversationId,
}: {
  conversationId: string
}) => {
  if (!conversationId) {
    throw new CustomError("Conversation ID is required", 400)
  }

  const conversation = await ConversationModel.findByIdAndDelete(
    conversationId
  )

  if (!conversation) {
    throw new CustomError("Conversation not found", 404)
  }

  await MessageModel.deleteMany({ conversationId })
}
