// Global Jest setup to mock external services that cause connection issues during unit tests.

jest.mock("./src/config/redis", () => ({
    __esModule: true,
    default: {
        on: jest.fn(),
        connect: jest.fn().mockResolvedValue(undefined),
        get: jest.fn(),
        set: jest.fn(),
        del: jest.fn(),
        quit: jest.fn().mockResolvedValue(true)
    }
}));
