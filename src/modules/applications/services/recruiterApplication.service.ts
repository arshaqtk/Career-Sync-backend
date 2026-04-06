import * as applicationRepository from "../repository/application.repositories";
import { RecruiterApplicationDTO } from "../dto/recruiterApplication.dto";
import { ApplicationQuery } from "../types/applicationQuery.types";
import { IApplicationPopulated } from "../types/applicatioModel.types";
import { CustomError } from "../../../shared/utils/customError";
import { io } from "../../../server";
import { createNotificationService } from "../../notification/services/createNotification.service";
import { sendApplicationStatusUpdateEmail } from "./sendEmail.service";
import { APPLICATION_STATUS, ApplicationStatus } from "../types/applicationStatus.types";
import { getResumeDownloadUrl } from "../../../shared/utils/getResumeDownloadUrl";

export const getRecruiterApplications = async (
  recruiterId: string,
  query: ApplicationQuery
): Promise<{
  applications: RecruiterApplicationDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> => {
  const { page, limit, status, search, sortBy } = query;
  const filter: any = { recruiterId };

  filter.status = { $nin: ["Pending", "Shortlisted"] };

  if (
    status &&
    status !== "all" &&
    status !== "Pending" &&
    status !== "Shortlisted"
  ) {
    filter.status = status;
  }

  const sort: 1 | -1 = sortBy === "newest" ? -1 : 1;
  const skip = (Number(page) - 1) * Number(limit);

  const applications = (await applicationRepository.findMany({
    filter,
    populate: [{ path: "jobId" }, { path: "candidateId" }],
    sort: { createdAt: sort },
    limit: Number(limit),
    skip,
  })) as unknown as IApplicationPopulated[];
  const mappedApplications = applications.map((app) => ({
    id: app._id.toString(),
    candidate: {
      id: app.candidateId._id,
      name: app.candidateId.name,
      email: app.candidateId.email,
      skills: app.candidateId.candidateData.skills,
      resume: app.candidateId.candidateData.resume?.key,
    },
    job: {
      id: app.jobId._id,
      title: app.jobId.title,
      company: app.jobId.company,
    },
    currentRole: app.currentRole,
    experience: app.experience,
    status: app.status,
    coverLetter: app.coverLetter,
    expectedSalary: app.expectedSalary,
    noticePeriod: app.noticePeriod,
    createdAt: app.createdAt,
  }));

  const total = await applicationRepository.countByQuery(filter);

  return {
    applications: mappedApplications,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / Number(limit)),
    },
  };
};

export const getApplicationsByJob = async (
  jobId: string
): Promise<RecruiterApplicationDTO[]> => {
  if (!jobId) throw new CustomError("Id Not Found");
  const applications = (await applicationRepository.findMany({
    filter: { jobId },
    populate: [{ path: "jobId" }, { path: "candidateId" }],
  })) as unknown as IApplicationPopulated[];

  return applications.map((app) => ({
    id: app._id.toString(),
    candidate: {
      id: app.candidateId._id,
      name: app.candidateId.name,
      email: app.candidateId.email,
      skills: app.candidateId.candidateData.skills,
      resume: app.candidateId.candidateData.resume?.key,
    },
    job: {
      id: app.jobId._id,
      title: app.jobId.title,
      company: app.jobId.company,
    },
    currentRole: app.currentRole,
    experience: app.experience,
    status: app.status,
    coverLetter: app.coverLetter,
    expectedSalary: app.expectedSalary,
    noticePeriod: app.noticePeriod,
    createdAt: app.createdAt,
  }));
};

export const getApplicantDetails = async (applicationId: string) => {
  const application = await applicationRepository.findById({
    id: applicationId,
    populate: [
      {
        path: "candidateId",
        select: "_id name email phone profilePicture location",
      },
      { path: "recruiterId", select: "_id" },
      {
      path: "jobId",
      select: "title company location jobType salary",
      populate: {
        path: "company",
        select: "name"
      }
    }
    ],
    select:
      "status resume coverLetter experience currentRole expectedSalary noticePeriod createdAt viewedAt",
  });
  if (!application) throw new CustomError("Application not found", 404);
  if (!application.viewedAt) {
    await applicationRepository.update(applicationId, {
      viewedAt: new Date(),
      status: "Viewed",
    });
    try {
      await createNotificationService(io, {
        recipientId: application.candidateId._id,
        senderId: application.recruiterId._id,
        entityId: applicationId,
        title: "Application Viewed",
        message: `A recruiter has viewed your application for "${application.jobId.title}".`,
        type: "APPLICATION_VIEWED",
      });
    } catch (err) {
      console.log("notification error", err);
    }
  }
  return application;
};

export const updateApplicationStatusService = async (
  applicationId: string,
  status: Exclude<ApplicationStatus, "Viewed">
) => {
  if (!Object.values(APPLICATION_STATUS).includes(status)) {
    throw new CustomError("Invalid application status", 400);
  }

  const application = (await applicationRepository.findById({
    id: applicationId,
    populate: [
      { path: "candidateId", select: "name email " },
      {
        path: "jobId",
        select: "title company location jobType",
      },
      { path: "recruiterId", select: "_id" },
    ],
  })) as unknown as IApplicationPopulated;

  if (!application) {
    throw new CustomError("Application not found", 404);
  }

  const updated = await applicationRepository.update(applicationId, { status });

  await sendApplicationStatusUpdateEmail({
    email: application.candidateId?.email,
    candidateName: application.candidateId.name,
    jobTitle: application.jobId.title,
    newStatus: status,
    companyName: application.jobId.company,
    jobLocation: application.jobId.location,
    employmentType: application.jobId.jobType,
  });

  await createNotificationService(io, {
    recipientId: application.candidateId._id,
    senderId: application.recruiterId._id,
    entityId: applicationId,
    title: "Application Status Updated",
    message: `Your application for "${application.jobId.title}" is now marked as ${application.status}.`,
    type: "APPLICATION_UPDATED",
  });

  return updated;
};

export const ViewResumeService = async (applicationId: string, key: string) => {
  const Applicationresume = await applicationRepository.findById({
    id: applicationId,
    select: "resume",
  });
  if (Applicationresume?.resume.key != key)
    throw new CustomError("Resume not found", 404);

  const resumeUrl = await getResumeDownloadUrl(key, "view");
  return resumeUrl;
};
