import rateLimit from "express-rate-limit";

export const rateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true, // Returns rate limit info in headers
    legacyHeaders: false,
    validate: { default: false },
    handler: (req, res) => {
        res.status(429).json({
            success: false,
            message: "Too many requests, please try again later.",
        });
    }
})

export const coverLetterLimiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,  // 24 hours (was 15 * 60 * 1000)
    max: 5,                          // 5 per day
    validate: { default: false },
    keyGenerator: (req) => (req as any).user?.id || req.ip,  // per user not per IP
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        res.status(429).json({
            success: false,
            message: "Too many requests, please try again later.",
        });
    }
});