import { describe, it, expect, beforeEach } from "vitest";
import type { InternalAxiosRequestConfig } from "axios";
import api, { BASE_URL } from "../api.clients";

interface InterceptorHandler {
  fulfilled: (
    config: InternalAxiosRequestConfig
  ) => InternalAxiosRequestConfig;
  rejected: (error: unknown) => Promise<never>;
}

const getRequestInterceptor = (): InterceptorHandler => {
  const manager = api.interceptors.request as unknown as {
    handlers: InterceptorHandler[];
  };
  return manager.handlers[0];
};

describe("api.clients", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("configures axios instance with BASE_URL, timeout, and JSON header", () => {
    expect(api.defaults.baseURL).toBe(BASE_URL);
    expect(api.defaults.timeout).toBe(10000);
    expect(api.defaults.headers["Content-Type"]).toBe("application/json");
  });

  it("attaches Bearer token from localStorage to request headers", () => {
    localStorage.setItem("token", "my-jwt-token");
    const interceptor = getRequestInterceptor();
    const config = {
      headers: {},
    } as InternalAxiosRequestConfig;

    const result = interceptor.fulfilled(config);

    expect(result.headers.Authorization).toBe("Bearer my-jwt-token");
  });

  it("does not attach Authorization header when token is missing", () => {
    const interceptor = getRequestInterceptor();
    const config = {
      headers: {},
    } as InternalAxiosRequestConfig;

    const result = interceptor.fulfilled(config);

    expect(result.headers.Authorization).toBeUndefined();
  });

  it("rejects errors in the request error interceptor", async () => {
    const interceptor = getRequestInterceptor();
    const err = new Error("request failed");

    await expect(interceptor.rejected(err)).rejects.toThrow("request failed");
  });
});
