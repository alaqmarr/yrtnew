import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { branchRepository } from "../repository/branch.repository";
import { Branch, CreateBranchDto, UpdateBranchDto } from "../domain/branch.entity";

const CACHE_PREFIX = "yrt:v1:branches:";

export class BranchService {
  async getActiveBranches(): Promise<Branch[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}active`, 900, () =>
      branchRepository.findAll(true)
    );
  }

  async getDomesticBranches(): Promise<Branch[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}domestic`, 900, () =>
      branchRepository.findDomestic(true)
    );
  }

  async getInternationalBranches(): Promise<Branch[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}intl`, 900, () =>
      branchRepository.findInternational(true)
    );
  }

  async getAllBranches(): Promise<Branch[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}all`, 900, () =>
      branchRepository.findAll(false)
    );
  }

  async getBranchById(id: string): Promise<Branch | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}id:${id}`, 900, () =>
      branchRepository.findById(id)
    );
  }

  async createBranch(data: CreateBranchDto): Promise<Branch> {
    const created = await branchRepository.create(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async updateBranch(data: UpdateBranchDto): Promise<Branch> {
    const updated = await branchRepository.update(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return updated;
  }

  async deleteBranch(id: string): Promise<boolean> {
    const deleted = await branchRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }
}

export const branchService = new BranchService();
