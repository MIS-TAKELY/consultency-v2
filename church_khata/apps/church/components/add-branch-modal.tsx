"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { Modal, Input, Button } from "@church-khata/ui";
import { AlertCircle, Plus } from "lucide-react";
import { apiClient, ChurchBranchItem } from "../lib/api-client";
import { useBranchContext } from "../lib/branch-context";

export interface AddBranchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (branch: ChurchBranchItem) => void;
  defaultParentBranchId?: string;
}

export function AddBranchModal({
  isOpen,
  onClose,
  onCreated,
  defaultParentBranchId = "",
}: AddBranchModalProps) {
  const { branches, refreshBranches } = useBranchContext();

  const [parentBranchId, setParentBranchId] = useState(defaultParentBranchId);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [showOptional, setShowOptional] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);

  const eligibleParents = (branches || []).filter(
    (b) => !b.parentBranchId && b.isActive !== false
  );

  const resetForm = useCallback(() => {
    setParentBranchId(defaultParentBranchId);
    setName("");
    setCity("");
    setCode("");
    setAddress("");
    setPhone("");
    setEmail("");
    setShowOptional(false);
    setError(null);
    isSubmittingRef.current = false;
  }, [defaultParentBranchId]);

  useEffect(() => {
    resetForm();
  }, [isOpen, resetForm]);

  useEffect(() => {
    setParentBranchId(defaultParentBranchId);
  }, [defaultParentBranchId]);

  const handleClose = () => {
    if (isSubmitting || isSubmittingRef.current) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setError(null);

    const trimmedName = name.trim();
    const trimmedCity = city.trim();
    if (!trimmedName || !trimmedCity) {
      setError("Branch name and city are required.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const created = await apiClient.branches.createBranch({
        name: trimmedName,
        city: trimmedCity,
        code: code.trim() || undefined,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        parentBranchId: parentBranchId || undefined,
      });

      try {
        await refreshBranches();
      } catch {
        // BranchProvider surfaces fetch failures via branchesError; branch is already created
      }
      onCreated?.(created);
      resetForm();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to create branch.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Branch / छोरी मण्डली"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="add-branch-parent"
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Branch Type / Parent
          </label>
          <select
            id="add-branch-parent"
            value={parentBranchId}
            onChange={(e) => setParentBranchId(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">Top-level Branch (मुख्य मण्डली / Main Branch)</option>
            {eligibleParents.map((b) => (
              <option key={b.id} value={b.id}>
                छोरी मण्डली (Chori Mandali) under: {b.name}
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Name *"
          placeholder="e.g. Bhaktapur Fellowship"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <Input
          label="City *"
          placeholder="e.g. Bhaktapur"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          required
        />

        <div>
          <button
            type="button"
            onClick={() => setShowOptional((prev) => !prev)}
            className="text-xs font-medium text-[#4F46E5] dark:text-[#818CF8] hover:underline"
          >
            {showOptional
              ? "Hide optional fields"
              : "+ Add optional details (Code, Address, Phone, Email)"}
          </button>
        </div>

        {showOptional && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Input
              label="Code"
              placeholder="Auto-generated if blank"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Input
              label="Address"
              placeholder="e.g. Suryabinayak Chowk"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <Input
              label="Phone"
              placeholder="+977-98..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Email"
              type="email"
              placeholder="branch@church.org.np"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={isSubmitting} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            <span>
              {isSubmitting
                ? "Creating..."
                : parentBranchId
                ? "Create छोरी मण्डली"
                : "Create Branch"}
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default AddBranchModal;
