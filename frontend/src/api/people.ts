import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

export interface TeamMember {
  id: number;
  name: string;
}

export interface Contact {
  id: number;
  name: string;
  job_title: string;
  email: string;
}

export interface Organization {
  id: number;
  name: string;
  industry: string;
  contacts: Contact[];
}

export function useTeam() {
  return useQuery({
    queryKey: ["team"],
    queryFn: ({ signal }) => api<TeamMember[]>("/team", { signal }),
  });
}

export function useOrganizations() {
  return useQuery({
    queryKey: ["organizations"],
    queryFn: ({ signal }) => api<Organization[]>("/organizations", { signal }),
  });
}
