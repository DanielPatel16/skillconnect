const Report = require("../models/Report");
const Service = require("../models/Service");
const Portfolio = require("../models/Portfolio");
const Review = require("../models/Review");
const ProviderProfile = require("../models/ProviderProfile");

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const CONTENT_TYPES = ["user", "service", "review", "portfolio"];
const REASONS = [
  "spam",
  "fake_profile",
  "inappropriate_content",
  "fraud",
  "harassment",
  "poor_service",
  "other",
];
const OPEN_STATUSES = ["pending", "under_review"];
const MAX_OPEN_REPORTS = 10;

const sendError = (res, statusCode, message) => {
  return res.status(statusCode).json({ success: false, message });
};

const parsePositiveInt = (value, fallback, max) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = parseInt(value, 10);
  if (number < 1) return null;
  return Math.min(number, max);
};

// Finds the reported item and the user who owns it.
// Returns null when the item does not exist or is not public.
const resolveTarget = async (contentType, contentId) => {
  if (contentType === "user") {
    // contentId is the ProviderProfile id (same id the public routes use)
    const profile = await ProviderProfile.findById(contentId)
      .populate({ path: "user", select: "accountStatus" })
      .lean();

    if (!profile || !profile.user || profile.user.accountStatus !== "active") {
      return null;
    }

    return { reportedUser: profile.user._id, reportedContent: profile._id };
  }

  if (contentType === "service") {
    const service = await Service.findOne({ _id: contentId, isActive: true })
      .select("provider")
      .lean();
    if (!service) return null;

    const profile = await ProviderProfile.findById(service.provider)
      .select("user")
      .lean();
    if (!profile) return null;

    return { reportedUser: profile.user, reportedContent: service._id };
  }

  if (contentType === "portfolio") {
    const item = await Portfolio.findOne({ _id: contentId, isVisible: true })
      .select("provider")
      .lean();
    if (!item) return null;

    const profile = await ProviderProfile.findById(item.provider)
      .select("user")
      .lean();
    if (!profile) return null;

    return { reportedUser: profile.user, reportedContent: item._id };
  }

  if (contentType === "review") {
    // Only approved (public) reviews can be reported
    const review = await Review.findOne({
      _id: contentId,
      moderationStatus: "approved",
    })
      .select("customer")
      .lean();
    if (!review) return null;

    return { reportedUser: review.customer, reportedContent: review._id };
  }

  return null;
};

const formatMyReport = (report) => ({
  id: report._id,
  contentType: report.reportedContentType,
  reason: report.reason,
  description: report.description || "",
  status: report.status,
  createdAt: report.createdAt,
  updatedAt: report.updatedAt,
});

// POST /api/reports  (customer or provider)
// Body: { contentType, contentId, reason, description? }
const createReport = async (req, res, next) => {
  try {
    const reporterId = req.user._id || req.user.id;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const { contentType, contentId, reason, description } = body;

    if (typeof contentType !== "string" || !CONTENT_TYPES.includes(contentType)) {
      return sendError(
        res,
        400,
        "Content type must be one of: user, service, review, portfolio"
      );
    }

    if (typeof contentId !== "string" || !OBJECT_ID_REGEX.test(contentId)) {
      return sendError(res, 400, "Content id is not valid");
    }

    if (typeof reason !== "string" || !REASONS.includes(reason)) {
      return sendError(res, 400, "Please choose a valid report reason");
    }

    let cleanDescription = "";

    if (description !== undefined) {
      if (typeof description !== "string") {
        return sendError(res, 400, "Description must be text");
      }
      cleanDescription = description.trim();
      if (cleanDescription.length > 1500) {
        return sendError(res, 400, "Description cannot exceed 1500 characters");
      }
    }

    if (reason === "other" && cleanDescription.length < 10) {
      return sendError(
        res,
        400,
        "Please describe the problem (at least 10 characters) when the reason is other"
      );
    }

    const target = await resolveTarget(contentType, contentId);

    if (!target) {
      return sendError(res, 404, "The item you are reporting was not found");
    }

    if (String(target.reportedUser) === String(reporterId)) {
      return sendError(res, 400, "You cannot report yourself or your own content");
    }

    const duplicate = await Report.findOne({
      reporter: reporterId,
      reportedContentType: contentType,
      reportedContent: target.reportedContent,
      status: { $in: OPEN_STATUSES },
    })
      .select("_id")
      .lean();

    if (duplicate) {
      return sendError(res, 409, "You already have an open report for this item");
    }

    const openCount = await Report.countDocuments({
      reporter: reporterId,
      status: { $in: OPEN_STATUSES },
    });

    if (openCount >= MAX_OPEN_REPORTS) {
      return sendError(
        res,
        409,
        `You can have at most ${MAX_OPEN_REPORTS} open reports at a time`
      );
    }

    // Only these fields are saved. status and adminReview are never
    // taken from the request body.
    const report = await Report.create({
      reporter: reporterId,
      reportedUser: target.reportedUser,
      reportedContentType: contentType,
      reportedContent: target.reportedContent,
      reason,
      description: cleanDescription,
    });

    return res.status(201).json({
      success: true,
      message: "Thank you. Your report has been submitted for review.",
      data: { report: formatMyReport(report) },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/reports/my  (customer or provider)
const getMyReports = async (req, res, next) => {
  try {
    const reporterId = req.user._id || req.user.id;

    const page = parsePositiveInt(req.query.page, 1, 100000);
    const limit = parsePositiveInt(req.query.limit, 10, 50);

    if (page === null || limit === null) {
      return sendError(res, 400, "Page and limit must be positive whole numbers");
    }

    const filter = { reporter: reporterId };

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        reports: reports.map(formatMyReport),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { createReport, getMyReports };    