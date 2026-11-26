import { Clock, CheckCircle2, Truck, Zap, XCircle, PackageCheck } from "lucide-react";

export const STATUS: Record<string, { cls: string; Icon: any; label: string }> = {
  Pending: { cls: "text-amber-700 bg-amber-50", Icon: Clock, label: "Awaiting payment" },
  Confirmed: { cls: "text-violet-700 bg-violet-50", Icon: CheckCircle2, label: "Confirmed" },
  Processing: { cls: "text-blue-700 bg-blue-50", Icon: Zap, label: "Packing" },
  Shipped: { cls: "text-cyan-700 bg-cyan-50", Icon: Truck, label: "Shipped" },
  Delivered: { cls: "text-emerald-700 bg-emerald-50", Icon: PackageCheck, label: "Delivered" },
  Cancelled: { cls: "text-red-700 bg-red-50", Icon: XCircle, label: "Cancelled" },
};

export const TRACK_STEPS = ["Confirmed", "Processing", "Shipped", "Delivered"] as const;
export const CANCELLABLE = ["Pending", "Confirmed", "Processing"];

export const paymentLabel = (o: { paymentMethod?: string; paymentStatus?: string; paymentId?: string }) => {
  if (o.paymentStatus === "Refunded") return "Refunded";
  if (o.paymentStatus === "Refund pending") return "Refund being processed";
  if (o.paymentMethod === "cod" || o.paymentId === "COD") return o.paymentStatus === "Paid" ? "Cash on delivery · paid" : "Cash on delivery";
  if (o.paymentStatus === "Paid" || (o.paymentId && !o.paymentStatus)) return "Paid online";
  return "Not paid yet";
};
