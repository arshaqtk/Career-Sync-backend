export interface CandidateApplicationDTO {
  id: string;
  job: {
    id: string;
    title: string;
    company: {
      _id: string;
      name: string;
      logo?: { key?: string; url?: string };
      location?: string;
    };
    location: string;
  };
  status: "Pending" | "Shortlisted" | "Selected" | "Rejected" | "Viewed";
  createdAt: Date;
}
