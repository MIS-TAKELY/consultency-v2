export type StoredRelationshipType = "PARENT" | "SPOUSE" | "SIBLING";
export type RelationshipPerspective = "PARENT" | "CHILD" | "SPOUSE" | "SIBLING";
export type RelationshipNature =
  | "BIOLOGICAL"
  | "ADOPTIVE"
  | "STEP"
  | "FOSTER"
  | "GUARDIAN";

export interface FamilyRelationship {
  id: string;
  memberId: string;
  relatedMemberId: string;
  type: StoredRelationshipType;
  nature?: RelationshipNature;
  notes?: string | null;
}

export interface TreeMemberItem {
  id: string;
  memberCode?: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string | null;
  dob?: string | null;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  photo?: string | null;
  memberStatus?: string;
  membershipStatus?: string;
  branchId?: string | null;
  branchName?: string | null;
  currentLocationBadge?: string | null;
  locationBadge?: string | null;
  familyId?: string | null;
  familyRole?: string | null;
  householdName?: string | null;
  isHeadOfHousehold?: boolean;
}

export interface KinshipProfile {
  memberId: string;
  focalMemberId?: string;
  title: string;
  titleNepali?: string;
  badgeLabel: string;
  generationTier: number; // 1 = Elders/Grandparents, 2 = Parents/Uncles, 3 = Children/Siblings, 4 = Descendants
  path: string;
  isDirectLineage: boolean;
}

export interface GenerationTier {
  tier: number;
  label: string;
  members: TreeMemberItem[];
}

/**
 * Normalizes directed edge given a perspective.
 */
export function edgeForPerspective(
  memberId: string,
  relatedMemberId: string,
  perspective: RelationshipPerspective,
): { memberId: string; relatedMemberId: string; type: StoredRelationshipType } {
  if (perspective === "PARENT") {
    return { memberId: relatedMemberId, relatedMemberId: memberId, type: "PARENT" };
  }
  if (perspective === "CHILD") {
    return { memberId, relatedMemberId, type: "PARENT" };
  }
  const [first, second] =
    memberId < relatedMemberId
      ? [memberId, relatedMemberId]
      : [relatedMemberId, memberId];
  return { memberId: first, relatedMemberId: second, type: perspective };
}

/**
 * Computes top-down generational hierarchy and universal kinship roles.
 * Elders are placed in Generation I at the top, followed by Parents/Uncles (Gen II),
 * Children/Cousins (Gen III), and Descendants (Gen IV).
 */
