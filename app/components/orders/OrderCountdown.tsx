"use client";

import React, { useEffect, useState } from "react";
import { Clock, AlertTriangle } from "lucide-react";

interface OrderCountdownProps {
  createdAt: string | Date;
  expiresAt?: string | Date;
  onExpire?: () => void;
  className?: string;
}

export const OrderCountdown: React.FC<OrderCountdownProps> = ({
  createdAt,
  expiresAt,
  onExpire,
  className = "",
}) => {
  const calculateSecondsLeft = () => {
    const now = Date.now();
    let targetTime: number;

    if (expiresAt) {
      targetTime = new Date(expiresAt).getTime();
    } else {
      const createdTime = new Date(createdAt).getTime();
      targetTime = createdTime + 15 * 60 * 1000;
    }

    const diff = Math.floor((targetTime - now) / 1000);
    return Math.max(0, diff);
  };

  const [secondsLeft, setSecondsLeft] = useState<number>(calculateSecondsLeft);

  useEffect(() => {
    // Initial check
    const initial = calculateSecondsLeft();
    setSecondsLeft(initial);
    if (initial <= 0) {
      onExpire?.();
      return;
    }

    const timer = setInterval(() => {
      const next = calculateSecondsLeft();
      setSecondsLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [createdAt, expiresAt]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const isUrgent = secondsLeft > 0 && secondsLeft <= 180; // dưới 3 phút
  const isExpired = secondsLeft <= 0;

  if (isExpired) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-500 text-xs font-medium border border-slate-200 ${className}`}
      >
        <AlertTriangle className="w-3.5 h-3.5 text-slate-400" />
        <span>Hết hạn thanh toán</span>
      </div>
    );
  }

  // Progress of 15 minutes (900 seconds)
  const totalDuration = 15 * 60;
  const progressPercent = Math.min(100, Math.max(0, (secondsLeft / totalDuration) * 100));

  return (
    <div
      className={`inline-flex flex-col gap-1 p-2 rounded-xl text-xs font-semibold ${
        isUrgent
          ? "bg-rose-50 text-rose-800 border border-rose-200/90 animate-pulse"
          : "bg-amber-50 text-amber-900 border border-amber-200"
      } ${className}`}
    >
      <div className="flex items-center gap-2">
        <Clock className={`w-3.5 h-3.5 ${isUrgent ? "text-rose-600" : "text-amber-600"}`} />
        <span>
          Thời hạn thanh toán còn:{" "}
          <strong className="font-mono text-sm">
            {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </strong>
        </span>
      </div>
      <div className="w-full bg-slate-200/70 h-1.5 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 rounded-full ${
            isUrgent ? "bg-rose-500" : "bg-amber-500"
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
};
