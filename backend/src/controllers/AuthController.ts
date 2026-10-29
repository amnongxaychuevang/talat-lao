import { Request, Response } from 'express';
import { AuthService } from '../services/AuthService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';

export class AuthController {
    private authService = new AuthService();
    
    async register(req: Request, res: Response) {
        try {
            const user = await this.authService.register(req.body);
            res.status(201).json({
                success: true,
                message: "Registration successful",
                data: user
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                message: error.message || "Registration failed"
            });
        }
    }

    async login(req: Request, res: Response) {
        try {
            const result = await this.authService.login(req.body);
            res.status(200).json({
                success: true,
                message: "Login successful",
                data: result
            });
        } catch (error: any) {
            res.status(401).json({
                success: false,
                message: error.message || "Login failed"
            });
        }
    }

    async me(req: AuthenticatedRequest, res: Response) {
        try {
            const userId = req.user!.userId;
            const profile = await this.authService.getProfile(userId);
            res.status(200).json({
                success: true,
                data: profile
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                message: error.message || "Failed to fetch profile"
            });
        }
    }

    async updateProfile(req: AuthenticatedRequest, res: Response) {
        try {
            const userId = req.user!.userId;
            const updatedProfile = await this.authService.updateProfile(userId, req.body);
            res.status(200).json({
                success: true,
                message: "Profile updated successfully",
                data: updatedProfile
            });
        } catch (error: any) {
            res.status(400).json({
                success: false,
                message: error.message || "Failed to update profile"
            });
        }
    }
}
