import type { Metadata } from "next";
import { VisitPlanScreen } from "@/components/visit-plan-screen";

export const metadata: Metadata = {
  title: "見に行く順番メモ | のこす",
  robots: { index: false, follow: false },
};

export default function VisitPage() {
  return <VisitPlanScreen />;
}
