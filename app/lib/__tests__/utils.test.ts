import { describe, it, expect } from "vitest";
import { cn } from "../utils";

describe("cn", () => {
  it("merges multiple class strings", () => {
    expect(cn("px-2", "py-1", "text-sm")).toBe("px-2 py-1 text-sm");
  });

  it("ignores falsy and conditional values", () => {
    expect(
      cn("base", false && "hidden", undefined, null, "", {
        "font-bold": true,
        "opacity-50": false,
      })
    ).toBe("base font-bold");
  });

  it("resolves conflicting Tailwind utility classes with later classes winning", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
    expect(cn("text-red-500", "text-blue-600")).toBe("text-blue-600");
    expect(cn("bg-white", "bg-slate-100")).toBe("bg-slate-100");
  });

  it("handles nested arrays of class values", () => {
    expect(cn(["flex", ["items-center", null]], "gap-2")).toBe(
      "flex items-center gap-2"
    );
  });
});
