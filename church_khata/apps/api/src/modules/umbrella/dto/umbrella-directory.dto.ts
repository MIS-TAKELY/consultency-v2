export interface UmbrellaHeadDto {
  headChurchId: string;
  headChurchName: string;
}

export interface UmbrellaBranchEntryDto {
  id: string;
  name: string;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface UmbrellaMemberEntryDto {
  id: string;
  fullName: string;
  branchId: string;
  branchName: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  churchRole?: string | null;
}

export interface UmbrellaDirectoryResponseDto {
  umbrella: UmbrellaHeadDto | null;
  branches: UmbrellaBranchEntryDto[];
  members: UmbrellaMemberEntryDto[];
}
