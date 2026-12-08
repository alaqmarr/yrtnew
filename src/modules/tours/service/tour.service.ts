import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { tourRepository } from "../repository/tour.repository";
import { Tour, CreateTourDto, UpdateTourDto, TourFilterOptions } from "../domain/tour.entity";

const CACHE_PREFIX = "yrt:v1:tours:";

export class TourService {
  async getAllTours(options?: TourFilterOptions): Promise<Tour[]> {
    const key = `${CACHE_PREFIX}all:${JSON.stringify(options || {})}`;
    return cacheGetOrSet(key, 300, () => tourRepository.findAll(options));
  }

  async getTourSummaries(options?: TourFilterOptions): Promise<Tour[]> {
    const key = `${CACHE_PREFIX}summaries:${JSON.stringify(options || {})}`;
    return cacheGetOrSet(key, 300, () => tourRepository.findAllSummaries(options));
  }

  async getFeaturedTours(limit = 6): Promise<Tour[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}featured:${limit}`, 300, () =>
      tourRepository.findFeatured(limit)
    );
  }

  async getFeaturedTourSummaries(limit = 6): Promise<Tour[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}featured-summary:${limit}`, 300, () =>
      tourRepository.findFeaturedSummaries(limit)
    );
  }

  async getTourById(id: string): Promise<Tour | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}id:${id}`, 600, () =>
      tourRepository.findById(id)
    );
  }

  async getTourBySlug(slug: string): Promise<Tour | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}slug:${slug}`, 600, () =>
      tourRepository.findBySlug(slug)
    );
  }

  async getToursByDestination(destinationId: string): Promise<Tour[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}dest:${destinationId}`, 300, () =>
      tourRepository.findByDestinationId(destinationId)
    );
  }

  async createTour(data: CreateTourDto): Promise<Tour> {
    const slug = data.slug
      ? data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-")
      : data.title.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-");

    const created = await tourRepository.create({ ...data, slug });
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async updateTour(data: UpdateTourDto): Promise<Tour> {
    const updated = await tourRepository.update(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return updated;
  }

  async deleteTour(id: string): Promise<boolean> {
    const deleted = await tourRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }
}

export const tourService = new TourService();
