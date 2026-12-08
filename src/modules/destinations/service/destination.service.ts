import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { destinationRepository } from "../repository/destination.repository";
import { Destination, CreateDestinationDto, UpdateDestinationDto } from "../domain/destination.entity";

const CACHE_PREFIX = "yrt:v1:destinations:";

export class DestinationService {
  async getAllDestinations(options?: { domesticOnly?: boolean; internationalOnly?: boolean; featuredOnly?: boolean }): Promise<Destination[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}all:${JSON.stringify(options || {})}`, 300, () =>
      destinationRepository.findAll(options)
    );
  }

  async getFeaturedDestinations(): Promise<Destination[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}featured`, 300, () =>
      destinationRepository.findAll({ featuredOnly: true })
    );
  }

  async getDestinationBySlug(slug: string): Promise<Destination | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}slug:${slug}`, 600, () =>
      destinationRepository.findBySlug(slug)
    );
  }

  async getDestinationById(id: string): Promise<Destination | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}id:${id}`, 600, () =>
      destinationRepository.findById(id)
    );
  }

  async createDestination(data: CreateDestinationDto): Promise<Destination> {
    const slug = data.slug
      ? data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-")
      : data.name.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-");

    const created = await destinationRepository.create({ ...data, slug });
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async updateDestination(data: UpdateDestinationDto): Promise<Destination> {
    const updated = await destinationRepository.update(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return updated;
  }

  async deleteDestination(id: string): Promise<boolean> {
    const deleted = await destinationRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }
}

export const destinationService = new DestinationService();
