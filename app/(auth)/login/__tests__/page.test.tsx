import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import LoginPage from "@/app/(auth)/login/page";
import { login } from "@/app/lib/auth.api";
import { CUSTOMER_ONLY_LOGIN_ERROR } from "@/app/store/AuthStore";
import { toast } from "react-toastify";

const mockPush = vi.fn();
const mockSetLogin = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

vi.mock("react-toastify", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/app/lib/auth.api", () => ({
  login: vi.fn(),
}));

vi.mock("@/app/store/AuthStore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/store/AuthStore")>();
  return {
    ...actual,
    userStore: () => ({
      setLogin: mockSetLogin,
    }),
  };
});

const mockedLogin = vi.mocked(login);
const mockedToastSuccess = vi.mocked(toast.success);

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, "", "/login");
  });

  it("logs in USER, calls setLogin, shows success toast, and redirects to '/'", async () => {
    const user = userEvent.setup();
    const customerUser = {
      id: 1,
      email: "customer@example.com",
      full_name: "Nguyen Van A",
      phone_number: "0901234567",
      avatar: null,
      roleId: 3,
      role: "USER",
    };

    mockedLogin.mockResolvedValueOnce({
      access_token: "user-jwt-token",
      user: customerUser,
    });

    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "customer@example.com");
    await user.type(screen.getByPlaceholderText("Nhập mật khẩu"), "secret123");
    await user.click(screen.getByRole("button", { name: /Đăng nhập/i }));

    await waitFor(() => {
      expect(mockSetLogin).toHaveBeenCalledWith("user-jwt-token", customerUser);
    });
    expect(mockedToastSuccess).toHaveBeenCalledWith("Đăng nhập thành công");
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("redirects to ?redirect query param after successful USER login", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/login?redirect=/appointments");

    const customerUser = {
      id: 1,
      email: "customer@example.com",
      full_name: "Nguyen Van A",
      phone_number: null,
      avatar: null,
      roleId: 3,
      role: "USER",
    };

    mockedLogin.mockResolvedValueOnce({
      access_token: "user-jwt-token",
      user: customerUser,
    });

    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "customer@example.com");
    await user.type(screen.getByPlaceholderText("Nhập mật khẩu"), "secret123");
    await user.click(screen.getByRole("button", { name: /Đăng nhập/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/appointments");
    });
  });

  it("displays customer-only error alert on ADMIN login without calling setLogin or redirecting", async () => {
    const user = userEvent.setup();
    mockedLogin.mockRejectedValueOnce(new Error(CUSTOMER_ONLY_LOGIN_ERROR));

    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "admin@example.com");
    await user.type(screen.getByPlaceholderText("Nhập mật khẩu"), "admin123");
    await user.click(screen.getByRole("button", { name: /Đăng nhập/i }));

    expect(
      await screen.findByText(CUSTOMER_ONLY_LOGIN_ERROR)
    ).toBeInTheDocument();
    expect(mockSetLogin).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockedToastSuccess).not.toHaveBeenCalled();
  });

  it("displays customer-only error alert on DOCTOR login without calling setLogin or redirecting", async () => {
    const user = userEvent.setup();
    mockedLogin.mockRejectedValueOnce(new Error(CUSTOMER_ONLY_LOGIN_ERROR));

    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "doctor@example.com");
    await user.type(screen.getByPlaceholderText("Nhập mật khẩu"), "doctor123");
    await user.click(screen.getByRole("button", { name: /Đăng nhập/i }));

    expect(
      await screen.findByText(CUSTOMER_ONLY_LOGIN_ERROR)
    ).toBeInTheDocument();
    expect(mockSetLogin).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockedToastSuccess).not.toHaveBeenCalled();
  });

  it("displays field-specific errors for Axios validation error response", async () => {
    const user = userEvent.setup();
    const axiosErr = new AxiosError(
      "Validation failed",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 400,
        statusText: "Bad Request",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          message: [
            "Email không đúng định dạng (email)",
            "Mật khẩu phải có ít nhất 6 ký tự (password)",
          ],
        },
      }
    );

    mockedLogin.mockRejectedValueOnce(axiosErr);

    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "bad@example.com");
    await user.type(screen.getByPlaceholderText("Nhập mật khẩu"), "123");
    await user.click(screen.getByRole("button", { name: /Đăng nhập/i }));

    expect(
      await screen.findByText("Email không đúng định dạng")
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Mật khẩu phải có ít nhất 6 ký tự")
    ).toBeInTheDocument();
    expect(mockSetLogin).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("clears field error when user edits the input", async () => {
    const user = userEvent.setup();
    const axiosErr = new AxiosError(
      "Validation failed",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 400,
        statusText: "Bad Request",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          errors: [{ field: "email", message: "Email không tồn tại" }],
        },
      }
    );

    mockedLogin.mockRejectedValueOnce(axiosErr);

    render(<LoginPage />);

    const emailInput = screen.getByLabelText("Email");
    await user.type(emailInput, "missing@example.com");
    await user.type(screen.getByPlaceholderText("Nhập mật khẩu"), "secret123");
    await user.click(screen.getByRole("button", { name: /Đăng nhập/i }));

    expect(await screen.findByText("Email không tồn tại")).toBeInTheDocument();

    await user.type(emailInput, "a");
    expect(screen.queryByText("Email không tồn tại")).not.toBeInTheDocument();
  });
});
