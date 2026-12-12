import { describe, it, expect } from "vitest";

describe("smoke", () => {
  it("môi trường jsdom hoạt động", () => {
    document.body.innerHTML = "<p>Mặt B</p>";
    expect(document.body.textContent).toBe("Mặt B");
  });
});
