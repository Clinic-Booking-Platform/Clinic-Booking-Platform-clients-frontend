import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { OrderStatusBadge } from "@/app/components/orders/OrderStatusBadge";
import AppointmentStatusBadge from "@/app/components/appointments/AppointmentStatusBadge";

describe("OrderStatusBadge", () => {
  it("renders PAID status correctly", () => {
    render(<OrderStatusBadge status="PAID" />);
    expect(screen.getByText("Đã thanh toán")).toBeInTheDocument();
  });

  it("renders PAID even when isExpired or isCancelled is true", () => {
    render(<OrderStatusBadge status="PAID" isExpired isCancelled />);
    expect(screen.getByText("Đã thanh toán")).toBeInTheDocument();
  });

  it("renders UNPAID status correctly", () => {
    render(<OrderStatusBadge status="UNPAID" />);
    expect(screen.getByText("Chờ thanh toán")).toBeInTheDocument();
  });

  it("renders expired label for non-PAID order when isExpired is true", () => {
    render(<OrderStatusBadge status="UNPAID" isExpired />);
    expect(screen.getByText("Đã hủy (hết hạn)")).toBeInTheDocument();
  });

  it("renders cancelled label for non-PAID order when isCancelled is true", () => {
    render(<OrderStatusBadge status="UNPAID" isCancelled />);
    expect(screen.getByText("Đã hủy")).toBeInTheDocument();
  });

  it("renders FAILED status correctly", () => {
    render(<OrderStatusBadge status="FAILED" />);
    expect(screen.getByText("Thanh toán thất bại")).toBeInTheDocument();
  });

  it("renders CANCELLED status correctly", () => {
    render(<OrderStatusBadge status="CANCELLED" />);
    expect(screen.getByText("Đã hủy")).toBeInTheDocument();
  });

  it("normalizes lowercase status values", () => {
    render(<OrderStatusBadge status="paid" />);
    expect(screen.getByText("Đã thanh toán")).toBeInTheDocument();
  });

  it("falls back to raw status text for unknown status", () => {
    render(<OrderStatusBadge status="REFUNDED" />);
    expect(screen.getByText("REFUNDED")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    const { container } = render(
      <OrderStatusBadge status="PAID" className="custom-badge-class" />
    );
    expect(container.firstChild).toHaveClass("custom-badge-class");
  });
});

describe("AppointmentStatusBadge", () => {
  it("renders PENDING status correctly", () => {
    render(<AppointmentStatusBadge status="PENDING" />);
    expect(screen.getByText("Chờ xác nhận")).toBeInTheDocument();
  });

  it("renders CONFIRMED status correctly", () => {
    render(<AppointmentStatusBadge status="CONFIRMED" />);
    expect(screen.getByText("Đã xác nhận")).toBeInTheDocument();
  });

  it("renders COMPLETED status correctly", () => {
    render(<AppointmentStatusBadge status="COMPLETED" />);
    expect(screen.getByText("Đã hoàn thành")).toBeInTheDocument();
  });

  it("renders CANCELLED status correctly", () => {
    render(<AppointmentStatusBadge status="CANCELLED" />);
    expect(screen.getByText("Đã hủy")).toBeInTheDocument();
  });

  it("renders NO_SHOW status correctly", () => {
    render(<AppointmentStatusBadge status="NO_SHOW" />);
    expect(screen.getByText("Không đến khám")).toBeInTheDocument();
  });

  it("normalizes lowercase status values", () => {
    render(<AppointmentStatusBadge status="confirmed" />);
    expect(screen.getByText("Đã xác nhận")).toBeInTheDocument();
  });

  it("falls back to raw status text for unknown status", () => {
    render(<AppointmentStatusBadge status="RESCHEDULED" />);
    expect(screen.getByText("RESCHEDULED")).toBeInTheDocument();
  });

  it("applies small size classes when size is sm", () => {
    const { container } = render(
      <AppointmentStatusBadge status="CONFIRMED" size="sm" />
    );
    expect(container.firstChild).toHaveClass("text-[11px]");
  });

  it("applies default medium size classes", () => {
    const { container } = render(<AppointmentStatusBadge status="CONFIRMED" />);
    expect(container.firstChild).toHaveClass("text-xs");
  });
});
