import { vi } from "vitest";

// ---------------------------------------------------------------------------
// Global mocks for all tests
// ---------------------------------------------------------------------------

// Mock Next.js headers/cookies APIs
vi.mock("next/headers", () => ({
  cookies: vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  })),
  headers: vi.fn(() => ({
    get: vi.fn(),
  })),
}));

// Environment variables used by the app
process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_mock_secret";
process.env.STRIPE_RETRY_WINDOW_DAYS = "18";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.RESEND_API_KEY = "re_test_mock_key";
process.env.CRON_SECRET = "test_cron_secret";
process.env.DATABASE_URL = "file:./test.db";
process.env.ADMIN_BREAK_GLASS_EMAIL = "owner@example.com";

