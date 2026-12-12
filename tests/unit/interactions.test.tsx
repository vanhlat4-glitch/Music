import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getCatalog } from "@/lib/catalog";
import { EMPTY_STATE, type ShopState } from "@/lib/shop-query";
import { useCart } from "@/store/cart";
import { useWishlist } from "@/store/wishlist";
import { notifyCartAdd, notifyWishlistToggle, useToast } from "@/store/toast";
import { isRouteActive } from "@/components/layout/HeaderNavLink";
import ToastRegion from "@/components/layout/ToastRegion";
import ActiveFilterChips from "@/components/shop/ActiveFilterChips";
import AlbumCard from "@/components/shop/AlbumCard";

const { genres, albums } = getCatalog();
const sampleAlbum = albums.find((a) => a.stock > 0)!;

beforeEach(() => {
  cleanup();
  useToast.getState().clear();
  useCart.setState({ items: [] });
  useWishlist.setState({ slugs: [] });
});

describe("toast store & ToastRegion", () => {
  it("giữ tối đa 2 thông báo và hỗ trợ đóng từng thông báo", () => {
    const id1 = useToast.getState().push({ message: "Một", durationMs: 0 });
    useToast.getState().push({ message: "Hai", durationMs: 0 });
    useToast.getState().push({ message: "Ba", durationMs: 0 });

    const items = useToast.getState().items;
    expect(items).toHaveLength(2);
    expect(items.map((x) => x.message)).toEqual(["Hai", "Ba"]);
    expect(items.some((x) => x.id === id1)).toBe(false);

    render(<ToastRegion />);
    expect(screen.getByText("Hai")).toBeTruthy();
    expect(screen.getByText("Ba")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Đóng thông báo" })[0]);
    expect(screen.queryByText("Hai")).toBeNull();
    expect(screen.getByText("Ba")).toBeTruthy();
  });

  it("notifyCartAdd và notifyWishlistToggle tạo đúng nội dung và liên kết", () => {
    notifyCartAdd("Tình Nhớ");
    notifyWishlistToggle("Tình Nhớ", true);
    expect(useToast.getState().items[0]).toMatchObject({
      tone: "cart",
      href: "/gio-hang",
      actionLabel: "Xem giỏ",
    });
    expect(useToast.getState().items[1]).toMatchObject({
      tone: "wish",
      href: "/yeu-thich",
      actionLabel: "Xem",
    });

    notifyWishlistToggle("Tình Nhớ", false);
    expect(useToast.getState().items[1].href).toBeUndefined();
  });
});

describe("isRouteActive", () => {
  it("khớp đúng từng nhóm route của header", () => {
    expect(isRouteActive(null, "/cua-hang")).toBe(false);
    expect(isRouteActive("/cua-hang", "/cua-hang")).toBe(true);
    expect(isRouteActive("/nghe-si/khanh-ly", "/nghe-si")).toBe(true);
    expect(isRouteActive("/thanh-toan", "/gio-hang")).toBe(true);
    expect(isRouteActive("/tai-khoan", "/dang-nhap")).toBe(true);
    expect(isRouteActive("/dia/tinh-nho", "/cua-hang")).toBe(false);
  });
});

describe("ActiveFilterChips", () => {
  it("ẩn khi chưa bật bộ lọc", () => {
    const { container } = render(
      <ActiveFilterChips genres={genres} state={EMPTY_STATE} onChange={vi.fn()} onClear={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("hiển thị chip theo bộ lọc và gọi onChange / onClear", () => {
    const onChange = vi.fn();
    const onClear = vi.fn();
    const state: ShopState = {
      q: "Khánh Ly",
      genres: [genres[0].slug],
      formats: ["LP12"],
      price: "0-599999",
      region: "vn",
      sort: "featured",
    };

    render(<ActiveFilterChips genres={genres} state={state} onChange={onChange} onClear={onClear} />);

    expect(screen.getByText('Từ khóa: "Khánh Ly"')).toBeTruthy();
    expect(screen.getByText(genres[0].name)).toBeTruthy();
    expect(screen.getByText("Album (LP 12″)")).toBeTruthy();
    expect(screen.getByText("Giá: Dưới 600.000 ₫")).toBeTruthy();
    expect(screen.getByText("Khu vực: Việt Nam")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: `Bỏ lọc thể loại ${genres[0].name}` }));
    expect(onChange).toHaveBeenCalledWith({ genres: [] });

    fireEvent.click(screen.getByRole("button", { name: "Xóa hết" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});

describe("AlbumCard micro-interactions", () => {
  it("bấm Thêm vào giỏ và Yêu thích đều đẩy Toast phù hợp", () => {
    render(
      <>
        <AlbumCard album={sampleAlbum} />
        <ToastRegion />
      </>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Thêm vào giỏ" }));
    expect(useCart.getState().items).toEqual([{ slug: sampleAlbum.slug, qty: 1 }]);
    expect(screen.getByText(`Đã thêm "${sampleAlbum.title}" vào giỏ`)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: `Yêu thích ${sampleAlbum.title}` }));
    expect(useWishlist.getState().slugs).toEqual([sampleAlbum.slug]);
    expect(screen.getByText(`Đã lưu "${sampleAlbum.title}" vào Yêu thích`)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: `Yêu thích ${sampleAlbum.title}` }));
    expect(useWishlist.getState().slugs).toEqual([]);
    expect(screen.getByText(`Đã bỏ "${sampleAlbum.title}" khỏi Yêu thích`)).toBeTruthy();
  });
});