export function computeTopDownKinship(
  members: TreeMemberItem[],
  relationships: FamilyRelationship[],
): {
  tiers: GenerationTier[];
  kinshipMap: Map<string, KinshipProfile>;
} {
  const memberById = new Map<string, TreeMemberItem>(members.map((m) => [m.id, m]));

  // Adjacency maps
  const parentsOf = new Map<string, Set<string>>();
  const childrenOf = new Map<string, Set<string>>();
  const spouseOf = new Map<string, string>();
  const explicitSiblings = new Map<string, Set<string>>();

  for (const rel of relationships) {
    if (!memberById.has(rel.memberId) || !memberById.has(rel.relatedMemberId)) {
      continue;
    }

    if (rel.type === "PARENT") {
      // memberId is parent, relatedMemberId is child
      const parents = parentsOf.get(rel.relatedMemberId) ?? new Set<string>();
      parents.add(rel.memberId);
      parentsOf.set(rel.relatedMemberId, parents);

      const children = childrenOf.get(rel.memberId) ?? new Set<string>();
      children.add(rel.relatedMemberId);
      childrenOf.set(rel.memberId, children);
    } else if (rel.type === "SPOUSE") {
      spouseOf.set(rel.memberId, rel.relatedMemberId);
      spouseOf.set(rel.relatedMemberId, rel.memberId);
    } else if (rel.type === "SIBLING") {
      const s1 = explicitSiblings.get(rel.memberId) ?? new Set<string>();
      s1.add(rel.relatedMemberId);
      explicitSiblings.set(rel.memberId, s1);

      const s2 = explicitSiblings.get(rel.relatedMemberId) ?? new Set<string>();
      s2.add(rel.memberId);
      explicitSiblings.set(rel.relatedMemberId, s2);
    }
  }

  // Marital union propagation: married couples share children
  for (const [m1, m2] of spouseOf.entries()) {
    const c1 = childrenOf.get(m1) ?? new Set<string>();
    const c2 = childrenOf.get(m2) ?? new Set<string>();
    for (const c of c1) {
      const pSet = parentsOf.get(c) ?? new Set<string>();
      pSet.add(m2);
      parentsOf.set(c, pSet);
      c2.add(c);
    }
    for (const c of c2) {
      const pSet = parentsOf.get(c) ?? new Set<string>();
      pSet.add(m1);
      parentsOf.set(c, pSet);
      c1.add(c);
    }
    childrenOf.set(m1, c1);
    childrenOf.set(m2, c2);
  }

  // Sibling helper: shared parents or explicit sibling edge
  function getSiblings(id: string): Set<string> {
    const res = new Set<string>(explicitSiblings.get(id) ?? []);
    const myParents = parentsOf.get(id);
    if (myParents) {
      for (const p of myParents) {
        for (const childId of childrenOf.get(p) ?? []) {
          if (childId !== id) res.add(childId);
        }
      }
    }
    return res;
  }

  // Check if ancestor via parent-child paths
  function isAncestor(ancestorId: string, descendantId: string, visited = new Set<string>()): boolean {
    if (ancestorId === descendantId) return true;
    if (visited.has(descendantId)) return false;
    visited.add(descendantId);
    const parents = parentsOf.get(descendantId);
    if (!parents) return false;
    if (parents.has(ancestorId)) return true;
    for (const p of parents) {
      if (isAncestor(ancestorId, p, visited)) return true;
    }
    return false;
  }

  // Phase 1: Compute depths strictly from Parent-Child DAG and Marital Unions
  const depth = new Map<string, number>();
  for (const m of members) {
    depth.set(m.id, 0);
  }

  for (let iter = 0; iter < members.length + 2; iter++) {
    let changed = false;

    // Parent -> Child: child must be below parent
    for (const [parentId, childSet] of childrenOf.entries()) {
      const pDepth = depth.get(parentId) ?? 0;
      for (const childId of childSet) {
        const cDepth = depth.get(childId) ?? 0;
        if (cDepth < pDepth + 1) {
          depth.set(childId, pDepth + 1);
          changed = true;
        }
      }
    }

    // Spouse <-> Spouse: same depth
    for (const [m1, m2] of spouseOf.entries()) {
      const d1 = depth.get(m1) ?? 0;
      const d2 = depth.get(m2) ?? 0;
      if (d1 !== d2) {
        const maxD = Math.max(d1, d2);
        depth.set(m1, maxD);
        depth.set(m2, maxD);
        changed = true;
      }
    }

    if (!changed) break;
  }

  // Phase 2: Equalize depths for siblings IF neither is an ancestor/descendant of the other
  for (let iter = 0; iter < 4; iter++) {
    let changed = false;

    for (const [m1, sibSet] of explicitSiblings.entries()) {
      for (const m2 of sibSet) {
        if (!isAncestor(m1, m2) && !isAncestor(m2, m1)) {
          const d1 = depth.get(m1) ?? 0;
          const d2 = depth.get(m2) ?? 0;
          if (d1 !== d2) {
            const maxD = Math.max(d1, d2);
            depth.set(m1, maxD);
            depth.set(m2, maxD);
            changed = true;
          }
        }
      }
    }

    for (const [parentId, childSet] of childrenOf.entries()) {
      const pDepth = depth.get(parentId) ?? 0;
      for (const childId of childSet) {
        const cDepth = depth.get(childId) ?? 0;
        if (cDepth < pDepth + 1) {
          depth.set(childId, pDepth + 1);
          changed = true;
        }
      }
    }

    for (const [m1, m2] of spouseOf.entries()) {
      const d1 = depth.get(m1) ?? 0;
      const d2 = depth.get(m2) ?? 0;
      if (d1 !== d2) {
        const maxD = Math.max(d1, d2);
        depth.set(m1, maxD);
        depth.set(m2, maxD);
        changed = true;
      }
    }

    if (!changed) break;
  }

  // Normalize depth so lowest is 0
  let minDepth = Number.POSITIVE_INFINITY;
  let maxDepth = 0;
  for (const m of members) {
    const d = depth.get(m.id) ?? 0;
    if (d < minDepth) minDepth = d;
    if (d > maxDepth) maxDepth = d;
  }
  if (minDepth === Number.POSITIVE_INFINITY) minDepth = 0;

  const normalizedDepth = new Map<string, number>();
  for (const m of members) {
    normalizedDepth.set(m.id, (depth.get(m.id) ?? 0) - minDepth);
  }
  const totalGenerations = maxDepth - minDepth + 1;

  // Step 2: Compute Kinship Profiles & Titles
  const kinshipMap = new Map<string, KinshipProfile>();

  const membersWithChildren = new Set<string>();
  for (const [p, cSet] of childrenOf.entries()) {
    if (cSet.size > 0) membersWithChildren.add(p);
  }
  for (const [s1, s2] of spouseOf.entries()) {
    if (membersWithChildren.has(s1)) membersWithChildren.add(s2);
  }

  const grandparentsSet = new Set<string>();
  for (const p of membersWithChildren) {
    const children = childrenOf.get(p) ?? new Set<string>();
    for (const c of children) {
      if (membersWithChildren.has(c)) {
        grandparentsSet.add(p);
        const sp = spouseOf.get(p);
        if (sp) grandparentsSet.add(sp);
      }
    }
  }

  const headMember = members.find((m) => m.familyRole === "HEAD" || m.isHeadOfHousehold);
  const headSpouseId = headMember ? spouseOf.get(headMember.id) : undefined;
  const headSpouse = headSpouseId ? memberById.get(headSpouseId) : undefined;

  for (const member of members) {
    const genDepth = normalizedDepth.get(member.id) ?? 0;
    const tier = Math.min(genDepth + 1, 4);
    const isMale = member.gender === "MALE";
    const isFemale = member.gender === "FEMALE";
    const isHead = member.familyRole === "HEAD" || member.isHeadOfHousehold;

    let title = "Member";
    let titleNepali: string | undefined;
    let path = "Household Member";
    let isDirect = false;

    if (tier === 1) {
      if (grandparentsSet.has(member.id) || totalGenerations >= 3) {
        title = isMale ? "Grandfather" : isFemale ? "Grandmother" : "Elder";
        titleNepali = isMale ? "Baje" : isFemale ? "Bojyu" : "Baje / Bojyu";
        path = "Generation I · Elder";
        isDirect = true;
      } else if (totalGenerations === 2) {
        title = isMale ? "Father" : isFemale ? "Mother" : "Parent";
        titleNepali = isMale ? "Buwa" : isFemale ? "Aama" : "Aama-Buwa";
        path = "Generation I · Parent";
        isDirect = true;
      } else {
        title = isHead ? "Household Head" : isMale ? "Husband" : isFemale ? "Wife" : "Member";
        titleNepali = isHead ? "Ghardhuri" : isMale ? "Shriman" : isFemale ? "Shrimati" : undefined;
        path = "Generation I";
      }
    } else if (tier === 2) {
      if (totalGenerations >= 3) {
        const isPrimaryParent =
          isHead ||
          member.id === headSpouseId ||
          (headMember && (normalizedDepth.get(headMember.id) === 1 ? member.id === headMember.id : false));

        const isSiblingOfHead =
          headMember && normalizedDepth.get(headMember.id) === 1
            ? getSiblings(headMember.id).has(member.id)
            : false;

        const isSiblingOfSpouse =
          headSpouse && normalizedDepth.get(headSpouse.id) === 1
            ? getSiblings(headSpouse.id).has(member.id)
            : false;

        let isSiblingOfMaleParent = false;
        let isSiblingOfFemaleParent = false;
        for (const other of members) {
          if (normalizedDepth.get(other.id) === 1 && membersWithChildren.has(other.id) && other.id !== member.id) {
            if (getSiblings(other.id).has(member.id)) {
              if (other.gender === "MALE") isSiblingOfMaleParent = true;
              else if (other.gender === "FEMALE") isSiblingOfFemaleParent = true;
            }
          }
        }

        if (isPrimaryParent) {
          title = isMale ? "Father" : isFemale ? "Mother" : "Parent";
          titleNepali = isMale ? "Buwa" : isFemale ? "Aama" : "Aama-Buwa";
          path = "Generation II · Parent";
          isDirect = true;
        } else if (isSiblingOfHead) {
          const headIsMale = headMember?.gender === "MALE";
          if (headIsMale) {
            title = isMale ? "Paternal Uncle" : "Paternal Aunt";
            titleNepali = isMale ? "Kaka" : "Phupu";
          } else {
            title = isMale ? "Maternal Uncle" : "Maternal Aunt";
            titleNepali = isMale ? "Mama" : "Sanima";
          }
          path = "Generation II · Extended Line";
        } else if (isSiblingOfSpouse) {
          const spouseIsFemale = headSpouse?.gender === "FEMALE";
          if (spouseIsFemale) {
            title = isMale ? "Maternal Uncle" : "Maternal Aunt";
            titleNepali = isMale ? "Mama" : "Sanima";
          } else {
            title = isMale ? "Paternal Uncle" : "Paternal Aunt";
            titleNepali = isMale ? "Kaka" : "Phupu";
          }
          path = "Generation II · In-law Line";
        } else if (isSiblingOfMaleParent) {
          title = isMale ? "Paternal Uncle" : "Paternal Aunt";
          titleNepali = isMale ? "Kaka" : "Phupu";
          path = "Generation II · Paternal Line";
        } else if (isSiblingOfFemaleParent) {
          title = isMale ? "Maternal Uncle" : "Maternal Aunt";
          titleNepali = isMale ? "Mama" : "Sanima";
          path = "Generation II · Maternal Line";
        } else if (membersWithChildren.has(member.id)) {
          title = isMale ? "Father" : isFemale ? "Mother" : "Parent";
          titleNepali = isMale ? "Buwa" : isFemale ? "Aama" : "Aama-Buwa";
          path = "Generation II · Parent";
          isDirect = true;
        } else {
          title = isMale ? "Uncle" : isFemale ? "Aunt" : "Uncle / Aunt";
          titleNepali = isMale ? "Kaka" : isFemale ? "Phupu" : "Kaka / Phupu";
          path = "Generation II · Extended";
        }
      } else {
        title = isMale ? "Son" : isFemale ? "Daughter" : "Child";
        titleNepali = isMale ? "Chhora" : isFemale ? "Chhori" : "Santan";
        path = "Generation II · Child";
        isDirect = true;
      }
    } else if (tier === 3) {
      if (totalGenerations >= 3) {
        const myParents = parentsOf.get(member.id) ?? new Set<string>();
        let isDirectChild = false;
        let isDescendantOfHead = headMember ? isAncestor(headMember.id, member.id) : false;

        for (const pid of myParents) {
          const parent = memberById.get(pid);
          if (parent?.familyRole === "HEAD" || parent?.isHeadOfHousehold || parent?.id === headSpouseId) {
            isDirectChild = true;
            break;
          }
        }

        if (isDirectChild || isDescendantOfHead) {
          title = isMale ? "Son" : isFemale ? "Daughter" : "Child";
          titleNepali = isMale ? "Chhora" : isFemale ? "Chhori" : "Santan";
          path = "Generation III · Direct Line";
          isDirect = true;
        } else if (myParents.size > 0) {
          title = isMale ? "Cousin / Nephew" : isFemale ? "Cousin / Niece" : "Cousin";
          titleNepali = isMale ? "Solti / Bhatija" : isFemale ? "Soltini / Bhatiji" : "Solti";
          path = "Generation III · Cousin";
        } else {
          title = isMale ? "Son" : isFemale ? "Daughter" : "Child";
          titleNepali = isMale ? "Chhora" : isFemale ? "Chhori" : "Santan";
          path = "Generation III · Member";
        }
      } else {
        title = isMale ? "Grandson" : isFemale ? "Granddaughter" : "Grandchild";
        titleNepali = isMale ? "Nati" : isFemale ? "Natini" : "Nati-Natini";
        path = "Generation III · Grandchild";
      }
    } else {
      title = isMale ? "Grandson" : isFemale ? "Granddaughter" : "Grandchild";
      titleNepali = isMale ? "Nati" : isFemale ? "Natini" : "Nati-Natini";
      path = "Generation IV · Grandchild";
      isDirect = true;
    }

    const badgeLabel = titleNepali ? `${title} (${titleNepali})` : title;

    kinshipMap.set(member.id, {
      memberId: member.id,
      title,
      titleNepali,
      badgeLabel,
      generationTier: tier,
      path,
      isDirectLineage: isDirect,
    });
  }

  // Step 3: Group into structured Generation Tiers
  const tierLabels: Record<number, string> = {
    1: totalGenerations >= 3 ? "Generation I · Elders & Grandparents" : "Generation I · Parents & Elders",
    2: totalGenerations >= 3 ? "Generation II · Parents, Uncles & Aunts" : "Generation II · Children & Descendants",
    3: totalGenerations >= 3 ? "Generation III · Children, Siblings & Cousins" : "Generation III · Grandchildren",
    4: "Generation IV · Grandchildren & Descendants",
  };

  const tierMap = new Map<number, TreeMemberItem[]>();
  for (let i = 1; i <= Math.min(totalGenerations, 4); i++) {
    tierMap.set(i, []);
  }

  for (const member of members) {
    const profile = kinshipMap.get(member.id);
    const t = profile ? Math.min(Math.max(profile.generationTier, 1), 4) : 1;
    if (!tierMap.has(t)) tierMap.set(t, []);
    tierMap.get(t)?.push(member);
  }

  const tiers: GenerationTier[] = [];
  const sortedTiers = Array.from(tierMap.keys()).sort((a, b) => a - b);
  for (const t of sortedTiers) {
    const list = tierMap.get(t) ?? [];
    if (list.length > 0) {
      tiers.push({
        tier: t,
        label: tierLabels[t] ?? `Generation ${t}`,
        members: list,
      });
    }
  }

  return { tiers, kinshipMap };
}

