import express from 'express';
import { register, login, logout, me, updateProfile } from '../controllers/authController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { uploadAvatar } from '../middleware/upload.js';
import { updateAvatar } from '../controllers/authController.js';


const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', authMiddleware, me); 
router.patch('/profile', authMiddleware, updateProfile);
router.post('/avatar', authMiddleware, uploadAvatar.single('avatar'), updateAvatar);



export default router;
