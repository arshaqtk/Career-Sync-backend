import { InterviewMode } from "../types/interview.type";

export interface CandidateInterviewsDTO {
  _id: string;
  jobTitle: string;
  company: {
    _id: string;
    name: string;
    logo?: { key?: string; url?: string };
    location?: string;
  };
  roundType: "Final" | "Technical" | "Hr" | "Managerial";
  status:
    | "Pending"
    | "Scheduled"
    | "Rescheduled"
    | "InProgress"
    | "Completed"
    | "Selected"
    | "Rejected"
    | "Cancelled";
  startTime?: string;
  endTime?: string;
  meetingLink?: string;
  location?: string;
  createdAt: Date;
  roundNumber: number;
  mode: InterviewMode;
}