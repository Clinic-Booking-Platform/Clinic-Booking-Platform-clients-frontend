import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api.clients";
import { getDoctors, getDoctorDetail, FALLBACK_DOCTORS } from "../doctor.api";
import {
  getArticles,
  getArticleBySlug,
  FALLBACK_ARTICLES,
} from "../article.api";
import { getBanners, FALLBACK_BANNERS } from "../banner.api";
import { getDoctorSchedules } from "../schedule.api";

vi.mock("../api.clients", () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api);

describe("catalog APIs (doctor, article, banner, schedule)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("doctor.api", () => {
    it("passes trimmed query params and returns API doctors data", async () => {
      const apiData = {
        doctors: [FALLBACK_DOCTORS[0]],
        pagination: { total: 1, page: 2, pageSize: 6, totalPages: 1 },
      };
      mockedApi.get.mockResolvedValueOnce({ data: { data: apiData } });

      const result = await getDoctors({
        page: 2,
        pageSize: 6,
        specialty_id: 1,
        search: "  Huy  ",
      });

      expect(mockedApi.get).toHaveBeenCalledWith("/doctors", {
        params: { page: 2, pageSize: 6, specialty_id: 1, search: "Huy" },
      });
      expect(result).toEqual(apiData);
    });

    it("falls back to FALLBACK_DOCTORS on API error or invalid response shape", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));

      const fromErr = await getDoctors({ search: "   " });
      expect(mockedApi.get).toHaveBeenCalledWith("/doctors", { params: {} });
      expect(fromErr.doctors).toEqual(FALLBACK_DOCTORS);

      mockedApi.get.mockResolvedValueOnce({ data: { data: null } });
      const fromInvalid = await getDoctors();
      expect(fromInvalid.doctors).toEqual(FALLBACK_DOCTORS);
      warnSpy.mockRestore();
    });

    it("returns doctor detail from API and falls back by id (or first doctor) on error", async () => {
      const apiDetail = {
        status: "success",
        message: "OK",
        data: { ...FALLBACK_DOCTORS[0], price: 300000 },
      };
      mockedApi.get.mockResolvedValueOnce({ data: apiDetail });

      const okRes = await getDoctorDetail(11);
      expect(mockedApi.get).toHaveBeenCalledWith("/doctors/11");
      expect(okRes).toEqual(apiDetail);

      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      const fallbackMatch = await getDoctorDetail(12);
      expect(fallbackMatch.data.id).toBe(12);
      expect(fallbackMatch.data.price).toBe(360000);

      mockedApi.get.mockResolvedValueOnce({ data: {} });
      const fallbackDefault = await getDoctorDetail(9999);
      expect(fallbackDefault.data.id).toBe(FALLBACK_DOCTORS[0].id);
    });
  });

  describe("article.api", () => {
    it("passes non-empty query params and returns API articles data", async () => {
      const apiArticles = {
        articles: [FALLBACK_ARTICLES.articles[0]],
        pagination: { page: 1, pageSize: 5, total: 1, totalPages: 1 },
      };
      mockedApi.get.mockResolvedValueOnce({ data: { data: apiArticles } });

      const result = await getArticles({
        page: 1,
        search: " tim mạch ",
        specialty_id: 1,
        author_id: "",
      });

      expect(mockedApi.get).toHaveBeenCalledWith("/articles", {
        params: { page: 1, search: "tim mạch", specialty_id: 1 },
      });
      expect(result).toEqual(apiArticles);
    });

    it("falls back to FALLBACK_ARTICLES on error or malformed payload", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      expect(await getArticles()).toEqual(FALLBACK_ARTICLES);

      mockedApi.get.mockResolvedValueOnce({ data: { data: {} } });
      expect(await getArticles()).toEqual(FALLBACK_ARTICLES);
      warnSpy.mockRestore();
    });

    it("fetches article detail by encoded slug and returns null on error", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const detail = { id: 11, title: "Tim mach", slug: "tim-mach" };
      mockedApi.get.mockResolvedValueOnce({ data: { data: detail } });

      const result = await getArticleBySlug("tim mach/1");
      expect(mockedApi.get).toHaveBeenCalledWith("/articles/tim%20mach%2F1");
      expect(result).toEqual(detail);

      mockedApi.get.mockRejectedValueOnce(new Error("404"));
      expect(await getArticleBySlug("missing")).toBeNull();
      warnSpy.mockRestore();
    });
  });

  describe("banner.api", () => {
    it("returns API banners when non-empty and falls back when empty or failed", async () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const customBanners = [FALLBACK_BANNERS[0]];
      mockedApi.get.mockResolvedValueOnce({ data: { data: customBanners } });
      expect(await getBanners()).toEqual(customBanners);

      mockedApi.get.mockResolvedValueOnce({ data: { data: [] } });
      expect(await getBanners()).toEqual(FALLBACK_BANNERS);

      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      expect(await getBanners()).toEqual(FALLBACK_BANNERS);
      warnSpy.mockRestore();
    });
  });

  describe("schedule.api", () => {
    it("extracts schedules from direct array, nested object, or returns empty array", async () => {
      const schedules = [{ id: 1, doctor_id: 5, date: "2026-05-01", time_type: "T1" }];

      mockedApi.get.mockResolvedValueOnce({ data: { data: schedules } });
      const res1 = await getDoctorSchedules(5, "2026-05-01");
      expect(mockedApi.get).toHaveBeenCalledWith("/schedules", {
        params: { doctor_id: 5, date: "2026-05-01" },
      });
      expect(res1).toEqual(schedules);

      mockedApi.get.mockResolvedValueOnce({ data: { data: { schedules } } });
      expect(await getDoctorSchedules(5, "2026-05-01")).toEqual(schedules);

      mockedApi.get.mockResolvedValueOnce({ data: { data: null } });
      expect(await getDoctorSchedules(5, "2026-05-01")).toEqual([]);
    });
  });
});
