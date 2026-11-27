"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge,
} from "@church-khata/ui";
import {
  Building2,
  Shield,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Info,
  Lock,
} from "lucide-react";
import { apiClient } from "../../lib/api-client";

export default function RegisterBranchPage() {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [parentOrganizationId, setParentOrganizationId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdBranch, setCreatedBranch] = useState<{
    id: string;
    name: string;
    city?: string;
    parentOrganizationId?: string | null;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    const trimmedLocation = location.trim();

    if (trimmedName.length < 2) {
      setErrorMessage("Branch name must be at least 2 characters.");
      return;
    }
    if (trimmedLocation.length < 2) {
      setErrorMessage("Location must be at least 2 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiClient.umbrella.registerBranch({
        name: trimmedName,
        location: trimmedLocation,
        parentOrganizationId: parentOrganizationId.trim() || undefined,
      });

      setCreatedBranch(result);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Failed to register branch. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setName("");
    setLocation("");
    setParentOrganizationId("");
    setErrorMessage(null);
    setCreatedBranch(null);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
          <Building2 className="w-6 h-6 text-zinc-700" />
          Independent Sub-Branch Registration
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          Provision an autonomous church branch tenant with independent accounting and default-hidden privacy.
        </p>
      </div>

      {/* Autonomy & Isolation Notice */}
      <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 text-sm text-blue-900 flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-medium">Autonomous Tenant Architecture</div>
          <p className="text-blue-800 text-xs leading-relaxed">
            Sub-branches work independently without requiring a main branch or head church.
            Each registered branch receives its own quarantined financial ledger and operates
            with full sovereignty. Network visibility defaults to hidden until explicitly enabled.
          </p>
        </div>
      </div>

      {/* Success State */}
      {createdBranch ? (
        <Card className="border-emerald-200 bg-emerald-50/30">
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="w-5 h-5" />
              <CardTitle className="text-emerald-900">Branch Registered Successfully</CardTitle>
            </div>
            <CardDescription className="text-emerald-700">
              Your autonomous sub-branch has been provisioned with default-hidden privacy settings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-white p-4 rounded-md border border-zinc-200 space-y-2 text-sm">
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500">Branch ID:</span>
                <span className="font-mono text-zinc-800">{createdBranch.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500">Branch Name:</span>
                <span className="font-semibold text-zinc-800">{createdBranch.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-zinc-100">
                <span className="text-zinc-500">Location:</span>
                <span className="text-zinc-800">{createdBranch.city || location}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-zinc-500">Network Visibility:</span>
                <Badge variant="outline" className="border-amber-300 text-amber-800 bg-amber-50 gap-1 text-xs">
                  <Lock className="w-3 h-3" /> Hidden (Default)
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/umbrella">
                <Button variant="default" className="gap-2">
                  View Umbrella Directory
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/settings">
                <Button variant="outline" className="gap-2">
                  <Shield className="w-4 h-4" />
                  Configure Visibility Settings
                </Button>
              </Link>
              <Button variant="ghost" onClick={handleReset}>
                Register Another Branch
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Registration Form */
        <Card>
          <CardHeader>
            <CardTitle>Branch Profile Details</CardTitle>
            <CardDescription>
              Enter the minimal identification details to provision the new autonomous branch.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div
                  className="rounded-md bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 flex items-center gap-2"
                  data-testid="register-branch-error"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="branchName" className="text-sm font-medium text-zinc-700">
                  Branch Name <span className="text-rose-500">*</span>
                </label>
                <Input
                  id="branchName"
                  data-testid="input-branch-name"
                  placeholder="e.g., Pokhara Lakeside Fellowship"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
                <p className="text-xs text-zinc-500">Minimum 2 characters.</p>
              </div>

              <div className="space-y-1">
                <label htmlFor="branchLocation" className="text-sm font-medium text-zinc-700">
                  Branch Location / City <span className="text-rose-500">*</span>
                </label>
                <Input
                  id="branchLocation"
                  data-testid="input-branch-location"
                  placeholder="e.g., Pokhara, Kaski"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
                <p className="text-xs text-zinc-500">City, town, or address (minimum 2 characters).</p>
              </div>

              <div className="space-y-1">
                <label htmlFor="parentOrgId" className="text-sm font-medium text-zinc-700">
                  Parent Head Church ID <span className="text-xs text-zinc-500 font-normal">(Optional)</span>
                </label>
                <Input
                  id="parentOrgId"
                  data-testid="input-parent-org-id"
                  placeholder="UUID or leave blank if independent"
                  value={parentOrganizationId}
                  onChange={(e) => setParentOrganizationId(e.target.value)}
                  disabled={isSubmitting}
                />
                <p className="text-xs text-zinc-500">
                  Leave blank to operate as an independent standalone church or anchor a new umbrella.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-zinc-100">
                <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-zinc-400" />
                  Default visibility: Hidden from umbrella directory
                </div>
                <Button
                  type="submit"
                  data-testid="btn-register-branch"
                  disabled={isSubmitting}
                  className="gap-2"
                >
                  {isSubmitting ? "Registering Branch..." : "Register Independent Branch"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
