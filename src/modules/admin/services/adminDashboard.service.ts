import { endOfDay, startOfDay, subDays } from "date-fns"
import * as applicationRepository from "../../applications/repository/application.repositories";

import { jobRepository } from "../../jobs/repository/job.repository"
import { UserRepository } from "../../user/repository/user.repository"
import UserModel from "../../user/models/user.model"
import { JobModel } from "../../jobs/models/job.model"
import { ApplicationModel } from "../../applications/models/application.model"
import { CompanyModel } from "../../company/models/company.model"

const DAY_LABEL_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
})

const MONTH_LABEL_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
})


export const adminDashboardStatsService = async () => {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const endOfToday = new Date() 
  endOfToday.setHours(23, 59, 59, 999)
  const recruitersCount = await UserRepository.countByQuery({ role: "recruiter" })
  const candidateCount = await UserRepository.countByQuery({ role: "candidate" })
  const activeJobsCount = await jobRepository.countByQuery({ status: "open" })
  const applicationsTodayCount = await applicationRepository.countByQuery({  
    createdAt: {
      $gte: startOfToday,
      $lte: endOfToday,
    },
  })

  return {
    recruitersCount, candidateCount,
    activeJobsCount, applicationsTodayCount
  }
}

export const adminDashboardService = async () => {
  const endDate = endOfDay(new Date())
  const startDate = startOfDay(subDays(new Date(), 30))
  const sevenDaysAgo = startOfDay(subDays(new Date(), 6))
  const sixMonthsAgo = startOfDay(subDays(new Date(), 180))
  const startOfToday = startOfDay(new Date())
  const endOfToday = endOfDay(new Date())

  //============Stats=======================

 const [
  totalUsers,
  recruiters,
  candidates,
  totalCompanies,
  approvedCompanies,
  pendingCompanies,
  openJobs,
  pausedJobs,
  closedJobs,
  applicationsLast30Days,
  applicationsToday,
 ] = await Promise.all([
  UserRepository.countByQuery({}),
  UserRepository.countByQuery({ role: "recruiter" }),
  UserRepository.countByQuery({ role: "candidate" }),
  CompanyModel.countDocuments({}),
  CompanyModel.countDocuments({ verificationStatus: "approved" }),
  CompanyModel.countDocuments({ verificationStatus: "pending" }),
  jobRepository.countByQuery({ status: "open" }),
  jobRepository.countByQuery({ status: "paused" }),
  jobRepository.countByQuery({ status: "closed" }),
  applicationRepository.countByQuery({
    createdAt: {
      $gte: startDate,
      $lte: endDate,
    },
  }),
  applicationRepository.countByQuery({
    createdAt: {
      $gte: startOfToday,
      $lte: endOfToday,
    },
  }),
])

  //===========RecruiterOverview===================

  const recruiterOverview = await UserModel.aggregate([
    {
      $match: {
        role: "recruiter"
      }
    },
    {
      $lookup: {
        from: "jobs",
        localField: "_id",
        foreignField: "postedBy",
        as: "jobs"
      },
    },
    {
      $project: {
        id: "$_id",
        name: "$name",
        company: "$recruiterData.companyName",
        status: {
          $cond: {
            if: { $eq: ["$isActive", true] },
            then: "Active",
            else: "Blocked",
          },
        },
        lastActive: "$lastLoginAt",
        jobsPosted: { $size: "$jobs" },
      },
    },
    {
      $sort: { lastActive: -1 },
    },
    {
      $limit: 5,
    },

  ])

  //=================System health====================
  let status: "Stable" | "Warning" | "Critical" = "Stable"

  if (pendingCompanies > 10 || pausedJobs > 20) {
    status = "Warning"
  }

  if (pendingCompanies > 20 || pausedJobs > 40) {
    status = "Critical"
  }

  //=================Chart Data====================

  // 1. User Growth (Last 6 Months)
  const userGrowth = await UserModel.aggregate([
    {
      $match: {
        createdAt: { $gte: sixMonthsAgo }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        },
        recruiters: {
          $sum: {
            $cond: [{ $eq: ["$role", "recruiter"] }, 1, 0],
          },
        },
        candidates: {
          $sum: {
            $cond: [{ $eq: ["$role", "candidate"] }, 1, 0],
          },
        },
      }
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
    {
        $project: {
            year: "$_id.year",
            month: "$_id.month",
            recruiters: 1,
            candidates: 1,
            total: { $add: ["$recruiters", "$candidates"] },
            _id: 0,
        }
    }
  ]);

  // 2. Job Category Distribution
  const categoryDistribution = await JobModel.aggregate([
    {
      $group: {
        _id: "$field",
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } },
    {
        $project: {
            name: "$_id",
            value: "$count",
            _id: 0
        }
    }
  ]);

  // 3. Application Activity (Last 7 Days)
  const rawActivityData = await ApplicationModel.aggregate([
      {
          $match: {
              createdAt: { $gte: sevenDaysAgo }
          }
      },
      {
          $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
              count: { $sum: 1 }
          }
      },
      { $sort: { "_id": 1 } },
      {
          $project: {
              date: "$_id",
              count: 1,
              _id: 0
          }
      }
  ]);

  const activityLookup = new Map(
    rawActivityData.map((item) => [item.date, item.count])
  )

  const activityData = Array.from({ length: 7 }, (_, index) => {
    const date = startOfDay(subDays(new Date(), 6 - index))
    const isoDate = date.toISOString().split("T")[0]

    return {
      date: isoDate,
      label: DAY_LABEL_FORMATTER.format(date),
      count: activityLookup.get(isoDate) ?? 0,
    }
  })

  const applicationStatusDistribution = await ApplicationModel.aggregate([
    {
      $group: {
        _id: "$status",
        value: { $sum: 1 },
      },
    },
    { $sort: { value: -1 } },
    {
      $project: {
        name: "$_id",
        value: 1,
        _id: 0,
      },
    },
  ])

  const jobStatusDistribution = [
    { name: "Open", value: openJobs },
    { name: "Paused", value: pausedJobs },
    { name: "Closed", value: closedJobs },
  ]

  const normalizedUserGrowth = userGrowth.map((item) => ({
    ...item,
    label: `${MONTH_LABEL_FORMATTER.format(new Date(item.year, item.month - 1, 1))} ${String(item.year).slice(-2)}`,
  }))

  return {
    stats: {
      totalUsers,
      recruiters,
      candidates,
      totalCompanies,
      approvedCompanies,
      pendingCompanies,
      openJobs,
      pausedJobs,
      applicationsLast30Days,
      applicationsToday,
    },
    recruiterOverview,
    systemHealth: {
      status,
      pendingCompanies,
      pausedJobs,
      applicationsToday,
    },
    charts: {
        userGrowth: normalizedUserGrowth,
        categoryDistribution,
        activityData,
        applicationStatusDistribution,
        jobStatusDistribution,
    }
  }

}
