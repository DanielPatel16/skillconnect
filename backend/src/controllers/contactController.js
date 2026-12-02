const ContactMessage = require("../models/ContactMessage");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sendError = (res, statusCode, message) => {
  return res.status(statusCode).json({ success: false, message });
};

// POST /api/contact  (public)
const submitContactMessage = async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const { name, email, subject, message } = body;

    // Every value must be plain text.
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof subject !== "string" ||
      typeof message !== "string"
    ) {
      return sendError(
        res,
        400,
        "Name, email, subject and message are required text values"
      );
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return sendError(res, 400, "Name must be between 2 and 100 characters");
    }

    if (cleanEmail.length > 254 || !EMAIL_REGEX.test(cleanEmail)) {
      return sendError(res, 400, "Please provide a valid email address");
    }

    if (cleanSubject.length < 3 || cleanSubject.length > 150) {
      return sendError(
        res,
        400,
        "Subject must be between 3 and 150 characters"
      );
    }

    if (cleanMessage.length < 10 || cleanMessage.length > 3000) {
      return sendError(
        res,
        400,
        "Message must be between 10 and 3000 characters"
      );
    }

    // Only these four fields are saved. status, adminNote and sender
    // are never taken from the request body.
    const contactMessage = await ContactMessage.create({
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
    });

    return res.status(201).json({
      success: true,
      message: "Your message has been sent. We will get back to you soon.",
      data: {
        id: contactMessage._id,
        createdAt: contactMessage.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { submitContactMessage };