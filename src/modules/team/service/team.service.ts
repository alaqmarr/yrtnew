import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { teamRepository } from "../repository/team.repository";
import { TeamMember, CreateTeamMemberDto, UpdateTeamMemberDto } from "../domain/team.entity";

const CACHE_PREFIX = "yrt:v1:team:";

export class TeamService {
  async getAllTeam(): Promise<TeamMember[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}all`, 600, () =>
      teamRepository.findAll()
    );
  }

  async getTeamMemberById(id: string): Promise<TeamMember | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}id:${id}`, 600, () =>
      teamRepository.findById(id)
    );
  }

  async createTeamMember(data: CreateTeamMemberDto): Promise<TeamMember> {
    const created = await teamRepository.create(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async updateTeamMember(data: UpdateTeamMemberDto): Promise<TeamMember> {
    const updated = await teamRepository.update(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return updated;
  }

  async deleteTeamMember(id: string): Promise<boolean> {
    const deleted = await teamRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }
}

export const teamService = new TeamService();
