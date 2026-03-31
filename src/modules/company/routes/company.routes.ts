import { Router } from "express";
import { catchAsync } from "../../../middlewares/asyncHandler";
import { requireauthMiddleware } from "../../../middlewares/requireAuth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";
import {
    createCompanyController,
    getMyCompanyController,
    updateCompanyController,
    searchCompaniesController,
    joinCompanyController,
    getCompanyByIdController,
    getCompanyJobsController,
    getPendingRecruitersController,
    approveRecruiterController,
    rejectRecruiterController
} from "../controllers/createCompany.controller";

const router = Router();


router.post("/", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(createCompanyController));
router.get("/me", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(getMyCompanyController));
router.get("/search", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(searchCompaniesController));
router.post("/join", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(joinCompanyController));



// --- Recruiter Management (Owner Only) ---
router.get("/:id/pending-recruiters", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(getPendingRecruitersController));
router.post("/:id/approve-recruiter", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(approveRecruiterController));
router.post("/:id/reject-recruiter", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(rejectRecruiterController));
 
// Dynamic param routes — AFTER all static routes
router.get("/:id", requireauthMiddleware, catchAsync(getCompanyByIdController));
router.get("/:id/jobs", requireauthMiddleware, catchAsync(getCompanyJobsController));

// 3. Update Company
router.patch("/:id", requireauthMiddleware, authorizeRoles("recruiter"), catchAsync(updateCompanyController));

export default router;
