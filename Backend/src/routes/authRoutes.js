const express = require("express");
const {
  register,
  login,
  getCurrentUser,
  deleteAccount,
} = require("../controllers/authController");
const requireAuth = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", requireAuth, getCurrentUser);
router.delete("/account", requireAuth, deleteAccount);

module.exports = router;
