import { CandidategetJobsService } from "../../services/getAlljob.service";
import redis from "../../../../config/redis";
import { JobModel } from "../../models/job.model";
import { ApplicationModel } from "../../../../modules/applications/models/application.model";
import { UserRepository } from "../../../../modules/user/repository/user.repository";



jest.mock("../../../../config/redis");
jest.mock("../../models/job.model");
jest.mock("../../../../modules/applications/models/application.model");
jest.mock("../../../../modules/user/repository/user.repository");


describe("CandidategetJobsService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
 test("should return jobs from cache (cache hit)", async () => {


    (redis.get as jest.Mock).mockResolvedValue(JSON.stringify([
      { _id: "job1", title: "Dev" }
    ]));

    (ApplicationModel.find as jest.Mock).mockReturnValue({
      distinct: jest.fn().mockResolvedValue([])
    });

    const result = await CandidategetJobsService({
      candidateId: "user1",
      query: { page: 1, limit: 10 }
    });


    expect(redis.get).toHaveBeenCalled();
    expect(JobModel.find).not.toHaveBeenCalled();
    expect(result.jobs.length).toBe(1);
    expect(result.jobs[0]).toHaveProperty("hasApplied");
  });

  test("should return job from db (cache miss)",async()=>{
    (redis.get as jest.Mock).mockResolvedValue(null);

    (JobModel.find as jest.Mock).mockReturnValue({
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue([
    { _id: "job1", title: "Dev" }
  ])
});
(ApplicationModel.find as jest.Mock).mockReturnValue({
  distinct: jest.fn().mockResolvedValue([])
});

(JobModel.countDocuments as jest.Mock).mockResolvedValue(1);
const result = await CandidategetJobsService({
  candidateId: "user1",
  query:{ page: 1, limit: 10 }
  })

  expect(redis.get).toHaveBeenCalled();
  expect(JobModel.find).toHaveBeenCalled();
  expect(redis.set).toHaveBeenCalled();
  expect(result.jobs.length).toBe(1);})



  test("applied jobs",async()=>{
    (redis.get as jest.Mock).mockResolvedValue(null);
    (JobModel.find as jest.Mock).mockReturnValue({
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([
        { _id: "job1", title: "Dev" }
      ])
    });
    (JobModel.countDocuments as jest.Mock).mockResolvedValue(1);

    (redis.set as jest.Mock).mockResolvedValue(null);
    (ApplicationModel.find as jest.Mock).mockReturnValue({
      distinct: jest.fn().mockResolvedValue(["job1"])
    });

    const result = await CandidategetJobsService({
      candidateId: "user1",
      query: { page: 1, limit: 10 }
    });

    expect(result.jobs[0].hasApplied).toBe(true);
  })

  test("recommmended logic",async()=>{
    (UserRepository.findById as jest.Mock).mockReturnValue({
  select: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue({
    field: "IT",
    candidateData: { skills: ["React"] }
  })
});
(redis.get as jest.Mock).mockResolvedValue(null);

(JobModel.find as jest.Mock).mockReturnValue({
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue([
    { _id: "job1", title: "Dev", field: "IT" }
  ])
});

(JobModel.countDocuments as jest.Mock).mockResolvedValue(1);

const result = await CandidategetJobsService({
  candidateId: "user1",
  query: { page: 1, limit: 10,recommended:true
   }
});

expect(UserRepository.findById).toHaveBeenCalled();
expect(JobModel.find).toHaveBeenCalledWith(
  expect.objectContaining({
    field: "IT",
    skills: { $in: ["React"] }
  })
);
expect(JobModel.find).toHaveBeenCalled();

  })

  test("search filter",async()=>{
    (redis.get as jest.Mock).mockResolvedValue(null);
    (JobModel.find as jest.Mock).mockReturnValue({
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue([
    { _id: "job1", title: "Dev" }
  ])
});

(JobModel.countDocuments as jest.Mock).mockResolvedValue(1);

const result = await CandidategetJobsService({
  candidateId: "user1",
  query: { page: 1, limit: 10,search:"Dev" }
});

expect(JobModel.find).toHaveBeenCalledWith(
  expect.objectContaining({
   title: { $regex: "Dev", $options: "i" }
  })
);
expect(result.jobs.length).toBe(1);
  })

  test("field filter",async()=>{
    (redis.get as jest.Mock).mockResolvedValue(null);
    (JobModel.find as jest.Mock).mockReturnValue({
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue([
    { _id: "job1", field:"IT" }
  ])
});

(JobModel.countDocuments as jest.Mock).mockResolvedValue(1);

const result = await CandidategetJobsService({
  candidateId: "user1",
  query: { page: 1, limit: 10,field:"IT" }
});

expect(JobModel.find).toHaveBeenCalledWith(
  expect.objectContaining({
    field: { $regex: "IT", $options: "i" }
  })
);
expect(result.jobs.length).toBe(1);
  })


  test("DB error",async()=>{
      (redis.get as jest.Mock).mockResolvedValue(null);
    (JobModel.find as jest.Mock).mockImplementation(() => {
  throw new Error("DB error");
});

(JobModel.countDocuments as jest.Mock).mockResolvedValue(1);

await expect(CandidategetJobsService({
  candidateId: "user1",
  query: { page: 1, limit: 10 }
})).rejects.toThrow("DB error");

  })
})