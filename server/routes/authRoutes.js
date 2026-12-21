// server/routes/authRoutes.js

const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const accountController = require("../controllers/accountController");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/register", authController.register);
router.post("/login", authController.login);
router.post("/google", authController.googleAuth);
// Google's full-page sign-in posts a form here; the app then swaps the code
router.post("/google/redirect", express.urlencoded({ extended: false, limit: "10kb" }), authController.googleRedirect);
router.post("/google/exchange", authController.googleExchange);
router.post("/password/forgot", authController.forgotPassword);
router.post("/password/reset", authController.resetPassword);

router.get("/me", authMiddleware, authController.getCurrentUser);
router.get("/me/export", authMiddleware, accountController.exportMyData);
router.delete("/me", authMiddleware, accountController.deleteAccount);
router.put("/profile", authMiddleware, authController.updateProfile);
router.put("/password", authMiddleware, authController.changePassword);
router.put("/email", authMiddleware, authController.changeEmail);

module.exports = router;
