"use client";

import { FamilyOverview } from "@/components/parent/FamilyOverview";
import { ParentGate } from "@/components/parent/ParentGate";

export default function ParentPage() {
  return <ParentGate>{(parent) => <FamilyOverview parent={parent} />}</ParentGate>;
}
