import { requireauthMiddleware } from "../../../middlewares/requireAuth.middleware";
import { Router } from "express";
import { addCandidateProfileExperienceController, deleteCandidateExperienceController, updateCandidateProfileExperienceController } from "../controllers/candidateExperience.controller";
import { updateCandidateProfileSkill } from "../controllers/candidateSkill.controller";
import { authorizeRoles } from "../../../middlewares/role.middleware";
import { addCandidateEducationController, deleteCandidateEducationController, updateCandidateEducationController } from "../controllers/candidateEducation.controller";
import { upload } from "../../../middlewares/upload";
import { candidateDeleteResumeController, candidateGetResumeUrlController, updateResumeController } from "../controllers/candidateResume.controller";
import { ensureUserIsActive } from "../../../middlewares/ensureUserIsActive.middleware";
import { catchAsync } from "../../../middlewares/asyncHandler";
import { getCandidateProfileStats } from "../controllers/candidateStats.controller";

const router=Router(); 
// router.put("/update-profile-about",requireauthMiddleware,UserController.updateUserProfileAbout)
router.use(requireauthMiddleware)
router.use(ensureUserIsActive)

router.post("/profile/experience",authorizeRoles("candidate"),addCandidateProfileExperienceController)
router.put("/profile/experience/:id",authorizeRoles("candidate"),updateCandidateProfileExperienceController)
router.delete("/profile/experience/:id",authorizeRoles("candidate"),deleteCandidateExperienceController)

router.put("/profile/skill",authorizeRoles("candidate"),updateCandidateProfileSkill) 
router.post("/profile/education",authorizeRoles("candidate"),addCandidateEducationController)
router.put("/profile/education/:id",authorizeRoles("candidate"),updateCandidateEducationController)
router.delete("/profile/education/:id",authorizeRoles("candidate"),deleteCandidateEducationController)

router.get("/profile/stats",catchAsync(getCandidateProfileStats))


router.put("/profile/resume",upload.single("resume"),updateResumeController)
router.get("/profile/resume",authorizeRoles("candidate"),catchAsync(candidateGetResumeUrlController))
router.delete("/profile/resume",authorizeRoles("candidate"),catchAsync(candidateDeleteResumeController))



 
export default router   