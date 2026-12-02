const ContactMessage = require("../models/ContactMessage");

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const STATUS_VALUES = ["new", "in_progress", "resolved", "closed"];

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

const formatMessage = (doc, { preview = false } = {}) => {
  const text = doc.message || "";

  return {
    id: doc._id,
    sender: doc.sender || null,
    name: doc.name,
    email: doc.email,
    subject: doc.subject,
    message:
      preview && text.length > 150 ? text.slice(0, 150) + "..." : text,
    status: doc.status,
    adminNote: doc.adminNote || "",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

// GET /api/admin/contact-messages
const listContactMessages = async (req, res, next) => {
  try {
    const statusQuery = req.query.status === undefined ? "all" : req.query.status;

    if (
      typeof statusQuery !== "string" ||
      (statusQuery !== "all" && !STATUS_VALUES.includes(statusQuery))
    ) {
      return sendError(
        res,
        400,
        "Status must be one of: all, new, in_progress, resolved, closed"
      );
    }

    const page = parsePositiveInt(req.query.page, 1, 100000);
    const limit = parsePositiveInt(req.query.limit, 10, 50);

    if (page === null || limit === null) {
      return sendError(res, 400, "Page and limit must be positive whole numbers");
    }

    const filter = statusQuery === "all" ? {} : { status: statusQuery };

    const [items, total] = await Promise.all([
      ContactMessage.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ContactMessage.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        messages: items.map((item) => formatMessage(item, { preview: true })),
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

// GET /api/admin/contact-messages/:id
const getContactMessage = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "Contact message not found");
    }

    const doc = await ContactMessage.findById(id).lean();

    if (!doc) {
      return sendError(res, 404, "Contact message not found");
    }

    return res.status(200).json({
      success: true,
      data: { message: formatMessage(doc) },
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/contact-messages/:id
// Body: { status?, adminNote? }  (at least one)
const updateContactMessage = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!OBJECT_ID_REGEX.test(id)) {
      return sendError(res, 404, "Contact message not found");
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const updates = {};

    if (body.status !== undefined) {
      if (typeof body.status !== "string" || !STATUS_VALUES.includes(body.status)) {
        return sendError(
          res,
          400,
          "Status must be one of: new, in_progress, resolved, closed"
        );
      }
      updates.status = body.status;
    }

    if (body.adminNote !== undefined) {
      if (typeof body.adminNote !== "string") {
        return sendError(res, 400, "Admin note must be text");
      }
      const note = body.adminNote.trim();
      if (note.length > 1000) {
        return sendError(res, 400, "Admin note cannot exceed 1000 characters");
      }
      updates.adminNote = note;
    }

    if (Object.keys(updates).length === 0) {
      return sendError(res, 400, "Provide a status or an admin note to update");
    }

    const doc = await ContactMessage.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!doc) {
      return sendError(res, 404, "Contact message not found");
    }

    return res.status(200).json({
      success: true,
      message: "Contact message updated",
      data: { message: formatMessage(doc) },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  listContactMessages,
  getContactMessage,
  updateContactMessage,
};