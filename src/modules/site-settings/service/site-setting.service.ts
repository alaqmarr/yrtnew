import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { siteSettingRepository } from "../repository/site-setting.repository";
import { SiteSetting, SiteSettingsMap } from "../domain/site-setting.entity";

const CACHE_PREFIX = "yrt:v1:settings:";

export class SiteSettingService {
  async getAllSettings(): Promise<SiteSetting[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}all`, 600, () =>
      siteSettingRepository.getAll()
    );
  }

  async getSettingsMap(): Promise<SiteSettingsMap> {
    return cacheGetOrSet(`${CACHE_PREFIX}map`, 600, () =>
      siteSettingRepository.getAllAsMap()
    );
  }

  async getSetting(key: string, defaultValue = ""): Promise<string> {
    const map = await this.getSettingsMap();
    return map[key] !== undefined ? map[key] : defaultValue;
  }

  async updateSetting(key: string, value: string, group?: string): Promise<void> {
    await siteSettingRepository.setKey(key, value, group);
    await cacheDelPrefix(CACHE_PREFIX);
  }

  async updateSettings(settings: Record<string, { value: string; group?: string }>): Promise<void> {
    await siteSettingRepository.setBulk(settings);
    await cacheDelPrefix(CACHE_PREFIX);
  }
}

export const siteSettingService = new SiteSettingService();
