"use client";

import React, { useState, useEffect } from "react";
import { Modal, ModalHeader, ModalTitle, ModalDescription, ModalContent, ModalFooter, Button, Input } from "@church-khata/ui";
import { Users, Link2, AlertCircle } from "lucide-react";
import { apiClient } from "../../lib/api-client";
import { TreeMemberItem } from "../../lib/kinship";

interface RelationshipDialogProps {
  isOpen: boolean;
  onClose: () => void;
  focalMember: TreeMemberItem | null;
  onSaved?: () => void;
}

export function RelationshipDialog({
  isOpen,
  onClose,
  focalMember,
  onSaved,
}: RelationshipDialogProps) {
  const [members, setMembers] = useState<any[]>([]);
  const [relatedMemberId, setRelatedMemberId] = useState("");
  const [type, setType] = useState<"PARENT" | "CHILD" | "SPOUSE" | "SIBLING">("SPOUSE");
  const [nature, setNature] = useState<"BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN">("BIOLOGICAL");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRelatedMemberId("");
    setType("SPOUSE");
    setNature("BIOLOGICAL");
    setNotes("");
    setError(null);

    apiClient.members
      .getMembers()
      .then((list) => {
        if (Array.isArray(list)) {
          setMembers(list);
        }
      })
      .catch((err) => {
        console.warn("[relationship-dialog] Could not load members", err);
      });
  }, [isOpen]);

  if (!focalMember) return null;

  const eligibleMembers = members.filter((m) => m.id !== focalMember.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relatedMemberId) {
      setError("Please select a church member to connect.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await apiClient.members.addRelationship(focalMember.id, {
        relatedMemberId,
        type,
        nature,
        notes,
      });
      onSaved?.();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Could not save kinship relationship.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ModalHeader>
          <ModalTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" />
            <span>Connect Kinship Link</span>
          </ModalTitle>
          <ModalDescription>
            {`Establish a verified genealogical relationship for ${focalMember.fullName}.`}
          </ModalDescription>
        </ModalHeader>

        <ModalContent className="space-y-4 py-2">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-xs text-destructive border border-destructive/20">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Focal Member Display */}
          <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
            <span className="text-muted-foreground block text-[11px]">Active Congregant</span>
            <span className="font-semibold text-sm text-foreground">{focalMember.fullName}</span>
          </div>

          {/* Relationship Type */}
          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">
              Relationship Perspective
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: "SPOUSE", label: "Spouse", hint: "Married / Partner" },
                { value: "PARENT", label: "Parent", hint: "Their Mother/Father" },
                { value: "CHILD", label: "Child", hint: "Their Son/Daughter" },
                { value: "SIBLING", label: "Sibling", hint: "Brother / Sister" },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => setType(opt.value as any)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-center transition-all ${
                    type === opt.value
                      ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary/30"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <span className="text-xs">{opt.label}</span>
                  <span className="text-[10px] text-muted-foreground">{opt.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Select Related Member */}
          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">
              Select Related Congregant
            </label>
            <select
              value={relatedMemberId}
              onChange={(e) => setRelatedMemberId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
              required
            >
              <option value="">-- Choose Member from Directory --</option>
              {eligibleMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {`${m.firstName || m.fullName} ${m.lastName || ""} (${m.memberCode || "Member"}) - ${m.phone || ""}`}
                </option>
              ))}
            </select>
          </div>

          {/* Relationship Nature */}
          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">
              Kinship Nature
            </label>
            <select
              value={nature}
              onChange={(e) => setNature(e.target.value as any)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
            >
              <option value="BIOLOGICAL">Biological</option>
              <option value="ADOPTIVE">Adoptive</option>
              <option value="STEP">Step</option>
              <option value="FOSTER">Foster</option>
              <option value="GUARDIAN">Guardian</option>
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-medium text-foreground block mb-1.5">
              Pastoral Notes / Clarifications (Optional)
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Eldest son, legally adopted in 2018"
              className="text-xs"
            />
          </div>
        </ModalContent>

        <ModalFooter className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Saving Link..." : "Save Relationship"}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

