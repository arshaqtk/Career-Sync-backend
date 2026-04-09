import { UserService } from "../user.service";
import { UserRepository } from "../../repository/user.repository";
import { NotificationModel } from "../../../notification/models/notification.model";
import { CustomError } from "../../../../shared/utils/customError";

// Mock dependencies
jest.mock("../../repository/user.repository");
jest.mock("../../../notification/models/notification.model");

describe("UserService", () => {
    const mockUserId = "user123";
    const mockUser = {
        _id: mockUserId,
        name: "Test User",
        email: "test@example.com",
        role: "candidate",
        toObject: jest.fn().mockReturnValue({ _id: "user123", name: "Test User" })
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe("getProfile", () => {
        test("should return user profile with notification count for candidate", async () => {
            // Arrange
            (NotificationModel.countDocuments as jest.Mock).mockResolvedValue(5);
            (UserRepository.findById as jest.Mock).mockResolvedValue(mockUser);

            // Act
            const result = await UserService.getProfile(mockUserId);

            // Assert
            expect(UserRepository.findById).toHaveBeenCalledWith(mockUserId);
            expect(NotificationModel.countDocuments).toHaveBeenCalledWith({
                recipientId: mockUserId,
                isRead: false
            });
            expect(result).toHaveProperty("notificationCount", 5);
        });

        test("should throw 404 CustomError if user not found", async () => {
            // Arrange
            (UserRepository.findById as jest.Mock).mockResolvedValue(null);

            // Act & Assert
            await expect(UserService.getProfile(mockUserId)).rejects.toThrow(
                new CustomError("User not found", 404)
            );
        });
    });

    describe("updateUserProfile", () => {
        test("should successfully update user data", async () => {
            // Arrange
            const updateDto = { name: "New Name" };
            (UserRepository.updateById as jest.Mock).mockResolvedValue({ ...mockUser, name: "New Name" });

            // Act
            const result = await UserService.updateUserProfile(mockUserId, updateDto);

            // Assert
            expect(UserRepository.updateById).toHaveBeenCalledWith(mockUserId, updateDto);
            expect(result?.name).toBe("New Name");
        });
    });

    describe("updateUserAvatar", () => {
        test("should update user profile picture metadata", async () => {
            // Arrange
            const avatarData = { key: "avatar-key", url: "avatar-url" };
            (UserRepository.updateById as jest.Mock).mockResolvedValue(mockUser);

            // Act
            await UserService.updateUserAvatar(mockUserId, avatarData);

            // Assert
            expect(UserRepository.updateById).toHaveBeenCalledWith(mockUserId, expect.objectContaining({
                profilePicture: expect.objectContaining({
                    key: "avatar-key",
                    url: "avatar-url",
                    updatedAt: expect.any(Date)
                })
            }));
        });
    });
});
