import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { galleryRepository } from "../repository/gallery.repository";
import { GalleryItem, CreateGalleryItemDto } from "../domain/gallery.entity";
import { deleteMedia } from "@/infrastructure/storage/r2";

const CACHE_PREFIX = "yrt:v1:gallery:";

export class GalleryService {
  async getGallery(category?: string): Promise<GalleryItem[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}list:${category || "all"}`, 120, () =>
      galleryRepository.findAll(category)
    );
  }

  async getFeaturedMedia(): Promise<GalleryItem[]> {
    const all = await this.getGallery();
    return all.filter((i) => i.is_featured);
  }

  async addItem(data: CreateGalleryItemDto): Promise<GalleryItem> {
    const created = await galleryRepository.create(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async removeItem(id: string): Promise<boolean> {
    const item = await galleryRepository.findById(id);
    if (item && item.r2_key) {
      await deleteMedia(item.r2_key, item.url.startsWith("/uploads") ? "local" : "r2");
    }
    const deleted = await galleryRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }
}

export const galleryService = new GalleryService();
