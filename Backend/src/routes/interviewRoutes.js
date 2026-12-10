const express = require("express");
const requireAuth = require("../middleware/authMiddleware");
const { evaluateAnswer, generateQuestions, askAssistant } = require("../services/interviewService");

const router = express.Router();
router.use(requireAuth);

router.post("/assistant", async (req, res, next) => {
  try {
    const { message, role = "the user's target role" } = req.body || {};
    if (typeof message !== "string" || !message.trim() || message.length > 6000) {
      return res.status(400).json({ error: "Provide a message up to 6,000 characters." });
    }
    if (typeof role !== "string" || role.length > 200) {
      return res.status(400).json({ error: "The target role must be 200 characters or fewer." });
    }
    return res.json(await askAssistant({ message: message.trim(), role: role.trim() || "the user's target role" }));
  } catch (error) {
    return next(error);
  }
});

router.post("/questions", async (req, res, next) => {
  try {
    const { role = "Software Engineer", difficulty = "medium", round = "mixed" } = req.body || {};
    if (typeof role !== "string" || !role.trim() || role.length > 200) {
      return res.status(400).json({ error: "Provide a target role (up to 200 characters)." });
    }
    const allowedDifficulties = ["easy", "medium", "hard"];
    const allowedRounds = ["technical", "hr", "system-design", "managerial", "mixed"];
    if (!allowedDifficulties.includes(difficulty)) {
      return res.status(400).json({ error: "Choose easy, medium, or hard difficulty." });
    }
    if (!allowedRounds.includes(round)) {
      return res.status(400).json({ error: "Choose a supported interview round." });
    }
    return res.json(await generateQuestions({ role: role.trim(), difficulty, round, count: 10 }));
  } catch (error) {
    return next(error);
  }
});

router.post("/feedback", async (req, res, next) => {
  try {
    const { question, answer, role = "the target role" } = req.body || {};
    if (typeof question !== "string" || !question.trim() || question.length > 1000) {
      return res.status(400).json({ error: "Provide an interview question (up to 1,000 characters)." });
    }
    if (typeof answer !== "string" || !answer.trim() || answer.length > 12000) {
      return res.status(400).json({ error: "Provide an answer (up to 12,000 characters)." });
    }
    if (typeof role !== "string" || role.length > 200) {
      return res.status(400).json({ error: "The target role must be 200 characters or fewer." });
    }
    const result = await evaluateAnswer({ question: question.trim(), answer: answer.trim(), role: role.trim() || "the target role" });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
