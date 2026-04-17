import { jobRepository } from "../../jobs/repository/job.repository";
import { CustomError } from "../../../shared/utils/customError";
import { IApplyJobDTO } from "../dto/applyJob.dto";
import * as applicationRepository from "../repository/application.repositories";
import { CandidateApplicationDTO } from "../dto/candiateApplication.dto";
import { IApplicationPopulated } from "../types/applicatioModel.types";
import { ApplicationQuery } from "../types/applicationQuery.types";
import { createNotificationService } from "../../../modules/notification/services/createNotification.service";
import { io } from "../../../server";
import { ApplicationModel } from "../models/application.model";
import { Types } from "mongoose";
import { getResumeDownloadUrl } from "../../../shared/utils/getResumeDownloadUrl";

export const applyForJob = async (candidateId: string, data: IApplyJobDTO) => {
  if (!candidateId) throw new CustomError("User Not Found", 404);

  const job = await jobRepository.findById(data.jobId);
  if (!job) throw new CustomError("Job not found", 404);

  const existing = await applicationRepository.findOne({
    candidateId,
    jobId: data.jobId,
  });
  if (job.status === "closed") {
    throw new CustomError("This job is no longer accepting applications", 410);
  }
  if (existing) throw new CustomError("Already applied", 409);
  if (!job.postedBy) throw new CustomError("Something went wrong", 500);

  const application = await applicationRepository.create({
    candidateId,
    recruiterId: job.postedBy.toString(),
    jobId: data.jobId,
    resume: {
      key: data.resumeKey,
      originalName: data.resumeOriginalName,
    },
    coverLetter: data.coverLetter,
    currentRole: data.currentRole,
    experience: data.experience,
    noticePeriod: data.noticePeriod,
    expectedSalary: data.expectedSalary,
    status: "Pending",
  });
  if (application) {
    await jobRepository.updateById(data.jobId, {
      $inc: { applicationCount: 1 },
    });
  }

  await createNotificationService(io, {
    recipientId: job.postedBy.toString(),
    senderId: candidateId,
    entityId: data.jobId,
    title: `New application received`,
    message: `A candidate has applied for your job "${job.title}". Review the application to proceed.`,
    type: "APPLICATION_SUBMITTED",
  });

  return application;
};

export const getMyApplications = async (
  candidateId: string,
  query: ApplicationQuery
): Promise<{
  applications: CandidateApplicationDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> => {
  if (!candidateId) {
    throw new CustomError("User Not Found", 404);
  }

  const { status, sortBy = "newest", page = "1", limit = "10" } = query;

  const pageNumber = Number(page);
  const limitNumber = Number(limit);

  const filter: Record<string, any> = {
    candidateId,
  };

  if (status && status !== "all") {
    filter.status = status;
  }

  const sortOrder = sortBy === "newest" ? -1 : 1;
  const skip = (pageNumber - 1) * limitNumber;

  const [applications, total] = await Promise.all([
    applicationRepository.findMany({
      filter,
      populate: {
        path: "jobId",
        select: "title company location salary",
        populate: {
          path: "company",
          select: "name logo location",
        },
      },
      sort: { createdAt: sortOrder },
      skip,
      limit: limitNumber,
    }),
    applicationRepository.countByQuery(filter),
  ]);

  const mappedApplications: CandidateApplicationDTO[] = applications.map(
    (app:IApplicationPopulated) => ({
      id: app._id.toString(),
      job: {
        id: (app.jobId as any)._id.toString(),
        title: (app.jobId as any).title,
        company: (app.jobId as any).company,
        location: (app.jobId as any).location,
      },
      status: app.status,
      createdAt: app.createdAt,
    })
  );

  return {
    applications: mappedApplications,
    pagination: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.ceil(total / limitNumber),
    },
  };
};

export const getCandidateApplicationDetailService = async (
  applicationId: string
) => {
  if (!applicationId) {
    throw new CustomError("Application ID not found", 400);
  }
  const pipeline = [
    {
      $match: {
        _id: new Types.ObjectId(applicationId),
      },
    },

    {
      $lookup: {
        from: "jobs",
        localField: "jobId",
        foreignField: "_id",
        as: "job",
      },
    },
    { $unwind: "$job" },

    {
      $lookup: {
        from: "users",
        localField: "recruiterId",
        foreignField: "_id",
        as: "recruiter",
      },
    },
    { $unwind: "$recruiter" },

    {
      $lookup: {
        from: "companies",
        localField: "job.company",
        foreignField: "_id",
        as: "companyDetails",
        pipeline: [
          {
            $project: {
              _id: 1,
              name: 1,
              logo: 1,
              location: 1,
              website: 1,
              description: 1,
              industry: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: {
        path: "$companyDetails",
        preserveNullAndEmptyArrays: true,
      },
    },

    {
      $project: {
        _id: 0,

        application: {
          id: { $toString: "$_id" },
          status: "$status",
          experience: "$experience",
          currentRole: "$currentRole",
          resume: "$resume",
          coverLetter: "$coverLetter",
          expectedSalary: "$expectedSalary",
          noticePeriod: "$noticePeriod",
          decisionNote: "$decisionNote",
          appliedAt: "$createdAt",
          updatedAt: "$updatedAt",
        },

        job: {
          id: { $toString: "$job._id" },
          title: "$job.title",
          description: "$job.description",
          skills: "$job.skills",
          experienceMin: "$job.experienceMin",
          experienceMax: "$job.experienceMax",
          salary: "$job.salary",
          field: "$job.field",
          location: "$job.location",
          remote: "$job.remote",
          jobType: "$job.jobType",
          company: "$companyDetails",
        },

        recruiter: {
          name: "$recruiter.name",
          email: "$recruiter.email",
          id: "$recruiter._id",
        },
      },
    },
  ];

  const result = await ApplicationModel.aggregate(pipeline);

  if (!result.length) {
    throw new CustomError("Application not found", 404);
  }

  const appDetail = result[0];
  if (appDetail.application.resume?.key) {
    appDetail.application.resumeUrl = await getResumeDownloadUrl(
      appDetail.application.resume.key,
      "download"
    );
    appDetail.application.resumeName = appDetail.application.resume.originalName;
  }

  return appDetail;
};
