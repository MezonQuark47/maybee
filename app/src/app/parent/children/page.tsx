"use client";

import { FamilyOverview } from "@/components/parent/FamilyOverview";
import { ParentGate } from "@/components/parent/ParentGate";

export default function ChildrenPage() {
  return <ParentGate>{(parent) => <FamilyOverview parent={parent} startCreating />}</ParentGate>;
}
