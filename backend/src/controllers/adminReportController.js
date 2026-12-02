const Report = require("../models/Report");
const Service = require("../models/Service");
const Portfolio = require("../models/Portfolio");
const Review = require("../models/Review");
const ProviderProfile = require("../models/ProviderProfile");

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const STATUS_VALUES = ["pending", "under_review", "resolved", "dismissed"];
const REVIEW_STATUS_VALUES = ["under_review", "resolved", "dismissed"];
const FINAL_STATUSES = ["resolved", "dismissed"];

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

const populateReport = (query) =>
  query
    .populate({ path: "reporter", select: "name" })
    .populate({ path: "reportedUser", select: "name" });

const formatReport = (report) => ({
  id: report._id,
  contentType: report.reportedContentType,
  contentId: report.reportedContent || null,
  reason: report.reason,
  description: report.description || "",
  status: report.status,
  reporter: report.reporter
    ? { id: report.reporter._id, name: report.reporter.name }
    : null,
  reportedUser: report.reportedUser
    ? { id: report.reportedUser._id, name: report.reportedUser.name }
    : null,
  adminReview: {
    reviewedBy: report.adminReview ? report.adminReview.reviewedBy || null : null,
    reviewedAt: report.adminReview ? report.adminReview.reviewedAt || null : null,
    remarks: report.adminReview ? report.adminReview.remarks || "" : "",
  },
  createdAt: report.createdAt,
  updatedAt: report.updatedAt,
});

// A short description of the reported item, so the admin can see what it is.
const describeContent = async (report) => {
  const type = report.reportedContentType;
  const id = report.reportedContent;

  if (!id) return null;

  if (type === "service") {
    const service = await Service.findById(id).select("title isActive").lean();
    return service
      ? { type, id, title: service.title, isActive: service.isActive }
      : { type, id, available: false };
  }

  if (type === "portfolio") {
    const item = await Portfolio.findById(id).select("title isVisible").lean();
    return item
      ? { type, id, title: item.title, isVisible: item.isVisible }
      : { type, id, available: false };
  }

  if (type === "review") {
    const review = await Review.findById(id)
      .select("rating comment moderationStatus")
      .lean();
    return review
      ? {
          type,
          id,
          rating: review.rating,
          comment: review.comment || "",
          moderationStatus: review.moderationStatus,
        }
      : { type, id, available: false };
  }

  if (type === "user") {
    const profile = await ProviderProfile.findById(id)
      .populate({ path: "user", select: "name" })
      .lean();
    return profile
      ? { type, id, name: profile.user ? profile.user.name : null }
      : { type, id, available: false };
  }

  return null;
};

// GET /api/admin/reports
const listReports = async (req, res, next) => {
  try {
    const statusQuery = req.query.status === undefined ? "all" : req.query.status;

    if (
      typeof statusQuery !== "string" ||
      (statusQuery !== "all" && !STATUS_VALUES.includes(statusQuery))
    ) {
      return sendError(
        res,
        400,
        "Status must be one of: all, pending, under_review, resolved, dismissed"
      );
    }

    const page = parsePositiveInt(req.query.page, 1, 100000);
    const limit = parsePositiveInt(req.query.limit, 10, 50);

    if (page === null || limit === null) {
      return sendError(res, 400, "Page and limit must be positive whole numbers");
    }

    const filter = statusQuery === "all" ? {} : { status: statusQuery };

    const [reports, total] = await Promise.all([
      populateReport(
        Report.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        reports: reports.map(formatReport),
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

// GET /api/admin/reports/:id
const getReport = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "Report not found");
    }

    const report = await populateReport(Report.findById(id)).lean();

    if (!report) {
      return sendError(res, 404, "Report not found");
    }

    const output = formatReport(report);
    output.reportedContent = await describeContent(report);

    return res.status(200).json({
      success: true,
      data: { report: output },
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/reports/:id/review
// Body: { status: "under_review" | "resolved" | "dismissed", remarks? }
const reviewReport = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "Report not found");
    }

    const adminId = req.user._id || req.user.id;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const { status, remarks } = body;

    if (typeof status !== "string" || !REVIEW_STATUS_VALUES.includes(status)) {
      return sendError(
        res,
        400,
        "Status must be one of: under_review, resolved, dismissed"
      );
    }

    let cleanRemarks;

    if (remarks !== undefined) {
      if (typeof remarks !== "string") {
        return sendError(res, 400, "Remarks must be text");
      }
      cleanRemarks = remarks.trim();
      if (cleanRemarks.length > 1000) {
        return sendError(res, 400, "Remarks cannot exceed 1000 characters");
      }
    }

    if (FINAL_STATUSES.includes(status)) {
      if (cleanRemarks === undefined || cleanRemarks.length < 3) {
        return sendError(
          res,
          400,
          "Remarks (at least 3 characters) are required to resolve or dismiss a report"
        );
      }
    }

    const current = await Report.findById(id).select("status").lean();

    if (!current) {
      return sendError(res, 404, "Report not found");
    }

    if (FINAL_STATUSES.includes(current.status)) {
      return sendError(res, 409, `This report is already ${current.status}`);
    }

    if (current.status === status) {
      return sendError(res, 409, `Report is already ${status}`);
    }

    const updates = {
      status,
      "adminReview.reviewedBy": adminId,
      "adminReview.reviewedAt": new Date(),
    };

    if (cleanRemarks !== undefined) {
      updates["adminReview.remarks"] = cleanRemarks;
    }

    // Guarded by the current status so a double click cannot apply twice.
    const updated = await populateReport(
      Report.findOneAndUpdate(
        { _id: id, status: current.status },
        { $set: updates },
        { new: true, runValidators: true }
      )
    ).lean();

    if (!updated) {
      return sendError(res, 409, "Report changed, please refresh and try again");
    }

    return res.status(200).json({
      success: true,
      message: "Report updated",
      data: { report: formatReport(updated) },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { listReports, getReport, reviewReport };