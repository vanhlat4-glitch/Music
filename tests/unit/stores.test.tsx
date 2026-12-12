import { describe, it, expect, beforeEach } from "vitest";
import { renderToString } from "react-dom/server";
import { render, screen, cleanup } from "@testing-library/react";
import { useCart, cartCount, cartLines } from "@/store/cart";
import { useWishlist } from "@/store/wishlist";
import { useAuth } from "@/store/auth";
import { useOrders } from "@/store/orders";
import { getAlbum } from "@/lib/catalog";
import Header from "@/components/layout/Header";
import type { Order } from "@/lib/types";

const OK = "link-hoang-thuy-linh"; // stock 12, price 1.150.000
const OUT = "tac-pham-de-doi-le-thu"; // stock 0

beforeEach(() => {
  cleanup();
  useCart.setState({ items: [] });
  useWishlist.setState({ slugs: [] });
  useAuth.setState({ user: null, users: [] });
  useOrders.setState({ orders: [] });
});

describe("cart", () => {
  it("addItem cộng dồn", () => {
    useCart.getState().addItem(OK);
    useCart.getState().addItem(OK, 2);
    expect(useCart.getState().items).toEqual([{ slug: OK, qty: 3 }]);
  });
  it("không vượt quá tồn kho", () => {
    useCart.getState().addItem(OK, 100);
    expect(useCart.getState().items[0].qty).toBe(getAlbum(OK)!.stock);
    useCart.getState().addItem(OK, 5);
    expect(useCart.getState().items[0].qty).toBe(getAlbum(OK)!.stock);
    useCart.getState().setQty(OK, 999);
    expect(useCart.getState().items[0].qty).toBe(getAlbum(OK)!.stock);
  });
  it("album hết hàng và slug lạ không thêm được", () => {
    useCart.getState().addItem(OUT);
    useCart.getState().addItem("khong-co");
    expect(useCart.getState().items).toEqual([]);
  });
  it("setQty(slug,0) thì xóa; removeItem và clear", () => {
    useCart.getState().addItem(OK, 2);
    useCart.getState().setQty(OK, 0);
    expect(useCart.getState().items).toEqual([]);
    useCart.getState().addItem(OK);
    useCart.getState().removeItem(OK);
    expect(useCart.getState().items).toEqual([]);
    useCart.getState().addItem(OK);
    useCart.getState().clear();
    expect(useCart.getState().items).toEqual([]);
  });
  it("cartCount và cartLines", () => {
    const items = [{ slug: OK, qty: 2 }, { slug: "bao-tang-cua-nuoi-tiec", qty: 1 }];
    expect(cartCount(items)).toBe(3);
    const lines = cartLines(items, getAlbum);
    expect(lines[0].lineTotal).toBe(getAlbum(OK)!.priceVnd * 2);
    expect(lines).toHaveLength(2);
  });
});

describe("wishlist", () => {
  it("toggle hai lần trở về rỗng", () => {
    useWishlist.getState().toggle(OK);
    expect(useWishlist.getState().has(OK)).toBe(true);
    useWishlist.getState().toggle(OK);
    expect(useWishlist.getState().slugs).toEqual([]);
  });
});

describe("auth", () => {
  it("đăng ký, đăng nhập, đăng xuất", () => {
    expect(useAuth.getState().register("An", "an@x.vn", "123456")).toEqual({ ok: true });
    expect(useAuth.getState().user).toEqual({ name: "An", email: "an@x.vn" });
    useAuth.getState().logout();
    expect(useAuth.getState().user).toBeNull();
    expect(useAuth.getState().login("an@x.vn", "123456").ok).toBe(true);
    expect(useAuth.getState().user?.name).toBe("An");
  });
  it("email trùng bị từ chối", () => {
    useAuth.getState().register("An", "an@x.vn", "123456");
    expect(useAuth.getState().register("B", "AN@x.vn", "abc")).toEqual({
      ok: false,
      error: "Email đã được đăng ký",
    });
  });
  it("sai mật khẩu", () => {
    useAuth.getState().register("An", "an@x.vn", "123456");
    useAuth.getState().logout();
    expect(useAuth.getState().login("an@x.vn", "sai")).toEqual({
      ok: false,
      error: "Email hoặc mật khẩu không đúng",
    });
    expect(useAuth.getState().user).toBeNull();
  });
});

describe("orders", () => {
  it("add đặt đơn mới lên đầu", () => {
    const o = { code: "MB-1" } as Order;
    useOrders.getState().add(o);
    useOrders.getState().add({ code: "MB-2" } as Order);
    expect(useOrders.getState().orders.map((x) => x.code)).toEqual(["MB-2", "MB-1"]);
  });
  it("add bỏ qua đơn trùng mã", () => {
    useOrders.getState().add({ code: "MB-1" } as Order);
    useOrders.getState().add({ code: "MB-1" } as Order);
    expect(useOrders.getState().orders).toHaveLength(1);
  });
  it("cancel chuyển trạng thái đơn sang cancelled", () => {
    useOrders.getState().add({ code: "MB-1" } as Order);
    expect(useOrders.getState().orders[0].status).toBe("processing");
    useOrders.getState().cancel("MB-1");
    expect(useOrders.getState().orders[0].status).toBe("cancelled");
  });
});

describe("Header hydration", () => {
  it("lần render đầu (SSR) luôn là GIỎ (0) dù store có hàng", () => {
    useCart.setState({ items: [{ slug: OK, qty: 3 }] });
    expect(renderToString(<Header />)).toContain("GIỎ (0)");
  });
  it("sau khi mount hiện số lượng thật", () => {
    useCart.setState({ items: [{ slug: OK, qty: 3 }] });
    render(<Header />);
    // Header render cả menu rộng (>= lg) lẫn cụm di động; jsdom không có CSS nên cả hai đều "thấy" -> 2 liên kết GIỎ, cùng số lượng.
    const links = screen.getAllByRole("link", { name: /GIỎ \(3\)/ });
    expect(links).toHaveLength(2);
  });
});

describe("đồng bộ giữa các tab", () => {
  it("sự kiện storage của khóa matb-* đọc lại store tương ứng", async () => {
    const { rehydrateAll } = await import("@/hooks/useHydrated");
    rehydrateAll();
    await Promise.resolve();
    useCart.setState({ items: [] });
    localStorage.setItem("matb-cart", JSON.stringify({ state: { items: [{ slug: OK, qty: 2 }] }, version: 0 }));
    window.dispatchEvent(new StorageEvent("storage", { key: "matb-cart" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(useCart.getState().items).toEqual([{ slug: OK, qty: 2 }]);

    localStorage.setItem("matb-wishlist", JSON.stringify({ state: { slugs: [OK] }, version: 0 }));
    window.dispatchEvent(new StorageEvent("storage", { key: "matb-wishlist" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(useWishlist.getState().slugs).toEqual([OK]);

    // khóa lạ bị bỏ qua
    useCart.setState({ items: [] });
    window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(useCart.getState().items).toEqual([]);
  });
});