/**
 * Helper to compute kinship relative to a focal member (Ego).
 */
export function computeKinshipMap(
  members: TreeMemberItem[],
  relationships: FamilyRelationship[],
  focalId: string,
): Map<string, KinshipProfile> {
  const { kinshipMap } = computeTopDownKinship(members, relationships);
  const memberById = new Map<string, TreeMemberItem>(members.map((m) => [m.id, m]));
  const focal = memberById.get(focalId);

  const profile = kinshipMap.get(focalId);
  if (profile) {
    const isHead = focal?.familyRole === "HEAD" || focal?.isHeadOfHousehold;
    profile.title = isHead ? "Self (Head)" : "Self";
    profile.titleNepali = undefined;
    profile.badgeLabel = profile.title;
  }
  return kinshipMap;
}

export function getGenerationTiers(
  members: TreeMemberItem[],
  kinshipMap: Map<string, KinshipProfile>,
): GenerationTier[] {
  const tierLabels: Record<number, string> = {
    1: "Generation I · Grandparents & Elders",
    2: "Generation II · Parents, Uncles & Aunts",
    3: "Generation III · Self, Siblings & Cousins",
    4: "Generation IV · Children & Descendants",
  };

  const map = new Map<number, TreeMemberItem[]>();
  for (let i = 1; i <= 4; i++) map.set(i, []);

  for (const member of members) {
    const profile = kinshipMap.get(member.id);
    const tier = profile ? Math.min(Math.max(profile.generationTier, 1), 4) : 3;
    map.get(tier)?.push(member);
  }

  const result: GenerationTier[] = [];
  for (let i = 1; i <= 4; i++) {
    const tierMembers = map.get(i) ?? [];
    if (tierMembers.length > 0) {
      result.push({
        tier: i,
        label: tierLabels[i],
        members: tierMembers,
      });
    }
  }

  return result;
}
